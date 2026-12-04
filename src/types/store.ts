export type Language = 'en' | 'bn';

export type AdminRole = 'owner' | 'manager' | 'staff';

export interface AdminUser {
  uid: string;
  email: string;
  name: string;
  role: AdminRole;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ProductCategory =
  | 'gown'
  | 'cap'
  | 'hood_stole'
  | 'complete_set'
  | 'custom'
  | 'accessory'
  | string;

export type DegreeLevel = 'bachelor' | 'masters' | 'phd' | 'all';

export interface ProductColor {
  nameEn: string;
  nameBn: string;
  hex: string;
}

export interface ProductVariant {
  id: string;
  size: string;
  colorNameEn: string;
  colorHex: string;
  sku: string;
  stock: number;
}

export interface SizeGuideRow {
  size: string;
  heightRange: string;
  chest: string;
  gownLength: string;
}

export interface Product {
  id: string;
  slug: string;
  nameEn: string;
  nameBn: string;
  category: ProductCategory;
  degreeLevel: DegreeLevel;
  universityIds: string[];
  colors: ProductColor[];
  sizes: string[];
  variants?: ProductVariant[];
  sizeGuide?: SizeGuideRow[];
  buyPrice: number;
  compareAtPrice?: number;
  costPrice?: number;
  rentPrice: number;
  rentDeposit: number;
  rentDays: number;
  rentDurationOptions?: number[];
  stock: number;
  lowStockThreshold: number;
  images: string[];
  active?: boolean;
  featured: boolean;
  isNewArrival?: boolean;
  isBestSeller?: boolean;
  allowBuy: boolean;
  allowRent: boolean;
  customizable: boolean;
  shortDescriptionEn?: string;
  shortDescriptionBn?: string;
  descriptionEn: string;
  descriptionBn: string;
  fabricEn: string;
  fabricBn: string;
  tags?: string[];
  metaTitle?: string;
  metaDescription?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CategoryRecord {
  id: string;
  nameEn: string;
  nameBn: string;
  imageUrl: string;
  displayOrder: number;
  active: boolean;
  updatedAt?: unknown;
}

export interface University {
  id: string;
  shortCode: string;
  nameEn: string;
  nameBn: string;
  primaryHex: string;
  accentHex: string;
  logoUrl?: string;
  cityEn: string;
  cityBn: string;
  displayOrder?: number;
  active?: boolean;
}

export interface Banner {
  id: string;
  titleEn: string;
  titleBn: string;
  subtitleEn?: string;
  subtitleBn?: string;
  imageUrl: string;
  mobileImageUrl?: string;
  linkUrl: string;
  ctaLabelEn?: string;
  ctaLabelBn?: string;
  displayOrder: number;
  couponCode?: string;
  startDate?: string;
  endDate?: string;
  active: boolean;
  updatedAt?: unknown;
}

export interface Coupon {
  code: string;
  discountType: 'percent' | 'fixed';
  value: number;
  minSubtotal?: number;
  expiresAt?: string;
  usageLimit?: number;
  perCustomerLimit?: number;
  usedCount?: number;
  allowedCategories?: string[];
  allowedProductIds?: string[];
  active: boolean;
  descriptionEn?: string;
  descriptionBn?: string;
  updatedAt?: unknown;
}

export interface DistrictFeeOverride {
  district: string;
  fee: number;
}

export interface StoreSettings {
  shopName?: string;
  logoUrl?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  addressEn?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  linkedinUrl?: string;
  dhakaDeliveryFee: number;
  outsideDhakaDeliveryFee: number;
  freeDeliveryThreshold: number;
  districtOverrides?: DistrictFeeOverride[];
  bkashNumber: string;
  nagadNumber: string;
  rocketNumber: string;
  enableCod?: boolean;
  enableBkash?: boolean;
  enableNagad?: boolean;
  enableRocket?: boolean;
  announcementEnabled?: boolean;
  announcementTextEn?: string;
  announcementTextBn?: string;
  openingIntroEnabled?: boolean;
  defaultLanguage?: Language;
  invoiceHeader?: string;
  invoiceFooter?: string;
  invoiceTerms?: string;
  updatedAt?: unknown;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'returned'
  | 'cancelled';

export type PaymentMethod = 'cod' | 'bkash' | 'nagad' | 'rocket';
export type PaymentStatus = 'unverified' | 'verified' | 'cod_due' | 'failed';

export interface OrderTimelineEntry {
  status: string;
  at: string;
  by: string;
  note?: string;
}

export interface OrderItemLine {
  productId: string;
  nameEn: string;
  image?: string;
  mode: 'buy' | 'rent';
  color: string;
  size: string;
  quantity: number;
  unitPrice: number;
  depositPerUnit: number;
}

export interface AdminOrder {
  orderId: string;
  userId?: string | null;
  customerName: string;
  phone: string;
  division: string;
  district: string;
  address: string;
  notes?: string;
  internalNotes?: string;
  items: OrderItemLine[];
  subtotal: number;
  deliveryFee: number;
  depositTotal: number;
  discountAmount?: number;
  couponCode?: string;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentTxnId?: string;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  hasRental: boolean;
  rentalEventDate?: string;
  rentalReturnDue?: string;
  depositRefundStatus?: 'none' | 'held' | 'refunded' | 'forfeited';
  rentalDamaged?: boolean;
  source?: 'web' | 'manual';
  timeline?: OrderTimelineEntry[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  cartKey: string;
  productId: string;
  slug: string;
  nameEn: string;
  nameBn: string;
  image: string;
  mode: 'buy' | 'rent';
  colorNameEn: string;
  colorNameBn: string;
  colorHex: string;
  size: string;
  quantity: number;
  unitPrice: number;
  depositPerUnit: number;
  rentDays: number;
  rentalEventDate?: string;
  customEmbroideryText?: string;
}

export interface OrderTrackingRecord {
  orderId: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  totalAmount: number;
  hasRental: boolean;
  rentalReturnDue?: string;
  itemsSummary: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type BulkQuoteStatus = 'new' | 'reviewed' | 'quoted' | 'won' | 'lost' | 'closed';

export interface BulkQuotePayload {
  id: string;
  institutionName: string;
  contactName: string;
  phone: string;
  email?: string;
  quantity: number;
  orderMode: 'buy' | 'rent' | 'both';
  eventDate?: string;
  requirements?: string;
  notes?: string;
  status: BulkQuoteStatus;
  createdAt?: unknown;
}

export interface CustomerRecord {
  id: string;
  name: string;
  phone: string;
  division?: string;
  district?: string;
  address?: string;
  tags: string[];
  notes?: string;
  ordersCount: number;
  totalSpent: number;
  lastOrderAt?: unknown;
  updatedAt?: unknown;
}

export interface ReviewRecord {
  id: string;
  productId: string;
  productName?: string;
  customerName: string;
  rating: number;
  comment: string;
  reply?: string;
  status: 'pending' | 'approved' | 'hidden';
  createdAt?: unknown;
}

export interface InventoryLog {
  id: string;
  productId: string;
  productName: string;
  delta: number;
  previousStock: number;
  newStock: number;
  reason: string;
  actorEmail: string;
  createdAt?: unknown;
}

export interface ActivityLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: AdminRole;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt?: unknown;
}
