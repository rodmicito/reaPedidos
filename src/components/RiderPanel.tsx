import { useState, useEffect } from 'react';
import { Navigation, Phone, CheckCircle, MapPin, RefreshCw } from 'lucide-react';
import type { Order } from '../types';

import { API_BASE } from '../config';

export function RiderPanel() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/orders`);
      if (res.ok) {
        const data = await res.json();
        // Filtrar pedidos listos o en viaje
        setOrders(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    const interval = setInterval(fetchOrders, 4000);
    return () => clearInterval(interval);
  }, []);

  const updateStatus = async (orderId: string, newStatus: string) => {
    try {
      await fetch(`${API_BASE}/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      fetchOrders();
    } catch (e) {
      console.error(e);
    }
  };

  const sendLiveLocation = (orderId: string) => {
    if (!navigator.geolocation) {
      alert('Geolocalización no disponible en este dispositivo');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await fetch(`${API_BASE}/orders/${orderId}/location`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          });
          fetchOrders();
        } catch (e) {
          console.error(e);
        }
      },
      (err) => {
        console.error('Error GPS:', err);
        alert('No se pudo obtener el GPS. Verifica los permisos.');
      }
    );
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center text-2xl shadow-md">
            🏍️
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900">Portal de Repartidores (Riders)</h1>
            <p className="text-xs text-slate-500">Acepta pedidos en tiempo real, navega al destino y actualiza entregas</p>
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

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {orders.map((order) => (
          <div
            key={order.id}
            className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs flex flex-col justify-between space-y-4"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-xs bg-slate-100 px-2.5 py-1 rounded-lg text-slate-700">
                  #{order.id}
                </span>
                <span className="font-black text-xs text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
                  Ganancia: ${(order.deliveryFee + (order.tipAmount || 0)).toFixed(2)}
                </span>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center gap-1.5 text-xs text-slate-600">
                  <MapPin className="w-4 h-4 text-red-600 shrink-0" />
                  <span className="font-bold text-slate-900">{order.deliveryAddress}</span>
                </div>
                <div className="text-[11px] text-slate-400 pl-5">
                  {order.items.length} productos • Pago: <strong className="text-slate-600 uppercase">{order.paymentMethod}</strong>
                  {order.paymentMethod === 'cash' && order.cashPaidWith && (
                    <span className="text-amber-600 block">Cobrar efectivo: ${order.total.toFixed(2)} (Paga con ${order.cashPaidWith}, Vuelto: ${(order.cashPaidWith - order.total).toFixed(2)})</span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100">
              {order.status === 'preparing' && (
                <button
                  onClick={() => updateStatus(order.id, 'on_the_way')}
                  className="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white font-black text-xs rounded-xl shadow-md shadow-red-600/20 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Navigation className="w-4 h-4" />
                  <span>Tomar Pedido y Empezar Viaje</span>
                </button>
              )}

              {order.status === 'on_the_way' && (
                <>
                  <button
                    onClick={() => sendLiveLocation(order.id)}
                    className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5 text-red-400" />
                    <span>Enviar mi GPS en vivo</span>
                  </button>
                  <button
                    onClick={() => updateStatus(order.id, 'delivered')}
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl shadow-md shadow-emerald-500/20 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span>Confirmar Entrega al Cliente</span>
                  </button>
                </>
              )}

              {order.status === 'delivered' && (
                <div className="text-center text-xs text-slate-400 font-bold py-1">
                  ✓ Pedido Entregado
                </div>
              )}

              <a
                href="tel:+5491148291920"
                className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition"
              >
                <Phone className="w-3.5 h-3.5 text-slate-500" />
                <span>Contactar a Soporte / Cliente</span>
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
