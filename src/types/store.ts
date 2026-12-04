export type Language = 'en' | 'bn';

export type ProductCategory =
  | 'gown'
  | 'cap'
  | 'hood_stole'
  | 'complete_set'
  | 'custom'
  | 'accessory';

export type DegreeLevel = 'bachelor' | 'masters' | 'phd' | 'all';

export interface ProductColor {
  nameEn: string;
  nameBn: string;
  hex: string;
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
  buyPrice: number;
  compareAtPrice?: number;
  rentPrice: number;
  rentDeposit: number;
  rentDays: number;
  stock: number;
  lowStockThreshold: number;
  images: string[];
  featured: boolean;
  isNewArrival?: boolean;
  isBestSeller?: boolean;
  allowBuy: boolean;
  allowRent: boolean;
  customizable: boolean;
  descriptionEn: string;
  descriptionBn: string;
  fabricEn: string;
  fabricBn: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface University {
  id: string;
  shortCode: string;
  nameEn: string;
  nameBn: string;
  primaryHex: string;
  accentHex: string;
  cityEn: string;
  cityBn: string;
}

export interface Banner {
  id: string;
  titleEn: string;
  titleBn: string;
  subtitleEn?: string;
  subtitleBn?: string;
  imageUrl: string;
  linkUrl: string;
  ctaLabelEn?: string;
  ctaLabelBn?: string;
  displayOrder: number;
  couponCode?: string;
  active: boolean;
  updatedAt?: unknown;
}

export interface Coupon {
  code: string;
  discountType: 'percent' | 'fixed';
  value: number;
  minSubtotal?: number;
  active: boolean;
  descriptionEn?: string;
  descriptionBn?: string;
}

export interface StoreSettings {
  dhakaDeliveryFee: number;
  outsideDhakaDeliveryFee: number;
  freeDeliveryThreshold: number;
  bkashNumber: string;
  nagadNumber: string;
  rocketNumber: string;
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
  status: 'new' | 'reviewed' | 'quoted' | 'closed';
  createdAt?: unknown;
}
