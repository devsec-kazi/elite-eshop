import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, orderBy, query } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { Banner, CartItem, Language, Product, StoreSettings, University } from '../types/store';
import { SEED_BANNERS, SEED_PRODUCTS, SEED_SETTINGS, SEED_UNIVERSITIES } from '../data/seedCatalog';
import { BUSINESS_CONFIG } from '../config/business';

interface FlyItemState {
  id: number;
  image: string;
  fromRect: { left: number; top: number; width: number; height: number };
}

interface StoreContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  products: Product[];
  universities: University[];
  banners: Banner[];
  settings: StoreSettings;
  loadingCatalog: boolean;
  reloadCatalog: () => Promise<void>;
  cart: CartItem[];
  cartCount: number;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  addToCart: (item: CartItem, sourceEl?: HTMLElement | null) => void;
  updateCartQty: (cartKey: string, qty: number) => void;
  removeFromCart: (cartKey: string) => void;
  clearCart: () => void;
  wishlistIds: string[];
  toggleWishlist: (productId: string) => void;
  flyItem: FlyItemState | null;
  cartPulseKey: number;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);
const CART_STORAGE_KEY = 'elite_convocation_cart_v1';
const LANG_STORAGE_KEY = 'elite_convocation_lang_v1';
const WISHLIST_STORAGE_KEY = 'elite_convocation_wishlist_v1';
const NUMERIC_CLOTHING_SIZES = ['40', '42', '44', '46', '48 (Free Size)', '50', '52'];

function normalizeProduct(product: Product): Product {
  const isClothing = ['gown', 'complete_set'].includes(product.category) || (product.sizes || []).some((size) => /^(XS|S|M|L|XL|XXL|XXXL)(\b|\s|\()/i.test(size));
  return { ...product, sizes: isClothing ? NUMERIC_CLOTHING_SIZES : product.sizes, allowBuy: true, allowRent: false, rentPrice: 0, rentDeposit: 0 };
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'bn' ? 'bn' : 'en';
  });
  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS.map(normalizeProduct));
  const [universities, setUniversities] = useState<University[]>(SEED_UNIVERSITIES);
  const [banners, setBanners] = useState<Banner[]>(SEED_BANNERS);
  const [settings, setSettings] = useState<StoreSettings>(SEED_SETTINGS);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      const saved = raw ? JSON.parse(raw) as CartItem[] : [];
      return saved.filter((item) => item.mode !== 'rent').map((item) => ({ ...item, mode: 'buy', depositPerUnit: 0, rentalEventDate: undefined }));
    } catch { return []; }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try { const raw = localStorage.getItem(WISHLIST_STORAGE_KEY); return raw ? JSON.parse(raw) as string[] : []; } catch { return []; }
  });
  const [flyItem, setFlyItem] = useState<FlyItemState | null>(null);
  const [cartPulseKey, setCartPulseKey] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const setLang = (next: Language) => { setLangState(next); localStorage.setItem(LANG_STORAGE_KEY, next); };
  const toggleLang = () => setLang(lang === 'en' ? 'bn' : 'en');
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { try { localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart)); } catch { /* Ignore quota errors */ } }, [cart]);
  useEffect(() => { try { localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds)); } catch { /* Ignore quota errors */ } }, [wishlistIds]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage((prev) => prev === msg ? null : prev), 3200);
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        if (currentUser.email === BUSINESS_CONFIG.adminEmail && currentUser.emailVerified) setIsAdmin(true);
        else { try { const adminSnap = await getDoc(doc(db, 'admins', currentUser.uid)); setIsAdmin(adminSnap.exists()); } catch { setIsAdmin(false); } }
      } else setIsAdmin(false);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const loadCatalog = async () => {
    try {
      const [prodSnap, uniSnap, bannerSnap, settingsSnap] = await Promise.all([
        getDocs(query(collection(db, 'products'), orderBy('nameEn', 'asc'))), getDocs(collection(db, 'universities')),
        getDocs(collection(db, 'banners')), getDoc(doc(db, 'settings', 'store')),
      ]);
      if (!prodSnap.empty) setProducts(prodSnap.docs.map((entry) => normalizeProduct(entry.data() as Product)).filter((product) => product.active !== false));
      if (!uniSnap.empty) {
        const allUniversities = uniSnap.docs.map((entry) => entry.data() as University);
        allUniversities.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
        setUniversities(allUniversities.filter((university) => university.active !== false));
      }
      if (!bannerSnap.empty) {
        const today = new Date().toISOString().slice(0, 10);
        const loaded = bannerSnap.docs.map((entry) => entry.data() as Banner).filter((banner) => banner.active && (!banner.startDate || banner.startDate <= today) && (!banner.endDate || banner.endDate >= today));
        loaded.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
        setBanners(loaded);
      }
      if (settingsSnap.exists()) setSettings((prev) => ({ ...prev, ...(settingsSnap.data() as StoreSettings) }));
    } catch (error) {
      try { handleFirestoreError(error, OperationType.LIST, 'products'); } catch { /* Preserve seeded fallback catalog */ }
    } finally { setLoadingCatalog(false); }
  };
  useEffect(() => { void loadCatalog(); }, []);

  const addToCart = (item: CartItem, sourceEl?: HTMLElement | null) => {
    const product = products.find((entry) => entry.id === item.productId);
    const safeItem: CartItem = { ...item, mode: 'buy', unitPrice: product?.buyPrice ?? item.unitPrice, depositPerUnit: 0, rentalEventDate: undefined, cartKey: `${item.productId}_buy_${item.colorNameEn}_${item.size}_${item.customEmbroideryText || ''}` };
    if (sourceEl) {
      const rect = sourceEl.getBoundingClientRect(); const flyId = Date.now();
      setFlyItem({ id: flyId, image: safeItem.image, fromRect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height } });
      window.setTimeout(() => { setFlyItem((current) => current?.id === flyId ? null : current); setCartPulseKey((key) => key + 1); }, 360);
    } else setCartPulseKey((key) => key + 1);
    setCart((prev) => {
      const index = prev.findIndex((entry) => entry.cartKey === safeItem.cartKey);
      if (index >= 0) { const updated = [...prev]; updated[index] = { ...updated[index], quantity: updated[index].quantity + safeItem.quantity }; return updated; }
      return [...prev, safeItem];
    });
  };
  const removeFromCart = (cartKey: string) => setCart((prev) => prev.filter((item) => item.cartKey !== cartKey));
  const updateCartQty = (cartKey: string, qty: number) => qty <= 0 ? removeFromCart(cartKey) : setCart((prev) => prev.map((item) => item.cartKey === cartKey ? { ...item, quantity: qty } : item));
  const clearCart = () => setCart([]);
  const toggleWishlist = (productId: string) => setWishlistIds((prev) => prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]);
  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);

  const value: StoreContextValue = { lang, setLang, toggleLang, products, universities, banners, settings, loadingCatalog, reloadCatalog: loadCatalog, cart, cartCount, cartOpen, setCartOpen, addToCart, updateCartQty, removeFromCart, clearCart, wishlistIds, toggleWishlist, flyItem, cartPulseKey, toastMessage, showToast, user, authReady, isAdmin };
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
