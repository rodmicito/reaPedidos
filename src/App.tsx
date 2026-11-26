import React from 'react';
import { 
  ShoppingBag, 
  MapPin, 
  Search, 
  Clock, 
  Star, 
  Plus, 
  Minus, 
  Trash2, 
  ChevronRight, 
  Truck, 
  X, 
  Flame, 
  Phone, 
  Radio, 
  CheckCircle2, 
  ChefHat, 
  User as UserIcon, 
  LogOut, 
  History,
  CreditCard,
  Banknote,
  Smartphone,
  Tag,
  HeartHandshake
} from 'lucide-react';
import type { Product, CartItem, Order, Category, Restaurant } from './types';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthModal } from './components/AuthModal';
import { OrdersHistoryModal } from './components/OrdersHistoryModal';
import { OrderTrackingMap } from './components/OrderTrackingMap';
import { KitchenPanel } from './components/KitchenPanel';
import { RiderPanel } from './components/RiderPanel';
import { DispatchDashboard } from './components/DispatchDashboard';

import { API_BASE, WS_URL } from './config';

function MainApp() {
  const { user, token, logout, updateUserAddress } = useAuth();
  const isAdminFrontend =
    typeof window !== 'undefined' &&
    (window.location.pathname.startsWith('/admin') || window.location.hostname === '62.238.63.225');

  // App Modes:
  // - Frontend Usuario/Delivery (/): 'client' | 'rider'
  // - Frontend Administrador (/admin): 'dispatch' | 'kitchen'
  const [activeTab, setActiveTab] = React.useState<'client' | 'kitchen' | 'rider' | 'dispatch'>(
    isAdminFrontend ? 'dispatch' : 'client'
  );

  const [categories, setCategories] = React.useState<Category[]>([]);
  const [restaurants, setRestaurants] = React.useState<Restaurant[]>([]);
  const [products, setProducts] = React.useState<Product[]>([]);
  const [loading, setLoading] = React.useState<boolean>(true);
  
  const [selectedCategory, setSelectedCategory] = React.useState<string>('all');
  const [searchQuery, setSearchQuery] = React.useState<string>('');
  const [cart, setCart] = React.useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = React.useState<boolean>(false);
  const [activeOrder, setActiveOrder] = React.useState<Order | null>(null);
  
  const [address, setAddress] = React.useState<string>(user?.address || 'Av. Corrientes 1234, 4° B');
  const [isEditingAddress, setIsEditingAddress] = React.useState<boolean>(false);
  const [tempAddress, setTempAddress] = React.useState<string>(address);
  
  // Fase 2: Payment & Coupon states
  const [paymentMethod, setPaymentMethod] = React.useState<'credit_card' | 'cash' | 'mercadopago'>('credit_card');
  const [cashBill, setCashBill] = React.useState<number>(50);
  const [tip, setTip] = React.useState<number>(1.5);
  const [couponInput, setCouponInput] = React.useState<string>('');
  const [appliedCoupon, setAppliedCoupon] = React.useState<any>(null);
  const [couponError, setCouponError] = React.useState<string | null>(null);

  const [serverConnected, setServerConnected] = React.useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = React.useState<boolean>(false);

  // Modales
  const [isAuthModalOpen, setIsAuthModalOpen] = React.useState<boolean>(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = React.useState<boolean>(false);
  const [userMenuOpen, setUserMenuOpen] = React.useState<boolean>(false);

  React.useEffect(() => {
    if (user?.address) {
      setAddress(user.address);
      setTempAddress(user.address);
    }
  }, [user]);

  // Fetch initial data
  React.useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [catRes, resRes, prodRes] = await Promise.all([
          fetch(`${API_BASE}/categories`),
          fetch(`${API_BASE}/restaurants`),
          fetch(`${API_BASE}/products`),
        ]);

        if (catRes.ok) setCategories(await catRes.json());
        if (resRes.ok) setRestaurants(await resRes.json());
        if (prodRes.ok) setProducts(await prodRes.json());
      } catch (err) {
        console.error('Error fetching catalog:', err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  // WebSocket Live connection
  React.useEffect(() => {
    let ws: WebSocket;
    let reconnectTimeout: any;

    function connect() {
      ws = new WebSocket(WS_URL);

      ws.onopen = () => setServerConnected(true);

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'ORDER_CREATED' || data.type === 'ORDER_UPDATED') {
            setActiveOrder((current) => {
              if (current && current.id === data.order.id) {
                return data.order;
              }
              return current ?? data.order;
            });
          }
        } catch (e) {
          console.error('WS parse error:', e);
        }
      };

      ws.onclose = () => {
        setServerConnected(false);
        reconnectTimeout = setTimeout(connect, 3000);
      };

      ws.onerror = () => ws.close();
    }

    connect();

    return () => {
      clearTimeout(reconnectTimeout);
      if (ws) ws.close();
    };
  }, []);

  const filteredProducts = products.filter((p) => {
    const matchesCategory = selectedCategory === 'all' || p.category === selectedCategory;
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          p.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          p.restaurantName.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const addToCart = (product: Product, quantity: number = 1) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [...prev, { product, quantity }];
    });
  };

  const updateQuantity = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id === productId) {
            const newQty = item.quantity + delta;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  // Calculations
  const subtotal = cart.reduce((acc, item) => acc + item.product.price * item.quantity, 0);
  let deliveryFee = cart.length > 0 ? Math.min(...cart.map((item) => item.product.deliveryFee)) : 0;
  let discountAmount = 0;

  if (appliedCoupon) {
    if (appliedCoupon.freeDelivery) deliveryFee = 0;
    if (appliedCoupon.discountPercent > 0) discountAmount += (subtotal * appliedCoupon.discountPercent) / 100;
    if (appliedCoupon.discountFixed > 0) discountAmount += appliedCoupon.discountFixed;
  }

  const total = Number(Math.max(0, subtotal + deliveryFee + tip - discountAmount).toFixed(2));
  const totalCartCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  // Validate coupon
  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) return;
    setCouponError(null);
    try {
      const res = await fetch(`${API_BASE}/coupons/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponInput, subtotal }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCouponError(data.error || 'Cupón inválido');
        setAppliedCoupon(null);
      } else {
        setAppliedCoupon(data);
        setCouponError(null);
      }
    } catch (e) {
      setCouponError('Error al validar cupón');
    }
  };

  // Checkout submission
  const handleCheckout = async () => {
    if (cart.length === 0 || isSubmitting) return;

    if (!token) {
      setIsAuthModalOpen(true);
      return;
    }

    try {
      setIsSubmitting(true);
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch(`${API_BASE}/orders`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          items: cart,
          deliveryAddress: address,
          paymentMethod,
          cashPaidWith: paymentMethod === 'cash' ? cashBill : 0,
          tipAmount: tip,
          couponCode: appliedCoupon ? appliedCoupon.code : null,
        }),
      });

      if (!response.ok) throw new Error('Error al enviar pedido');
      const orderData: Order = await response.json();

      setActiveOrder(orderData);
      setCart([]);
      setIsCartOpen(false);
      setAppliedCoupon(null);
      setCouponInput('');
    } catch (err) {
      console.error(err);
      alert('Hubo un problema al procesar el pedido');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20">
      
      {/* Top Header Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-18 flex items-center justify-between gap-4">
          
          {/* Logo */}
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => { setActiveTab('client'); setSelectedCategory('all'); }}>
            <div className="w-11 h-11 bg-red-600 rounded-2xl flex items-center justify-center text-white shadow-md shadow-red-500/20 font-black text-2xl tracking-tighter">
              P!
            </div>
            <div>
              <span className="font-extrabold text-xl text-slate-900 tracking-tight flex items-center gap-1">
                pedidos<span className="text-red-600 font-black">ya</span>
                <span className="text-[10px] bg-red-100 text-red-700 px-1.5 py-0.5 rounded-full font-bold ml-1 uppercase">Pro</span>
              </span>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <span className={`w-2 h-2 rounded-full ${serverConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'}`}></span>
                <span>{serverConnected ? 'GPS & Realtime Activo' : 'Conectando...'}</span>
              </div>
            </div>
          </div>

          {/* Role Navigation Switcher (Desktop) */}
          <div className="hidden lg:flex items-center bg-slate-100 p-1 rounded-2xl">
            {isAdminFrontend ? (
              <>
                <button
                  onClick={() => setActiveTab('dispatch')}
                  className={`px-3.5 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer ${
                    activeTab === 'dispatch' ? 'bg-red-600 text-white shadow-xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  🖥️ Centro de Control
                </button>
                <button
                  onClick={() => setActiveTab('kitchen')}
                  className={`px-3.5 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer ${
                    activeTab === 'kitchen' ? 'bg-amber-500 text-white shadow-xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  🍳 Cocina
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => setActiveTab('client')}
                  className={`px-3.5 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer ${
                    activeTab === 'client' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  🛍️ Clientes
                </button>
                <button
                  onClick={() => setActiveTab('rider')}
                  className={`px-3.5 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer ${
                    activeTab === 'rider' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  🏍️ Delivery
                </button>
              </>
            )}
          </div>

          {/* Delivery Location Selector */}
          {activeTab === 'client' && (
            <div className="hidden md:flex items-center gap-2 bg-slate-100/90 hover:bg-slate-200/80 px-3.5 py-2 rounded-xl transition cursor-pointer"
                 onClick={() => setIsEditingAddress(true)}>
              <MapPin className="w-4 h-4 text-red-600 shrink-0" />
              <div className="text-left max-w-[160px] truncate">
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Entregar en</span>
                <span className="text-xs font-semibold text-slate-800 truncate block">{address}</span>
              </div>
            </div>
          )}

          {/* Right Action Icons: Auth & Cart */}
          <div className="flex items-center gap-3">
            {user ? (
              <div className="relative">
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-2xl font-bold text-xs text-slate-800 transition cursor-pointer"
                >
                  <div className="w-6 h-6 bg-red-600 text-white rounded-full flex items-center justify-center text-[10px] font-black">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="hidden sm:inline max-w-[100px] truncate">{user.name.split(' ')[0]}</span>
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white border border-slate-200 rounded-2xl shadow-xl py-2 z-50">
                    <div className="px-4 py-2 border-b border-slate-100">
                      <p className="text-xs font-bold text-slate-900 truncate">{user.name}</p>
                      <p className="text-[10px] text-slate-400 truncate">{user.email}</p>
                    </div>
                    <button
                      onClick={() => { setIsHistoryModalOpen(true); setUserMenuOpen(false); }}
                      className="w-full px-4 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                    >
                      <History className="w-4 h-4 text-slate-400" />
                      <span>Mis Pedidos</span>
                    </button>
                    <button
                      onClick={() => { logout(); setUserMenuOpen(false); }}
                      className="w-full px-4 py-2 text-left text-xs text-red-600 hover:bg-red-50 flex items-center gap-2 cursor-pointer font-bold border-t border-slate-100 mt-1"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Cerrar Sesión</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                onClick={() => setIsAuthModalOpen(true)}
                className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold px-3.5 py-2.5 rounded-2xl transition cursor-pointer"
              >
                <UserIcon className="w-4 h-4 text-red-600" />
                <span>Ingresar</span>
              </button>
            )}

            {/* Cart Trigger */}
            {activeTab === 'client' && (
              <button
                onClick={() => setIsCartOpen(true)}
                className="relative flex items-center gap-2.5 bg-red-600 hover:bg-red-700 active:scale-95 text-white font-medium px-4 py-2.5 rounded-2xl shadow-lg shadow-red-600/25 transition cursor-pointer"
              >
                <ShoppingBag className="w-5 h-5" />
                <span className="hidden sm:inline font-bold text-sm">Tu Canasta</span>
                {totalCartCount > 0 && (
                  <span className="bg-white text-red-600 text-xs font-black w-6 h-6 rounded-full flex items-center justify-center shadow-xs">
                    {totalCartCount}
                  </span>
                )}
              </button>
            )}
          </div>

        </div>

        {/* Mobile/Tablet Role Navigation Switcher */}
        <div className="lg:hidden border-t border-slate-100 bg-slate-50/90 px-4 py-2 flex items-center gap-2 overflow-x-auto scrollbar-none">
          {isAdminFrontend ? (
            <>
              <button
                onClick={() => setActiveTab('dispatch')}
                className={`px-3 py-1.5 rounded-xl font-bold text-xs whitespace-nowrap transition cursor-pointer ${
                  activeTab === 'dispatch' ? 'bg-red-600 text-white shadow-xs' : 'text-slate-500'
                }`}
              >
                🖥️ Centro de Control
              </button>
              <button
                onClick={() => setActiveTab('kitchen')}
                className={`px-3 py-1.5 rounded-xl font-bold text-xs whitespace-nowrap transition cursor-pointer ${
                  activeTab === 'kitchen' ? 'bg-amber-500 text-white shadow-xs' : 'text-slate-500'
                }`}
              >
                🍳 Cocina
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setActiveTab('client')}
                className={`px-3 py-1.5 rounded-xl font-bold text-xs whitespace-nowrap transition cursor-pointer ${
                  activeTab === 'client' ? 'bg-white text-slate-900 shadow-xs border border-slate-200' : 'text-slate-500'
                }`}
              >
                🛍️ Clientes
              </button>
              <button
                onClick={() => setActiveTab('rider')}
                className={`px-3 py-1.5 rounded-xl font-bold text-xs whitespace-nowrap transition cursor-pointer ${
                  activeTab === 'rider' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-500'
                }`}
              >
                🏍️ Delivery
              </button>
            </>
          )}
        </div>
      </header>

      {/* Render selected view */}
      {activeTab === 'kitchen' && <KitchenPanel />}
      {activeTab === 'rider' && <RiderPanel />}
      {activeTab === 'dispatch' && <DispatchDashboard />}

      {activeTab === 'client' && (
        <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-8">
          
          {/* Banner Hero Promo */}
          <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 text-white p-6 sm:p-10 shadow-xl shadow-red-500/10">
            <div className="relative z-10 max-w-xl space-y-3">
              <div className="inline-flex items-center gap-2 bg-white/20 backdrop-blur-md px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
                <Flame className="w-4 h-4 text-yellow-300" /> ¡Cupón activo: usa PROMO20 o ENVIOGRATIS!
              </div>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
                ¿Qué se te antoja pedir en tu ciudad?
              </h1>
              <p className="text-white/90 text-sm sm:text-base font-normal">
                Comida gourmet, sushi fresco, pizzas caseras y hamburguesas con seguimiento GPS en vivo.
              </p>

              {/* Quick Search */}
              <div className="pt-2">
                <div className="relative max-w-md">
                  <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Buscar pizza, hamburguesa, sushi, postres..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-white text-slate-800 placeholder-slate-400 pl-12 pr-4 py-3 rounded-2xl shadow-lg text-sm font-medium focus:outline-none focus:ring-4 focus:ring-white/30"
                  />
                  {searchQuery && (
                    <button onClick={() => setSearchQuery('')} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="absolute right-0 bottom-0 top-0 w-1/3 hidden md:flex items-center justify-center opacity-25 pointer-events-none text-9xl">
              🍔
            </div>
          </section>

          {/* Categories Bar */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">Categorías populares</h2>
              {selectedCategory !== 'all' && (
                <button 
                  onClick={() => setSelectedCategory('all')} 
                  className="text-xs text-red-600 font-bold hover:underline cursor-pointer"
                >
                  Ver todas
                </button>
              )}
            </div>
            <div className="flex items-center gap-3 overflow-x-auto pb-2 scrollbar-none">
              {categories.map((cat) => {
                const isActive = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`flex items-center gap-2.5 px-4 py-2.5 rounded-2xl font-bold text-sm whitespace-nowrap transition shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-red-600 text-white shadow-md shadow-red-500/25 scale-[1.02]'
                        : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200/80 shadow-xs'
                    }`}
                  >
                    <span className="text-lg">{cat.icon}</span>
                    <span>{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Active Order with Live Map (Fase 3: Mapas & GPS Tracking) */}
          {activeOrder && (
            <section className="bg-white border-2 border-red-500/30 rounded-3xl p-5 sm:p-6 shadow-md space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                    {activeOrder.status === 'confirming' && <Clock className="w-6 h-6 animate-spin" />}
                    {activeOrder.status === 'preparing' && <ChefHat className="w-6 h-6 animate-bounce" />}
                    {activeOrder.status === 'on_the_way' && <Truck className="w-6 h-6 animate-pulse" />}
                    {activeOrder.status === 'delivered' && <CheckCircle2 className="w-6 h-6 text-emerald-600" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black uppercase tracking-wider text-red-600 flex items-center gap-1">
                        <Radio className="w-3.5 h-3.5 animate-ping text-red-600" /> GPS en Tiempo Real
                      </span>
                      <span className="text-xs text-slate-400 font-mono font-bold">#{activeOrder.id}</span>
                    </div>
                    <h3 className="font-extrabold text-slate-900 text-base sm:text-lg">
                      {activeOrder.status === 'confirming' && 'Confirmando pedido con el restaurante...'}
                      {activeOrder.status === 'preparing' && 'La cocina está preparando tus platos con esmero'}
                      {activeOrder.status === 'on_the_way' && '¡El repartidor va rumbo a tu casa!'}
                      {activeOrder.status === 'delivered' && '¡Tu pedido fue entregado! ¡Buen provecho!'}
                    </h3>
                  </div>
                </div>
                
                <span className="text-xs font-black px-3.5 py-1.5 bg-red-50 border border-red-100 rounded-full text-red-700">
                  {activeOrder.status === 'delivered' ? 'Completado' : `Llegada aprox: ~${activeOrder.estimatedMinutes ?? 15} min`}
                </span>
              </div>

              {/* Interactive OpenStreetMap */}
              <OrderTrackingMap
                customerLat={activeOrder.customerLat}
                customerLng={activeOrder.customerLng}
                driver={activeOrder.driver}
                orderStatus={activeOrder.status}
              />

              {/* Progress Bar */}
              <div className="space-y-1.5 pt-2">
                <div className="grid grid-cols-3 gap-2">
                  <div className={`h-2.5 rounded-full transition-all duration-700 ${
                    activeOrder.status === 'confirming' || activeOrder.status === 'preparing' || activeOrder.status === 'on_the_way' || activeOrder.status === 'delivered' ? 'bg-red-600' : 'bg-slate-200'
                  }`} />
                  <div className={`h-2.5 rounded-full transition-all duration-700 ${
                    activeOrder.status === 'preparing' || activeOrder.status === 'on_the_way' || activeOrder.status === 'delivered' ? 'bg-red-600' : 'bg-slate-200'
                  }`} />
                  <div className={`h-2.5 rounded-full transition-all duration-700 ${
                    activeOrder.status === 'on_the_way' || activeOrder.status === 'delivered' ? 'bg-red-600' : 'bg-slate-200'
                  }`} />
                </div>
                <div className="flex justify-between text-[11px] font-bold text-slate-400">
                  <span className={activeOrder.status === 'confirming' ? 'text-red-600' : ''}>Confirmado</span>
                  <span className={activeOrder.status === 'preparing' ? 'text-red-600' : ''}>En Preparación</span>
                  <span className={activeOrder.status === 'on_the_way' ? 'text-red-600' : ''}>En Camino</span>
                </div>
              </div>

              {/* Driver Details Card */}
              {activeOrder.driver && (
                <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 bg-red-600 text-white rounded-xl flex items-center justify-center font-bold">
                      🏍️
                    </div>
                    <div>
                      <span className="font-extrabold text-slate-900 block">{activeOrder.driver.name}</span>
                      <span className="text-slate-500 text-[11px]">{activeOrder.driver.vehicle}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="text-slate-600 font-medium">
                      Destino: <strong className="text-slate-800">{activeOrder.deliveryAddress}</strong>
                    </span>
                    <a 
                      href={`tel:${activeOrder.driver.phone}`} 
                      className="flex items-center gap-1.5 bg-white border border-slate-200 text-slate-700 font-bold px-3 py-1.5 rounded-xl hover:bg-slate-100 transition shadow-xs"
                    >
                      <Phone className="w-3.5 h-3.5 text-red-600" />
                      <span>Llamar</span>
                    </a>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Featured Restaurants List */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Restaurantes Destacados</h2>
                <p className="text-xs text-slate-500">Los mejores calificados cerca de tu zona</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {restaurants.map((res) => (
                <div 
                  key={res.id}
                  className="bg-white rounded-3xl overflow-hidden border border-slate-200/80 shadow-xs hover:shadow-lg transition group cursor-pointer flex flex-col"
                >
                  <div className="h-32 w-full relative overflow-hidden bg-slate-100">
                    <img
                      src={res.banner}
                      alt={res.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                    <div className="absolute top-3 right-3 bg-white/90 backdrop-blur-sm px-2 py-0.5 rounded-full flex items-center gap-1 text-xs font-bold text-slate-900 shadow-xs">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      <span>{res.rating}</span>
                    </div>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm group-hover:text-red-600 transition">
                        {res.name}
                      </h3>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                        <span className="flex items-center gap-1 font-medium">
                          <Clock className="w-3.5 h-3.5 text-slate-400" /> {res.deliveryTime}
                        </span>
                        <span>•</span>
                        <span className="font-semibold text-slate-700">
                          {res.deliveryFee === 0 ? (
                            <span className="text-emerald-600 font-bold">Envío gratis</span>
                          ) : (
                            `$${res.deliveryFee.toFixed(2)}`
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Product Menu / Catalog */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Platos y Comidas Disponibles</h2>
                <p className="text-xs text-slate-500">
                  Mostrando {filteredProducts.length} opciones {selectedCategory !== 'all' ? `en ${selectedCategory}` : ''}
                </p>
              </div>
            </div>

            {loading ? (
              <div className="py-20 text-center space-y-2">
                <div className="inline-block w-8 h-8 border-4 border-red-600 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-xs text-slate-500 font-bold">Cargando catálogo...</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredProducts.map((prod) => (
                  <div
                    key={prod.id}
                    className="bg-white rounded-3xl border border-slate-200/80 p-4 shadow-xs hover:shadow-md transition flex flex-col justify-between space-y-3 group"
                  >
                    <div className="flex gap-4">
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center gap-1 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                          <span>{prod.restaurantName}</span>
                        </div>
                        <h3 className="font-bold text-slate-900 text-base leading-snug group-hover:text-red-600 transition">
                          {prod.name}
                        </h3>
                        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                          {prod.description}
                        </p>
                      </div>

                      <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden shrink-0 bg-slate-100">
                        <img
                          src={prod.image}
                          alt={prod.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                        {prod.discountBadge && (
                          <span className="absolute bottom-1 left-1 bg-red-600 text-white text-[10px] font-black px-1.5 py-0.5 rounded-lg shadow-sm">
                            {prod.discountBadge}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-lg font-black text-slate-900">${prod.price.toFixed(2)}</span>
                          {prod.originalPrice && (
                            <span className="text-xs line-through text-slate-400 font-semibold">
                              ${prod.originalPrice.toFixed(2)}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 text-[11px] text-slate-500">
                          <Clock className="w-3 h-3 text-slate-400" /> {prod.deliveryTime}
                        </div>
                      </div>

                      <button
                        onClick={() => addToCart(prod, 1)}
                        className="flex items-center gap-1 bg-red-50 hover:bg-red-600 hover:text-white text-red-600 font-bold px-3 py-2 rounded-xl text-xs transition duration-200 active:scale-95 shadow-xs cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Agregar</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

        </main>
      )}

      {/* Slide-over Cart & Enhanced Checkout (Fase 2) */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
            onClick={() => setIsCartOpen(false)}
          />

          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col justify-between">
              
              {/* Cart Header */}
              <div className="p-6 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
                <div className="flex items-center gap-2.5">
                  <ShoppingBag className="w-5 h-5 text-red-600" />
                  <h2 className="font-extrabold text-lg text-slate-900">Tu Canasta</h2>
                  <span className="bg-red-100 text-red-700 text-xs font-bold px-2 py-0.5 rounded-full">
                    {totalCartCount} items
                  </span>
                </div>
                <button
                  onClick={() => setIsCartOpen(false)}
                  className="p-2 rounded-full hover:bg-slate-200 text-slate-500 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Items List & Payment Options */}
              <div className="p-6 overflow-y-auto flex-1 space-y-6">
                {cart.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center space-y-3 py-16">
                    <div className="w-20 h-20 bg-slate-100 rounded-3xl flex items-center justify-center text-slate-300 text-4xl">
                      🛒
                    </div>
                    <p className="font-bold text-slate-800 text-lg">Tu canasta está vacía</p>
                    <p className="text-xs text-slate-500 max-w-xs">
                      Explora el menú y añade lo que más te guste para pedirlo ahora mismo.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-3">
                      {cart.map((item) => (
                        <div
                          key={item.product.id}
                          className="flex items-center justify-between gap-3 p-3.5 bg-slate-50 rounded-2xl border border-slate-200/60"
                        >
                          <img
                            src={item.product.image}
                            alt={item.product.name}
                            className="w-16 h-16 rounded-xl object-cover shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <h4 className="font-bold text-xs text-slate-900 truncate">
                              {item.product.name}
                            </h4>
                            <p className="text-xs font-black text-red-600 mt-0.5">
                              ${(item.product.price * item.quantity).toFixed(2)}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl p-1 shadow-xs">
                            <button
                              onClick={() => updateQuantity(item.product.id, -1)}
                              className="w-6 h-6 flex items-center justify-center text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-xs font-black w-4 text-center">{item.quantity}</span>
                            <button
                              onClick={() => updateQuantity(item.product.id, 1)}
                              className="w-6 h-6 flex items-center justify-center text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => removeFromCart(item.product.id)}
                              className="w-6 h-6 flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg ml-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Coupon Input (Fase 2) */}
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                        <Tag className="w-3.5 h-3.5 text-red-600" /> Cupón de Descuento
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Ej. PROMO20 o ENVIOGRATIS"
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value)}
                          className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold uppercase focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-500"
                        />
                        <button
                          onClick={handleApplyCoupon}
                          className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition cursor-pointer"
                        >
                          Aplicar
                        </button>
                      </div>
                      {couponError && <p className="text-[11px] text-red-600 font-medium">{couponError}</p>}
                      {appliedCoupon && (
                        <p className="text-[11px] text-emerald-600 font-bold">
                          ✓ Cupón {appliedCoupon.code} aplicado ({appliedCoupon.description})
                        </p>
                      )}
                    </div>

                    {/* Rider Tip Selector (Fase 2) */}
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                        <HeartHandshake className="w-3.5 h-3.5 text-red-600" /> Propina al Repartidor
                      </label>
                      <div className="grid grid-cols-4 gap-2">
                        {[0, 1.0, 2.0, 3.5].map((t) => (
                          <button
                            key={t}
                            onClick={() => setTip(t)}
                            className={`py-1.5 text-xs font-bold rounded-xl border transition cursor-pointer ${
                              tip === t
                                ? 'bg-red-600 text-white border-red-600'
                                : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {t === 0 ? 'Sin propina' : `$${t.toFixed(2)}`}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Payment Method Selector (Fase 2) */}
                    <div className="space-y-2.5 pt-2 border-t border-slate-100">
                      <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                        Método de Pago
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          onClick={() => setPaymentMethod('credit_card')}
                          className={`p-2.5 rounded-2xl border text-center transition flex flex-col items-center gap-1 cursor-pointer ${
                            paymentMethod === 'credit_card'
                              ? 'border-red-600 bg-red-50 text-red-700 font-bold'
                              : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                          }`}
                        >
                          <CreditCard className="w-4 h-4" />
                          <span className="text-[10px]">Tarjeta</span>
                        </button>

                        <button
                          onClick={() => setPaymentMethod('cash')}
                          className={`p-2.5 rounded-2xl border text-center transition flex flex-col items-center gap-1 cursor-pointer ${
                            paymentMethod === 'cash'
                              ? 'border-red-600 bg-red-50 text-red-700 font-bold'
                              : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                          }`}
                        >
                          <Banknote className="w-4 h-4" />
                          <span className="text-[10px]">Efectivo</span>
                        </button>

                        <button
                          onClick={() => setPaymentMethod('mercadopago')}
                          className={`p-2.5 rounded-2xl border text-center transition flex flex-col items-center gap-1 cursor-pointer ${
                            paymentMethod === 'mercadopago'
                              ? 'border-red-600 bg-red-50 text-red-700 font-bold'
                              : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                          }`}
                        >
                          <Smartphone className="w-4 h-4" />
                          <span className="text-[10px]">Billetera</span>
                        </button>
                      </div>

                      {paymentMethod === 'cash' && (
                        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 space-y-1.5 text-xs text-amber-900">
                          <label className="font-bold block text-[11px]">¿Con cuánto vas a pagar? (Para llevar vuelto)</label>
                          <input
                            type="number"
                            value={cashBill}
                            onChange={(e) => setCashBill(Number(e.target.value))}
                            className="w-full px-3 py-1.5 bg-white border border-amber-300 rounded-xl text-xs font-bold"
                          />
                          <p className="text-[11px] text-amber-700">
                            Tu vuelto será: <strong>${Math.max(0, cashBill - total).toFixed(2)}</strong>
                          </p>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Cart Footer */}
              {cart.length > 0 && (
                <div className="p-6 border-t border-slate-200 bg-slate-50 space-y-4">
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal</span>
                      <span className="font-bold">${subtotal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Costo de envío</span>
                      <span className="font-bold">
                        {deliveryFee === 0 ? <span className="text-emerald-600 font-bold">GRATIS</span> : `$${deliveryFee.toFixed(2)}`}
                      </span>
                    </div>
                    {tip > 0 && (
                      <div className="flex justify-between text-slate-600">
                        <span>Propina</span>
                        <span className="font-bold">${tip.toFixed(2)}</span>
                      </div>
                    )}
                    {discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-600 font-bold">
                        <span>Descuento cupón</span>
                        <span>-${discountAmount.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-base font-black text-slate-900 pt-2 border-t border-slate-200">
                      <span>Total Final</span>
                      <span className="text-red-600 text-lg">${total.toFixed(2)}</span>
                    </div>
                  </div>

                  <button
                    disabled={isSubmitting}
                    onClick={handleCheckout}
                    className="w-full bg-red-600 hover:bg-red-700 disabled:opacity-50 active:scale-98 text-white font-black py-4 rounded-2xl shadow-xl shadow-red-600/30 transition flex items-center justify-center gap-2 text-sm tracking-wide uppercase cursor-pointer"
                  >
                    <span>
                      {isSubmitting 
                        ? 'Procesando en Servidor...' 
                        : user 
                          ? 'Confirmar y Pedir Ahora' 
                          : 'Iniciar Sesión para Pedir'}
                    </span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}

            </div>
          </div>
        </div>
      )}

      {/* Edit Address Modal */}
      {isEditingAddress && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-black text-lg text-slate-900">Modificar dirección de entrega</h3>
            <p className="text-xs text-slate-500">Ingresa la calle, número de puerta y piso/departamento donde recibirás la comida.</p>
            <input
              type="text"
              value={tempAddress}
              onChange={(e) => setTempAddress(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-red-500"
              placeholder="Ej. Av. Siempre Viva 742"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setIsEditingAddress(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  setAddress(tempAddress);
                  updateUserAddress(tempAddress);
                  setIsEditingAddress(false);
                }}
                className="px-5 py-2 text-xs font-black bg-red-600 text-white rounded-xl hover:bg-red-700 shadow-md shadow-red-500/20 cursor-pointer"
              >
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}

      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
      <OrdersHistoryModal isOpen={isHistoryModalOpen} onClose={() => setIsHistoryModalOpen(false)} />

    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}

export default App;
