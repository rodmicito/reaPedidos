import { useState, useEffect } from 'react';
import { ChefHat, CheckCircle2, Truck, RefreshCw } from 'lucide-react';
import type { Order } from '../types';

import { API_BASE } from '../config';

export function KitchenPanel() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/orders`);
      if (res.ok) {
        const data = await res.json();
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

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center text-2xl shadow-md shadow-amber-500/20">
            🍳
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900">Panel de Cocina & Comandas</h1>
            <p className="text-xs text-slate-500">Gestión de preparación de pedidos para restaurantes en tiempo real</p>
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

      {orders.length === 0 ? (
        <div className="bg-white rounded-3xl p-16 text-center space-y-3 border border-slate-200/80">
          <p className="text-4xl">🧑‍🍳</p>
          <h3 className="font-extrabold text-slate-800 text-lg">No hay comandas pendientes</h3>
          <p className="text-xs text-slate-400">Cuando un cliente realice un pedido, aparecerá automáticamente aquí.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {orders.map((order) => (
            <div
              key={order.id}
              className={`bg-white rounded-3xl p-5 border-2 shadow-xs transition flex flex-col justify-between space-y-4 ${
                order.status === 'confirming'
                  ? 'border-amber-400/80 ring-4 ring-amber-400/10'
                  : order.status === 'preparing'
                  ? 'border-blue-400/80 ring-4 ring-blue-400/10'
                  : 'border-slate-200'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-xs bg-slate-100 px-2.5 py-1 rounded-lg text-slate-700">
                    #{order.id}
                  </span>
                  <span className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-full ${
                    order.status === 'confirming' ? 'bg-amber-100 text-amber-700' :
                    order.status === 'preparing' ? 'bg-blue-100 text-blue-700' :
                    order.status === 'on_the_way' ? 'bg-purple-100 text-purple-700' : 'bg-emerald-100 text-emerald-700'
                  }`}>
                    {order.status}
                  </span>
                </div>

                <div className="space-y-1.5 pt-1">
                  {order.items.map((it, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs text-slate-800 font-medium">
                      <span><strong className="text-red-600 font-bold">{it.quantity}x</strong> {it.product.name}</span>
                      <span className="text-slate-400 text-[11px]">${(it.product.price * it.quantity).toFixed(2)}</span>
                    </div>
                  ))}
                </div>

                <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-100">
                  <span>Entrega en: <strong className="text-slate-700">{order.deliveryAddress}</strong></span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2">
                {order.status === 'confirming' && (
                  <button
                    onClick={() => updateStatus(order.id, 'preparing')}
                    className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-white font-black text-xs rounded-xl shadow-md shadow-amber-500/20 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ChefHat className="w-4 h-4" />
                    <span>Aceptar y Empezar a Cocinar</span>
                  </button>
                )}

                {order.status === 'preparing' && (
                  <button
                    onClick={() => updateStatus(order.id, 'on_the_way')}
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl shadow-md shadow-blue-500/20 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Truck className="w-4 h-4" />
                    <span>Listo para Retiro (Llamar Rider)</span>
                  </button>
                )}

                {order.status === 'on_the_way' && (
                  <button
                    onClick={() => updateStatus(order.id, 'delivered')}
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl shadow-md shadow-emerald-500/20 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Marcar como Entregado</span>
                  </button>
                )}

                {order.status === 'delivered' && (
                  <div className="text-center text-xs text-emerald-600 font-bold py-1">
                    ✓ Comanda completada
                  </div>
                )}
              </div>

            </div>
          ))}
        </div>
      )}
    </div>
  );
}
