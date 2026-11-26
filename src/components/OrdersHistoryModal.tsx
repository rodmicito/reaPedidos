import { useState, useEffect } from 'react';
import { X, MapPin } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Order } from '../types';

interface OrdersHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

import { API_BASE } from '../config';

export function OrdersHistoryModal({ isOpen, onClose }: OrdersHistoryModalProps) {
  const { token, user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    if (!isOpen || !token) return;

    setLoading(true);
    fetch(`${API_BASE}/orders/my-orders`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setOrders(data))
      .catch((err) => console.error('Error fetching orders:', err))
      .finally(() => setLoading(false));
  }, [isOpen, token]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl relative max-h-[85vh] flex flex-col animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-xl font-black text-slate-900">Mis Pedidos Realizados</h2>
            <p className="text-xs text-slate-500">Historial persistido en la base de datos de {user?.name}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content List */}
        <div className="overflow-y-auto flex-1 py-4 space-y-4">
          {loading ? (
            <div className="py-16 text-center space-y-2">
              <div className="inline-block w-7 h-7 border-3 border-red-600 border-t-transparent rounded-full animate-spin" />
              <p className="text-xs text-slate-400 font-bold">Cargando tus pedidos...</p>
            </div>
          ) : orders.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-16 h-16 bg-slate-100 rounded-3xl flex items-center justify-center mx-auto text-2xl">
                📦
              </div>
              <h3 className="font-bold text-slate-800 text-sm">No tienes pedidos registrados</h3>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">
                Los pedidos que realices mientras tengas tu sesión activa aparecerán aquí para siempre.
              </p>
            </div>
          ) : (
            orders.map((order) => (
              <div
                key={order.id}
                className="bg-slate-50 border border-slate-200/70 rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-700 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                      #{order.id}
                    </span>
                    <span className="text-slate-400">
                      {order.createdAt ? new Date(order.createdAt).toLocaleDateString() : 'Hoy'}
                    </span>
                  </div>

                  <span className={`px-2.5 py-0.5 rounded-full font-black text-[10px] uppercase tracking-wider ${
                    order.status === 'delivered' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                  }`}>
                    {order.status === 'delivered' ? 'Entregado' : order.status}
                  </span>
                </div>

                {/* Items */}
                <div className="space-y-1.5 pt-1">
                  {order.items.map((it, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs text-slate-700">
                      <span className="truncate pr-2">
                        <strong className="text-red-600 font-bold">{it.quantity}x</strong> {it.product.name}
                      </span>
                      <span className="font-semibold text-slate-900 shrink-0">
                        ${(it.product.price * it.quantity).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1 text-slate-500 text-[11px] truncate max-w-[200px]">
                    <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                    <span className="truncate">{order.deliveryAddress}</span>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 uppercase font-bold mr-1">Total:</span>
                    <span className="font-black text-sm text-slate-900">${order.total.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-100 text-right">
          <button
            onClick={onClose}
            className="px-5 py-2 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition"
          >
            Cerrar
          </button>
        </div>

      </div>
    </div>
  );
}
