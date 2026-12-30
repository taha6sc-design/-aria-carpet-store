import type { Locale } from '../i18n/types';

export type LocalizedText = Record<Locale, string>;

export type CurrencyCode = 'IRT' | 'USD';

export type PaymentMethod = 'zarinpal' | 'offline_contact';

export type PaymentStatus = 'unpaid' | 'paid' | 'failed' | 'not_required';

export type AvailabilityStatus = 'in_stock' | 'low_stock' | 'made_to_order' | 'out_of_stock';

export type ProductBadge = 'none' | 'featured' | 'discount';

export type OrderStatus =
  | 'pending_confirmation'
  | 'pending_review'
  | 'under_review'
  | 'confirmed'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'returned';

export type DimensionCategory = 'small' | 'medium' | 'large' | 'oversize';

export type MaterialCategory = 'wool' | 'silk' | 'wool_silk' | 'acrylic' | 'polyester' | 'mixed';

// Firestore collection: categories
export interface Category {
  id: string;
  slug: string;
  parentId: string; // '' for top-level main category, or parent category ID for subcategory
  name: LocalizedText;
  description: LocalizedText;
  sortOrder: number;
  isActive: boolean;
  imageUrl: string;
  createdAt: string;
  updatedAt: string;
}

// Embedded inside Product.images (stored permanently in Firebase Storage)
export interface ProductImage {
  id: string;
  url: string;
  storagePath: string;
  alt: string;
  sortOrder: number;
  isPrimary: boolean;
}

// Firestore collection: products (real catalog items, independent Toman & USD pricing)
export interface Product {
  id: string;
  sku: string;
  slug: string;
  categoryId: string; // optional main category ID ('' if omitted)
  subcategoryId: string; // optional subcategory ID ('' if omitted)
  name: LocalizedText;
  description: LocalizedText;
  mainImageUrl: string;
  images: ProductImage[];
  material: LocalizedText;
  materialCategory: MaterialCategory;
  color: LocalizedText;
  pattern: string;
  reedCount: string; // شانه
  density: string; // تراکم
  dimensionsLabel: string;
  widthCm: number;
  lengthCm: number;
  dimensionCategory: DimensionCategory;
  priceToman: number; // independent integer Toman price for `fa` (0 = unset)
  priceUsd: number; // independent USD price for `en` & `ar` (0 = unset)
  stockQuantity: number;
  availability: AvailabilityStatus;
  isActive: boolean;
  featured: boolean;
  badge: ProductBadge;
  discountLabel: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

// Firestore document: settings/storeContact (real contact info configured by admin — never fake)
export interface StoreContactSettings {
  phone: string;
  whatsapp: string;
  telegram: string;
  email: string;
  instagram: string;
  workingHours: LocalizedText;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Homepage CMS (Firestore document: settings/homepageContent)
// ---------------------------------------------------------------------------

export type HomepageHeroStatus = 'active' | 'scheduled' | 'inactive';

export type HomepageFrameTone =
  | 'obsidian'
  | 'charcoal'
  | 'travertine'
  | 'linen'
  | 'sand'
  | 'umber';

export type HomepageCriteriaIcon =
  | 'shield'
  | 'layers'
  | 'sparkles'
  | 'compass'
  | 'award'
  | 'gem'
  | 'package'
  | 'globe';

export type HomepageCriteriaVariant = 'default' | 'spotlight' | 'bordered';

export interface HomepageHeroStandard {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
}

export interface HomepageHeroContent {
  kicker: LocalizedText;
  heading: LocalizedText;
  body: LocalizedText;
  imageUrl: string;
  imageStoragePath: string;
  imageAlt: LocalizedText;
  videoUrl: string;
  caption: LocalizedText;
  ctaLabel: LocalizedText;
  ctaUrl: string;
  secondaryCtaLabel: LocalizedText;
  secondaryCtaUrl: string;
  status: HomepageHeroStatus;
  publishAt: string;
  expireAt: string;
  standards: HomepageHeroStandard[];
}

export interface HomepageFeaturedContent {
  enabled: boolean;
  kicker: LocalizedText;
  title: LocalizedText;
  subtitle: LocalizedText;
  ctaLabel: LocalizedText;
  emptyMessage: LocalizedText;
  productIds: string[];
}

export interface HomepageBranchItem {
  id: string;
  title: LocalizedText;
  tag: LocalizedText;
  categoryKey: string;
  description: LocalizedText;
  imageUrl: string;
  imageStoragePath: string;
  imageAlt: LocalizedText;
  tone: HomepageFrameTone;
  ctaLabel: LocalizedText;
  targetUrl: string;
  plannedFields: LocalizedText[];
  sortOrder: number;
  enabled: boolean;
}

export interface HomepageBranchesSection {
  enabled: boolean;
  kicker: LocalizedText;
  title: LocalizedText;
  subtitle: LocalizedText;
  allFilterLabel: LocalizedText;
  emptyMessage: LocalizedText;
  drawerStatusLabel: LocalizedText;
  drawerSpecsHeading: LocalizedText;
  drawerNote: LocalizedText;
  items: HomepageBranchItem[];
}

export interface HomepageCriteriaCard {
  id: string;
  title: LocalizedText;
  summary: LocalizedText;
  body: LocalizedText;
  details: LocalizedText[];
  imageUrl: string;
  imageStoragePath: string;
  imageAlt: LocalizedText;
  icon: HomepageCriteriaIcon;
  tone: HomepageFrameTone;
  variant: HomepageCriteriaVariant;
  sortOrder: number;
  enabled: boolean;
}

export interface HomepageCriteriaSection {
  enabled: boolean;
  kicker: LocalizedText;
  heading: LocalizedText;
  intro: LocalizedText;
  items: HomepageCriteriaCard[];
}

export interface HomepageContent {
  hero: HomepageHeroContent;
  featured: HomepageFeaturedContent;
  branches: HomepageBranchesSection;
  criteria: HomepageCriteriaSection;
  updatedAt: string;
}

// Firestore collection: profiles/{uid}
export interface Profile {
  id: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  email: string;
  country: string;
  city: string;
  postalCode: string;
  address: string;
  role: 'customer' | 'admin';
  updatedAt: string;
}

// Client-side cart item (re-validated against active products & currency)
export interface CartItem {
  productId: string;
  quantity: number;
  addedAt: string;
}

// Snapshot stored inside Order.items so historical sales remain intact after product edit/delete
export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  sku: string;
  productName: LocalizedText;
  productSlug: string;
  imageUrl: string;
  dimensionsLabel: string;
  unitPrice: number; // locked in Order.currency at order creation time
  unitPriceToman: number;
  unitPriceUsd: number;
  quantity: number;
  lineTotal: number;
  lineTotalToman: number;
  lineTotalUsd: number;
}

// Order record (independent currency, locale, paymentMethod, paymentStatus, and orderStatus)
export interface Order {
  id: string;
  trackingCode: string; // random unguessable code (separate from internal id)
  referenceNumber: string; // alias synced with trackingCode for UI compatibility
  customerId: string | null;
  customerFirstName: string;
  customerLastName: string;
  phoneNumber: string;
  email: string;
  country: string;
  city: string;
  postalCode: string;
  deliveryAddress: string;
  additionalNotes: string;
  items: OrderItem[];
  locale: Locale;
  currency: CurrencyCode;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  subtotal: number;
  shippingCost: number;
  discountAmount: number;
  finalAmount: number;
  // Backward-compatible display fields locked at creation time (never auto-converted)
  subtotalToman: number;
  totalToman: number;
  subtotalUsd: number;
  totalUsd: number;
  shippingNote: LocalizedText;
  status: OrderStatus;
  transactionRef: string;
  paymentAuthority?: string;
  adminNotes: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

// PII-free public tracking projection stored at /orderTracking/{trackingCode}
export interface OrderTrackingItem {
  sku: string;
  productName: LocalizedText;
  quantity: number;
  lineTotal: number;
}

export interface OrderTracking {
  orderId: string;
  trackingCode: string;
  locale: Locale;
  currency: CurrencyCode;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  finalAmount: number;
  itemsSummary: OrderTrackingItem[];
  createdAt: string;
  updatedAt: string;
}

export interface WishlistItem {
  id: string;
  productId: string;
  userId: string | null;
  createdAt: string;
}

export interface Inquiry {
  id: string;
  inquiryCode: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  country: string;
  preferredContactMethod: '' | 'phone' | 'telegram' | 'whatsapp' | 'email';
  carpetNameOrDesign: string;
  carpetType: string;
  dimensions: string;
  material: string;
  preferredQuantity: string;
  additionalDetails: string;
  imageCount: number;
  status: 'new' | 'under_review' | 'quoted' | 'completed' | 'rejected';
  createdAt: Date | null;
}

export type ProductSortKey = 'featured' | 'newest' | 'price_asc' | 'price_desc' | 'name_asc';

export interface ProductQueryFilters {
  search?: string;
  categoryId?: string;
  subcategoryId?: string;
  dimensionCategory?: DimensionCategory | 'all';
  materialCategory?: MaterialCategory | 'all';
  featuredOnly?: boolean;
  sort?: ProductSortKey;
}

export type AppRoute =
  | { page: 'home'; anchor?: string }
  | { page: 'shop'; category?: string }
  | { page: 'product'; slug: string }
  | { page: 'cart' }
  | { page: 'checkout' }
  | { page: 'orders' }
  | { page: 'track'; ref?: string; payment?: string }
  | { page: 'account' }
  | { page: 'wishlist' }
  | { page: 'about' }
  | { page: 'quote' }
  | { page: 'admin' };
