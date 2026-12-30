import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from './AuthContext';
import { useLocale } from '../i18n/LocaleContext';
import { getFirebaseErrorCode } from '../lib/firebase';
import { cartService } from '../services/cartService';
import { categoriesService } from '../services/categoriesService';
import { customersService } from '../services/customersService';
import { ordersService, type SubmitOrderInput } from '../services/ordersService';
import { homepageContentService } from '../services/homepageContentService';
import { productsService } from '../services/productsService';
import { EMPTY_STORE_CONTACT, storeSettingsService } from '../services/storeSettingsService';
import { wishlistService } from '../services/wishlistService';
import type {
  CartItem,
  Category,
  CurrencyCode,
  HomepageContent,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  Profile,
  StoreContactSettings,
  WishlistItem,
} from '../types/commerce';
import {
  getProductPriceForCurrency,
  hasValidPriceForLocale,
  resolveCurrencyForLocale,
  resolvePaymentMethodForLocale,
} from '../utils/format';

export interface HydratedCartItem {
  product: Product;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  lineTotalUsd: number; // alias when USD
  isStockValid: boolean;
  hasValidCurrencyPrice: boolean;
}

interface StoreContextValue {
  // Live Firestore catalog (NO demo products mixed into storefront)
  catalogProducts: Product[];
  catalogCategories: Category[];
  catalogLoading: boolean;
  catalogError: string | null;
  catalogProductsError: string | null;
  catalogCategoriesError: string | null;
  refreshCatalog: () => Promise<void>;
  upsertCatalogProduct: (product: Product) => void;
  removeCatalogProduct: (productId: string) => void;

  // Admin-configured real storefront contact details
  storeContact: StoreContactSettings;
  refreshStoreContact: () => Promise<void>;

  // Dynamic Homepage CMS content (no hardcoded fallback overriding saved data)
  homepageContent: HomepageContent | null;
  homepageContentExists: boolean;
  homepageContentLoading: boolean;
  homepageContentError: string | null;
  refreshHomepageContent: () => Promise<void>;

  // Locale-driven currency & payment mode (fa -> IRT/zarinpal, en/ar -> USD/offline_contact)
  activeCurrency: CurrencyCode;
  activePaymentMethod: PaymentMethod;

  cartItems: HydratedCartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartSubtotalUsd: number;
  isCartStockValid: boolean;
  isCartPriceValid: boolean;
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addToCart: (productId: string, quantity?: number) => { ok: boolean; reason?: string };
  updateCartQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;

  wishlistIds: string[];
  wishlistProducts: Product[];
  isWishlisted: (productId: string) => boolean;
  toggleWishlist: (productId: string) => void;
  removeFromWishlist: (productId: string) => void;
  moveWishlistToCart: (productId: string) => { ok: boolean; reason?: string };

  orders: Order[];
  ordersLoading: boolean;
  refreshCustomerOrders: () => Promise<void>;
  submitOrder: (
    input: Omit<SubmitOrderInput, 'cartItems' | 'customerId' | 'catalogProducts'>
  ) => Promise<Order>;
  findOrderTracking: (referenceNumber: string) => Promise<import('../types/commerce').OrderTracking | null>;
  updateOrderStatus: (order: Order, status: OrderStatus) => Promise<Order>;

  profile: Profile;
  saveProfile: (next: Omit<Profile, 'id' | 'updatedAt' | 'role'>) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user, isAdmin } = useAuth();
  const { locale } = useLocale();

  const activeCurrency = resolveCurrencyForLocale(locale);
  const activePaymentMethod = resolvePaymentMethodForLocale(locale);

  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [catalogCategories, setCatalogCategories] = useState<Category[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogProductsError, setCatalogProductsError] = useState<string | null>(null);
  const [catalogCategoriesError, setCatalogCategoriesError] = useState<string | null>(null);
  const [storeContact, setStoreContact] = useState<StoreContactSettings>(EMPTY_STORE_CONTACT);
  const [storeContactError, setStoreContactError] = useState<string | null>(null);
  const [homepageContent, setHomepageContent] = useState<HomepageContent | null>(null);
  const [homepageContentExists, setHomepageContentExists] = useState(false);
  const [homepageContentLoading, setHomepageContentLoading] = useState(true);
  const [homepageContentError, setHomepageContentError] = useState<string | null>(null);

  const [rawCart, setRawCart] = useState<CartItem[]>(() => cartService.load());
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [wishlist, setWishlist] = useState<WishlistItem[]>(() => wishlistService.load());
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [profile, setProfile] = useState<Profile>(() => {
    const saved = customersService.loadProfile(null);
    return (
      saved ?? {
        id: 'guest',
        firstName: '',
        lastName: '',
        phoneNumber: '',
        email: '',
        country: '',
        city: '',
        postalCode: '',
        address: '',
        role: 'customer',
        updatedAt: '',
      }
    );
  });

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogProductsError(null);
    setCatalogCategoriesError(null);
    try {
      const [productsResult, categoriesResult] = await Promise.allSettled([
        productsService.listActive(),
        categoriesService.listActive(),
      ]);

      if (productsResult.status === 'fulfilled') {
        setCatalogProducts(productsResult.value);
        setCatalogProductsError(null);
      } else {
        setCatalogProducts([]);
        setCatalogProductsError('PRODUCTS_LOAD_ERROR');
      }

      if (categoriesResult.status === 'fulfilled') {
        setCatalogCategories(categoriesResult.value);
        setCatalogCategoriesError(null);
      } else {
        setCatalogCategories([]);
        setCatalogCategoriesError('CATEGORIES_LOAD_ERROR');
      }
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const upsertCatalogProduct = useCallback((product: Product) => {
    setCatalogProducts((prev) => {
      if (!product.isActive) {
        return prev.filter((item) => item.id !== product.id);
      }
      const exists = prev.some((item) => item.id === product.id);
      const next = exists
        ? prev.map((item) => (item.id === product.id ? product : item))
        : [product, ...prev];
      return [...next].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    });
  }, []);

  const removeCatalogProduct = useCallback((productId: string) => {
    setCatalogProducts((prev) => prev.filter((item) => item.id !== productId));
  }, []);

  const catalogError = useMemo(
    () => catalogProductsError ?? catalogCategoriesError,
    [catalogProductsError, catalogCategoriesError]
  );

  const refreshStoreContact = useCallback(async () => {
    try {
      const contact = await storeSettingsService.getContact();
      setStoreContact(contact);
      setStoreContactError(null);
    } catch (error) {
      // Preserve previously loaded contact settings when network/database fetch fails
      const code = getFirebaseErrorCode(error);
      setStoreContactError(code ? `STORE_CONTACT_LOAD_ERROR:${code}` : 'STORE_CONTACT_LOAD_ERROR');
    }
  }, []);

  const refreshHomepageContent = useCallback(async () => {
    setHomepageContentLoading(true);
    setHomepageContentError(null);
    try {
      const { content, exists } = await homepageContentService.getWithMeta();
      setHomepageContent(content);
      setHomepageContentExists(exists);
      setHomepageContentError(null);
    } catch (error) {
      // Preserve previously loaded homepage content on transient errors; never substitute fake content
      const code = getFirebaseErrorCode(error);
      setHomepageContentError(
        code ? `HOMEPAGE_CONTENT_LOAD_ERROR:${code}` : 'HOMEPAGE_CONTENT_LOAD_ERROR'
      );
    } finally {
      setHomepageContentLoading(false);
    }
  }, []);

  const refreshCustomerOrders = useCallback(async () => {
    if (!user) {
      setOrders([]);
      return;
    }
    setOrdersLoading(true);
    try {
      const rows = await ordersService.listForCustomer(user.uid);
      setOrders(rows);
    } catch {
      setOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void refreshCatalog();
    void refreshStoreContact();
    void refreshHomepageContent();
  }, [refreshCatalog, refreshStoreContact, refreshHomepageContent]);

  useEffect(() => {
    void refreshCustomerOrders();
  }, [refreshCustomerOrders]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => {
      if (catalogProductsError || catalogCategoriesError) {
        void refreshCatalog();
      }
      if (storeContactError) {
        void refreshStoreContact();
      }
      if (homepageContentError) {
        void refreshHomepageContent();
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [
    catalogProductsError,
    catalogCategoriesError,
    storeContactError,
    homepageContentError,
    refreshCatalog,
    refreshStoreContact,
    refreshHomepageContent,
  ]);

  useEffect(() => {
    cartService.save(rawCart);
  }, [rawCart]);

  useEffect(() => {
    wishlistService.save(wishlist);
  }, [wishlist]);

  useEffect(() => {
    const saved = customersService.loadProfile(user?.uid ?? null);
    if (saved) {
      setProfile({
        ...saved,
        postalCode: (saved as Partial<Profile>).postalCode ?? '',
        email: saved.email || user?.email || '',
        role: isAdmin ? 'admin' : 'customer',
      });
    } else if (user) {
      const parts = (user.displayName ?? '').trim().split(/\s+/);
      setProfile({
        id: user.uid,
        firstName: parts[0] ?? '',
        lastName: parts.slice(1).join(' '),
        phoneNumber: '',
        email: user.email ?? '',
        country: '',
        city: '',
        postalCode: '',
        address: '',
        role: isAdmin ? 'admin' : 'customer',
        updatedAt: '',
      });
    }
  }, [user, isAdmin]);

  const productById = useMemo(
    () => new Map(catalogProducts.map((p) => [p.id, p])),
    [catalogProducts]
  );

  const cartItems = useMemo<HydratedCartItem[]>(() => {
    const list: HydratedCartItem[] = [];
    for (const entry of rawCart) {
      const product = productById.get(entry.productId);
      if (!product || !product.isActive) continue;
      const unitPrice = getProductPriceForCurrency(product, activeCurrency);
      const hasValidCurrencyPrice = unitPrice > 0;
      const isStockValid =
        product.availability !== 'out_of_stock' &&
        entry.quantity >= 1 &&
        entry.quantity <= product.stockQuantity;
      const lineTotal = hasValidCurrencyPrice ? unitPrice * entry.quantity : 0;
      list.push({
        product,
        quantity: entry.quantity,
        unitPrice,
        lineTotal,
        lineTotalUsd: activeCurrency === 'USD' ? lineTotal : 0,
        isStockValid,
        hasValidCurrencyPrice,
      });
    }
    return list;
  }, [rawCart, productById, activeCurrency]);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const cartSubtotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.lineTotal, 0),
    [cartItems]
  );

  const isCartStockValid = useMemo(
    () => cartItems.length > 0 && cartItems.every((item) => item.isStockValid),
    [cartItems]
  );

  const isCartPriceValid = useMemo(
    () => cartItems.length > 0 && cartItems.every((item) => item.hasValidCurrencyPrice),
    [cartItems]
  );

  const addToCart = useCallback(
    (productId: string, quantity = 1) => {
      const product = productById.get(productId);
      if (!product || !product.isActive) return { ok: false, reason: 'not_found' };
      if (!hasValidPriceForLocale(product, locale)) {
        return { ok: false, reason: 'price_unset' };
      }
      if (product.availability === 'out_of_stock' || product.stockQuantity <= 0) {
        return { ok: false, reason: 'out_of_stock' };
      }

      let capped = false;
      setRawCart((prev) => {
        const existing = prev.find((item) => item.productId === productId);
        if (existing) {
          const nextQty = Math.min(product.stockQuantity, existing.quantity + quantity);
          if (nextQty === existing.quantity && quantity > 0) {
            capped = true;
          }
          return prev.map((item) =>
            item.productId === productId ? { ...item, quantity: nextQty } : item
          );
        }
        const safeQty = Math.max(1, Math.min(product.stockQuantity, quantity));
        return [...prev, { productId, quantity: safeQty, addedAt: new Date().toISOString() }];
      });

      if (capped) return { ok: false, reason: 'max_stock' };
      return { ok: true };
    },
    [productById, locale]
  );

  const updateCartQuantity = useCallback(
    (productId: string, quantity: number) => {
      const product = productById.get(productId);
      if (!product) return;
      if (quantity <= 0) {
        setRawCart((prev) => prev.filter((item) => item.productId !== productId));
        return;
      }
      const clamped = Math.min(product.stockQuantity, Math.max(1, quantity));
      setRawCart((prev) =>
        prev.map((item) =>
          item.productId === productId ? { ...item, quantity: clamped } : item
        )
      );
    },
    [productById]
  );

  const removeFromCart = useCallback((productId: string) => {
    setRawCart((prev) => prev.filter((item) => item.productId !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setRawCart([]);
    cartService.clear();
  }, []);

  const wishlistIds = useMemo(() => wishlist.map((item) => item.productId), [wishlist]);

  const wishlistProducts = useMemo<Product[]>(() => {
    const list: Product[] = [];
    for (const item of wishlist) {
      const product = productById.get(item.productId);
      if (product && product.isActive) list.push(product);
    }
    return list;
  }, [wishlist, productById]);

  const isWishlisted = useCallback(
    (productId: string) => wishlist.some((item) => item.productId === productId),
    [wishlist]
  );

  const toggleWishlist = useCallback(
    (productId: string) => {
      setWishlist((prev) => {
        const exists = prev.some((item) => item.productId === productId);
        if (exists) {
          return prev.filter((item) => item.productId !== productId);
        }
        return [
          {
            id: `wish-${productId}`,
            productId,
            userId: user?.uid ?? null,
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ];
      });
    },
    [user]
  );

  const removeFromWishlist = useCallback((productId: string) => {
    setWishlist((prev) => prev.filter((item) => item.productId !== productId));
  }, []);

  const moveWishlistToCart = useCallback(
    (productId: string) => {
      const res = addToCart(productId, 1);
      if (res.ok) {
        setWishlist((prev) => prev.filter((item) => item.productId !== productId));
        setIsCartOpen(true);
      }
      return res;
    },
    [addToCart]
  );

  const submitOrder = useCallback(
    async (input: Omit<SubmitOrderInput, 'cartItems' | 'customerId' | 'catalogProducts'>) => {
      const created = await ordersService.createOrderSnapshot({
        ...input,
        customerId: user?.uid ?? null,
        cartItems: rawCart,
        catalogProducts,
      });
      setOrders((prev) => [created, ...prev]);
      setRawCart([]);
      cartService.clear();
      return created;
    },
    [rawCart, user, catalogProducts]
  );

  const findOrderTracking = useCallback(
    (referenceNumber: string) => ordersService.findPublicTracking(referenceNumber),
    []
  );

  const updateOrderStatus = useCallback(async (order: Order, status: OrderStatus) => {
    const updated = await ordersService.updateStatusAdmin(order, status);
    setOrders((prev) => prev.map((row) => (row.id === updated.id ? updated : row)));
    return updated;
  }, []);

  const saveProfile = useCallback(
    (next: Omit<Profile, 'id' | 'updatedAt' | 'role'>) => {
      const saved = customersService.saveProfile(
        {
          ...next,
          id: user?.uid ?? 'guest',
          role: isAdmin ? 'admin' : 'customer',
          updatedAt: new Date().toISOString(),
        },
        user?.uid ?? null
      );
      setProfile(saved);
    },
    [user, isAdmin]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      catalogProducts,
      catalogCategories,
      catalogLoading,
      catalogError,
      catalogProductsError,
      catalogCategoriesError,
      refreshCatalog,
      upsertCatalogProduct,
      removeCatalogProduct,
      storeContact,
      refreshStoreContact,
      homepageContent,
      homepageContentExists,
      homepageContentLoading,
      homepageContentError,
      refreshHomepageContent,
      activeCurrency,
      activePaymentMethod,
      cartItems,
      cartCount,
      cartSubtotal,
      cartSubtotalUsd: activeCurrency === 'USD' ? cartSubtotal : 0,
      isCartStockValid,
      isCartPriceValid,
      isCartOpen,
      openCart: () => setIsCartOpen(true),
      closeCart: () => setIsCartOpen(false),
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      wishlistIds,
      wishlistProducts,
      isWishlisted,
      toggleWishlist,
      removeFromWishlist,
      moveWishlistToCart,
      orders,
      ordersLoading,
      refreshCustomerOrders,
      submitOrder,
      findOrderTracking,
      updateOrderStatus,
      profile,
      saveProfile,
    }),
    [
      catalogProducts,
      catalogCategories,
      catalogLoading,
      catalogError,
      catalogProductsError,
      catalogCategoriesError,
      refreshCatalog,
      upsertCatalogProduct,
      removeCatalogProduct,
      storeContact,
      refreshStoreContact,
      homepageContent,
      homepageContentExists,
      homepageContentLoading,
      homepageContentError,
      refreshHomepageContent,
      activeCurrency,
      activePaymentMethod,
      cartItems,
      cartCount,
      cartSubtotal,
      isCartStockValid,
      isCartPriceValid,
      isCartOpen,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      wishlistIds,
      wishlistProducts,
      isWishlisted,
      toggleWishlist,
      removeFromWishlist,
      moveWishlistToCart,
      orders,
      ordersLoading,
      refreshCustomerOrders,
      submitOrder,
      findOrderTracking,
      updateOrderStatus,
      profile,
      saveProfile,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used within StoreProvider');
  }
  return ctx;
}
