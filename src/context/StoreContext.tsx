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
import { cartService } from '../services/cartService';
import { customersService } from '../services/customersService';
import { ordersService, type SubmitOrderInput } from '../services/ordersService';
import { productsService } from '../services/productsService';
import { wishlistService } from '../services/wishlistService';
import type {
  CartItem,
  Order,
  OrderStatus,
  Product,
  Profile,
  WishlistItem,
} from '../types/commerce';

export interface HydratedCartItem {
  product: Product;
  quantity: number;
  lineTotalUsd: number;
  isStockValid: boolean;
}

interface StoreContextValue {
  cartItems: HydratedCartItem[];
  cartCount: number;
  cartSubtotalUsd: number;
  isCartStockValid: boolean;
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
  submitDemoOrder: (input: Omit<SubmitOrderInput, 'cartItems' | 'customerId'>) => Promise<Order>;
  findOrderByReference: (referenceNumber: string) => Order | null;
  updateDemoOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;

  profile: Profile;
  saveProfile: (next: Omit<Profile, 'id' | 'updatedAt' | 'role'>) => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user, isAdmin } = useAuth();
  const [rawCart, setRawCart] = useState<CartItem[]>(() => cartService.load());
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [wishlist, setWishlist] = useState<WishlistItem[]>(() => wishlistService.load());
  const [orders, setOrders] = useState<Order[]>([]);
  const [profile, setProfile] = useState<Profile>({
    id: 'guest',
    firstName: '',
    lastName: '',
    phoneNumber: '',
    email: '',
    country: '',
    city: '',
    address: '',
    role: 'customer',
    updatedAt: '',
  });

  useEffect(() => {
    cartService.save(rawCart);
  }, [rawCart]);

  useEffect(() => {
    wishlistService.save(wishlist);
  }, [wishlist]);

  useEffect(() => {
    let active = true;
    if (!user) {
      setOrders([]);
      setProfile({
        id: 'guest',
        firstName: '',
        lastName: '',
        phoneNumber: '',
        email: '',
        country: '',
        city: '',
        address: '',
        role: 'customer',
        updatedAt: '',
      });
      return () => { active = false; };
    }

    const parts = (user.displayName ?? '').trim().split(/\s+/);
    setProfile({
      id: user.uid,
      firstName: parts[0] ?? '',
      lastName: parts.slice(1).join(' '),
      phoneNumber: '',
      email: user.email ?? '',
      country: '',
      city: '',
      address: '',
      role: isAdmin ? 'admin' : 'customer',
      updatedAt: '',
    });

    void Promise.all([
      customersService.loadProfile(user.uid),
      ordersService.listForUser(user.uid, isAdmin),
    ]).then(([savedProfile, savedOrders]) => {
      if (!active) return;
      if (savedProfile) {
        setProfile({ ...savedProfile, email: savedProfile.email || user.email || '', role: isAdmin ? 'admin' : 'customer' });
      }
      setOrders(savedOrders);
    }).catch((error) => {
      console.error('Unable to load customer data from Firestore:', error);
    });

    return () => { active = false; };
  }, [user, isAdmin]);

  const cartItems = useMemo<HydratedCartItem[]>(() => {
    const list: HydratedCartItem[] = [];
    for (const entry of rawCart) {
      const product = productsService.getByIdSync(entry.productId);
      if (!product) continue;
      const isStockValid =
        product.availability !== 'out_of_stock' &&
        entry.quantity >= 1 &&
        entry.quantity <= product.stockQuantity;
      list.push({
        product,
        quantity: entry.quantity,
        lineTotalUsd: product.priceUsd * entry.quantity,
        isStockValid,
      });
    }
    return list;
  }, [rawCart]);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const cartSubtotalUsd = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.lineTotalUsd, 0),
    [cartItems]
  );

  const isCartStockValid = useMemo(
    () => cartItems.length > 0 && cartItems.every((item) => item.isStockValid),
    [cartItems]
  );

  const addToCart = useCallback((productId: string, quantity = 1) => {
    const product = productsService.getByIdSync(productId);
    if (!product) return { ok: false, reason: 'not_found' };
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
  }, []);

  const updateCartQuantity = useCallback((productId: string, quantity: number) => {
    const product = productsService.getByIdSync(productId);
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
  }, []);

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
      const product = productsService.getByIdSync(item.productId);
      if (product) list.push(product);
    }
    return list;
  }, [wishlist]);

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

  const submitDemoOrder = useCallback(
    async (input: Omit<SubmitOrderInput, 'cartItems' | 'customerId'>) => {
      if (!user) throw new Error('AUTH_REQUIRED');
      const savedProfile = await customersService.saveProfile(
        {
          id: user.uid,
          firstName: input.customerFirstName.trim(),
          lastName: input.customerLastName.trim(),
          phoneNumber: input.phoneNumber.trim(),
          email: input.email.trim() || user.email || '',
          country: input.country.trim(),
          city: input.city.trim(),
          address: input.deliveryAddress.trim(),
          updatedAt: new Date().toISOString(),
        },
        user.uid
      );
      setProfile({ ...savedProfile, role: isAdmin ? 'admin' : 'customer' });
      const created = await ordersService.createOrderRequest({
        ...input,
        customerId: user.uid,
        cartItems: rawCart,
      });
      setOrders((prev) => [created, ...prev]);
      setRawCart([]);
      cartService.clear();
      return created;
    },
    [rawCart, user]
  );

  const findOrderByReference = useCallback(
    (referenceNumber: string) =>
      orders.find((order) => order.referenceNumber.toUpperCase() === referenceNumber.trim().toUpperCase()) ?? null,
    [orders]
  );

  const updateDemoOrderStatus = useCallback(async (orderId: string, status: OrderStatus) => {
    await ordersService.updateStatus(orderId, status);
    setOrders((prev) => prev.map((order) =>
      order.id === orderId ? { ...order, status, updatedAt: new Date().toISOString() } : order
    ));
  }, []);

  const saveProfile = useCallback(
    async (next: Omit<Profile, 'id' | 'updatedAt' | 'role'>) => {
      if (!user) throw new Error('AUTH_REQUIRED');
      const saved = await customersService.saveProfile(
        { ...next, id: user.uid, updatedAt: new Date().toISOString() },
        user.uid
      );
      setProfile({ ...saved, role: isAdmin ? 'admin' : 'customer' });
    },
    [user, isAdmin]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      cartItems,
      cartCount,
      cartSubtotalUsd,
      isCartStockValid,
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
      submitDemoOrder,
      findOrderByReference,
      updateDemoOrderStatus,
      profile,
      saveProfile,
    }),
    [
      cartItems,
      cartCount,
      cartSubtotalUsd,
      isCartStockValid,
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
      submitDemoOrder,
      findOrderByReference,
      updateDemoOrderStatus,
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
