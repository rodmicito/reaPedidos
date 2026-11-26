import { useState, useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Radio, RefreshCw, Truck, Package, Users, MapPin, Phone, CheckCircle2 } from 'lucide-react';
import type { Order } from '../types';
import { API_BASE, WS_URL } from '../config';

export function DispatchDashboard() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [wsConnected, setWsConnected] = useState<boolean>(false);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/orders`);
      if (res.ok) {
        setOrders(await res.json());
      }
    } catch (e) {
      console.error('Error fetching orders:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    const ws = new WebSocket(WS_URL);
    ws.onopen = () => setWsConnected(true);
    ws.onclose = () => setWsConnected(false);
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'ORDER_CREATED') {
          setOrders((prev) => [data.order, ...prev.filter((o) => o.id !== data.order.id)]);
        } else if (data.type === 'ORDER_UPDATED') {
          setOrders((prev) => prev.map((o) => (o.id === data.order.id ? data.order : o)));
        }
      } catch (e) {
        console.error(e);
      }
    };
    return () => ws.close();
  }, []);

  // Initialize global dispatch map
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      zoomControl: true,
      attributionControl: false,
    }).setView([-34.598, -58.385], 13);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  // Sync active orders (riders + customers) onto the map
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const activeOrders = orders.filter((o) => o.status !== 'delivered');

    activeOrders.forEach((order) => {
      const cLat = order.customerLat ?? -34.6037;
      const cLng = order.customerLng ?? -58.3816;

      // Customer marker
      const customerIcon = L.divIcon({
        className: 'dispatch-customer-pin',
        html: `<div style="background-color:#10b981;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:white;font-size:14px;border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3);">🏠</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      });

      L.marker([cLat, cLng], { icon: customerIcon })
        .addTo(layer)
        .bindPopup(`<b>Cliente #${order.id}</b><br>${order.deliveryAddress}<br>Estado: ${order.status}`);

      // Driver marker
      if (order.driver) {
        const driverIcon = L.divIcon({
          className: 'dispatch-driver-pin',
          html: `<div style="background-color:#0f172a;width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:white;font-size:16px;border:2px solid #ef4444;box-shadow:0 0 10px rgba(239,68,68,0.6);">🏍️</div>`,
          iconSize: [34, 34],
          iconAnchor: [17, 17],
        });

        L.marker([order.driver.lat, order.driver.lng], { icon: driverIcon })
          .addTo(layer)
          .bindPopup(`<b>${order.driver.name}</b><br>${order.driver.vehicle}<br>Pedido: #${order.id}`);

        L.polyline(
          [
            [order.driver.lat, order.driver.lng],
            [cLat, cLng],
          ],
          { color: '#ef4444', weight: 3, dashArray: '5, 7', opacity: 0.7 }
        ).addTo(layer);
      }
    });
  }, [orders]);

  const updateStatus = async (orderId: string, status: string) => {
    await fetch(`${API_BASE}/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    fetchOrders();
  };

  const activeOrders = orders.filter((o) => o.status !== 'delivered');
  const onTheWayCount = orders.filter((o) => o.status === 'on_the_way').length;
  const deliveredCount = orders.filter((o) => o.status === 'delivered').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center text-2xl shadow-md">
            🖥️
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900">Centro de Control del Servidor</h1>
              <span className={`inline-flex items-center gap-1 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase ${
                wsConnected ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
              }`}>
                <Radio className="w-3 h-3" /> {wsConnected ? 'En Vivo' : 'Reconectando'}
              </span>
            </div>
            <p className="text-xs text-slate-500">Monitoreo global de repartidores, clientes y pedidos en tiempo real</p>
          </div>
        </div>

        <button
          onClick={fetchOrders}
          className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Actualizar</span>
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase">Pedidos Activos</span>
            <p className="text-xl font-black text-slate-900">{activeOrders.length}</p>
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase">En Camino</span>
            <p className="text-xl font-black text-slate-900">{onTheWayCount}</p>
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase">Entregados</span>
            <p className="text-xl font-black text-slate-900">{deliveredCount}</p>
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase">Total Órdenes</span>
            <p className="text-xl font-black text-slate-900">{orders.length}</p>
          </div>
        </div>
      </div>

      {/* Main Grid: Active Map + Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 cols: Live Map */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200/80 p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
              <MapPin className="w-4 h-4 text-red-600" /> Mapa Activo: Repartidores (🏍️) y Clientes (🏠)
            </h2>
            <span className="text-[11px] text-slate-500 font-semibold">
              {activeOrders.length} rutas activas en mapa
            </span>
          </div>
          <div className="w-full h-[420px] rounded-2xl overflow-hidden border border-slate-200">
            <div ref={mapContainerRef} className="w-full h-full z-0" />
          </div>
        </div>

        {/* Right 1 col: Repartidores Panel */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs flex flex-col space-y-4 max-h-[490px]">
          <h2 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
            <Truck className="w-4 h-4 text-red-600" /> Panel de Repartidores
          </h2>
          <div className="overflow-y-auto flex-1 space-y-3 pr-1">
            {activeOrders.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-10">No hay repartidores con entregas activas.</p>
            ) : (
              activeOrders.map((order) => (
                <div key={order.id} className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200/70 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-xs text-slate-900">
                      🏍️ {order.driver?.name || 'Carlos Mendoza'}
                    </span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-red-100 text-red-700 uppercase">
                      {order.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">{order.driver?.vehicle || 'Moto Honda CB125'}</p>
                  <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-200/60">
                    <span className="font-mono font-bold text-slate-700">#{order.id}</span>
                    {order.driver?.phone && (
                      <a href={`tel:${order.driver.phone}`} className="text-red-600 font-bold flex items-center gap-1">
                        <Phone className="w-3 h-3" /> Llamar
                      </a>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Bottom: Panel de Pedidos */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs space-y-4">
        <h2 className="font-extrabold text-slate-900 text-base">📋 Panel de Pedidos (Todos)</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-400 uppercase text-[10px]">
                <th className="py-2.5 px-3">Orden</th>
                <th className="py-2.5 px-3">Dirección Cliente</th>
                <th className="py-2.5 px-3">Pago</th>
                <th className="py-2.5 px-3">Total</th>
                <th className="py-2.5 px-3">Estado</th>
                <th className="py-2.5 px-3 text-right">Acción Rápida</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((order) => (
                <tr key={order.id} className="hover:bg-slate-50/80">
                  <td className="py-3 px-3 font-mono font-bold text-slate-800">#{order.id}</td>
                  <td className="py-3 px-3 text-slate-700">{order.deliveryAddress}</td>
                  <td className="py-3 px-3 uppercase font-semibold text-slate-500">{order.paymentMethod}</td>
                  <td className="py-3 px-3 font-black text-slate-900">${order.total.toFixed(2)}</td>
                  <td className="py-3 px-3">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                      order.status === 'delivered'
                        ? 'bg-emerald-100 text-emerald-700'
                        : order.status === 'on_the_way'
                        ? 'bg-purple-100 text-purple-700'
                        : order.status === 'preparing'
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-amber-100 text-amber-700'
                    }`}>
                      {order.status}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right space-x-1.5">
                    {order.status === 'confirming' && (
                      <button
                        onClick={() => updateStatus(order.id, 'preparing')}
                        className="px-2.5 py-1 bg-amber-500 text-white rounded-lg font-bold text-[11px] cursor-pointer"
                      >
                        Cocinar
                      </button>
                    )}
                    {order.status === 'preparing' && (
                      <button
                        onClick={() => updateStatus(order.id, 'on_the_way')}
                        className="px-2.5 py-1 bg-blue-600 text-white rounded-lg font-bold text-[11px] cursor-pointer"
                      >
                        Despachar
                      </button>
                    )}
                    {order.status === 'on_the_way' && (
                      <button
                        onClick={() => updateStatus(order.id, 'delivered')}
                        className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg font-bold text-[11px] cursor-pointer"
                      >
                        Entregado
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
