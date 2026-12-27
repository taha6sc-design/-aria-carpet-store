import type { Locale } from '../i18n/types';

export type LocalizedText = Record<Locale, string>;

export type AvailabilityStatus = 'in_stock' | 'low_stock' | 'made_to_order' | 'out_of_stock';

export type OrderStatus =
  | 'pending_confirmation'
  | 'under_review'
  | 'confirmed'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type CarpetStyleKey =
  | 'tabriz'
  | 'kashan'
  | 'isfahan'
  | 'nain'
  | 'qom'
  | 'mashhad'
  | 'kerman'
  | 'qashqai'
  | 'traditional'
  | 'contemporary';

export type DimensionCategory = 'small' | 'medium' | 'large' | 'oversize';

export type MaterialCategory = 'wool' | 'silk' | 'wool_silk';

// Database table: categories
export interface Category {
  id: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText;
  sortOrder: number;
  imageUrl?: string;
}

// Database table: product_images
export interface ProductImage {
  id: string;
  productId: string;
  url: string;
  alt: LocalizedText;
  sortOrder: number;
  isPrimary: boolean;
}

// Database table: products
export interface Product {
  id: string;
  sku: string;
  slug: string;
  categoryId: string;
  style: CarpetStyleKey;
  name: LocalizedText;
  shortLabel: LocalizedText;
  description: LocalizedText;
  mainImageUrl: string;
  images: ProductImage[];
  dimensionsLabel: string;
  widthCm: number;
  lengthCm: number;
  dimensionCategory: DimensionCategory;
  material: LocalizedText;
  materialCategory: MaterialCategory;
  color: LocalizedText;
  weavingTechnique: LocalizedText;
  origin: LocalizedText;
  priceUsd: number;
  availability: AvailabilityStatus;
  stockQuantity: number;
  featured: boolean;
  isDemo: true;
  createdAt: string;
}

// Database table: profiles
export interface Profile {
  id: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  email: string;
  country: string;
  city: string;
  address: string;
  role: 'customer' | 'admin';
  updatedAt: string;
}

// Client-side cart item (persisted via cartService)
export interface CartItem {
  productId: string;
  quantity: number;
  addedAt: string;
}

// Database table: order_items
export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  sku: string;
  productName: LocalizedText;
  productSlug: string;
  imageUrl: string;
  dimensionsLabel: string;
  unitPriceUsd: number;
  quantity: number;
  lineTotalUsd: number;
}

// Database table: orders
export interface Order {
  id: string;
  referenceNumber: string;
  customerId: string | null;
  customerFirstName: string;
  customerLastName: string;
  phoneNumber: string;
  email: string;
  country: string;
  city: string;
  deliveryAddress: string;
  additionalNotes: string;
  items: OrderItem[];
  subtotalUsd: number;
  shippingNote: LocalizedText;
  totalUsd: number;
  status: OrderStatus;
  isDemo: true;
  locale: Locale;
  createdAt: string;
  updatedAt: string;
}

// Database table: wishlist_items
export interface WishlistItem {
  id: string;
  productId: string;
  userId: string | null;
  createdAt: string;
}

// Database table: inquiries (maps to live Firestore collection quoteRequests)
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
  dimensionCategory?: DimensionCategory | 'all';
  materialCategory?: MaterialCategory | 'all';
  priceRange?: 'all' | 'under_3000' | '3000_7000' | 'over_7000';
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
  | { page: 'track'; ref?: string }
  | { page: 'account' }
  | { page: 'wishlist' }
  | { page: 'about' }
  | { page: 'quote' }
  | { page: 'admin' };
