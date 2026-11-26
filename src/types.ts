export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
}

export interface Driver {
  name: string;
  phone: string;
  vehicle: string;
  lat: number;
  lng: number;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  originalPrice?: number;
  image: string;
  category: string;
  rating: number;
  reviewsCount?: number;
  deliveryTime: string;
  deliveryFee: number;
  restaurantId: string;
  restaurantName: string;
  restaurantLogo?: string;
  isPopular?: boolean;
  discountBadge?: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  color?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  notes?: string;
}

export interface Restaurant {
  id: string;
  name: string;
  rating: number;
  deliveryTime: string;
  deliveryFee: number;
  banner: string;
  logo: string;
  category: string;
  minOrder: number;
  featured?: boolean;
  lat?: number;
  lng?: number;
}

export interface Coupon {
  code: string;
  discount_percent: number;
  discount_fixed: number;
  free_delivery: number;
  min_spend: number;
  description: string;
  active: number;
}

export interface Order {
  id: string;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  tipAmount: number;
  discountAmount: number;
  couponCode?: string;
  total: number;
  paymentMethod: 'credit_card' | 'cash' | 'mercadopago';
  cashPaidWith?: number;
  status: 'confirming' | 'preparing' | 'on_the_way' | 'delivered';
  estimatedMinutes?: number;
  createdAt: string;
  deliveryAddress: string;
  customerLat?: number;
  customerLng?: number;
  driver?: Driver;
}
