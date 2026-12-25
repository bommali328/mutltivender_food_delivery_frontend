import React, { useState, useEffect, useRef } from 'react';
import {
  ShoppingBag,
  Clock,
  User,
  ArrowLeft,
  MapPin,
  ChevronRight,
  Download,
  Plus,
  Minus,
  CheckCircle2,
  Search,
  Menu,
  Wallet,
  Heart,
  MessageCircle,
  Moon,
  Sun,
  Gift,
  Users,
  Bell,
  XCircle,
  Navigation,
  CreditCard,
  QrCode,
  Banknote,
  LocateFixed,
  Maximize2,
  Minimize2,
  Map as MapIcon,
} from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import L from 'leaflet';
import { MapContainer, TileLayer, Marker, Polyline, Popup, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { jsPDF } from 'jspdf';


import heroImg from './assets/hero.png';
import logoImg from './assets/logo.png';

import dish1 from './assets/dish1.jpg';
import dish2 from './assets/dish2.jpg';
import dish3 from './assets/dish3.jpg';
import dish4 from './assets/dish4.jpg';
import dish5 from './assets/dish5.jpg';
import dish6 from './assets/dish6.jpg';
import dish7 from './assets/dish7.jpg';
import dish8 from './assets/dish8.jpg';
import dish9 from './assets/dish9.jpg';
import dish10 from './assets/dish10.jpg';
import dish11 from './assets/dish11.jpg';
import dish12 from './assets/dish12.jpg';
import item9Img from './assets/item9.jpg';


import grocery1 from './assets/grocery1.jpg';
import grocery2 from './assets/grocery2.jpg';
import grocery3 from './assets/grocery3.jpg';
import grocery4 from './assets/grocery4.jpg';
import grocery5 from './assets/grocery5.jpg';

import sweet1 from './assets/sweet1.jpg';
import sweet2 from './assets/sweet2.jpg';
import sweet3 from './assets/sweet3.jpg';
import sweet4 from './assets/sweet4.jpg';
import sweet5 from './assets/sweet5.jpg';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://api.foodiee.shop';
const RAZORPAY_KEY_ID = import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_TTbofIebO8RB99';

const SESSION_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

const readCustomerSession = () => {
  try {
    const raw = localStorage.getItem('foodiee_web_session');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.loggedIn && Number(parsed?.expiresAt) > Date.now()) {
        return parsed;
      }
    }
    if (localStorage.getItem('foodiee_web_logged_in') === 'true') {
      const mobile = String(
        JSON.parse(localStorage.getItem('foodiee_web_active_address') || '{}')?.mobile || ''
      )
        .replace(/\D/g, '')
        .slice(-10);
      const migrated = { loggedIn: true, mobile, expiresAt: Date.now() + SESSION_TTL_MS };
      localStorage.setItem('foodiee_web_session', JSON.stringify(migrated));
      return migrated;
    }
  } catch {}
  localStorage.removeItem('foodiee_web_session');
  localStorage.removeItem('foodiee_web_logged_in');
  return null;
};

const loadRazorpayCheckoutScript = () =>
  new Promise((resolve, reject) => {
    if (typeof window !== 'undefined' && window.Razorpay) {
      resolve(window.Razorpay);
      return;
    }
    const existing = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      if (existing.dataset.loaded === 'true' && window.Razorpay) {
        resolve(window.Razorpay);
        return;
      }
      const onLoad = () => {
        existing.dataset.loaded = 'true';
        resolve(window.Razorpay);
      };
      const onError = () => reject(new Error('Failed to load Razorpay SDK'));
      existing.addEventListener('load', onLoad, { once: true });
      existing.addEventListener('error', onError, { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => {
      script.dataset.loaded = 'true';
      resolve(window.Razorpay);
    };
    script.onerror = () => reject(new Error('Failed to load Razorpay SDK'));
    document.body.appendChild(script);
  });


const verifyRazorpaySignatureOnBackend = async (paymentResponse, extraData = {}) => {
  const res = await fetch(`${API_BASE_URL}/api/payments/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      razorpay_order_id: paymentResponse.razorpay_order_id,
      razorpay_payment_id: paymentResponse.razorpay_payment_id,
      razorpay_signature: paymentResponse.razorpay_signature,
      ...extraData,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.verified) {
    throw new Error(data.error || 'Payment verification failed');
  }
  return data;
};


const assetModules = import.meta.glob('./assets/*', {
  eager: true,
  import: 'default',
});

const getAssetImg = (baseName) => {
  const target = String(baseName || '').toLowerCase();
  const matchedKey = Object.keys(assetModules).find((path) => {
    const fileOnly = path.split('/').pop() || '';
    const withoutExt = fileOnly.replace(/\.[^/.]+$/, '').toLowerCase();
    return withoutExt === target;
  });
  return matchedKey ? assetModules[matchedKey] : '';
};

const FALLBACK_FOOD_IMG =
  getAssetImg('dish1') ||
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=400&q=70';
const FALLBACK_SHOP_IMG =
  getAssetImg('dish3') ||
  'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=500&q=70';

const resolveMediaUrl = (rawUrl, fallback = FALLBACK_FOOD_IMG) => {
  const val = String(rawUrl || '').trim();
  if (!val) return fallback;
  if (val.startsWith('http://') || val.startsWith('https://') || val.startsWith('data:image')) {
    return val;
  }
  const cleanPath = val.startsWith('/') ? val.slice(1) : val;
  return `${API_BASE_URL}/${cleanPath}`;
};

const formatCleanShopAddress = (rawAddr, fallback = 'Ichapuram, Srikakulam, Andhra Pradesh') => {
  const text = String(rawAddr || '').trim();
  if (!text) return fallback;
  const cleaned = text
    .replace(/gps\s*location\s*\([^)]*\)/gi, '')
    .replace(/gps\s*location[^,\n]*/gi, '')
    .replace(/\(?\s*-?\d{1,3}\.\d+\s*,\s*-?\d{1,3}\.\d+\s*\)?/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,•-]+|[\s,•-]+$/g, '')
    .trim();
  return cleaned || fallback;
};

const isShopOpenNow = (shop) => {
  const val = shop?.shopOpen ?? shop?.isOpen ?? shop?.shop_open ?? shop?.open ?? true;
  if (typeof val === 'boolean') return val;
  const normalized = String(val).trim().toUpperCase();
  return !['FALSE', 'CLOSED', 'CLOSE', '0', 'INACTIVE'].includes(normalized);
};

const isMenuItemOpenNow = (item) => {
  const val =
    item?.available ??
    item?.isAvailable ??
    item?.itemOpen ??
    item?.isOpen ??
    item?.open ??
    true;
  if (typeof val === 'boolean') return val;
  const normalized = String(val).trim().toUpperCase();
  return !['FALSE', 'CLOSED', 'CLOSE', 'UNAVAILABLE', 'OUT_OF_STOCK', '0'].includes(normalized);
};

const STORE_SLIDE_SETS = {
  FOOD: [dish1, dish2, dish3, dish4, dish5, dish6, dish7, dish8, dish9, dish10, dish11, dish12],
  GROCERY: [grocery1, grocery2, grocery3, grocery4, grocery5],
  SWEETS: [sweet1, sweet2, sweet3, sweet4, sweet5],
  MEDICINE: [heroImg, grocery2, grocery5],
  PUJA: [sweet1, sweet3, sweet5, heroImg],
};
const getMenuItemVariants = (item, shopCategory = '') => {
  const catText = `${shopCategory || ''} ${item?.category || ''} ${item?.shopCategory || ''}`.toUpperCase();

  // Food, Medicine, Puja Samagri లో weight/gram variants చూపించకూడదు
  const isBlockedForWeights =
    catText.includes('FOOD') ||
    catText.includes('RESTAURANT') ||
    catText.includes('TIFFIN') ||
    catText.includes('MEDICINE') ||
    catText.includes('PHARMACY') ||
    catText.includes('MEDICAL') ||
    catText.includes('PUJA') ||
    catText.includes('POOJA');

  if (isBlockedForWeights) {
    return [];
  }

  const toPosNum = (v) => {
    if (v === null || v === undefined || v === '') return 0;
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : 0;
  };

  const basePrice = toPosNum(item?.price);
  const p1Kg = toPosNum(item?.price1Kg ?? item?.price_1kg ?? item?.price1kg);
  const p500 = toPosNum(
    item?.price500g ??
      item?.price_500g ??
      item?.price500G ??
      item?.halfKgPrice ??
      item?.half_kg_price
  );
  const p250 = toPosNum(item?.price250g ?? item?.price_250g ?? item?.price250G);
  const p100 = toPosNum(item?.price100g ?? item?.price_100g ?? item?.price100G);
  const pHalf = toPosNum(item?.halfPlatePrice ?? item?.half_plate_price);

  const weightVariants = [];
  if (p1Kg > 0) weightVariants.push({ key: '1KG', label: '1 kg', price: p1Kg });
  if (p500 > 0) weightVariants.push({ key: '500G', label: '1/2 kg (500g)', price: p500 });
  if (p250 > 0) weightVariants.push({ key: '250G', label: '1/4 kg (250g)', price: p250 });
  if (p100 > 0) weightVariants.push({ key: '100G', label: '100g', price: p100 });

  if (weightVariants.length > 0) {
    return weightVariants;
  }

  if (pHalf > 0 && basePrice > 0) {
    return [
      { key: 'FULL', label: 'Full Plate', price: basePrice },
      { key: 'HALF', label: 'Half Plate', price: pHalf },
    ];
  }

  if (Array.isArray(item?.variants) && item.variants.length > 0) {
    return item.variants
      .map((v, i) => ({
        key: String(v?.key || v?.label || `V_${i}`),
        label: String(v?.label || v?.name || v?.key || 'Variant'),
        price: toPosNum(v?.price),
      }))
      .filter((v) => v.price > 0);
  }

  return [];
};

const getAllowedCartGroup = (rawCategory = '') => {
  const c = String(rawCategory || '').toUpperCase();
  const isAllowedCombo =
    c.includes('FRUIT') ||
    c.includes('BANANA') ||
    c.includes('APPLE') ||
    c.includes('ORANGE') ||
    c.includes('VEG') ||
    c.includes('PUJA') ||
    c.includes('POOJA');

  return isAllowedCombo ? 'FRUITS_VEG_PUJA' : `SINGLE_${c || 'DEFAULT'}`;
};

const canAddItemToCart = (cartItems, incomingShop, incomingItem, selectedCategory) => {
  if (!Array.isArray(cartItems) || cartItems.length === 0) return true;

  const incomingShopId = String(incomingShop?.id ?? incomingItem?.shopId ?? '');
  const existingShopId = String(cartItems[0]?.shopId ?? '');

  if (incomingShopId && existingShopId && incomingShopId === existingShopId) {
    return true;
  }

  const incomingCategory =
    incomingItem?.category ||
    incomingShop?.category ||
    incomingShop?.shopCategory ||
    selectedCategory ||
    '';
  const existingCategory = cartItems[0]?.category || '';

  const incomingGroup = getAllowedCartGroup(incomingCategory);
  const existingGroup = getAllowedCartGroup(existingCategory);

  return incomingGroup === 'FRUITS_VEG_PUJA' && existingGroup === 'FRUITS_VEG_PUJA';
};

const calculateDistanceKm = (lat1, lon1, lat2, lon2) => {
  if (!lat1 || !lon1 || !lat2 || !lon2) return 2.0;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c * 1.25).toFixed(1));
};

function MapBoundsUpdater({ shopLat, shopLng, customerLat, customerLng }) {
  const map = useMap();
  useEffect(() => {
    if (shopLat && shopLng && customerLat && customerLng) {
      const bounds = L.latLngBounds([shopLat, shopLng], [customerLat, customerLng]);
      map.fitBounds(bounds, { padding: [40, 40] });
    }
  }, [shopLat, shopLng, customerLat, customerLng, map]);
  return null;
}

function AddressPickerMapEvents({ onPickLatLng }) {
  useMapEvents({
    click(e) {
      onPickLatLng(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function RecenterMapView({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    if (lat && lng) {
      map.setView([Number(lat), Number(lng)], map.getZoom() || 16, { animate: true });
    }
  }, [lat, lng, map]);
  return null;
}
const getCleanPinIcon = () =>
  L.divIcon({
    className: 'foodiee-pin-marker',
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
        <div style="background:#fc8019;color:#0f172a;width:34px;height:34px;border-radius:9999px;border:3px solid #ffffff;box-shadow:0 6px 16px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:900;">
          📍
        </div>
        <div style="width:8px;height:8px;background:#fc8019;border-radius:9999px;margin-top:2px;border:2px solid #fff;"></div>
      </div>
    `,
    iconSize: [34, 44],
    iconAnchor: [17, 42],
  });
function ShopCardAutoMedia({ shop, fallbackCategory = '' }) {
  const combined = `${shop?.category || ''} ${shop?.shopCategory || ''} ${fallbackCategory || ''}`.toUpperCase();
  let extraSlides = STORE_SLIDE_SETS.FOOD;

  if (combined.includes('MEDICINE') || combined.includes('PHARMACY')) {
    extraSlides = STORE_SLIDE_SETS.MEDICINE;
  } else if (combined.includes('PUJA') || combined.includes('POOJA')) {
    extraSlides = STORE_SLIDE_SETS.PUJA;
  } else if (
    combined.includes('GROCERY') ||
    combined.includes('VEG') ||
    combined.includes('DAIRY') ||
    combined.includes('FRUIT')
  ) {
    extraSlides = STORE_SLIDE_SETS.GROCERY;
  } else if (combined.includes('SWEET') || combined.includes('SNACK')) {
    extraSlides = STORE_SLIDE_SETS.SWEETS;
  }

  const primaryImg = shop?.imageUrl ? resolveMediaUrl(shop.imageUrl, '') : '';

  const slides = React.useMemo(() => {
    const unique = Array.from(new Set([primaryImg, ...extraSlides].filter(Boolean)));
    const seedStr = String(shop?.id || shop?.shopName || shop?.name || '');
    let hash = 0;
    for (let i = 0; i < seedStr.length; i++) {
      hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
    }

    // Rotate starting image uniquely per shop
    const startOffset = unique.length > 0 ? hash % unique.length : 0;
    const rotated = [...unique.slice(startOffset), ...unique.slice(0, startOffset)];

    // Keep shop's own uploaded image first if it exists, otherwise fully shuffled
    return rotated;
  }, [shop?.id, shop?.shopName, shop?.name, primaryImg, extraSlides]);

  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    if (slides.length <= 1) return;
    // Slightly stagger interval per card so all cards don't flip at the exact same second
    const randomDelay = 2000 + Math.floor(Math.random() * 1200);
    const timer = setInterval(() => {
      setSlideIdx((prev) => {
        if (slides.length <= 1) return 0;
        let next = Math.floor(Math.random() * slides.length);
        if (next === prev) next = (prev + 1) % slides.length;
        return next;
      });
    }, randomDelay);

    return () => clearInterval(timer);
  }, [slides.length]);

  const currentSrc = slides[slideIdx] || FALLBACK_SHOP_IMG;

  return (
    <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden shrink-0 border border-slate-700 bg-slate-800">
      <img
        src={currentSrc}
        alt={shop?.shopName || shop?.name || 'Store'}
        loading="lazy"
        onError={(e) => {
          if (e.currentTarget.src !== FALLBACK_SHOP_IMG) {
            e.currentTarget.src = FALLBACK_SHOP_IMG;
          }
        }}
        className="w-full h-full object-cover transition-all duration-500"
      />
    </div>
  );
}

function SafeProfileMap({ centerLat, centerLng, satelliteView, onPickLatLng, pinIcon }) {
  const [mapReady, setMapReady] = React.useState(false);

  React.useEffect(() => {
    setMapReady(true);
  }, []);

  if (!mapReady || typeof window === 'undefined') {
    return (
      <div className="w-full h-full flex items-center justify-center bg-slate-900 text-amber-400 text-xs font-bold">
        Loading Map...
      </div>
    );
  }

  try {
    return (
      <MapContainer
        center={[Number(centerLat) || 19.105061, Number(centerLng) || 84.6902551]}
        zoom={16}
        className="w-full h-full z-10"
      >
        <TileLayer
          key={satelliteView ? 'sat' : 'street'}
          url={
            satelliteView
              ? 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png'
              : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
          }
          attribution="&copy; OpenStreetMap contributors &copy; CARTO"
        />
        <RecenterMapView
          lat={Number(centerLat) || 19.105061}
          lng={Number(centerLng) || 84.6902551}
        />
        <AddressPickerMapEvents onPickLatLng={onPickLatLng} />
        <Marker
          icon={pinIcon}
          position={[Number(centerLat) || 19.105061, Number(centerLng) || 84.6902551]}
        />
      </MapContainer>
    );
  } catch (err) {
    console.error('Profile map render error:', err);
    return (
      <div className="w-full h-full flex items-center justify-center bg-slate-900 text-slate-300 text-xs p-4 text-center">
        Map unavailable right now. Use GPS or enter Latitude/Longitude below.
      </div>
    );
  }
}

function LeafletMapBox({ lat, lng, satellite, onPick }) {
  const containerRef = React.useRef(null);
  const mapInstanceRef = React.useRef(null);
  const markerInstanceRef = React.useRef(null);
  const layerInstanceRef = React.useRef(null);

  const safeLat = Number(lat) || 19.105061;
  const safeLng = Number(lng) || 84.6902551;

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof window === 'undefined') return;

    if (!mapInstanceRef.current) {
      const map = L.map(el, { center: [safeLat, safeLng], zoom: 16 });
      const marker = L.marker([safeLat, safeLng], { icon: getCleanPinIcon() }).addTo(map);
      map.on('click', (e) => {
        if (typeof onPick === 'function') {
          onPick(e.latlng.lat, e.latlng.lng);
        }
      });
      mapInstanceRef.current = map;
      markerInstanceRef.current = marker;
    }

    const map = mapInstanceRef.current;
    if (layerInstanceRef.current) {
      map.removeLayer(layerInstanceRef.current);
    }
    const tileUrl = satellite
      ? 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png'
      : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    layerInstanceRef.current = L.tileLayer(tileUrl, {
      attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    }).addTo(map);

    map.setView([safeLat, safeLng], map.getZoom() || 16, { animate: true });
    markerInstanceRef.current?.setLatLng([safeLat, safeLng]);
    setTimeout(() => map.invalidateSize(), 120);
  }, [safeLat, safeLng, satellite, onPick]);

  React.useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  return <div ref={containerRef} className="w-full h-full z-10" />;
}


export default function CustomerWeb() {
  const TOP_HERO_SLIDES = [
    {
      id: 'free-delivery',
      badge: '1ST ORDER OFFER • ICHAPURAM',
      title: 'First Order Free Delivery',
      subtitle: 'Order hot food, groceries & daily essentials with ₹0 delivery fee',
      cta: 'Order Now',
      action: () => setSelectedCategory('Food'),
      img: dish1,
    },
    {
      id: 'refer-earn',
      badge: 'REFER & EARN • ₹199+ ORDER',
      title: 'Refer & Earn ₹20 Each',
      subtitle: 'Invite friends & get ₹20 in both wallets on ₹199+ delivered orders',
      cta: 'Refer Now',
      action: () => setActiveTab('refer'),
      img: dish7,
    },
    {
      id: 'scratch-card',
      badge: 'REWARD ON EVERY ORDER',
      title: 'Every Order You Will Get Scratch Card',
      subtitle: 'Scratch & unlock instant wallet cashback rewards after checkout',
      cta: 'View Cards',
      action: () => setActiveTab('offers'),
      img: sweet2,
    },
    {
      id: 'biryani-tiffins',
      badge: 'FRESH & HOT • ICHAPURAM',
      title: 'Dum Biryani, Idly, Dosa & Meals',
      subtitle: 'Delicious local hotel dishes delivered hot to your doorstep',
      cta: 'Explore Food',
      action: () => setSelectedCategory('Food'),
      img: dish6,
    },
    {
      id: 'snacks-sweets',
      badge: 'DAILY ESSENTIALS & SWEETS',
      title: 'Fresh Groceries, Sweets & Daily Needs',
      subtitle: 'Fast doorstep delivery for groceries, dairy, fruits & puja samagri',
      cta: 'Shop Now',
      action: () => setSelectedCategory('Grocery'),
      img: grocery1,
    },
  ];

  const [activeSlideIdx, setActiveSlideIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlideIdx((prev) => (prev + 1) % TOP_HERO_SLIDES.length);
    }, 3200);
    return () => clearInterval(timer);
  }, [TOP_HERO_SLIDES.length]);

  const [darkMode, setDarkMode] = useState(true);
  const [activeTab, setActiveTab] = useState('home');
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedShop, setSelectedShop] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [cart, setCart] = useState([]);
  const [selectedItemVariants, setSelectedItemVariants] = useState({});
  const [expandedWeightItemId, setExpandedWeightItemId] = useState(null);

  const [backendFoodItems, setBackendFoodItems] = useState([]);
  const [allShops, setAllShops] = useState([]);
  const [backendOrders, setBackendOrders] = useState([]);
  const [selectedShopItems, setSelectedShopItems] = useState([]);
  const [visibleShopCount, setVisibleShopCount] = useState(6);
  const [visibleItemCount, setVisibleItemCount] = useState(10);

  const [savedAddresses, setSavedAddresses] = useState(() => {
    try {
      const saved = localStorage.getItem('foodiee_web_addresses');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [address, setAddress] = useState(() => {
    try {
      const saved = localStorage.getItem('foodiee_web_active_address');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      type: 'Home',
      name: 'Guest Customer',
      mobile: '9123456789',
      houseNo: '',
      street: '',
      landmark: '',
      district: 'Ichapuram',
      state: 'Andhra Pradesh',
      pincode: '532484',
      latitude: 19.105061,
      longitude: 84.6902551,
    };
  });

  const [newAddressInput, setNewAddressInput] = useState(() => ({
    type: address.type || 'Home',
    name: address.name || 'Guest Customer',
    mobile: address.mobile || '9123456789',
    houseNo: address.houseNo || '',
    street: address.street || '',
    landmark: address.landmark || '',
    district: address.district || 'Ichapuram',
    state: address.state || 'Andhra Pradesh',
    pincode: address.pincode || '532484',
    latitude: address.latitude || 19.105061,
    longitude: address.longitude || 84.6902551,
  }));

  const [mapSatelliteView, setMapSatelliteView] = useState(true);
const [mapMaximized, setMapMaximized] = useState(false);
const [mapSearchQuery, setMapSearchQuery] = useState('');

const [isEditingAddress, setIsEditingAddress] = useState(false);
const [isAddressMapMaximized, setIsAddressMapMaximized] = useState(false);
const [addressMapStyle, setAddressMapStyle] = useState('street'); // 'street' | 'satellite'
const [mapSearchText, setMapSearchText] = useState('');
const [mapSearchResults, setMapSearchResults] = useState([]);
const [isMapSearching, setIsMapSearching] = useState(false);
const [editableAddress, setEditableAddress] = useState(address);

const addressMapRef = useRef(null);
const addressMarkerRef = useRef(null);
const addressTileLayerRef = useRef(null);


  const hasValidCoordinates = (addrObj) => {
    const lat = Number(addrObj?.latitude);
    const lng = Number(addrObj?.longitude);
    return Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0;
  };

    const handleSaveEditedAddress = (e) => {
    e?.preventDefault?.();

    if (!hasValidCoordinates(editableAddress)) {
      toast.error('❌ ముందుగా "⊕ Current Location" క్లిక్ చేయండి లేదా Search/Map ద్వారా లొకేషన్ ఎంచుకోండి!');
      return;
    }

    const cleanName = String(editableAddress?.name || address?.name || 'Guest Customer').trim() || 'Guest Customer';
    const cleanMob =
      String(editableAddress?.mobile || address?.mobile || '9123456789')
        .replace(/\D/g, '')
        .slice(-10) || '9123456789';
    const cleanHouse = String(editableAddress?.houseNo || '').trim();
    const cleanStreet = String(editableAddress?.street || '').startsWith('Live GPS (')
      ? ''
      : String(editableAddress?.street || '').trim();
    const cleanPin = String(editableAddress?.pincode || address?.pincode || '532484').trim();

    const cleanedAddress = {
      ...editableAddress,
      id: editableAddress?.id || Date.now(),
      name: cleanName,
      mobile: cleanMob,
      houseNo: cleanHouse,
      street: cleanStreet,
      district: String(editableAddress?.district || 'Ichapuram').trim() || 'Ichapuram',
      state: String(editableAddress?.state || 'Andhra Pradesh').trim() || 'Andhra Pradesh',
      pincode: cleanPin,
      latitude: Number(editableAddress?.latitude) || 19.105061,
      longitude: Number(editableAddress?.longitude) || 84.6902551,
      savedAt: new Date().toLocaleString(),
    };

    const dedupedList = [
      cleanedAddress,
      ...(Array.isArray(savedAddresses) ? savedAddresses : []).filter(
        (item) =>
          !(
            String(item?.street || '').trim().toLowerCase() === cleanStreet.toLowerCase() &&
            String(item?.houseNo || '').trim().toLowerCase() === cleanHouse.toLowerCase() &&
            String(item?.pincode || '').trim() === cleanPin
          )
      ),
    ];

    setSavedAddresses(dedupedList);
    setAddress(cleanedAddress);
    setNewAddressInput(cleanedAddress);
    setEditableAddress(cleanedAddress);
    setIsEditingAddress(false);

    try {
      localStorage.setItem('foodiee_web_addresses', JSON.stringify(dedupedList));
      localStorage.setItem('foodiee_web_active_address', JSON.stringify(cleanedAddress));
    } catch {}

    toast.success('✓ Delivery address & GPS updated!');
  };
  const runMapPlaceSearch = async (rawText) => {
    const q = String(rawText || '').trim();
    if (q.length < 3) {
      setMapSearchResults([]);
      return;
    }
    setIsMapSearching(true);
    try {
      const res = await fetch(
        `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=19.1135&lon=84.6856&limit=5`,
        { signal: AbortSignal.timeout(4500) }
      );
      if (!res.ok) {
        setMapSearchResults([]);
        return;
      }
      const data = await res.json();
      const list = (data.features || [])
        .map((f, idx) => {
          const p = f.properties || {};
          const [lng, lat] = f.geometry?.coordinates || [0, 0];
          const title = p.name || p.street || p.locality || q;
          const sub = [p.street, p.locality || p.district, p.city, p.state].filter(Boolean).join(', ');
          return {
            id: `${idx}_${lat}_${lng}`,
            title,
            sub,
            full: sub ? `${title}, ${sub}` : title,
            lat: Number(Number(lat).toFixed(6)),
            lng: Number(Number(lng).toFixed(7)),
          };
        })
        .filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lng) && x.lat !== 0 && x.lng !== 0);

      setMapSearchResults(list);
    } catch {
      setMapSearchResults([]);
    } finally {
      setIsMapSearching(false);
    }
  };

  const safeReverseGeocode = async (lat, lng) => {
    try {
      const r = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
        { signal: AbortSignal.timeout(3000) }
      );
      if (!r.ok) return '';
      const d = await r.json();
      return d?.display_name || '';
    } catch {
      return '';
    }
  };

  useEffect(() => {
    localStorage.setItem('foodiee_web_addresses', JSON.stringify(savedAddresses));
  }, [savedAddresses]);

  useEffect(() => {
    localStorage.setItem('foodiee_web_active_address', JSON.stringify(address));
  }, [address]);

    const [walletBalance, setWalletBalance] = useState(() => {
    const saved =
      localStorage.getItem('foodiee_web_wallet') ??
      localStorage.getItem('foodieewallet');
    return saved !== null ? parseFloat(saved) || 0 : 0;
  });


  const [paymentHistory, setPaymentHistory] = useState(() => {
    try {
      const saved = localStorage.getItem('foodiee_web_wallet_history');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [useWalletBalance, setUseWalletBalance] = useState(false);
  const [upiIdInput, setUpiIdInput] = useState('');
  const [isAddMoneyModalOpen, setIsAddMoneyModalOpen] = useState(false);
  const [addAmountInput, setAddAmountInput] = useState('');
  const [isWalletHistoryOpen, setIsWalletHistoryOpen] = useState(false);

  const [scratchCards, setScratchCards] = useState(() => {
    try {
      const saved = localStorage.getItem('foodiee_web_scratch_cards');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [activeScratchCard, setActiveScratchCard] = useState(null);
  const [scratchProgress, setScratchProgress] = useState(0);
  const [isDrawing, setIsDrawing] = useState(false);
  const canvasRef = useRef(null);

  useEffect(() => {
    localStorage.setItem('foodiee_web_wallet', String(walletBalance));
  }, [walletBalance]);

  useEffect(() => {
    localStorage.setItem('foodiee_web_wallet_history', JSON.stringify(paymentHistory));
  }, [paymentHistory]);

  useEffect(() => {
    localStorage.setItem('foodiee_web_scratch_cards', JSON.stringify(scratchCards));
  }, [scratchCards]);
const [referralHistory, setReferralHistory] = useState(() => {
    try {
      const saved = localStorage.getItem('foodiee_web_referrals');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('foodiee_web_referrals', JSON.stringify(referralHistory));
    } catch {}
  }, [referralHistory]);

  const totalReferralsCount = referralHistory.length;
  const totalReferralAmount = referralHistory.reduce(
    (sum, r) => sum + Number(r?.amount ?? 20),
    0
  );

  const [notifications, setNotifications] = useState([
    {
      id: 1,
      title: '🎁 Refer & Earn ₹20 Each',
      desc: 'Friend orders ₹199+ (Delivered) → ₹20 credited to both wallets.',
      time: 'Today',
      unread: true,
    },
    {
      id: 2,
      title: '🛒 Free Delivery on 1st Order',
      desc: 'Fast delivery in Ichapuram across food, groceries, medicine, dairy, fruits & puja samagri.',
      time: 'Today',
      unread: true,
    },
  ]);
  const [showNotificationModal, setShowNotificationModal] = useState(false);

  const [favorites, setFavorites] = useState([]);
  const [promoCode, setPromoCode] = useState('');
  const [discount, setDiscount] = useState(0);
  const [riderTip, setRiderTip] = useState(0);
  const [splitPeople, setSplitPeople] = useState(1);
  const [isPaymentScreen, setIsPaymentScreen] = useState(false);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [receiptModalOrder, setReceiptModalOrder] = useState(null);
  const [activeTrackingOrder, setActiveTrackingOrder] = useState(null);

  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([
    { sender: 'support', text: 'Hello! How can we help you on Foodiee Web today?' },
  ]);
     const [inputMsg, setInputMsg] = useState('');

   const [isCustomerLoggedIn, setIsCustomerLoggedIn] = useState(() => {
    return Boolean(readCustomerSession()?.loggedIn);
  });
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [authName, setAuthName] = useState('');
  const [authMobile, setAuthMobile] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [isAuthSubmitting, setIsAuthSubmitting] = useState(false);
  const [pendingCheckoutAfterAuth, setPendingCheckoutAfterAuth] = useState(false);

  const saveCustomerToDatabase = async ({ name, mobile, password = '', mode = 'login' }) => {
    const cleanMob = String(mobile || '').replace(/\D/g, '').slice(-10);
    const cleanName = String(name || 'Customer').trim() || 'Customer';

    const primaryUrl = mode === 'register' ? '/api/auth/register' : '/api/customer/profile';
    const primaryMethod = mode === 'register' ? 'POST' : 'PUT';

    const res = await fetch(`${API_BASE_URL}${primaryUrl}`, {
      method: primaryMethod,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: cleanName,
        fullName: cleanName,
        mobile: cleanMob,
        role: 'customer',
        ...(password ? { password } : {}),
      }),
    });

    if (!res.ok) {
      const fallbackRes = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile: cleanMob,
          fullName: cleanName,
          role: 'customer',
          ...(password ? { password } : {}),
        }),
      });
      if (!fallbackRes.ok) {
        throw new Error('Failed to save customer in DB');
      }
    }
  };

  const handleCustomerAuthSubmit = async (e) => {
    e?.preventDefault?.();
    const cleanMob = String(authMobile || '').replace(/\D/g, '').slice(-10);
    const cleanName = String(authName || address?.name || 'Customer').trim();

    if (!/^\d{10}$/.test(cleanMob)) {
      toast.error('Enter a valid 10-digit mobile number');
      return;
    }
    if (authMode === 'register' && !cleanName) {
      toast.error('Please enter your name');
      return;
    }

    setIsAuthSubmitting(true);
    try {
      await saveCustomerToDatabase({
        name: cleanName || 'Customer',
        mobile: cleanMob,
        password: authPassword,
        mode: authMode,
      });

      const updatedAddr = {
        ...address,
        name: cleanName || address?.name || 'Customer',
        mobile: cleanMob,
      };

      setAddress(updatedAddr);
      setNewAddressInput(updatedAddr);
      setEditableAddress(updatedAddr);
      setIsCustomerLoggedIn(true);
      setShowAuthModal(false);
      setAuthPassword('');

      localStorage.setItem(
        'foodiee_web_session',
        JSON.stringify({
          loggedIn: true,
          mobile: cleanMob,
          expiresAt: Date.now() + SESSION_TTL_MS,
        })
      );

      localStorage.setItem('foodiee_web_logged_in', 'true');
      localStorage.setItem('foodiee_web_active_address', JSON.stringify(updatedAddr));

      setBackendOrders([]);
      setPaymentHistory([]);
      localStorage.removeItem('foodiee_web_orders');
      localStorage.removeItem('foodiee_web_wallet_history');
      await syncCustomerOrdersAndWallet(cleanMob);

      if (pendingCheckoutAfterAuth) {
        setPendingCheckoutAfterAuth(false);
        setIsPaymentScreen(true);
      }

      toast.success('Login saved to database & synced!');
    } catch (err) {
      console.error('Auth DB error:', err);
      toast.error('Database login save failed. Check API.');
    } finally {
      setIsAuthSubmitting(false);
    }
  };

  const handleCustomerSignOut = () => {
    setIsCustomerLoggedIn(false);
    setShowAuthModal(false);
    setPendingCheckoutAfterAuth(false);
    setIsPaymentScreen(false);
    setCart([]);
    setBackendOrders([]);
    setPaymentHistory([]);
    setWalletBalance(0);
    localStorage.removeItem('foodiee_web_logged_in');
    localStorage.removeItem('foodiee_web_orders');
    localStorage.removeItem('foodiee_web_wallet');
    localStorage.removeItem('foodieewallet');
    localStorage.removeItem('foodiee_web_wallet_history');
    toast.success('Signed out');
  };

  useEffect(() => {
    if (!isCustomerLoggedIn) return;
    let expiresAt = 0;
    try {
      expiresAt = Number(
        JSON.parse(localStorage.getItem('foodiee_web_session') || '{}')?.expiresAt || 0
      );
    } catch {}
    if (!expiresAt) return;

    const remaining = expiresAt - Date.now();
    if (remaining <= 0) {
      handleCustomerSignOut();
      return;
    }

    const timer = setTimeout(() => {
      toast('Session expired. Please sign in again.');
      handleCustomerSignOut();
    }, remaining);

    return () => clearTimeout(timer);
  }, [isCustomerLoggedIn]);

    const syncCustomerOrdersAndWallet = async (targetMobile = address?.mobile) => {
    const cleanMob = String(targetMobile || '').replace(/\D/g, '').slice(-10);

    if (!/^\d{10}$/.test(cleanMob)) return;

    if (!isCustomerLoggedIn) {
      setBackendOrders([]);
      setPaymentHistory([]);
      setWalletBalance(0);
      return;
    }

    try {
      const savedLocalOrders = JSON.parse(localStorage.getItem('foodiee_web_orders') || '[]');
      if (Array.isArray(savedLocalOrders) && savedLocalOrders.length > 0) {
        setBackendOrders((prev) => (prev.length > 0 ? prev : savedLocalOrders));
      }
    } catch {}

        try {
      const orderRes = await fetch(`${API_BASE_URL}/api/orders/customer/${cleanMob}`, {
        cache: 'no-store',
      });
      if (orderRes.ok) {
        const raw = await orderRes.json();
        const list = Array.isArray(raw) ? raw : raw?.orders || raw?.data || [];
        if (Array.isArray(list)) {
          setBackendOrders(list);
          localStorage.setItem('foodiee_web_orders', JSON.stringify(list));
        }
      }
    } catch (err) {
      console.error('Order history fetch error:', err);
    }

    try {
      const walletRes = await fetch(`${API_BASE_URL}/api/wallet/${cleanMob}`, {
        cache: 'no-store',
      });
      if (walletRes.ok) {
        const wData = await walletRes.json();
        const rawBal =
          typeof wData === 'number' || typeof wData === 'string'
            ? wData
            : wData?.balance ?? wData?.walletBalance ?? wData?.amount;
        const dbBal = Number(rawBal);

        if (Number.isFinite(dbBal) && dbBal >= 0) {
          setWalletBalance(dbBal);
          try {
            localStorage.setItem('foodiee_web_wallet', String(dbBal));
            localStorage.setItem('foodieewallet', String(dbBal));
          } catch {}
        }


        const txList = Array.isArray(wData?.transactions)
          ? wData.transactions
          : Array.isArray(wData?.history)
          ? wData.history
          : null;
               if (txList) {
          const normalizedTx = txList.map((tx, idx) => {
            const rawType = String(
              tx?.type ?? tx?.transactionType ?? tx?.direction ?? ''
            ).toUpperCase();
            const rawAmount =
              tx?.amount ?? tx?.txnAmount ?? tx?.value ?? tx?.credit ?? tx?.debit ?? 0;
            const parsedAmount = Number(rawAmount);
            const isCredit =
              rawType.includes('CREDIT') ||
              rawType.includes('REFUND') ||
              rawType.includes('CASHBACK') ||
              rawType.includes('TOPUP') ||
              (rawType === '' && Number.isFinite(parsedAmount) && parsedAmount > 0);

            const methodLabel =
              tx?.method ??
              tx?.reason ??
              tx?.description ??
              tx?.remark ??
              (isCredit ? 'Wallet Credit' : 'Wallet Debit');

            const rawDate =
              tx?.date ?? tx?.createdAt ?? tx?.timestamp ?? tx?.updatedAt ?? '';
            const parsedDate = rawDate ? new Date(rawDate) : null;
            const formattedDate =
              parsedDate && !Number.isNaN(parsedDate.getTime())
                ? parsedDate.toLocaleString()
                : String(rawDate || 'Recent');

            return {
              id: tx?.id ?? tx?.transactionId ?? tx?.referenceId ?? `tx_${idx}`,
              type: isCredit ? 'CREDIT' : 'DEBIT',
              method: String(methodLabel),
              amount: Number.isFinite(parsedAmount) ? Math.abs(parsedAmount) : 0,
              date: formattedDate,
              status: tx?.status || 'Success',
            };
          });

          setPaymentHistory(normalizedTx);
          try {
            localStorage.setItem(
              'foodiee_web_wallet_history',
              JSON.stringify(normalizedTx)
            );
          } catch {}
        }
      }
    } catch (err) {
      console.error('Wallet fetch error:', err);
    }
  };

  const loadMobileScratchCards = async (mobile) => {
    const cleanMob = String(mobile || '').replace(/\D/g, '').slice(-10);
    if (!/^\d{10}$/.test(cleanMob)) {
      setScratchCards([]);
      return;
    }

    let localCards = [];
    try {
      localCards = JSON.parse(
        localStorage.getItem(`foodiee_web_scratch_cards_${cleanMob}`) || '[]'
      );
      if (Array.isArray(localCards)) setScratchCards(localCards);
    } catch {
      setScratchCards([]);
    }

    try {
      const res = await fetch(`${API_BASE_URL}/api/scratch-cards/customer/${cleanMob}`, {
        cache: 'no-store',
      });
      if (!res.ok) return;
      const raw = await res.json();
      const serverList = Array.isArray(raw) ? raw : raw?.cards || raw?.data || [];
      if (!Array.isArray(serverList)) return;

      const mergedMap = new Map();
      [...serverList, ...localCards].forEach((card, idx) => {
        const key = String(card?.id ?? card?.orderId ?? `sc_${idx}`);
        if (!mergedMap.has(key)) mergedMap.set(key, card);
      });
      const merged = Array.from(mergedMap.values());
      setScratchCards(merged);
      localStorage.setItem(`foodiee_web_scratch_cards_${cleanMob}`, JSON.stringify(merged));
    } catch {}
  };


  const creditWalletInDb = async (mobile, amount, reason, refId) => {
    const cleanMob = String(mobile || '').replace(/\D/g, '').slice(-10);
    if (!/^\d{10}$/.test(cleanMob) || !Number(amount)) return;

    try {
      const res = await fetch(`${API_BASE_URL}/api/wallet/credit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile: cleanMob,
          amount: Number(amount),
          reason,
          referenceId: refId,
        }),
      });
      if (res.ok) {
        await syncCustomerOrdersAndWallet(cleanMob);
      }
    } catch (err) {
      console.error('Wallet DB credit failed:', err);
    }
  };

  const handleSaveProfileDetails = async (e) => {
    e?.preventDefault?.();
    const cleanName = String(editableAddress?.name || '').trim();
    const cleanMob = String(editableAddress?.mobile || '').replace(/\D/g, '').slice(-10);

    if (!cleanName) {
      toast.error('Please enter your name');
      return;
    }
    if (!/^\d{10}$/.test(cleanMob)) {
      toast.error('Enter a valid 10-digit mobile number');
      return;
    }

    const updated = {
      ...address,
      ...editableAddress,
      name: cleanName,
      mobile: cleanMob,
    };

    setAddress(updated);
    setNewAddressInput(updated);
    setEditableAddress(updated);
    setIsEditingAddress(false);

    try {
      localStorage.setItem('foodiee_web_active_address', JSON.stringify(updated));
    } catch {}

    try {
      await fetch(`${API_BASE_URL}/api/customer/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile: cleanMob, name: cleanName }),
      });
    } catch {}

    toast.success('Profile updated!');
  };

    useEffect(() => {
    let cancelled = false;

    // 1. Cache ఉంటే వెంటనే konni shops & items చూపించండి
    try {
      const cachedShops = JSON.parse(localStorage.getItem('foodiee_web_shops_cache') || '[]');
      if (Array.isArray(cachedShops) && cachedShops.length > 0) {
        setAllShops(cachedShops);
      }
      const cachedItems = JSON.parse(localStorage.getItem('foodiee_web_items_cache') || '[]');
      if (Array.isArray(cachedItems) && cachedItems.length > 0) {
        setBackendFoodItems(cachedItems);
      }
    } catch {}

    // 2. ముందుగా Shops మాత్రమే లోడ్ చేయండి (fast first paint)
    const loadShopsFirst = async () => {
      try {
        const shopRes = await fetch(`${API_BASE_URL}/api/shop/all`);
        if (shopRes.ok && !cancelled) {
          const shopData = await shopRes.json();
          const list = Array.isArray(shopData) ? shopData : shopData.shops || [];
          // First 6 shops immediately, remaining right after
          setAllShops(list.slice(0, 6));
          if (list.length > 6) {
            setTimeout(() => {
              if (!cancelled) setAllShops(list);
            }, 60);
          }
          try {
            localStorage.setItem('foodiee_web_shops_cache', JSON.stringify(list.slice(0, 60)));
          } catch {}
        }
      } catch (err) {
        console.error('Error loading shops:', err);
      }
    };

    // 3. Remaining items & user data background లో లోడ్ చేయండి
       const loadItemsInBackground = async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20000);
      try {
        const foodRes = await fetch(`${API_BASE_URL}/api/food/all`, {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (foodRes.ok && !cancelled) {
          const foodData = await foodRes.json();
          const items = Array.isArray(foodData) ? foodData : foodData.items || [];

          // Prune to keep at most 2-3 initial items per shop for fast first paint
          const perShopCount = new Map();
          const initialShopBatch = [];
          for (const it of items) {
            const shopKey = String(it?.shopId ?? it?.restaurantId ?? '');
            const count = perShopCount.get(shopKey) || 0;
            if (count < 3) {
              initialShopBatch.push(it);
              perShopCount.set(shopKey, count + 1);
            }
          }

          setBackendFoodItems(
            initialShopBatch.length > 0 ? initialShopBatch : items.slice(0, 18)
          );

          if (items.length > initialShopBatch.length) {
            const flushRemaining = () => {
              if (!cancelled) {
                setBackendFoodItems((prev) => {
                  const map = new Map();
                  [...prev, ...items].forEach((it, idx) => {
                    const key = String(
                      it?.id ?? `${it?.shopId ?? 's'}_${it?.itemName ?? it?.name ?? idx}`
                    );
                    map.set(key, it);
                  });
                  return Array.from(map.values());
                });
              }
            };
            if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
              window.requestIdleCallback(flushRemaining, { timeout: 1000 });
            } else {
              setTimeout(flushRemaining, 150);
            }
          }

          try {
            localStorage.setItem(
              'foodiee_web_items_cache',
              JSON.stringify(items.slice(0, 250))
            );
          } catch {}
        }

        if (!cancelled && isCustomerLoggedIn) {
          await syncCustomerOrdersAndWallet(address.mobile);
          await loadMobileScratchCards(address.mobile);
        }
      } catch (err) {
        if (err?.name !== 'AbortError') {
          console.error('Error loading food items in background:', err);
        }
      } finally {
        clearTimeout(timeout);
      }
    };


    loadShopsFirst();
    const bgTimer = setTimeout(loadItemsInBackground, 200);
    const interval = setInterval(() => {
      loadShopsFirst();
      loadItemsInBackground();
    }, 30000);

    return () => {
      cancelled = true;
      clearTimeout(bgTimer);
      clearInterval(interval);
    };
  }, [address.mobile, isCustomerLoggedIn]);

  // Selected shop ఓపెన్ చేసినప్పుడు ఆ షాప్ ఐటమ్స్ ముందుగా లోడ్ చేయండి
  useEffect(() => {
    setVisibleItemCount(10);
    if (!selectedShop?.id) {
      setSelectedShopItems([]);
      return;
    }

    let cancelled = false;
    const cacheKey = `foodiee_web_shop_items_${selectedShop.id}`;
    try {
      const cached = JSON.parse(localStorage.getItem(cacheKey) || '[]');
      if (Array.isArray(cached) && cached.length > 0) {
        setSelectedShopItems(cached);
      }
    } catch {}

           const loadSelectedShopMenu = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/food/shop/${selectedShop.id}`, {
          cache: 'no-store',
        });

        if (!res.ok && !cancelled) {
          const allRes = await fetch(`${API_BASE_URL}/api/food/all`, { cache: 'no-store' });
          if (allRes.ok) {
            const rawAll = await allRes.json();
            const allList = Array.isArray(rawAll) ? rawAll : rawAll?.items || [];
            const shopOnly = allList.filter(
              (item) => String(item.shopId ?? item.restaurantId ?? '') === String(selectedShop.id)
            );
            setSelectedShopItems(shopOnly.slice(0, 12));
            if (shopOnly.length > 12) {
              setTimeout(() => {
                if (!cancelled) setSelectedShopItems(shopOnly);
              }, 120);
            }
          }
          return;
        }

        if (res.ok && !cancelled) {
          const data = await res.json();
          const list = Array.isArray(data) ? data : data?.items || [];
          setSelectedShopItems(list.slice(0, 12));
          if (list.length > 12) {
            setTimeout(() => {
              if (!cancelled) setSelectedShopItems(list);
            }, 120);
          }
          setBackendFoodItems((prev) => {
            const map = new Map();
            [...prev, ...list].forEach((it, i) => {
              const key = String(it?.id ?? `${it?.shopId ?? 's'}_${it?.itemName ?? it?.name ?? i}`);
              map.set(key, it);
            });
            return Array.from(map.values());
          });
          try {
            localStorage.setItem(cacheKey, JSON.stringify(list.slice(0, 100)));
          } catch {}
        }
      } catch {}
    };
    loadSelectedShopMenu();
    return () => {
      cancelled = true;
    };
  }, [selectedShop?.id]);

  const subtotal = cart.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0), 0);
  const shopLat = Number(selectedShop?.lat || 19.1161);
  const shopLng = Number(selectedShop?.lng || 84.6856);
  const custLat = Number(address.latitude || 19.105061);
  const custLng = Number(address.longitude || 84.6902551);
  const distanceKm = calculateDistanceKm(shopLat, shopLng, custLat, custLng);
  const isFirstOrder = !backendOrders || backendOrders.length === 0;
  const extraKm = Math.max(0, Number(distanceKm || 0) - 2);
  const extra500mSteps = Math.ceil(extraKm / 0.5);
  const calculatedFee =
    Number(distanceKm || 0) <= 2
      ? 25
      : Number((25 + extra500mSteps * 3.5).toFixed(2));
  const deliveryFee = subtotal > 0 ? (isFirstOrder ? 0 : calculatedFee) : 0;

  const rawTotalAmount = Math.max(
    0,
    subtotal + deliveryFee + Number(riderTip || 0) - Number(discount || 0)
  );
  const walletDeduction = useWalletBalance
    ? Math.min(Number(walletBalance || 0), rawTotalAmount)
    : 0;
  const totalAmount = Math.max(0, rawTotalAmount - walletDeduction);
  const splitAmount = (totalAmount / Math.max(1, splitPeople)).toFixed(2);


  const reverseGeocodeLatLng = async (lat, lng) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
          lat
        )}&lon=${encodeURIComponent(lng)}&zoom=18&addressdetails=1`
      );
      if (!res.ok) return;
      const data = await res.json();
      const addr = data?.address || {};
      const roadOrArea =
        addr.road || addr.suburb || addr.neighbourhood || addr.village || addr.town || '';
      const cityOrDist = addr.city || addr.county || addr.state_district || 'Ichapuram';
      const stateName = addr.state || 'Andhra Pradesh';
      const pin = addr.postcode || '';

      setNewAddressInput((prev) => ({
        ...prev,
        latitude: Number(Number(lat).toFixed(6)),
        longitude: Number(Number(lng).toFixed(7)),
        street: roadOrArea || prev.street,
        district: cityOrDist || prev.district,
        state: stateName || prev.state,
        pincode: pin || prev.pincode,
      }));
    } catch {}
  };

  const handleMapSearch = async (e) => {
    e.preventDefault();
    const q = mapSearchQuery.trim();
    if (!q) return;
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=1`
      );
      const list = res.ok ? await res.json() : [];
      if (!Array.isArray(list) || list.length === 0) {
        toast.error('Location not found. Try another area or landmark.');
        return;
      }
      const lat = Number(parseFloat(list[0].lat).toFixed(6));
      const lng = Number(parseFloat(list[0].lon).toFixed(7));
      setNewAddressInput((prev) => ({
        ...prev,
        latitude: lat,
        longitude: lng,
        street: prev.street || q,
      }));
      reverseGeocodeLatLng(lat, lng);
      toast.success('Map pin moved to searched location');
    } catch {
      toast.error('Unable to search map location right now.');
    }
  };

  const detectGpsForAddress = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported in this browser.');
      return;
    }
    toast.loading('Detecting GPS location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        toast.dismiss();
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(7));
        setAddress((prev) => ({ ...prev, latitude: lat, longitude: lng }));
        setNewAddressInput((prev) => ({ ...prev, latitude: lat, longitude: lng }));
        reverseGeocodeLatLng(lat, lng);
        toast.success(`GPS pinned (${lat}, ${lng})`);
      },
      () => {
        toast.dismiss();
        toast.error('Please allow location permission or pick on map / enter manually.');
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  };

    const handleSaveAddress = async (e) => {
    e?.preventDefault?.();

    const streetText = String(newAddressInput.street || '').trim();
    const houseText = String(newAddressInput.houseNo || '').trim();
    const pinText = String(newAddressInput.pincode || '').trim();

    if (!streetText && !houseText) {
      toast.error('Please enter flat/house no or street/area.');
      return;
    }
    if (!pinText) {
      toast.error('Please enter pincode.');
      return;
    }

    const cleanMob =
      String(newAddressInput.mobile || address?.mobile || '9123456789')
        .replace(/\D/g, '')
        .slice(-10) || '9123456789';

    const updatedAddr = {
      ...newAddressInput,
      id: Date.now(),
      type: newAddressInput.type || 'Home',
      name: String(newAddressInput.name || address?.name || 'Guest Customer').trim() || 'Guest Customer',
      mobile: cleanMob,
      houseNo: houseText,
      street: streetText,
      landmark: String(newAddressInput.landmark || '').trim(),
      district: String(newAddressInput.district || 'Ichapuram').trim() || 'Ichapuram',
      state: String(newAddressInput.state || 'Andhra Pradesh').trim() || 'Andhra Pradesh',
      pincode: pinText,
      latitude: Number(newAddressInput.latitude) || 19.105061,
      longitude: Number(newAddressInput.longitude) || 84.6902551,
      savedAt: new Date().toLocaleString(),
    };

    const dedupedList = [
      updatedAddr,
      ...(Array.isArray(savedAddresses) ? savedAddresses : []).filter(
        (item) =>
          !(
            String(item?.street || '').trim().toLowerCase() === streetText.toLowerCase() &&
            String(item?.houseNo || '').trim().toLowerCase() === houseText.toLowerCase() &&
            String(item?.pincode || '').trim() === pinText
          )
      ),
    ];

    setSavedAddresses(dedupedList);
    setAddress(updatedAddr);
    setNewAddressInput(updatedAddr);
    setEditableAddress(updatedAddr);

    try {
      localStorage.setItem('foodiee_web_addresses', JSON.stringify(dedupedList));
      localStorage.setItem('foodiee_web_active_address', JSON.stringify(updatedAddr));
    } catch {}

    toast.success('Delivery address & map location saved!');

    try {
      await fetch(`${API_BASE_URL}/api/address/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerMobile: updatedAddr.mobile, ...updatedAddr }),
      });
    } catch {}
  };

    const [showSavedAddressesModal, setShowSavedAddressesModal] = useState(false);

  const getAllSavedAddressesList = () => {
    let list = Array.isArray(savedAddresses) ? [...savedAddresses] : [];
    if (list.length === 0) {
      try {
        const raw = localStorage.getItem('foodiee_web_addresses');
        const parsed = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) list = parsed;
      } catch {}
    }

    if (list.length === 0 && (address?.street || address?.houseNo || address?.pincode)) {
      list = [address];
    }

    return list;
  };

  const handleSelectSavedAddress = (item) => {
    if (!item) return;

    const restored = {
      ...item,
      id: item.id || Date.now(),
      mobile:
        String(item.mobile || address?.mobile || '9123456789')
          .replace(/\D/g, '')
          .slice(-10) || '9123456789',
      latitude: Number(item.latitude) || 19.105061,
      longitude: Number(item.longitude) || 84.6902551,
    };

    setAddress(restored);
    setNewAddressInput(restored);
    setEditableAddress(restored);
    setShowSavedAddressesModal(false);

    try {
      localStorage.setItem('foodiee_web_active_address', JSON.stringify(restored));
    } catch {}

    toast.success(`✓ Selected address: ${restored.street || restored.district}`);
  };

  const handleLoadPreviousSavedAddress = () => {
    const list = getAllSavedAddressesList();
    if (list.length === 0) {
      toast.error('❌ ముందుగా సేవ్ చేసిన అడ్రస్ ఏదీ లేదు!');
      return;
    }
    setShowSavedAddressesModal(true);
  };


  const applyPromo = async () => {
    if (!promoCode.trim()) {
      setDiscount(0);
      toast.error('Enter a promo code');
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/api/promos/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: promoCode.trim(), mobile: address.mobile }),
      });
      const data = await res.json();
      if (res.ok) {
        const numeric = parseFloat(String(data.discount || '0').replace(/[^0-9.]/g, '')) || 0;
        setDiscount(numeric);
        toast.success(data.message || 'Promo applied!');
      } else {
        setDiscount(0);
        toast.error(data.error || 'Invalid promo code');
      }
    } catch {
      toast.error('Unable to verify promo code');
    }
  };

  const triggerScratchCard = (orderId) => {
    const rewardAmount = Math.floor(2 + Math.random() * 8);
    const newCard = {
      id: Date.now(),
      orderId: orderId || Date.now(),
      amount: rewardAmount,
      isScratched: false,
      timestamp: new Date().toLocaleString(),
    };
    setScratchCards((prev) => [newCard, ...prev]);
    toast.success('🎁 Scratch card unlocked! Check Offers.');
  };

   const claimScratchCard = () => {
    if (!activeScratchCard || activeScratchCard.isScratched) return;
    const amt = Number(activeScratchCard.amount || 0);
    setWalletBalance((prev) => {
      const nextBal = Number(prev || 0) + amt;
      try {
        localStorage.setItem('foodiee_web_wallet', String(nextBal));
        localStorage.setItem('foodieewallet', String(nextBal));
      } catch {}
      return nextBal;
    });
    setPaymentHistory((prev) => [
      {
        id: `SCRATCH_${Date.now()}`,
        type: 'CREDIT',
        method: `🎁 Scratch Card Win (+₹${amt})`,
        amount: amt,
        date: new Date().toLocaleString(),
        status: 'Success',
      },
      ...prev,
    ]);
    setScratchCards((prev) =>
      prev.map((c) =>
        String(c.id) === String(activeScratchCard.id) ? { ...c, isScratched: true } : c
      )
    );
    const refId = `SCRATCH_${activeScratchCard.id || Date.now()}`;
    setActiveScratchCard(null);
    setScratchProgress(0);
    creditWalletInDb(address?.mobile, amt, 'Scratch Card Win', refId);
    toast.success(`🎉 ₹${amt} added to wallet!`);
  };
  useEffect(() => {
    if (!activeScratchCard || activeScratchCard.isScratched) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#fc8019';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Scratch Here ✨', canvas.width / 2, canvas.height / 2 + 4);
    setScratchProgress(0);
  }, [activeScratchCard]);

  const eraseScratch = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const touch = e.touches && e.touches[0] ? e.touches[0] : null;
    const clientX = touch ? touch.clientX : e.clientX;
    const clientY = touch ? touch.clientY : e.clientY;
    const x = ((clientX - rect.left) * canvas.width) / (rect.width || 1);
    const y = ((clientY - rect.top) * canvas.height) / (rect.height || 1);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 18, 0, Math.PI * 2);
    ctx.fill();
    setScratchProgress((prev) => Math.min(100, prev + 6));
  };

  const processOrderCompletion = async (methodName, customTxnId = '') => {
    if (isPlacingOrder || cart.length === 0) return;
    setIsPlacingOrder(true);

    const cleanMob = String(address.mobile || '9123456789').replace(/\D/g, '').slice(-10);
    const txnId =
      customTxnId ||
      (methodName.toLowerCase().includes('cod')
        ? 'COD_ORDER'
        : 'WEB_TXN_' + Math.floor(100000 + Math.random() * 900000));

    const payload = {
      customerName: address.name || 'Guest Customer',
      customerMobile: cleanMob,
      deliveryAddress: `${address.houseNo ? address.houseNo + ', ' : ''}${address.street || 'Ichapuram'}, ${address.landmark ? 'Near ' + address.landmark + ', ' : ''}${address.district || 'Ichapuram'}, ${address.state || 'Andhra Pradesh'} - ${address.pincode || '532484'}`,
      shopId: selectedShop ? selectedShop.id : 1,
      shopName: selectedShop ? selectedShop.shopName || selectedShop.name : 'Foodiee Store',
      items: cart.map((i) => `${i.qty}x ${i.name}`).join(', '),
      totalAmount: rawTotalAmount,
      deliveryFee,
      paymentMethod: methodName,
      paymentStatus: methodName.toLowerCase().includes('cod') ? 'PENDING_COD' : 'PAID',
      transactionId: txnId,
      status: 'Pending Approval',
      shopLat,
      shopLng,
      customerLat: custLat,
      customerLng: custLng,
    };

    try {
      const res = await fetch(`${API_BASE_URL}/api/orders/place`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const savedOrder = res.ok ? await res.json() : payload;

      if (walletDeduction > 0) {
        setWalletBalance((prev) => Math.max(0, Number(prev || 0) - walletDeduction));
        setPaymentHistory((prev) => [
          {
            id: `${txnId}_W`,
            type: 'DEBIT',
            method: `Wallet Used (${payload.shopName})`,
            amount: walletDeduction,
            date: new Date().toLocaleString(),
            status: 'Success',
          },
          ...prev,
        ]);
      }

      if (totalAmount > 0 && !methodName.toLowerCase().includes('cod')) {
        setPaymentHistory((prev) => [
          {
            id: txnId,
            type: 'DEBIT',
            method: `${methodName} (${payload.shopName})`,
            amount: totalAmount,
            date: new Date().toLocaleString(),
            status: 'Success',
          },
          ...prev,
        ]);
      }

      const formattedOrder = {
        id: savedOrder.id || Date.now(),
        orderId: savedOrder.orderId || `#ORD-${savedOrder.id || Math.floor(1000 + Math.random() * 9000)}`,
        transactionId: savedOrder.transactionId || txnId,
        shopName: savedOrder.shopName || payload.shopName,
        items: savedOrder.items || payload.items,
        totalAmount: savedOrder.totalAmount ?? rawTotalAmount,
        deliveryFee,
        paymentMethod: methodName,
        status: savedOrder.status || 'Pending Approval',
        deliveryOtp: savedOrder.deliveryOtp || null,
        customerName: payload.customerName,
        customerMobile: cleanMob,
        deliveryAddress: payload.deliveryAddress,
        shopLat,
        shopLng,
        customerLat: custLat,
        customerLng: custLng,
        date: new Date().toLocaleString(),
      };

      setBackendOrders((prev) => [formattedOrder, ...prev]);
      setReceiptModalOrder(formattedOrder);
      setIsPaymentScreen(false);
      setSelectedCategory(null);
      setSelectedShop(null);
      setCart([]);
      setDiscount(0);
      setPromoCode('');
      setRiderTip(0);
      setUseWalletBalance(false);
      setUpiIdInput('');
      triggerScratchCard(formattedOrder.orderId);
      toast.success('🎉 Order placed successfully!');
    } catch (err) {
      console.error('Order placement error:', err);
      toast.error('Failed to place order. Please try again.');
    } finally {
      setIsPlacingOrder(false);
    }
  };
  const handleOnlinePay = async (channelLabel = 'Razorpay Online', uiChannel = 'razorpay') => {
    if (isPlacingOrder || cart.length === 0) return;

    const amtRupees = Number(totalAmount || 0);
    if (amtRupees <= 0) {
      await processOrderCompletion('Foodiee Wallet');
      return;
    }

    const amountPaise = Math.round(amtRupees * 100);
    if (amountPaise < 100) {
      toast.error('❌ Minimum payment amount is ₹1.00 (100 paise)');
      return;
    }

    const loadingToast = toast.loading('⏳ Creating payment order...');
    let orderData;
    try {
      const res = await fetch(`${API_BASE_URL}/api/payments/create-order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: amountPaise,
          amountPaise,
          currency: 'INR',
          channel: uiChannel,
          receipt: `foodiee_${Date.now()}`,
        }),
      });
      orderData = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(orderData.error || 'Order creation failed');
      }
    } catch (err) {
      toast.dismiss(loadingToast);
      toast.error(`❌ ${err.message}`);
      return;
    }
    toast.dismiss(loadingToast);

    const createdOrderId = orderData.order_id || orderData.orderId;
    const keyToUse = orderData.keyId || RAZORPAY_KEY_ID || 'rzp_test_TTbofIebO8RB99';

    if (!createdOrderId || !keyToUse) {
      toast.error('❌ Missing Razorpay order_id or key');
      return;
    }

    const cleanUpiVpa = String(upiIdInput || '').trim();
    const safeContact = String(address?.mobile || '')
      .replace(/\D/g, '')
      .slice(-10);

    try {
      const RazorpayConstructor = await loadRazorpayCheckoutScript();
      const options = {
        key: keyToUse,
        amount: orderData.amount ?? amountPaise,
        currency: orderData.currency || 'INR',
        order_id: createdOrderId,
        name: 'Foodiee Delivery App',
        description: `${channelLabel} - ${selectedShop?.shopName || selectedShop?.name || 'Foodiee Store'}`,
        image: logoImg,
        prefill: {
          name: address?.name || 'Guest Customer',
          email: 'user@foodiee.com',
          ...(safeContact.length === 10 ? { contact: safeContact } : {}),
          ...(cleanUpiVpa && cleanUpiVpa.includes('@') ? { vpa: cleanUpiVpa } : {}),
        },
        theme: { color: '#fc8019' },
        handler: async function (response) {
          try {
            const verified = await verifyRazorpaySignatureOnBackend(response, {
              purpose: 'ORDER',
              amount: amtRupees,
            });
            await processOrderCompletion(
              channelLabel,
              verified.transactionId || response.razorpay_payment_id
            );
          } catch (verifyErr) {
            toast.error(`❌ ${verifyErr.message}`);
          }
        },
        modal: {
          ondismiss: function () {
            toast.error('Payment cancelled');
          },
        },
      };

      const rzp = new RazorpayConstructor(options);
      rzp.on('payment.failed', function (resp) {
        toast.error(`❌ Payment failed: ${resp.error?.description || 'Please try again'}`);
      });
      rzp.open();
    } catch (err) {
      toast.error(`❌ ${err.message || 'Unable to open Razorpay checkout'}`);
    }
  };

  const handleUpiIdPay = async () => {
    const cleanUpi = upiIdInput.trim();
    if (!cleanUpi || !cleanUpi.includes('@')) {
      toast.error('Enter a valid UPI ID (e.g. name@ybl)');
      return;
    }
    if (Number(totalAmount || 0) <= 0) {
      await processOrderCompletion('Foodiee Wallet');
      return;
    }
    await handleOnlinePay(`UPI (${cleanUpi})`, 'upi');
  };


  const downloadReceiptPdf = (ord) => {
    if (!ord) return;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(252, 128, 25);
    doc.text('FOODIEE - ORDER RECEIPT', 15, 20);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    doc.text(`Order ID: ${ord.orderId || ord.id}`, 15, 32);
    doc.text(`Customer: ${ord.customerName || address.name} (${ord.customerMobile || address.mobile})`, 15, 38);
    doc.text(`Store: ${ord.shopName || ord.shop}`, 15, 44);
    doc.text(`Status: ${ord.status || 'Confirmed'}`, 15, 50);
    doc.text(`Payment: ${ord.paymentMethod || 'Online'}`, 15, 56);
    doc.text(`Items: ${ord.items || '-'}`, 15, 64, { maxWidth: 180 });
    doc.text(`Address: ${ord.deliveryAddress || '-'}`, 15, 76, { maxWidth: 180 });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(22, 163, 74);
    doc.text(`Total Paid: Rs. ${Number(ord.totalAmount || 0).toFixed(2)}`, 15, 92);

    doc.save(`Foodiee_Receipt_${String(ord.orderId || ord.id).replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
    toast.success('Receipt PDF downloaded!');
  };

  const filteredShops = allShops.filter((shop) => {
    const rawCat = String(shop.category || shop.shopCategory || '').toUpperCase();
    const target = String(selectedCategory || '').toUpperCase();
    const q = searchQuery.trim().toLowerCase();

    if (q) {
      const shopMatch =
        (shop.shopName || shop.name || '').toLowerCase().includes(q) ||
        rawCat.toLowerCase().includes(q);
      const itemMatch = backendFoodItems.some(
        (it) =>
          String(it.shopId ?? it.restaurantId ?? '') === String(shop.id) &&
          (it.itemName || it.name || '').toLowerCase().includes(q)
      );
      return shopMatch || itemMatch;
    }

    if (!target) return true;
    if (target.includes('MEAT') || target.includes('SEAFOOD')) {
      return (
        rawCat.includes('MEAT') ||
        rawCat.includes('SEAFOOD') ||
        rawCat.includes('CHICKEN') ||
        rawCat.includes('MUTTON') ||
        rawCat.includes('FISH') ||
        rawCat.includes('PRAWN')
      );
    }
    if (target.includes('MEDICINE') || target.includes('PHARMACY')) {
      return rawCat.includes('MEDICINE') || rawCat.includes('PHARMACY') || rawCat.includes('MEDICAL');
    }
    if (target.includes('SWEET') || target.includes('BAKERY')) {
      return (
        rawCat.includes('SWEET') ||
        rawCat.includes('BAKERY') ||
        rawCat.includes('CAKE') ||
        rawCat.includes('SNACK') ||
        rawCat.includes('DAIRY_BREAD')
      );
    }
    if (target.includes('FRUIT')) {
      return rawCat.includes('FRUIT');
    }
    if (target.includes('PUJA') || target.includes('POOJA')) {
      return rawCat.includes('PUJA') || rawCat.includes('POOJA');
    }
    if (target.includes('VEGETABLE')) {
      return rawCat.includes('VEG') || rawCat.includes('GROCERY') || rawCat.includes('MART');
    }
    if (target.includes('GROCERY')) {
      return rawCat.includes('GROCERY') || rawCat.includes('MART');
    }
    if (target.includes('FOOD')) {
      return rawCat.includes('FOOD') || rawCat.includes('RESTAURANT') || rawCat.includes('TIFFIN') || !rawCat;
    }
    return rawCat.includes(target);
  });

  const myReferralCode = `FOOD${String(address.mobile || '9123456789').replace(/\D/g, '').slice(-5).padStart(5, '0')}`;

  return (
        <div
      className={`min-h-screen w-full overflow-x-hidden flex flex-col font-sans ${
        darkMode
          ? 'bg-[#120b06] bg-[radial-gradient(ellipse_at_top,_rgba(252,128,25,0.22)_0%,_rgba(124,45,18,0.16)_42%,_rgba(2,6,23,0.98)_100%)] text-white'
          : 'bg-gradient-to-b from-orange-50/60 via-amber-100/50 to-orange-200/70 text-gray-900'
      }`}
    >

            <Toaster />

      {showAuthModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form
            onSubmit={handleCustomerAuthSubmit}
            className="bg-slate-900 border border-slate-700 w-full max-w-sm rounded-3xl p-5 space-y-3 text-xs"
          >
            <div className="flex justify-between items-center border-b border-slate-800 pb-2">
              <span className="font-black text-sm text-[#fc8019]">
                {authMode === 'login' ? 'Customer Sign In' : 'Customer Sign Up'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowAuthModal(false);
                  setPendingCheckoutAfterAuth(false);
                }}
                className="text-slate-400 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {authMode === 'register' && (
              <input
                type="text"
                value={authName}
                onChange={(e) => setAuthName(e.target.value)}
                placeholder="Full Name"
                className="w-full bg-slate-800 border border-slate-700 px-3 py-2.5 rounded-xl outline-none"
                required
              />
            )}

            <input
              type="tel"
              maxLength={10}
              value={authMobile}
              onChange={(e) => setAuthMobile(e.target.value.replace(/\D/g, '').slice(-10))}
              placeholder="10-digit Mobile Number"
              className="w-full bg-slate-800 border border-slate-700 px-3 py-2.5 rounded-xl outline-none font-mono"
              required
            />

            <input
              type="password"
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              placeholder="Password"
              className="w-full bg-slate-800 border border-slate-700 px-3 py-2.5 rounded-xl outline-none"
            />

            <button
              type="submit"
              disabled={isAuthSubmitting}
              className="w-full bg-[#fc8019] hover:bg-amber-400 text-slate-950 py-2.5 rounded-xl font-black cursor-pointer"
            >
              {isAuthSubmitting ? 'Saving to DB...' : authMode === 'login' ? 'Sign In' : 'Sign Up'}
            </button>

            <button
              type="button"
              onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
              className="w-full text-center text-slate-400 hover:text-white underline cursor-pointer"
            >
              {authMode === 'login' ? 'New user? Sign Up' : 'Already registered? Sign In'}
            </button>
          </form>
        </div>
      )}
      {/* Header */}
      <header className={`sticky top-0 z-30 w-full border-b px-3 sm:px-6 py-2.5 sm:py-3 ${darkMode ? 'bg-slate-900/95 border-slate-800' : 'bg-white/95 border-gray-200'} backdrop-blur-md`}>
        <div className="w-full max-w-6xl mx-auto flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab('home');
                setSelectedCategory(null);
                setSelectedShop(null);
                setIsPaymentScreen(false);
                setActiveTrackingOrder(null);
              }}
              className="flex items-center gap-2 sm:gap-2.5 text-left cursor-pointer min-w-0"
            >
              <img
                src={logoImg}
                alt="Foodiee"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl object-cover border border-[#fc8019] shrink-0"
              />
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-black text-[#fc8019] leading-tight truncate">Foodiee</h1>
                <p className="text-[10px] sm:text-xs text-slate-400 truncate max-w-[160px] sm:max-w-xs">
                  {address.street ? `${address.street}, ${address.district}` : 'Ichapuram Fast Delivery'}
                </p>
              </div>
            </button>

                                   <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('wallet')}
                className="px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-black bg-[#fc8019]/15 text-[#fc8019] border border-[#fc8019]/40 flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Wallet size={13} /> ₹{walletBalance.toFixed(0)}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (isCustomerLoggedIn) {
                    handleCustomerSignOut();
                  } else {
                    setAuthMode('login');
                    setAuthMobile(
                      String(address?.mobile || '') === '9123456789'
                        ? ''
                        : String(address?.mobile || '').replace(/\D/g, '').slice(-10)
                    );
                    setShowAuthModal(true);
                  }
                }}
                className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-black border cursor-pointer shrink-0 whitespace-nowrap ${
                  isCustomerLoggedIn
                    ? 'bg-rose-500/15 text-rose-400 border-rose-500/40'
                    : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40'
                }`}
              >
                            {isCustomerLoggedIn ? 'Sign Out' : 'Sign In'}
              </button>
            </div>
          </div>

          <div className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-2xl border ${darkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-gray-100 border-gray-200'}`}>
            <Search size={15} className="text-slate-400 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search food, groceries, medicine, dairy, fruits or puja samagri..."
              className="bg-transparent outline-none text-xs sm:text-sm font-semibold w-full"
            />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery('')} className="text-xs text-slate-400 cursor-pointer">
                ✕
              </button>
            )}
          </div>

        </div>
      </header>

      {/* Notification Modal */}
      {showNotificationModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 w-full max-w-md rounded-3xl p-5 space-y-3 text-xs">
            <div className="flex justify-between items-center border-b border-slate-800 pb-2">
              <span className="font-black text-sm text-amber-400">Offers & Updates</span>
              <button
                type="button"
                onClick={() => {
                  setShowNotificationModal(false);
                  setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
                }}
                className="text-slate-400 cursor-pointer"
              >
                <XCircle size={18} />
              </button>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {notifications.map((n) => (
                <div key={n.id} className="bg-slate-800/80 border border-slate-700 p-3 rounded-2xl space-y-1">
                  <p className="font-black text-amber-400">{n.title}</p>
                  <p className="text-slate-300 text-[11px]">{n.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Side Drawer */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60">
          <div className={`w-72 sm:w-80 h-full p-5 space-y-2.5 text-xs sm:text-sm font-bold ${darkMode ? 'bg-slate-900 text-white' : 'bg-white text-gray-900'}`}>
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <span className="font-black text-sm text-[#fc8019]">Foodiee Menu</span>
              <button type="button" onClick={() => setIsDrawerOpen(false)} className="text-slate-400 cursor-pointer">
                ✕
              </button>
            </div>
            <button type="button" onClick={() => { setActiveTab('home'); setIsDrawerOpen(false); }} className="w-full text-left p-2.5 rounded-xl hover:bg-slate-800 cursor-pointer">
              🏠 Home
            </button>
            <button type="button" onClick={() => { setActiveTab('history'); setIsDrawerOpen(false); }} className="w-full text-left p-2.5 rounded-xl hover:bg-slate-800 cursor-pointer">
              📦 Order History
            </button>
            <button type="button" onClick={() => { setActiveTab('wallet'); setIsDrawerOpen(false); }} className="w-full text-left p-2.5 rounded-xl hover:bg-slate-800 cursor-pointer">
              💰 Wallet (₹{walletBalance.toFixed(2)})
            </button>
            <button type="button" onClick={() => { setActiveTab('favorites'); setIsDrawerOpen(false); }} className="w-full text-left p-2.5 rounded-xl hover:bg-slate-800 cursor-pointer">
              ❤️ Favorites ({favorites.length})
            </button>
            <button type="button" onClick={() => { setActiveTab('offers'); setIsDrawerOpen(false); }} className="w-full text-left p-2.5 rounded-xl hover:bg-slate-800 cursor-pointer">
              🎁 Scratch Cards & Offers
            </button>
            <button type="button" onClick={() => { setActiveTab('refer'); setIsDrawerOpen(false); }} className="w-full text-left p-2.5 rounded-xl hover:bg-slate-800 cursor-pointer">
              🎉 Refer & Earn (₹20)
            </button>
            <button type="button" onClick={() => { setActiveTab('profile'); setIsDrawerOpen(false); }} className="w-full text-left p-2.5 rounded-xl hover:bg-slate-800 cursor-pointer">
              📍 Address & Profile
            </button>
            <button type="button" onClick={() => { setChatOpen(true); setIsDrawerOpen(false); }} className="w-full text-left p-2.5 rounded-xl hover:bg-slate-800 cursor-pointer">
              💬 Support Chat
            </button>
          </div>
        </div>
      )}

      {/* Scratch Card Modal */}
      {activeScratchCard && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-amber-500/50 w-full max-w-xs rounded-3xl p-5 text-center space-y-4">
            <h3 className="text-base font-black text-amber-400">Scratch & Win 🎁</h3>
            <div className="relative w-56 h-32 mx-auto rounded-2xl overflow-hidden border border-amber-500/40 flex items-center justify-center bg-emerald-950">
              <div>
                <p className="text-[10px] text-emerald-300 uppercase font-bold">Cashback Reward</p>
                <p className="text-3xl font-black text-emerald-400">₹{activeScratchCard.amount}</p>
              </div>
              {scratchProgress < 50 && !activeScratchCard.isScratched && (
                <canvas
                  ref={canvasRef}
                  width={224}
                  height={128}
                  onMouseDown={() => setIsDrawing(true)}
                  onMouseUp={() => setIsDrawing(false)}
                  onMouseMove={(e) => isDrawing && eraseScratch(e)}
                  onTouchStart={() => setIsDrawing(true)}
                  onTouchEnd={() => setIsDrawing(false)}
                  onTouchMove={eraseScratch}
                  className="absolute inset-0 cursor-crosshair touch-none"
                />
              )}
            </div>
            <button
              type="button"
              onClick={claimScratchCard}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-2.5 rounded-2xl font-black text-xs cursor-pointer"
            >
              Claim ₹{activeScratchCard.amount} to Wallet
            </button>
            <button
              type="button"
              onClick={() => setActiveScratchCard(null)}
              className="text-xs text-slate-400 underline cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Order Receipt Modal */}
      {receiptModalOrder && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-emerald-500/50 w-full max-w-md rounded-3xl p-5 space-y-3 text-xs">
            <div className="flex justify-between items-center border-b border-slate-800 pb-2">
              <span className="font-black text-sm text-emerald-400 flex items-center gap-1">
                <CheckCircle2 size={16} /> Order Confirmed
              </span>
              <button type="button" onClick={() => setReceiptModalOrder(null)} className="text-slate-400 cursor-pointer">
                ✕
              </button>
            </div>
            <div className="space-y-1.5 bg-slate-950 p-3.5 rounded-2xl border border-slate-800">
              <p><b>Order ID:</b> <span className="text-amber-400">{receiptModalOrder.orderId}</span></p>
              <p><b>Store:</b> {receiptModalOrder.shopName}</p>
              <p><b>Items:</b> {receiptModalOrder.items}</p>
              <p><b>Payment:</b> {receiptModalOrder.paymentMethod}</p>
              <p><b>Total Paid:</b> <span className="text-emerald-400 font-black">₹{Number(receiptModalOrder.totalAmount || 0).toFixed(2)}</span></p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => downloadReceiptPdf(receiptModalOrder)}
                className="flex-1 bg-amber-500 hover:bg-amber-400 text-slate-950 py-2.5 rounded-2xl font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download size={14} /> PDF Receipt
              </button>
              <button
                type="button"
                onClick={() => setReceiptModalOrder(null)}
                className="bg-slate-800 px-4 py-2.5 rounded-2xl font-bold text-xs cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-4 pb-24 sm:pb-20 space-y-5">
        {activeTrackingOrder ? (
          <div className="space-y-4 max-w-3xl mx-auto">
            <button
              type="button"
              onClick={() => setActiveTrackingOrder(null)}
              className="text-xs font-bold text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft size={14} /> Back
            </button>

            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 space-y-4 shadow-xl">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-sm font-black text-amber-400">{activeTrackingOrder.orderId || activeTrackingOrder.id}</h3>
                  <p className="text-xs text-slate-300 font-bold">{activeTrackingOrder.shopName}</p>
                </div>
                <span className="bg-emerald-500/20 text-emerald-400 px-3 py-1 rounded-full text-xs font-black">
                  {activeTrackingOrder.status}
                </span>
              </div>

                           <div className="w-full h-64 sm:h-80 rounded-2xl overflow-hidden border border-slate-700">
                <LeafletMapBox
                  lat={Number(
                    activeTrackingOrder.customerLat ||
                      activeTrackingOrder.shopLat ||
                      address.latitude ||
                      19.105061
                  )}
                  lng={Number(
                    activeTrackingOrder.customerLng ||
                      activeTrackingOrder.shopLng ||
                      address.longitude ||
                      84.6902551
                  )}
                  satellite={mapSatelliteView}
                  onPick={null}
                />
              </div>
            </div>
          </div>
       ) : isPaymentScreen ? (
          <div className="space-y-4 max-w-2xl mx-auto text-xs sm:text-sm">
            <button
              type="button"
              onClick={() => setIsPaymentScreen(false)}
              className="text-xs font-bold text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft size={14} /> Back to Menu
            </button>

            <div className={`${darkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-gray-200'} p-3.5 rounded-2xl border shadow-sm space-y-2`}>
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-extrabold text-gray-400 uppercase flex items-center gap-1">
                  <MapPin size={13} className="text-[#fc8019]" /> Delivery Address (GPS Synced)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const nextOpen = !isEditingAddress;
                    setIsEditingAddress(nextOpen);
                    if (nextOpen) {
                      setEditableAddress({
                        ...address,
                        street: String(address.street || '').startsWith('Live GPS (') ? '' : address.street,
                      });
                    }
                  }}
                  className="text-[11px] text-[#fc8019] font-black underline cursor-pointer"
                >
                  {isEditingAddress ? 'Close' : 'Edit / GPS 📍'}
                </button>
              </div>

              {!isEditingAddress ? (
                <div className="space-y-0.5">
                  {address.street || address.houseNo ? (
                    <>
                      <p className="text-xs font-bold">
                        {address.name || 'Guest Customer'} • {address.mobile || '9123456789'}
                      </p>
                      <p className="text-[11px] text-gray-400">
                        {address.houseNo ? `${address.houseNo}, ` : ''}
                        {formatCleanShopAddress(address.street, 'Ichapuram Main Road')}
                        {address.landmark ? `, Near ${address.landmark}` : ''}, {address.district || 'Ichapuram'} - {address.pincode || '532484'}
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-orange-400 font-bold">
                      ⚠️ No delivery address set. Click &apos;Edit / GPS 📍&apos; to add one.
                    </p>
                  )}
                </div>
              ) : (
                <form onSubmit={handleSaveEditedAddress} className="space-y-2.5 pt-2 border-t border-slate-700 text-xs">
                  <div
                    className={
                      isAddressMapMaximized
                        ? 'fixed inset-0 z-[99999] bg-slate-950 p-3 flex flex-col gap-2'
                        : 'space-y-1.5 bg-slate-950 p-2.5 rounded-xl border border-slate-800'
                    }
                  >
                    <div className="flex items-center justify-between gap-1.5 bg-slate-900 border border-slate-800 px-2.5 py-1.5 rounded-xl">
                      <div className="min-w-0">
                        <p className="text-[10px] text-amber-400 font-black uppercase truncate">
                          {addressMapStyle === 'street' ? '🛣️ Street View Map' : '🛰️ Satellite View Map'}
                        </p>
                        <p className="text-[10px] text-emerald-400 font-mono">
                          {Number(editableAddress?.latitude || 19.1135).toFixed(5)},{' '}
                          {Number(editableAddress?.longitude || 84.6856).toFixed(5)}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const nextStyle = addressMapStyle === 'street' ? 'satellite' : 'street';
                            setAddressMapStyle(nextStyle);
                            const map = addressMapRef.current;
                            if (map) {
                              if (addressTileLayerRef.current) {
                                map.removeLayer(addressTileLayerRef.current);
                              }
                              const tileUrl =
                                nextStyle === 'street'
                                  ? 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png'
                                  : 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
                              addressTileLayerRef.current = L.tileLayer(tileUrl, { maxZoom: 19 }).addTo(map);
                            }
                          }}
                          className="bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer"
                        >
                          {addressMapStyle === 'street' ? '🛰️ Satellite' : '🛣️ Street View'}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setIsAddressMapMaximized((prev) => !prev);
                            setTimeout(() => addressMapRef.current?.invalidateSize(), 150);
                          }}
                          className="bg-amber-500 hover:bg-amber-400 text-slate-950 px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer"
                        >
                          {isAddressMapMaximized ? '🗕 Minimize' : '⛶ Maximize'}
                        </button>
                      </div>
                    </div>

                    <div className={`relative w-full ${isAddressMapMaximized ? 'flex-1' : 'h-60'} rounded-xl overflow-hidden border border-slate-700`}>
                      <div className="absolute top-2.5 left-2.5 right-2.5 z-[400]">
                        <div className="bg-white/95 backdrop-blur-md rounded-xl shadow-lg border border-slate-300 flex items-center px-3 py-1.5 gap-2">
                          <span className="text-slate-600 text-xs">🔍</span>
                          <input
  type="text"
  value={mapSearchText}
  onChange={(e) => {
    const val = e.target.value;
    setMapSearchText(val);
    clearTimeout(window.__foodieeMapSearchTimer);
    if (val.trim().length < 3) {
      setMapSearchResults([]);
      return;
    }
   
     window.__foodieeMapSearchTimer = setTimeout(async () => {
  setIsMapSearching(true);
  try {
    const photonRes = await fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(val.trim())}&lat=19.1135&lon=84.6856&limit=6`
    );
    if (photonRes.ok) {
      const pData = await photonRes.json();
      const list = (pData.features || [])
        .map((f, idx) => {
          const p = f.properties || {};
          const [lng, lat] = f.geometry?.coordinates || [0, 0];
          const title = p.name || p.street || p.locality || val.trim();
          const sub = [p.district, p.city, p.state, p.country].filter(Boolean).join(', ');
          return {
            id: `${idx}_${lat}_${lng}`,
            title,
            sub,
            full: sub ? `${title}, ${sub}` : title,
            lat: Number(Number(lat).toFixed(6)),
            lng: Number(Number(lng).toFixed(7)),
          };
        })
        .filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lng) && x.lat !== 0);
      if (list.length > 0) {
        setMapSearchResults(list);
        return;
      }
    }

    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&q=${encodeURIComponent(val.trim())}&limit=5`
    );
    const data = res.ok ? await res.json() : [];
    const list = (Array.isArray(data) ? data : []).map((item, idx) => {
      const parts = String(item.display_name || '').split(',').map((s) => s.trim());
      return {
        id: `${idx}_${item.lat}_${item.lon}`,
        title: parts[0] || val.trim(),
        sub: parts.slice(1, 4).join(', '),
        full: item.display_name || val.trim(),
        lat: Number(parseFloat(item.lat).toFixed(6)),
        lng: Number(parseFloat(item.lon).toFixed(7)),
      };
    });
    setMapSearchResults(list);
  } catch {
    setMapSearchResults([]);
  } finally {
    setIsMapSearching(false);
  }
}, 300);

  }}
  placeholder="Search area, road, shop or landmark..."
  className="flex-1 bg-transparent text-slate-900 text-xs font-bold outline-none placeholder:text-slate-400"
/>


                          {mapSearchText && (
                            <button
                              type="button"
                              onClick={() => {
                                setMapSearchText('');
                                setMapSearchResults([]);
                              }}
                              className="text-slate-500 hover:text-slate-900 font-black text-xs cursor-pointer"
                            >
                              ✕
                            </button>
                          )}
                        </div>

                        {isMapSearching && (
                          <div className="mt-1 bg-white text-slate-700 text-[10px] font-bold px-3 py-1.5 rounded-lg shadow">
                            Searching...
                          </div>
                        )}

                        {mapSearchResults.length > 0 && (
                          <div className="mt-1 bg-white rounded-xl shadow-2xl border border-slate-200 max-h-40 overflow-y-auto divide-y divide-slate-100">
                            {mapSearchResults.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => {
                                  setMapSearchText(item.title);
                                  setMapSearchResults([]);
                                  addressMapRef.current?.setView([item.lat, item.lng], 18);
                                  addressMarkerRef.current?.setLatLng([item.lat, item.lng]);
                                  setEditableAddress((prev) => ({
                                    ...prev,
                                    latitude: Number(item.lat.toFixed(6)),
                                    longitude: Number(item.lng.toFixed(6)),
                                    street: item.full,
                                  }));
                                  toast.success(`📍 ${item.title}`);
                                }}
                                className="w-full text-left px-3 py-2 hover:bg-amber-50 transition cursor-pointer"
                              >
                                <p className="text-[11px] font-black text-slate-900">📍 {item.title}</p>
                                {item.sub && <p className="text-[9px] text-slate-500 truncate">{item.sub}</p>}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <div
                        ref={(el) => {
                          if (!el || addressMapRef.current) {
                            if (addressMapRef.current) {
                              setTimeout(() => addressMapRef.current?.invalidateSize(), 120);
                            }
                            return;
                          }
                          const startLat = Number(editableAddress?.latitude) || 19.1135;
                          const startLng = Number(editableAddress?.longitude) || 84.6856;
                          const map = L.map(el, { center: [startLat, startLng], zoom: 17, zoomControl: false });
                          const initialUrl =
                            addressMapStyle === 'street'
                              ? 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png'
                              : 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';

                          addressTileLayerRef.current = L.tileLayer(initialUrl, { maxZoom: 19 }).addTo(map);
                          const marker = L.marker([startLat, startLng], {
                        draggable: true,
                      icon: getCleanPinIcon(),
                            }).addTo(map);
                          addressMapRef.current = map;
                          addressMarkerRef.current = marker;

                          const updateCoords = async (lat, lng) => {
                            let addrStr = '';
                            try {
                              const r = await fetch(
                                `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`
                              );
                              const d = await r.json();
                              addrStr = d.display_name || '';
                            } catch {}
                            setEditableAddress((prev) => ({
                              ...prev,
                              latitude: Number(lat.toFixed(6)),
                              longitude: Number(lng.toFixed(6)),
                              ...(addrStr ? { street: addrStr } : {}),
                            }));
                          };

                          marker.on('dragend', () => {
                            const p = marker.getLatLng();
                            updateCoords(p.lat, p.lng);
                          });

                          map.on('click', (ev) => {
                            marker.setLatLng(ev.latlng);
                            updateCoords(ev.latlng.lat, ev.latlng.lng);
                          });

                          setTimeout(() => map.invalidateSize(), 150);
                        }}
                        className="w-full h-full z-10"
                      />

                      <div className="absolute right-2.5 bottom-5 z-[400] flex flex-col bg-white rounded-xl shadow-xl border border-slate-300 overflow-hidden">
                        <button
                          type="button"
                          title="My Current Location"
                          onClick={() => {
                            if (!navigator.geolocation) {
                              toast.error('❌ GPS సపోర్ట్ లేదు');
                              return;
                            }
                            toast.loading('📍 కరెంట్ లొకేషన్ తీసుకుంటోంది...');
                            navigator.geolocation.getCurrentPosition(
                              async (pos) => {
                                toast.dismiss();
                                const lat = pos.coords.latitude;
                                const lng = pos.coords.longitude;
                                addressMapRef.current?.setView([lat, lng], 18);
                                addressMarkerRef.current?.setLatLng([lat, lng]);
                                let addrStr = '';
                                try {
                                  const r = await fetch(
                                    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`
                                  );
                                  const d = await r.json();
                                  addrStr = d.display_name || '';
                                } catch {}
                                setEditableAddress((prev) => ({
                                  ...prev,
                                  latitude: Number(lat.toFixed(6)),
                                  longitude: Number(lng.toFixed(6)),
                                  ...(addrStr ? { street: addrStr } : {}),
                                }));
                                toast.success('📍 కరెంట్ లొకేషన్ పిన్ అయింది!');
                              },
                              () => {
                                toast.dismiss();
                                toast.error('❌ లొకేషన్ పర్మిషన్ ఇవ్వండి');
                              },
                              { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
                            );
                          }}
                          className="w-9 h-9 border-b border-slate-200 text-slate-950 font-black text-base hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                        >
                          ⊕
                        </button>
                        <button
                          type="button"
                          title="Zoom In"
                          onClick={() => addressMapRef.current?.zoomIn()}
                          className="w-9 h-8 border-b border-slate-200 text-slate-950 font-black text-lg hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          title="Zoom Out"
                          onClick={() => addressMapRef.current?.zoomOut()}
                          className="w-9 h-8 text-slate-950 font-black text-lg hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                        >
                          −
                        </button>
                      </div>
                    </div>

                    {isAddressMapMaximized && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddressMapMaximized(false);
                          setTimeout(() => addressMapRef.current?.invalidateSize(), 150);
                        }}
                        className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-3 rounded-xl font-black text-xs shadow-lg cursor-pointer"
                      >
                        ✓ Confirm Pin & Minimize Map
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="text-[10px] text-slate-400 font-bold uppercase">Customer Name</label>
                    <input
                      type="text"
                      value={editableAddress.name || ''}
                      onChange={(e) => setEditableAddress({ ...editableAddress, name: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 p-2 rounded-xl text-xs font-bold text-white outline-none mt-0.5"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-[10px] text-slate-400 font-bold uppercase">Flat/House No</label>
                    <input
                      type="text"
                      value={editableAddress.houseNo || ''}
                      onChange={(e) => setEditableAddress({ ...editableAddress, houseNo: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 p-2 rounded-xl text-xs font-bold text-white outline-none mt-0.5"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] text-slate-400 font-bold uppercase">Apartment / Area / Street</label>
                    <input
                      type="text"
                      value={editableAddress.street || ''}
                      onChange={(e) => setEditableAddress({ ...editableAddress, street: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 p-2 rounded-xl text-xs font-bold text-white outline-none mt-0.5"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-[10px] text-slate-400 font-bold uppercase">Landmark</label>
                    <input
                      type="text"
                      value={editableAddress.landmark || ''}
                      onChange={(e) => setEditableAddress({ ...editableAddress, landmark: e.target.value })}
                      className="w-full bg-slate-900 border border-slate-700 p-2 rounded-xl text-xs font-bold text-white outline-none mt-0.5"
                    />
                  </div>

                  <div className="flex gap-2">
                    <div className="flex-1">
                      <label className="text-[10px] text-slate-400 font-bold uppercase">District</label>
                      <input
                        type="text"
                        value={editableAddress.district || ''}
                        onChange={(e) => setEditableAddress({ ...editableAddress, district: e.target.value })}
                        className="w-full bg-slate-900 border border-slate-700 p-2 rounded-xl text-xs font-bold text-white outline-none mt-0.5"
                        required
                      />
                    </div>
                    <div className="w-28">
                      <label className="text-[10px] text-slate-400 font-bold uppercase">Pincode</label>
                      <input
                        type="text"
                        value={editableAddress.pincode || ''}
                        onChange={(e) => setEditableAddress({ ...editableAddress, pincode: e.target.value })}
                        className="w-full bg-slate-900 border border-slate-700 p-2 rounded-xl text-xs font-bold text-white outline-none mt-0.5"
                        required
                      />
                    </div>
                  </div>

                  <div className="flex gap-2 bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                    <div className="flex-1">
                      <label className="text-[10px] text-amber-400 font-bold uppercase">Latitude (Lat)</label>
                      <input
                        type="number"
                        step="any"
                        value={editableAddress.latitude || ''}
                        onChange={(e) =>
                          setEditableAddress({ ...editableAddress, latitude: parseFloat(e.target.value) })
                        }
                        className="w-full bg-slate-900 border border-slate-700 p-1.5 rounded-lg text-xs font-bold text-amber-300 outline-none mt-0.5"
                        placeholder="19.1135"
                      />
                    </div>
                    <div className="flex-1">
                      <label className="text-[10px] text-amber-400 font-bold uppercase">Longitude (Lng)</label>
                      <input
                        type="number"
                        step="any"
                        value={editableAddress.longitude || ''}
                        onChange={(e) =>
                          setEditableAddress({ ...editableAddress, longitude: parseFloat(e.target.value) })
                        }
                        className="w-full bg-slate-900 border border-slate-700 p-1.5 rounded-lg text-xs font-bold text-amber-300 outline-none mt-0.5"
                        placeholder="84.6856"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className={`w-full py-2.5 rounded-xl font-black text-xs shadow mt-1 transition ${
                      hasValidCoordinates(editableAddress)
                        ? 'bg-[#fc8019] text-slate-950 cursor-pointer'
                        : 'bg-slate-700 text-slate-300 cursor-pointer border border-amber-500/40'
                    }`}
                  >
                    Save Address & GPS
                  </button>
                </form>
              )}
            </div>

            <div className={`${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-200'} border p-4 rounded-3xl space-y-2.5`}>
              <span className="font-black text-slate-400 uppercase text-xs">Order Summary</span>
              {cart.map((c) => (
                <div key={c.id} className="flex justify-between items-center py-1 border-b border-slate-800/60 gap-2">
                  <span className="font-bold truncate">{c.name}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setCart(cart.map((x) => (x.id === c.id ? { ...x, qty: x.qty - 1 } : x)).filter((x) => x.qty > 0))}
                      className="px-2 py-0.5 rounded bg-slate-800 cursor-pointer"
                    >
                      -
                    </button>
                    <span className="font-black">{c.qty}</span>
                    <button
                      type="button"
                      onClick={() => setCart(cart.map((x) => (x.id === c.id ? { ...x, qty: x.qty + 1 } : x)))}
                      className="px-2 py-0.5 rounded bg-slate-800 cursor-pointer"
                    >
                      +
                    </button>
                    <span className="font-black w-14 text-right">₹{c.price * c.qty}</span>
                  </div>
                </div>
              ))}

              <div className="flex justify-between text-slate-400 pt-1 text-xs">
                <span>Delivery Fee ({distanceKm} km)</span>
                <span>{deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-400 font-bold text-xs">
                  <span>Promo Discount</span>
                  <span>-₹{discount}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-black pt-2 border-t border-slate-800">
                <span>To Pay</span>
                <span className="text-[#fc8019]">₹{totalAmount.toFixed(2)}</span>
              </div>
            </div>

            <div className={`${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-200'} border p-4 rounded-3xl space-y-3`}>
              <div className="flex justify-between items-center">
                <span className="font-bold flex items-center gap-1.5 text-xs sm:text-sm"><Users size={14} /> Split Bill</span>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setSplitPeople(Math.max(1, splitPeople - 1))} className="px-2.5 py-1 rounded-lg bg-slate-800 cursor-pointer">-</button>
                  <span className="font-black">{splitPeople}</span>
                  <button type="button" onClick={() => setSplitPeople(splitPeople + 1)} className="px-2.5 py-1 rounded-lg bg-slate-800 cursor-pointer">+</button>
                </div>
              </div>
              {splitPeople > 1 && <p className="text-emerald-400 font-bold text-xs">Each person: ₹{splitAmount}</p>}

              <div className="grid grid-cols-4 gap-2 text-xs">
                {[0, 10, 20, 50].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setRiderTip(t)}
                    className={`py-2 rounded-xl font-bold cursor-pointer ${riderTip === t ? 'bg-[#fc8019] text-slate-950' : 'bg-slate-800'}`}
                  >
                    {t === 0 ? 'No Tip' : `₹${t}`}
                  </button>
                ))}
              </div>

              <div className="flex gap-2 pt-1 text-xs">
                <input
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  placeholder="Promo code"
                  className="flex-1 bg-slate-800 border border-slate-700 px-3 py-2 rounded-xl outline-none uppercase"
                />
                <button type="button" onClick={applyPromo} className="bg-slate-700 px-4 rounded-xl font-black cursor-pointer">
                  Apply
                </button>
              </div>
            </div>

                       {/* Payment & Wallet Section — Login అయ్యాక మాత్రమే create/render అవుతుంది */}
            {!isCustomerLoggedIn ? (
              <div className="bg-slate-900 border-2 border-[#fc8019] rounded-3xl p-5 space-y-3 shadow-2xl">
                <div>
                  <h4 className="text-sm sm:text-base font-black text-white">Almost There</h4>
                  <p className="text-xs text-slate-300">
                    Please Login / Sign Up to place order &amp; sync wallet
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPendingCheckoutAfterAuth(true);
                    setAuthMode('login');
                    setShowAuthModal(true);
                  }}
                  className="w-full bg-[#fc8019] hover:bg-amber-400 text-slate-950 py-3 rounded-2xl font-black text-xs sm:text-sm cursor-pointer"
                >
                  Proceed with Phone Number
                </button>
              </div>
            ) : (
              <div className="space-y-3.5 text-xs">
                {/* 1. WALLET */}
                <div className={`${darkMode ? 'bg-slate-900/95 border-slate-800' : 'bg-white border-gray-200'} border p-4 rounded-3xl space-y-2.5`}>
                  <span className="font-black text-slate-400 uppercase tracking-wider text-[11px] block">
                    1. WALLET
                  </span>
                  <label className="flex items-center justify-between bg-slate-800/80 border border-slate-700/70 px-3.5 py-3 rounded-2xl cursor-pointer">
                    <div className="flex items-center gap-2.5">
                      <span className="text-base">💰</span>
                      <span className="font-black text-white text-xs sm:text-sm">foodiee Wallet</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-emerald-400 font-black text-xs sm:text-sm">
                        Bal: ₹{walletBalance.toFixed(2)}
                      </span>
                      <input
                        type="checkbox"
                        checked={useWalletBalance}
                        onChange={(e) => setUseWalletBalance(e.target.checked)}
                        className="w-4 h-4 rounded accent-[#fc8019] cursor-pointer"
                      />
                    </div>
                  </label>
                </div>

                {/* PAY ONLINE & UPI APPS */}
                <div className={`${darkMode ? 'bg-slate-900/95 border-slate-800' : 'bg-white border-gray-200'} border p-4 rounded-3xl space-y-2.5`}>
                  <div className="flex justify-between items-center">
                    <span className="font-black text-slate-400 uppercase tracking-wider text-[11px]">
                      PAY ONLINE &amp; UPI APPS
                    </span>
                    <span className="font-black text-emerald-400 text-xs sm:text-sm">
                      ₹{totalAmount.toFixed(2)}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={isPlacingOrder}
                    onClick={() => handleOnlinePay('Razorpay Online')}
                    className="w-full bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white px-4 py-3.5 rounded-2xl flex items-center justify-between shadow-lg cursor-pointer transition"
                  >
                    <div className="flex items-center gap-2.5">
                      <CreditCard size={17} className="text-blue-200 shrink-0" />
                      <span className="font-black text-xs sm:text-sm">Pay with Razorpay</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="bg-white/15 px-2.5 py-1 rounded-full font-black text-xs">
                        ₹{totalAmount.toFixed(2)}
                      </span>
                      <ChevronRight size={15} />
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={isPlacingOrder}
                    onClick={() => handleOnlinePay('PhonePe')}
                    className="w-full bg-slate-800/90 hover:bg-slate-800 border border-slate-700/80 text-white px-4 py-3 rounded-2xl flex items-center justify-between cursor-pointer transition"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-lg bg-purple-600 text-white font-black text-[11px] flex items-center justify-center shrink-0">
                        Pe
                      </span>
                      <span className="font-extrabold text-xs sm:text-sm">PhonePe</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="bg-emerald-500/15 text-emerald-400 px-2.5 py-0.5 rounded-full font-black text-xs">
                        ₹{totalAmount.toFixed(2)}
                      </span>
                      <ChevronRight size={15} className="text-slate-400" />
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={isPlacingOrder}
                    onClick={() => handleOnlinePay('Google Pay / GPay')}
                    className="w-full bg-slate-800/90 hover:bg-slate-800 border border-slate-700/80 text-white px-4 py-3 rounded-2xl flex items-center justify-between cursor-pointer transition"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-lg bg-white text-slate-900 font-black text-xs flex items-center justify-center shrink-0">
                        G
                      </span>
                      <span className="font-extrabold text-xs sm:text-sm">Google Pay / GPay</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="bg-emerald-500/15 text-emerald-400 px-2.5 py-0.5 rounded-full font-black text-xs">
                        ₹{totalAmount.toFixed(2)}
                      </span>
                      <ChevronRight size={15} className="text-slate-400" />
                    </div>
                  </button>

                  {/* UPI / UPI ID Box */}
                  <div className="bg-slate-950/70 border border-slate-800 p-3.5 rounded-2xl space-y-2.5 pt-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-amber-400 uppercase text-[11px]">
                        UPI / UPI ID
                      </span>
                      <button
                        type="button"
                        onClick={() => handleOnlinePay('UPI QR / Apps')}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-xl font-black text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        <QrCode size={13} /> Open UPI QR / Apps
                      </button>
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={upiIdInput}
                        onChange={(e) => setUpiIdInput(e.target.value)}
                        placeholder="Enter UPI ID (e.g. name@ybl)"
                        className="flex-1 bg-slate-900 border border-slate-700 px-3 py-2.5 rounded-xl outline-none text-xs text-white"
                      />
                      <button
                        type="button"
                        disabled={isPlacingOrder}
                        onClick={handleUpiIdPay}
                        className="bg-[#fc8019] hover:bg-amber-400 text-slate-950 px-4 py-2.5 rounded-xl font-black text-xs shrink-0 cursor-pointer"
                      >
                        Pay ₹{Math.round(totalAmount)}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Cash on Delivery (COD) */}
                <button
                  type="button"
                  disabled={isPlacingOrder}
                  onClick={() => processOrderCompletion('Cash on Delivery (COD)')}
                  className={`w-full ${darkMode ? 'bg-slate-900/95 hover:bg-slate-900 border-slate-800' : 'bg-white border-gray-200'} border px-4 py-3.5 rounded-3xl flex items-center justify-between cursor-pointer transition`}
                >
                  <div className="flex items-center gap-2.5">
                    <Banknote size={18} className="text-emerald-400 shrink-0" />
                    <span className="font-black text-white text-xs sm:text-sm">Cash on Delivery (COD)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-amber-400 font-black text-xs">Pay at Doorstep</span>
                    <span className="text-slate-400 text-xs">⌄</span>
                  </div>
                </button>
              </div>
            )}
          </div>
        ) : activeTab === 'home' && !selectedCategory ? (

          <div className="space-y-5">
            {/* Top Auto-Scrolling Image Slides */}
            <div className="relative w-full h-48 sm:h-60 rounded-3xl overflow-hidden shadow-xl border border-amber-500/30 bg-slate-900">
              {TOP_HERO_SLIDES.map((slide, idx) => {
                const isCurrent = idx === activeSlideIdx;
                return (
                  <div
                    key={slide.id}
                    onClick={slide.action}
                    className={`absolute inset-0 transition-opacity duration-700 cursor-pointer ${
                      isCurrent ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                    }`}
                  >
                    <img
                      src={slide.img || FALLBACK_FOOD_IMG}
                      alt={slide.title}
                      loading="lazy"
                      onError={(e) => {
                        if (e.currentTarget.src !== FALLBACK_FOOD_IMG) {
                          e.currentTarget.src = FALLBACK_FOOD_IMG;
                        }
                      }}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/60 to-transparent flex flex-col justify-between p-4 sm:p-6">
                      <span className="bg-[#fc8019] text-slate-950 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase w-fit">
                        {slide.badge}
                      </span>

                      <div className="space-y-1 max-w-md">
                        <h2 className="text-base sm:text-2xl font-black text-white leading-tight">
                          {slide.title}
                        </h2>
                        <p className="text-[11px] sm:text-xs text-slate-200 font-semibold line-clamp-2">
                          {slide.subtitle}
                        </p>
                      </div>

                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            slide.action();
                          }}
                          className="bg-[#fc8019] hover:bg-amber-400 text-slate-950 px-3.5 py-1.5 rounded-xl text-xs font-black cursor-pointer"
                        >
                          {slide.cta} →
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Slide Dots */}
              <div className="absolute bottom-3 right-4 z-20 flex items-center gap-1.5 bg-slate-950/70 px-2.5 py-1.5 rounded-full">
                {TOP_HERO_SLIDES.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={s.title}
                    onClick={() => setActiveSlideIdx(idx)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === activeSlideIdx ? 'w-5 bg-[#fc8019]' : 'w-1.5 bg-white/50'
                    }`}
                  />
                ))}
              </div>
            </div>

           {/* Categories Grid: 2 Rows x 4 Columns Stylish Cards */}
<div className="space-y-3">
  <div className="flex items-center gap-2.5">
    <h3
      className={`text-base sm:text-lg font-black tracking-tight ${
        darkMode ? 'text-white' : 'text-slate-900'
      }`}
    >
      Categories
    </h3>
    <span className="bg-amber-500/15 text-amber-400 border border-amber-500/30 text-[10px] font-black px-2.5 py-0.5 rounded-full">
      🔥 Explore
    </span>
  </div>

  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
    {[
      { label: 'Fresh Vegetables', cat: 'Fresh Vegetables', imgKey: 'item1' },
      { label: 'Fresh Fruits', cat: 'Fruits', imgKey: 'item2' },
      { label: 'Sweets & Bakery Items', cat: 'Sweets & Bakery', imgSrc: item9Img || getAssetImg('item9') || sweet1 },
      { label: 'Meat and Seafood', cat: 'Meat & Seafood', imgKey: 'item4' },
      { label: 'Grocery', cat: 'Grocery', imgKey: 'item3' },
      { label: 'Food', cat: 'Food', imgKey: 'item7' },
      { label: 'Medicine', cat: 'Medicine', imgKey: 'item6' },
      { label: 'Puja Samagri', cat: 'Puja Samagri', imgKey: 'item5' },
    ].map((item) => {
      const resolvedSrc = item.imgSrc || getAssetImg(item.imgKey) || heroImg || FALLBACK_FOOD_IMG;

      return (
        <button
          key={item.label}
          type="button"
          onClick={() => setSelectedCategory(item.cat)}
          className={`group rounded-3xl p-3 sm:p-3.5 border text-center flex flex-col items-center gap-2.5 transition-all duration-200 cursor-pointer hover:-translate-y-0.5 ${
            darkMode
              ? 'bg-slate-900/90 border-amber-500/30 hover:border-amber-400/70 shadow-lg shadow-black/30'
              : 'bg-white border-amber-500/25 hover:border-amber-500 shadow-sm'
          }`}
        >
          <div className="w-full h-24 sm:h-28 rounded-2xl overflow-hidden bg-slate-800 border border-slate-700/60">
            <img
              src={resolvedSrc}
              alt={item.label}
              loading="lazy"
              onError={(e) => {
                if (e.currentTarget.src !== FALLBACK_FOOD_IMG) {
                  e.currentTarget.src = FALLBACK_FOOD_IMG;
                }
              }}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          </div>
          <span
            className={`text-xs sm:text-sm font-extrabold leading-snug line-clamp-2 ${
              darkMode ? 'text-white' : 'text-slate-900'
            }`}
          >
            {item.label}
          </span>
        </button>
      );
    })}
  </div>
</div>


            {backendOrders.length > 0 && (
              <div
                onClick={() => setActiveTrackingOrder(backendOrders[0])}
                className={`${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-200'} border p-4 rounded-3xl flex justify-between items-center cursor-pointer`}
              >
                <div className="text-xs space-y-0.5 min-w-0">
                  <p className="text-[10px] font-black text-emerald-400 uppercase">Recent Order • {backendOrders[0].status}</p>
                  <p className="font-black truncate">{backendOrders[0].shopName}</p>
                  <p className="text-slate-400 text-[11px] truncate">{backendOrders[0].items}</p>
                </div>
                <span className="text-xs font-black text-[#fc8019] shrink-0">Track 🛵</span>
              </div>
            )}
          </div>
        ) : selectedCategory && !selectedShop ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setSelectedCategory(null)}
              className="text-xs font-bold text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft size={14} /> Back to Categories
            </button>
            <h3 className="text-xs font-black uppercase text-slate-400">{selectedCategory} Stores</h3>

                       {filteredShops.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-12">
                No {selectedCategory} stores available right now.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredShops.slice(0, visibleShopCount).map((shop) => {
                    const isFav = favorites.some((f) => String(f.id) === String(shop.id));
                    const shopOpen = isShopOpenNow(shop);
                    const cleanAddr = formatCleanShopAddress(
                      shop.address,
                      'Ichapuram, Srikakulam, Andhra Pradesh'
                    );

                    return (
                      <div
                        key={shop.id}
                        onClick={() => {
                          if (!shopOpen) {
                            toast.error('❌ This shop is currently closed!');
                            return;
                          }
                          setSelectedShop(shop);
                        }}
                        className={`${
                          darkMode
                            ? 'bg-slate-900 border-slate-800 hover:border-[#fc8019]'
                            : 'bg-white border-gray-200'
                        } border p-4 rounded-3xl flex items-center justify-between gap-3 cursor-pointer transition relative overflow-hidden ${
                          !shopOpen ? 'opacity-80' : ''
                        }`}
                      >
                        {!shopOpen && (
                          <div className="absolute inset-0 bg-slate-950/65 backdrop-blur-[1px] flex items-center justify-center z-20 pointer-events-none">
                            <span className="bg-rose-600 text-white font-black px-3.5 py-1 rounded-full text-[11px] uppercase shadow-lg">
                              SHOP CLOSED ❌
                            </span>
                          </div>
                        )}

                        <div className="flex items-center gap-3 min-w-0">
                          <ShopCardAutoMedia shop={shop} fallbackCategory={selectedCategory} />
                          <div className="min-w-0 space-y-0.5">
                            <h4 className="font-black text-sm text-[#fc8019] truncate">
                              {shop.shopName || shop.name}
                            </h4>
                            <p className="text-xs text-slate-400 truncate">{cleanAddr}</p>
                            <p
                              className={`text-[10px] font-black uppercase ${
                                shopOpen ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {shopOpen ? 'OPEN NOW' : 'CLOSED'}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setFavorites(
                              isFav
                                ? favorites.filter((f) => f.id !== shop.id)
                                : [...favorites, shop]
                            );
                          }}
                          className="p-2 text-rose-400 cursor-pointer shrink-0 z-30"
                        >
                          <Heart size={18} fill={isFav ? 'currentColor' : 'none'} />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {filteredShops.length > visibleShopCount && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      onClick={() => setVisibleShopCount((prev) => prev + 6)}
                      className="bg-slate-800 hover:bg-[#fc8019] text-amber-300 hover:text-slate-950 border border-amber-500/30 px-4 py-2 rounded-2xl text-xs font-black cursor-pointer transition"
                    >
                      Load More Stores ({filteredShops.length - visibleShopCount} more)
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : selectedShop ? (

          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setSelectedShop(null)}
              className="text-xs font-bold text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft size={14} /> Back to Stores
            </button>

                       <div className="bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 p-5 rounded-3xl space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-black truncate">{selectedShop.shopName || selectedShop.name}</h3>
                <span
                  className={`text-[10px] font-black px-2.5 py-1 rounded-full uppercase shrink-0 ${
                    isShopOpenNow(selectedShop) ? 'bg-emerald-950 text-emerald-300' : 'bg-rose-950 text-rose-200'
                  }`}
                >
                  {isShopOpenNow(selectedShop) ? 'OPEN' : 'CLOSED'}
                </span>
              </div>
              <p className="text-xs font-bold opacity-90 truncate">
                {formatCleanShopAddress(selectedShop.address, 'Ichapuram, Srikakulam, Andhra Pradesh')}
              </p>
            </div>

            {(() => {
              const shopMenuSource =
                selectedShopItems.length > 0
                  ? selectedShopItems
                  : backendFoodItems.filter(
                      (item) =>
                        String(item.shopId ?? item.restaurantId ?? '') ===
                        String(selectedShop.id)
                    );
              const visibleShopItems = shopMenuSource.slice(0, visibleItemCount);

              return (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {visibleShopItems.map((item, idx) => {
  const itemId = item.id || idx;
  const itemName = item.itemName || item.name || 'Item';
  const basePrice = Number(item.price || 0);
  const itemOpen = isShopOpenNow(selectedShop) && isMenuItemOpenNow(item);
  const variants = getMenuItemVariants(
    item,
    selectedShop?.category || selectedShop?.shopCategory || ''
  );
  const hasVariants = variants.length > 0;
  const isExpanded = String(expandedWeightItemId) === String(itemId);
  const directCartItem = cart.find((c) => String(c.id) === String(itemId));

  const addVariantToCart = (label, priceVal, vKey = '') => {
    if (!itemOpen) {
      toast.error(`${itemName} is currently closed.`);
      return;
    }

    const resolvedCategory =
      item?.category ||
      selectedShop?.category ||
      selectedShop?.shopCategory ||
      selectedCategory ||
      '';

    if (
      !canAddItemToCart(
        cart,
        selectedShop,
        { ...item, category: resolvedCategory },
        selectedCategory
      )
    ) {
      toast.error(
        'Fruits, Vegetables & Puja Samagri మాత్రమే కలిసి యాడ్ చేయొచ్చు. మిగిలిన ఐటమ్స్ కోసం ముందుగా Cart క్లియర్ చేయండి.'
      );
      return;
    }

    const entryId = vKey ? `${itemId}__${vKey}` : itemId;
    const fullName = vKey ? `${itemName} (${label})` : itemName;
    const existing = cart.find((c) => String(c.id) === String(entryId));

    if (existing) {
      setCart((prev) =>
        prev.map((c) =>
          String(c.id) === String(entryId) ? { ...c, qty: c.qty + 1 } : c
        )
      );
    } else {
      setCart((prev) => [
        ...prev,
        {
          id: entryId,
          name: fullName,
          price: Number(priceVal || 0),
          qty: 1,
          shopId: selectedShop.id,
          category: resolvedCategory,
        },
      ]);
    }
    toast.success(`Added ${fullName}`);
  };


                      return (
                        <div
                          key={itemId}
                          className={`${
                            darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-200'
                          } border p-3.5 rounded-2xl flex flex-col gap-2.5 ${!itemOpen ? 'opacity-65' : ''}`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={resolveMediaUrl(
                                  item.imageUrl || item.image || item.photoUrl,
                                  FALLBACK_FOOD_IMG
                                )}
                                alt={itemName}
                                loading="lazy"
                                onError={(e) => {
                                  if (e.currentTarget.src !== FALLBACK_FOOD_IMG) {
                                    e.currentTarget.src = FALLBACK_FOOD_IMG;
                                  }
                                }}
                                className="w-16 h-16 rounded-2xl object-cover shrink-0 border border-slate-700 bg-slate-800"
                              />
                              <div className="min-w-0">
                                <p className="font-black text-xs sm:text-sm truncate">{itemName}</p>
                                <p className="text-xs font-black text-[#fc8019]">₹{basePrice}</p>
                              </div>
                            </div>

                            {!itemOpen ? (
                              <span className="bg-rose-500/15 text-rose-400 border border-rose-500/30 px-3 py-1.5 rounded-xl font-black text-[11px] uppercase shrink-0">
                                Closed
                              </span>
                            ) : !hasVariants && directCartItem ? (
                              <div className="flex items-center bg-[#fc8019] text-slate-950 rounded-xl px-2.5 py-1.5 gap-2 font-black text-xs shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCart(
                                      cart
                                        .map((c) =>
                                          String(c.id) === String(itemId) ? { ...c, qty: c.qty - 1 } : c
                                        )
                                        .filter((c) => c.qty > 0)
                                    )
                                  }
                                  className="cursor-pointer"
                                >
                                  <Minus size={12} />
                                </button>
                                <span>{directCartItem.qty}</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCart(
                                      cart.map((c) =>
                                        String(c.id) === String(itemId) ? { ...c, qty: c.qty + 1 } : c
                                      )
                                    )
                                  }
                                  className="cursor-pointer"
                                >
                                  <Plus size={12} />
                                </button>
                              </div>
                            ) : (
                              <button
  type="button"
  onClick={() => {
    if (hasVariants) {
      setExpandedWeightItemId(isExpanded ? null : itemId);
    } else {
      addVariantToCart(itemName, basePrice, '');
    }
  }}
  className="bg-slate-800 hover:bg-[#fc8019] text-[#fc8019] hover:text-slate-950 px-3.5 py-2 rounded-xl font-black text-xs cursor-pointer transition shrink-0 inline-flex items-center gap-1"
>
  {hasVariants ? (
    <>
      <span>{isExpanded ? 'CLOSE' : 'ADD'}</span>
      <span aria-hidden="true">{isExpanded ? '▴' : '▾'}</span>
    </>
  ) : (
    'ADD +'
  )}
</button>

                            )}
                          </div>

                         {itemOpen && hasVariants && isExpanded && (
                            <div className="flex flex-col gap-2 pt-2.5 border-t border-slate-800">
                              {variants.map((v) => {
                                const vEntryId = `${itemId}__${v.key}`;
                                const vCart = cart.find((c) => String(c.id) === String(vEntryId));
                                const vQty = Number(vCart?.qty || 0);

                                return (
                                  <div
                                    key={v.key}
                                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-800/90 border border-slate-700/70"
                                  >
                                    <span className="text-[11px] sm:text-xs font-black text-amber-300 truncate">
                                      {v.label} (₹{v.price})
                                    </span>

                                    {vQty > 0 ? (
                                      <div className="flex items-center bg-[#fc8019] text-slate-950 rounded-lg px-2 py-1 gap-2.5 font-black text-xs shrink-0">
                                        <button
                                          type="button"
                                          aria-label={`Decrease ${v.label}`}
                                          onClick={() =>
                                            setCart((prev) =>
                                              prev
                                                .map((c) =>
                                                  String(c.id) === String(vEntryId) ? { ...c, qty: c.qty - 1 } : c
                                                )
                                                .filter((c) => c.qty > 0)
                                            )
                                          }
                                          className="cursor-pointer"
                                        >
                                          <Minus size={12} />
                                        </button>
                                        <span className="min-w-[14px] text-center">{vQty}</span>
                                        <button
                                          type="button"
                                          aria-label={`Increase ${v.label}`}
                                          onClick={() => {
                                            setSelectedItemVariants((prev) => ({
                                              ...prev,
                                              [itemId]: v.key,
                                            }));
                                            addVariantToCart(v.label, v.price, v.key);
                                          }}
                                          className="cursor-pointer"
                                        >
                                          <Plus size={12} />
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSelectedItemVariants((prev) => ({
                                            ...prev,
                                            [itemId]: v.key,
                                          }));
                                          addVariantToCart(v.label, v.price, v.key);
                                        }}
                                        className="bg-slate-900 hover:bg-[#fc8019] text-[#fc8019] hover:text-slate-950 border border-[#fc8019]/40 px-2.5 py-1 rounded-lg font-black text-xs inline-flex items-center gap-1 cursor-pointer transition shrink-0"
                                      >
                                        <Plus size={12} />
                                        <span>Add</span>
                                      </button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {shopMenuSource.length > visibleItemCount && (
                    <div className="flex justify-center pt-1">
                      <button
                        type="button"
                        onClick={() => setVisibleItemCount((prev) => prev + 12)}
                        className="bg-slate-800 hover:bg-[#fc8019] text-amber-300 hover:text-slate-950 border border-amber-500/30 px-4 py-2 rounded-2xl text-xs font-black cursor-pointer transition"
                      >
                        Load More Items ({shopMenuSource.length - visibleItemCount} more)
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        ) : activeTab === 'wallet' ? (
          <div className="space-y-4 max-w-xl mx-auto text-xs">
            <div className="bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 p-5 rounded-3xl space-y-2">
              <p className="text-[10px] font-black uppercase">Wallet Balance</p>
              <h2 className="text-3xl font-black">₹{walletBalance.toFixed(2)}</h2>
              <button
                type="button"
                onClick={() => setIsAddMoneyModalOpen(true)}
                className="bg-slate-950 text-white px-4 py-2.5 rounded-2xl font-black text-xs cursor-pointer"
              >
                + Add Money
              </button>
            </div>

            {isAddMoneyModalOpen && (
              <div className="bg-slate-900 border border-slate-700 p-4 rounded-3xl space-y-2.5">
                <input
                  type="number"
                  value={addAmountInput}
                  onChange={(e) => setAddAmountInput(e.target.value)}
                  placeholder="Enter amount (₹)"
                  className="w-full bg-slate-800 border border-slate-700 p-2.5 rounded-xl outline-none"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const amt = parseFloat(addAmountInput);
                      if (!amt || amt <= 0) return toast.error('Enter valid amount');
                      setWalletBalance((prev) => prev + amt);
                      setPaymentHistory((prev) => [
                        { id: `TOPUP_${Date.now()}`, type: 'CREDIT', method: 'Wallet Top-up', amount: amt, date: new Date().toLocaleString(), status: 'Success' },
                        ...prev,
                      ]);
                      setAddAmountInput('');
                      setIsAddMoneyModalOpen(false);
                      toast.success(`₹${amt} added!`);
                    }}
                    className="flex-1 bg-emerald-600 text-white py-2.5 rounded-xl font-black cursor-pointer"
                  >
                    Add to Wallet
                  </button>
                  <button type="button" onClick={() => setIsAddMoneyModalOpen(false)} className="bg-slate-800 px-4 rounded-xl cursor-pointer">
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setIsWalletHistoryOpen(!isWalletHistoryOpen)}
              className="w-full bg-slate-900 border border-slate-800 p-3.5 rounded-2xl flex justify-between items-center font-bold cursor-pointer"
            >
              <span>Wallet Transactions ({paymentHistory.length})</span>
              <ChevronRight size={16} />
            </button>

            {isWalletHistoryOpen && (
              <div className="space-y-2">
                                {paymentHistory.map((p, idx) => {
                  const rawType = String(p?.type ?? p?.transactionType ?? '').toUpperCase();
                  const isCredit =
                    rawType.includes('CREDIT') ||
                    rawType.includes('REFUND') ||
                    rawType.includes('CASHBACK') ||
                    rawType.includes('TOPUP');

                  const rawAmt = p?.amount ?? p?.txnAmount ?? p?.value ?? 0;
                  const numAmt = Number(rawAmt);
                  const displayAmt = Number.isFinite(numAmt) ? Math.abs(numAmt).toFixed(2) : '0.00';

                  const label =
                    p?.method ??
                    p?.reason ??
                    p?.description ??
                    p?.remark ??
                    (isCredit ? 'Wallet Credit' : 'Wallet Debit');

                  const rawDate = p?.date ?? p?.createdAt ?? p?.timestamp ?? '';
                  const parsedDate = rawDate ? new Date(rawDate) : null;
                  const displayDate =
                    parsedDate && !Number.isNaN(parsedDate.getTime())
                      ? parsedDate.toLocaleString()
                      : String(rawDate || 'Recent');

                  return (
                    <div
                      key={p?.id ?? p?.transactionId ?? `wallet_tx_${idx}`}
                      className="bg-slate-900 border border-slate-800 p-3 rounded-2xl flex justify-between items-center gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-bold truncate">{label}</p>
                        <p className="text-[10px] text-slate-400">{displayDate}</p>
                      </div>
                      <span
                        className={`font-black shrink-0 ${
                          isCredit ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {isCredit ? `+₹${displayAmt}` : `-₹${displayAmt}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

          </div>
               ) : activeTab === 'history' ? (
          <div className="space-y-4 max-w-4xl mx-auto text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('home')}
                className="bg-slate-800/90 hover:bg-slate-800 border border-slate-700 text-amber-400 px-3.5 py-2 rounded-2xl font-black text-xs cursor-pointer"
              >
                ← Back to Dashboard
              </button>

              <button
                type="button"
                onClick={() => {
                  syncCustomerOrdersAndWallet(address.mobile);
                  toast.success('🔄 Orders & Wallet refreshed');
                }}
                className="bg-slate-800/90 hover:bg-slate-800 border border-slate-700 text-amber-400 px-3.5 py-2 rounded-2xl font-black text-xs cursor-pointer"
              >
                Refresh 🔄
              </button>
            </div>

            <h3 className="font-black uppercase tracking-wider text-slate-400 text-[11px]">
              MY ORDERS & LIVE STATUS (LATEST ON TOP)
            </h3>

            {backendOrders.length === 0 ? (
              <div className="bg-slate-900/70 border border-slate-800 rounded-3xl p-10 text-center space-y-2">
                <p className="text-slate-300 font-bold text-sm">📦 No active or past orders found.</p>
                <p className="text-[11px] text-slate-400">
                  Mobile: <span className="font-mono text-amber-400">{address.mobile || '9123456789'}</span>
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {backendOrders.map((ord, idx) => (
                  <div
                    key={ord.id || ord.orderId || idx}
                    className={`${
                      darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-gray-200'
                    } border p-4 rounded-3xl space-y-2 shadow-sm`}
                  >
                    <div className="flex justify-between font-black">
                      <span className="text-amber-400">{ord.orderId || `#ORD-${ord.id || idx + 1}`}</span>
                      <span className="text-[#fc8019]">₹{Number(ord.totalAmount || 0).toFixed(2)}</span>
                    </div>
                    <p className="font-bold text-sm">{ord.shopName || ord.shop || 'Foodiee Store'}</p>
                    <p className="text-slate-400">{ord.items || '-'}</p>
                    <div className="flex justify-between items-center pt-2 border-t border-slate-800">
                      <span className="text-emerald-400 font-bold">{ord.status || 'Confirmed'}</span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveTrackingOrder(ord)}
                          className="bg-[#fc8019] text-slate-950 px-3 py-1.5 rounded-xl font-black cursor-pointer"
                        >
                          Track
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadReceiptPdf(ord)}
                          className="bg-slate-800 px-3 py-1.5 rounded-xl font-bold cursor-pointer"
                        >
                          Receipt
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        ) : activeTab === 'offers' ? (
          <div className="space-y-3 max-w-xl mx-auto text-xs">
            <h3 className="font-black uppercase text-slate-400">Scratch Cards</h3>
            {scratchCards.length === 0 ? (
              <p className="text-slate-400 text-center py-12">Place an order to unlock a scratch card.</p>
            ) : (
              scratchCards.map((card) => (
                <div key={card.id} className="bg-slate-900 border border-amber-500/40 p-4 rounded-3xl flex justify-between items-center">
                  <div>
                    <p className="font-black text-amber-400">Scratch Card</p>
                    <p className="text-[10px] text-slate-400">{card.timestamp}</p>
                  </div>
                  {card.isScratched ? (
                    <span className="text-emerald-400 font-black">₹{card.amount} Claimed</span>
                  ) : (
                    <button type="button" onClick={() => setActiveScratchCard(card)} className="bg-amber-500 text-slate-950 px-3.5 py-2 rounded-xl font-black cursor-pointer">
                      Scratch Now
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
       
                       ) : activeTab === 'refer' ? (
          <div className="space-y-4 max-w-md mx-auto text-xs">
            <div className="bg-slate-900 border border-amber-500/40 p-5 rounded-3xl text-center space-y-3">
              <Gift size={32} className="mx-auto text-amber-400" />
              <h3 className="text-base font-black">Refer &amp; Earn ₹20 Each</h3>
              <p className="text-slate-300">
                When your friend registers with your code and completes a <b>₹199+</b> order (Delivered), both of you get <b>₹20</b>.
              </p>

              {/* Total Referrals & Total Earned Amount */}
              <div className="grid grid-cols-2 gap-2.5 pt-1 text-left">
                <div className="bg-slate-950 border border-slate-800 p-3 rounded-2xl">
                  <p className="text-[10px] uppercase text-slate-400 font-bold">Total Referrals</p>
                  <p className="text-xl font-black text-amber-400">{totalReferralsCount}</p>
                </div>
                <div className="bg-slate-950 border border-slate-800 p-3 rounded-2xl">
                  <p className="text-[10px] uppercase text-slate-400 font-bold">Total Earned</p>
                  <p className="text-xl font-black text-emerald-400">₹{totalReferralAmount.toFixed(0)}</p>
                </div>
              </div>

              <div className="bg-slate-950 border border-dashed border-amber-500/50 p-3 rounded-2xl font-black text-lg text-amber-400 tracking-widest">
                {myReferralCode}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(myReferralCode);
                    toast.success(`Copied ${myReferralCode}`);
                  }}
                  className="flex-1 bg-slate-800 py-2.5 rounded-2xl font-black cursor-pointer"
                >
                  Copy Code
                </button>
                <a
                  href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                    `Try Foodiee App: https://github.com/foodieedelivery-a11y/service-/raw/main/foodiee.apk — Use code *${myReferralCode}* on ₹199+ delivered order and both get ₹20!`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 bg-emerald-600 text-white py-2.5 rounded-2xl font-black cursor-pointer flex items-center justify-center"
                >
                  Share WhatsApp
                </a>
              </div>
            </div>

            {/* Referral History */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-black uppercase tracking-wider text-slate-400 text-[11px]">
                  Referral History ({totalReferralsCount})
                </span>
                <span className="font-black text-emerald-400 text-xs">
                  Total: ₹{totalReferralAmount.toFixed(2)}
                </span>
              </div>

              {referralHistory.length === 0 ? (
                <p className="text-slate-400 text-center py-6">
                  No referrals completed yet. Share your code to earn ₹20 per order.
                </p>
              ) : (
                <div className="space-y-2">
                  {referralHistory.map((ref, idx) => (
                    <div
                      key={ref.id || idx}
                      className="bg-slate-950 border border-slate-800 p-3 rounded-2xl flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-white truncate">
                          {ref.friendName || ref.friendMobile || `Referral #${idx + 1}`}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {ref.date || 'Recent'} • {ref.status || 'Credited'}
                        </p>
                      </div>
                      <span className="font-black text-emerald-400 shrink-0">
                        +₹{Number(ref.amount ?? 20).toFixed(0)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : activeTab === 'favorites' ? (

          <div className="space-y-4 max-w-4xl mx-auto text-xs">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('home')}
                className="bg-slate-800/90 hover:bg-slate-800 border border-slate-700 text-amber-400 px-3.5 py-2 rounded-2xl font-black text-xs cursor-pointer"
              >
                ← Back to Dashboard
              </button>
              <span className="text-[11px] font-bold text-slate-400">
                {favorites.length} {favorites.length === 1 ? 'Store' : 'Stores'} Saved
              </span>
            </div>

            <h3 className="font-black uppercase tracking-wider text-slate-400 text-[11px]">
              FAVORITE STORES
            </h3>

            {favorites.length === 0 ? (
              <div className="bg-slate-900/70 border border-slate-800 rounded-3xl p-10 text-center space-y-2">
                <p className="text-slate-300 font-bold text-sm">❤️ No favorites yet.</p>
                <p className="text-[11px] text-slate-400">
                  Tap the heart icon on any store to save it here for quick access.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {favorites.map((shop) => {
                  const shopOpen = isShopOpenNow(shop);
                  const cleanAddr = formatCleanShopAddress(
                    shop.address,
                    'Ichapuram, Srikakulam, Andhra Pradesh'
                  );

                  return (
                    <div
                      key={shop.id}
                      onClick={() => {
                        if (!shopOpen) {
                          toast.error('❌ This shop is currently closed!');
                          return;
                        }
                        setSelectedCategory(shop.category || 'Food');
                        setSelectedShop(shop);
                        setActiveTab('home');
                      }}
                      className={`${
                        darkMode
                          ? 'bg-slate-900 border-slate-800 hover:border-[#fc8019]'
                          : 'bg-white border-gray-200 hover:border-[#fc8019]'
                      } border p-4 rounded-3xl flex items-center justify-between gap-3 cursor-pointer transition shadow-sm`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ShopCardAutoMedia shop={shop} fallbackCategory={shop.category || 'Food'} />
                        <div className="min-w-0 space-y-0.5">
                          <h4 className="font-black text-sm text-[#fc8019] truncate">
                            {shop.shopName || shop.name}
                          </h4>
                          <p className="text-[11px] text-slate-400 truncate">{cleanAddr}</p>
                          <p
                            className={`text-[10px] font-black uppercase ${
                              shopOpen ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {shopOpen ? 'OPEN NOW' : 'CLOSED'}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFavorites((prev) => prev.filter((f) => String(f.id) !== String(shop.id)));
                          toast.success('Removed from favorites');
                        }}
                        title="Remove from Favorites"
                        className="p-2 rounded-xl bg-slate-800/80 text-rose-400 hover:bg-rose-500/20 cursor-pointer shrink-0"
                      >
                                              <Heart size={17} fill="currentColor" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
                ) : (
          <div className="max-w-xl mx-auto space-y-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('home')}
                className="bg-slate-900/90 hover:bg-slate-800 border border-[#fc8019]/35 text-amber-400 px-3.5 py-2 rounded-2xl font-black text-xs cursor-pointer transition"
              >
                ← Back to Dashboard
              </button>
              <span className="bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 px-3 py-1.5 rounded-2xl text-[11px] font-black">
                Wallet: ₹{walletBalance.toFixed(2)}
              </span>
            </div>

            <div className="bg-slate-900/95 border border-[#fc8019]/30 rounded-3xl divide-y divide-slate-800/90 overflow-hidden shadow-lg">
              <button
                type="button"
                onClick={() => {
                  setIsWalletHistoryOpen(true);
                  setActiveTab('wallet');
                }}
                className="w-full p-4 flex items-center justify-between hover:bg-[#fc8019]/10 text-left cursor-pointer transition"
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-2xl bg-teal-500/15 border border-teal-400/30 text-teal-300 flex items-center justify-center text-base">
                    💳
                  </span>
                  <div>
                    <p className="font-black text-xs sm:text-sm text-white">
                      Payment Details &amp; Transactions
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {paymentHistory.length} txns • View wallet history, order payments &amp; IDs
                    </p>
                  </div>
                </div>
                <ChevronRight size={16} className="text-[#fc8019]" />
              </button>

              <button
                type="button"
                onClick={handleLoadPreviousSavedAddress}
                className="w-full p-4 flex items-center justify-between hover:bg-[#fc8019]/10 text-left cursor-pointer transition"
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-2xl bg-rose-500/15 border border-rose-400/30 text-rose-300 flex items-center justify-center text-base">
                    📌
                  </span>
                  <div>
                    <p className="font-black text-xs sm:text-sm text-white">
                      Saved Addresses ({getAllSavedAddressesList().length})
                    </p>
                    <p className="text-[11px] text-slate-400 truncate max-w-[240px] sm:max-w-xs">
                      {address.street
                        ? `${address.street}, ${address.district || 'Ichapuram'}`
                        : 'View & select all saved delivery locations'}
                    </p>
                  </div>
                </div>
                <ChevronRight size={16} className="text-[#fc8019]" />
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('offers')}
                className="w-full p-4 flex items-center justify-between hover:bg-[#fc8019]/10 text-left cursor-pointer transition"
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-2xl bg-[#fc8019]/20 border border-[#fc8019]/40 text-amber-300 flex items-center justify-center text-base">
                    🎁
                  </span>
                  <div>
                    <p className="font-black text-xs sm:text-sm text-white">
                      Scratch Cards &amp; Offers ({scratchCards.filter((c) => !c.isScratched).length} unclaimed)
                    </p>
                    <p className="text-[11px] text-slate-400">Scratch cards hub &amp; instant cashback coupons</p>
                  </div>
                </div>
                <ChevronRight size={16} className="text-[#fc8019]" />
              </button>
            </div>
          </div>
        )}
            
      </main>

                 {/* Support Chat Button */}
      <a
        href={`https://wa.me/917893521159?text=${encodeURIComponent(
          `How can I help you today!`
        )}`}
        target="_blank"
        rel="noopener noreferrer"
        className="fixed right-4 sm:right-6 bottom-20 z-40 bg-emerald-600 hover:bg-emerald-500 text-white p-3.5 rounded-full shadow-xl cursor-pointer flex items-center justify-center"
        title="Support Chat"
      >
        <MessageCircle size={18} />
      </a>



      {chatOpen && (
        <div className="fixed right-4 sm:right-6 bottom-32 z-50 w-[calc(100vw-2rem)] max-w-xs sm:max-w-sm bg-slate-900 border border-slate-700 rounded-3xl p-3.5 space-y-2.5 text-xs shadow-2xl">
          <div className="flex justify-between items-center border-b border-slate-800 pb-2">
            <span className="font-black text-emerald-400">Foodiee Support</span>
            <button type="button" onClick={() => setChatOpen(false)} className="text-slate-400 cursor-pointer">✕</button>
          </div>
          <div className="h-40 overflow-y-auto space-y-2">
            {chatMessages.map((m, i) => (
              <div key={i} className={`p-2 rounded-xl max-w-[85%] ${m.sender === 'user' ? 'bg-[#fc8019] text-slate-950 ml-auto font-bold' : 'bg-slate-800'}`}>
                {m.text}
              </div>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!inputMsg.trim()) return;
              setChatMessages([...chatMessages, { sender: 'user', text: inputMsg }, { sender: 'support', text: 'We received your message and will assist shortly.' }]);
              setInputMsg('');
            }}
            className="flex gap-1.5"
          >
            <input
              type="text"
              value={inputMsg}
              onChange={(e) => setInputMsg(e.target.value)}
              placeholder="Ask help..."
              className="flex-1 bg-slate-800 border border-slate-700 px-2.5 py-1.5 rounded-xl outline-none"
            />
            <button type="submit" className="bg-[#fc8019] text-slate-950 px-3 rounded-xl font-black cursor-pointer">Send</button>
          </form>
        </div>
      )}

      {/* Floating Cart Bar */}
      {!isPaymentScreen && !activeTrackingOrder && cart.length > 0 && (
        <div className="fixed bottom-14 inset-x-0 z-40 px-3 sm:px-6">
          <div className="w-full max-w-6xl mx-auto bg-slate-900 border border-[#fc8019]/50 px-4 py-2.5 rounded-2xl flex justify-between items-center shadow-2xl">
            <div className="text-xs">
              <span className="text-slate-400 font-bold">{cart.reduce((a, b) => a + b.qty, 0)} items • </span>
              <span className="font-black text-[#fc8019]">₹{subtotal + deliveryFee}</span>
            </div>
            <button
              type="button"
              onClick={() => setIsPaymentScreen(true)}
              className="bg-[#fc8019] text-slate-950 px-4 py-2 rounded-xl text-xs font-black flex items-center gap-1 cursor-pointer"
            >
              <span>Proceed to Pay</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Bottom Navigation */}
                  <nav
        className={`fixed bottom-0 inset-x-0 h-14 border-t z-40 backdrop-blur-md ${
          darkMode
            ? 'bg-[#1c1008]/95 border-[#fc8019]/30 text-orange-100/75'
            : 'bg-orange-50/95 border-orange-300/60 text-orange-950/75'
        }`}
      >
        <div className="w-full max-w-6xl mx-auto h-full flex justify-around items-center text-[10px] sm:text-[11px] font-bold px-1">
          <button
            type="button"
            onClick={() => { setActiveTab('home'); setSelectedCategory(null); setSelectedShop(null); setIsPaymentScreen(false); setActiveTrackingOrder(null); }}
            className={`flex flex-col items-center gap-0.5 cursor-pointer ${activeTab === 'home' ? 'text-[#fc8019]' : ''}`}
          >
            <ShoppingBag size={17} />
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('history'); setIsPaymentScreen(false); setActiveTrackingOrder(null); }}
            className={`flex flex-col items-center gap-0.5 cursor-pointer ${activeTab === 'history' ? 'text-[#fc8019]' : ''}`}
          >
            <Clock size={17} />
            <span>History</span>
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('wallet'); setIsPaymentScreen(false); setActiveTrackingOrder(null); }}
            className={`flex flex-col items-center gap-0.5 cursor-pointer ${activeTab === 'wallet' ? 'text-[#fc8019]' : ''}`}
          >
            <Wallet size={17} />
            <span>Wallet</span>
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('refer'); setIsPaymentScreen(false); setActiveTrackingOrder(null); }}
            className={`flex flex-col items-center gap-0.5 cursor-pointer ${activeTab === 'refer' ? 'text-[#fc8019]' : ''}`}
          >
            <Gift size={17} />
            <span>Refer & Earn</span>
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('profile'); setIsPaymentScreen(false); setActiveTrackingOrder(null); }}
            className={`flex flex-col items-center gap-0.5 cursor-pointer ${activeTab === 'profile' ? 'text-[#fc8019]' : ''}`}
          >
            <User size={17} />
            <span>Profile</span>
          </button>
        </div>
      </nav>
    </div>
  );
}