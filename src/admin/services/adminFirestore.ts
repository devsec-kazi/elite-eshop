import {
  collection,
  doc,
  DocumentSnapshot,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import {
  ActivityLog,
  AdminOrder,
  AdminRole,
  CategoryRecord,
} from '../../types/store';
import {
  IMG_BACHELOR,
  IMG_CERTIFICATE,
  IMG_MASTERS,
  IMG_STOLES,
  SEED_BANNERS,
  SEED_COUPONS,
  SEED_PRODUCTS,
  SEED_SETTINGS,
  SEED_UNIVERSITIES,
} from '../../data/seedCatalog';

export const SEED_CATEGORIES: Omit<CategoryRecord, 'updatedAt'>[] = [
  {
    id: 'complete_set',
    nameEn: 'Complete Sets',
    nameBn: 'সম্পূর্ণ সেট',
    imageUrl: IMG_BACHELOR,
    displayOrder: 1,
    active: true,
  },
  {
    id: 'gown',
    nameEn: 'Convocation Gowns',
    nameBn: 'সমাবর্তন গাউন',
    imageUrl: IMG_MASTERS,
    displayOrder: 2,
    active: true,
  },
  {
    id: 'hood_stole',
    nameEn: 'Hoods & Stoles',
    nameBn: 'হুড ও স্টোল',
    imageUrl: IMG_STOLES,
    displayOrder: 3,
    active: true,
  },
  {
    id: 'accessory',
    nameEn: 'Caps & Accessories',
    nameBn: 'ক্যাপ ও অ্যাক্সেসরিজ',
    imageUrl: IMG_CERTIFICATE,
    displayOrder: 4,
    active: true,
  },
];

export async function logActivity(params: {
  actorUid: string;
  actorEmail: string;
  actorRole: AdminRole;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
}): Promise<void> {
  try {
    const id = `ACT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const payload: ActivityLog = {
      id,
      actorUid: params.actorUid,
      actorEmail: params.actorEmail.slice(0, 160),
      actorRole: params.actorRole,
      action: params.action.slice(0, 80),
      targetType: params.targetType.slice(0, 60),
      targetId: params.targetId.slice(0, 128),
      summary: params.summary.slice(0, 300),
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'activityLogs', id), payload);
  } catch {
    // Non-blocking audit log write
  }
}

export async function fetchPaginatedCollection<T>(
  collectionName: string,
  orderField: string,
  direction: 'asc' | 'desc' = 'desc',
  pageSize = 25,
  cursorDoc?: DocumentSnapshot | null
): Promise<{ items: T[]; lastDoc: DocumentSnapshot | null; hasMore: boolean }> {
  const colRef = collection(db, collectionName);
  const constraints = cursorDoc
    ? [orderBy(orderField, direction), startAfter(cursorDoc), limit(pageSize + 1)]
    : [orderBy(orderField, direction), limit(pageSize + 1)];
  const snap = await getDocs(query(colRef, ...constraints));
  const hasMore = snap.docs.length > pageSize;
  const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
  return {
    items: pageDocs.map((d) => d.data() as T),
    lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
    hasMore,
  };
}

export function checkRentalDateOverlap(
  existingOrders: AdminOrder[],
  productId: string,
  totalStock: number,
  requestedQty: number,
  startDateStr: string,
  endDateStr: string,
  ignoreOrderId?: string
): { conflict: boolean; availableStock: number } {
  if (!startDateStr || !endDateStr) {
    return { conflict: false, availableStock: totalStock };
  }
  const reqStart = new Date(startDateStr).getTime();
  const reqEnd = new Date(endDateStr).getTime();
  if (Number.isNaN(reqStart) || Number.isNaN(reqEnd)) {
    return { conflict: false, availableStock: totalStock };
  }

  let reservedQty = 0;
  for (const ord of existingOrders) {
    if (ord.orderId === ignoreOrderId) continue;
    if (!ord.hasRental || ord.status === 'returned' || ord.status === 'cancelled') continue;
    const ordStartStr = ord.rentalEventDate || '';
    const ordEndStr = ord.rentalReturnDue || ordStartStr;
    if (!ordStartStr) continue;
    const oStart = new Date(ordStartStr).getTime();
    const oEnd = new Date(ordEndStr).getTime();
    if (Number.isNaN(oStart) || Number.isNaN(oEnd)) continue;

    if (oStart <= reqEnd && reqStart <= oEnd) {
      for (const line of ord.items) {
        if (line.productId === productId && line.mode === 'rent') {
          reservedQty += line.quantity;
        }
      }
    }
  }

  const availableStock = Math.max(0, totalStock - reservedQty);
  return {
    conflict: requestedQty > availableStock,
    availableStock,
  };
}

export async function loadSampleDataToFirestore(actor: {
  uid: string;
  email: string;
  role: AdminRole;
}): Promise<void> {
  const existingSnap = await getDocs(query(collection(db, 'products'), limit(100)));
  const existingCreated = new Map<string, unknown>();
  existingSnap.docs.forEach((d) => existingCreated.set(d.id, d.data().createdAt));

  const batch = writeBatch(db);

  // 8 products
  for (const p of SEED_PRODUCTS.slice(0, 8)) {
    const cleanDoc: Record<string, unknown> = {
      id: p.id,
      slug: p.slug,
      nameEn: p.nameEn,
      nameBn: p.nameBn,
      category: p.category,
      degreeLevel: p.degreeLevel,
      universityIds: p.universityIds,
      colors: p.colors,
      sizes: p.sizes,
      buyPrice: p.buyPrice,
      costPrice: Math.round(p.buyPrice * 0.58),
      rentPrice: p.rentPrice,
      rentDeposit: p.rentDeposit,
      rentDays: p.rentDays,
      rentDurationOptions: [3, 4, 7],
      stock: p.stock,
      lowStockThreshold: p.lowStockThreshold,
      images: p.images,
      active: true,
      featured: p.featured,
      isNewArrival: Boolean(p.isNewArrival),
      isBestSeller: Boolean(p.isBestSeller),
      allowBuy: p.allowBuy,
      allowRent: p.allowRent,
      customizable: p.customizable,
      descriptionEn: p.descriptionEn,
      descriptionBn: p.descriptionBn,
      fabricEn: p.fabricEn,
      fabricBn: p.fabricBn,
      createdAt: existingCreated.get(p.id) ?? serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof p.compareAtPrice === 'number' && p.compareAtPrice > 0) {
      cleanDoc.compareAtPrice = p.compareAtPrice;
    }
    batch.set(doc(db, 'products', p.id), cleanDoc);
  }

  // 4 categories
  for (const cat of SEED_CATEGORIES) {
    batch.set(doc(db, 'categories', cat.id), {
      ...cat,
      updatedAt: serverTimestamp(),
    });
  }

  // Universities
  SEED_UNIVERSITIES.forEach((u, idx) => {
    batch.set(doc(db, 'universities', u.id), {
      ...u,
      displayOrder: idx + 1,
      active: true,
    });
  });

  // 3 banners
  for (const b of SEED_BANNERS.slice(0, 3)) {
    batch.set(doc(db, 'banners', b.id), {
      ...b,
      updatedAt: serverTimestamp(),
    });
  }

  // Coupons
  for (const c of SEED_COUPONS) {
    batch.set(doc(db, 'coupons', c.code), {
      ...c,
      usedCount: 0,
      updatedAt: serverTimestamp(),
    });
  }

  // Store settings
  batch.set(doc(db, 'settings', 'store'), {
    ...SEED_SETTINGS,
    shopName: 'Elite Convocation',
    enableCod: true,
    enableBkash: true,
    enableNagad: true,
    enableRocket: true,
    announcementEnabled: true,
    announcementTextEn: 'Convocation 2026 tailoring & rentals open across Bangladesh.',
    announcementTextBn: 'সারা বাংলাদেশে ২০২৬ সমাবর্তনের গাউন ও রেগালিয়া বুকিং চলছে।',
    defaultLanguage: 'en',
    updatedAt: serverTimestamp(),
  });

  // 5 realistic sample orders (2 rentals, 3 buys)
  const today = new Date();
  const isoDay = (offset: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + offset);
    return d.toISOString().slice(0, 10);
  };

  const sampleOrders = [
    {
      orderId: 'EC260101',
      customerName: 'Nusrat Jahan',
      phone: '01711223344',
      division: 'Dhaka',
      district: 'Dhaka',
      address: 'Road 11, Banani, Dhaka',
      subtotal: 2850,
      deliveryFee: 80,
      depositTotal: 0,
      totalAmount: 2930,
      paymentMethod: 'bkash',
      paymentTxnId: 'BK89X21L',
      paymentStatus: 'unverified',
      status: 'pending',
      hasRental: false,
      depositRefundStatus: 'none',
      items: [
        {
          productId: SEED_PRODUCTS[0].id,
          nameEn: SEED_PRODUCTS[0].nameEn,
          mode: 'buy',
          color: 'Black & Crimson',
          size: 'M',
          quantity: 1,
          unitPrice: 2850,
          depositPerUnit: 0,
        },
      ],
    },
    {
      orderId: 'EC260102',
      customerName: 'Tanvir Ahmed',
      phone: '01819445566',
      division: 'Dhaka',
      district: 'Dhaka',
      address: 'BUET Halls, Palashi, Dhaka',
      subtotal: 1300,
      deliveryFee: 80,
      depositTotal: 2000,
      totalAmount: 3380,
      paymentMethod: 'nagad',
      paymentTxnId: 'NG44P09Q',
      paymentStatus: 'verified',
      status: 'confirmed',
      hasRental: true,
      rentalEventDate: isoDay(2),
      rentalReturnDue: isoDay(6),
      depositRefundStatus: 'held',
      items: [
        {
          productId: SEED_PRODUCTS[1].id,
          nameEn: SEED_PRODUCTS[1].nameEn,
          mode: 'rent',
          color: 'Crimson & Charcoal',
          size: 'L',
          quantity: 2,
          unitPrice: 650,
          depositPerUnit: 1000,
        },
      ],
    },
    {
      orderId: 'EC260103',
      customerName: 'Farhana Yasmin',
      phone: '01912778899',
      division: 'Chattogram',
      district: 'Chattogram',
      address: 'Nasirabad Housing Society, Chattogram',
      subtotal: 3650,
      deliveryFee: 150,
      depositTotal: 0,
      totalAmount: 3800,
      paymentMethod: 'cod',
      paymentStatus: 'cod_due',
      status: 'shipped',
      hasRental: false,
      depositRefundStatus: 'none',
      items: [
        {
          productId: SEED_PRODUCTS[2].id,
          nameEn: SEED_PRODUCTS[2].nameEn,
          mode: 'buy',
          color: 'Emerald & Gold',
          size: 'S',
          quantity: 1,
          unitPrice: 3650,
          depositPerUnit: 0,
        },
      ],
    },
    {
      orderId: 'EC260104',
      customerName: 'Mahmudul Hasan',
      phone: '01675001122',
      division: 'Sylhet',
      district: 'Sylhet',
      address: 'Zindabazar, Sylhet',
      subtotal: 950,
      deliveryFee: 150,
      depositTotal: 1500,
      totalAmount: 2600,
      paymentMethod: 'bkash',
      paymentTxnId: 'BK72M81K',
      paymentStatus: 'verified',
      status: 'delivered',
      hasRental: true,
      rentalEventDate: isoDay(-7),
      rentalReturnDue: isoDay(-2), // Overdue demo rental
      depositRefundStatus: 'held',
      items: [
        {
          productId: SEED_PRODUCTS[2].id,
          nameEn: SEED_PRODUCTS[2].nameEn,
          mode: 'rent',
          color: 'Royal Navy & Gold',
          size: 'M',
          quantity: 1,
          unitPrice: 950,
          depositPerUnit: 1500,
        },
      ],
    },
    {
      orderId: 'EC260105',
      customerName: 'Sadia Afrin',
      phone: '01755667788',
      division: 'Rajshahi',
      district: 'Rajshahi',
      address: 'Motihar, Rajshahi',
      subtotal: 5700,
      deliveryFee: 0,
      depositTotal: 0,
      totalAmount: 5700,
      paymentMethod: 'bkash',
      paymentTxnId: 'BK91Z04R',
      paymentStatus: 'verified',
      status: 'delivered',
      hasRental: false,
      depositRefundStatus: 'none',
      items: [
        {
          productId: SEED_PRODUCTS[0].id,
          nameEn: SEED_PRODUCTS[0].nameEn,
          mode: 'buy',
          color: 'Navy & Gold',
          size: 'M',
          quantity: 2,
          unitPrice: 2850,
          depositPerUnit: 0,
        },
      ],
    },
  ];

  for (const o of sampleOrders) {
    batch.set(doc(db, 'orders', o.orderId), {
      ...o,
      source: 'web',
      timeline: [
        {
          status: o.status,
          at: new Date().toISOString(),
          by: actor.email,
          note: 'Sample order',
        },
      ],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const trackingKey = `${o.orderId}_${o.phone}`;
    batch.set(doc(db, 'orderTracking', trackingKey), {
      orderId: o.orderId,
      status: o.status,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      totalAmount: o.totalAmount,
      hasRental: o.hasRental,
      ...(o.rentalReturnDue ? { rentalReturnDue: o.rentalReturnDue } : {}),
      itemsSummary: o.items.map((i) => `${i.nameEn} (${i.size}) x${i.quantity}`).join(', '),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  await batch.commit();
  await logActivity({
    actorUid: actor.uid,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: 'seed_data',
    targetType: 'system',
    targetId: 'sample_dataset',
    summary: 'Loaded sample catalog (8 products, 4 categories, 3 banners, 5 orders)',
  });
}

export async function exportFullBackupData(): Promise<Record<string, unknown>> {
  const names = [
    'products',
    'categories',
    'universities',
    'banners',
    'coupons',
    'orders',
    'bulkQuotes',
    'customers',
    'reviews',
  ];
  const out: Record<string, unknown> = { exportedAt: new Date().toISOString() };
  const snaps = await Promise.all(names.map((n) => getDocs(query(collection(db, n), limit(250)))));
  names.forEach((n, idx) => {
    out[n] = snaps[idx].docs.map((d) => d.data());
  });
  return out;
}
