import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Driver } from '../types';

interface OrderTrackingMapProps {
  customerLat?: number;
  customerLng?: number;
  driver?: Driver;
  restaurantLat?: number;
  restaurantLng?: number;
  restaurantName?: string;
  orderStatus: string;
}

export function OrderTrackingMap({
  customerLat = -34.6037,
  customerLng = -58.3816,
  driver,
  restaurantLat = -34.5886,
  restaurantLng = -58.3942,
  restaurantName = 'Restaurante',
  orderStatus,
}: OrderTrackingMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const driverMarkerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (!mapContainerRef.current) return;

    // Center between restaurant and customer
    const midLat = (restaurantLat + customerLat) / 2;
    const midLng = (restaurantLng + customerLng) / 2;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        zoomControl: false,
        attributionControl: false,
      }).setView([midLat, midLng], 14);

      // OpenStreetMap Standard Tiles (sin API key requerida)
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
      }).addTo(map);

      // Restaurant Icon
      const restoIcon = L.divIcon({
        className: 'custom-map-pin',
        html: `<div style="background-color: #ef4444; width: 34px; height: 34px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-size: 16px; border: 3px solid white; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.2);">🍔</div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
      });

      L.marker([restaurantLat, restaurantLng], { icon: restoIcon })
        .addTo(map)
        .bindPopup(`<b>${restaurantName}</b><br>Preparando pedido`);

      // Customer Icon
      const customerIcon = L.divIcon({
        className: 'custom-map-pin',
        html: `<div style="background-color: #10b981; width: 34px; height: 34px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-size: 16px; border: 3px solid white; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.2);">🏠</div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
      });

      L.marker([customerLat, customerLng], { icon: customerIcon })
        .addTo(map)
        .bindPopup(`<b>Tu Dirección</b><br>Punto de entrega`);

      // Dotted Route Polyline
      L.polyline(
        [
          [restaurantLat, restaurantLng],
          [midLat, midLng],
          [customerLat, customerLng],
        ],
        { color: '#ef4444', weight: 4, dashArray: '6, 8', opacity: 0.7 }
      ).addTo(map);

      mapInstanceRef.current = map;
    }

    return () => {
      // Map cleanup if needed
    };
  }, [customerLat, customerLng, restaurantLat, restaurantLng, restaurantName]);

  // Update Driver Marker on Live Location change
  useEffect(() => {
    if (!mapInstanceRef.current || !driver) return;

    const driverIcon = L.divIcon({
      className: 'driver-live-pin',
      html: `<div style="background-color: #1e293b; width: 38px; height: 38px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-size: 18px; border: 3px solid #ef4444; box-shadow: 0 0 15px rgba(239, 68, 68, 0.6); animation: pulse 2s infinite;">🏍️</div>`,
      iconSize: [38, 38],
      iconAnchor: [19, 19],
    });

    if (!driverMarkerRef.current) {
      driverMarkerRef.current = L.marker([driver.lat, driver.lng], { icon: driverIcon })
        .addTo(mapInstanceRef.current)
        .bindPopup(`<b>${driver.name}</b><br>${driver.vehicle}`);
    } else {
      driverMarkerRef.current.setLatLng([driver.lat, driver.lng]);
    }
  }, [driver]);

  return (
    <div className="relative w-full h-56 sm:h-72 rounded-2xl overflow-hidden border border-slate-200 shadow-inner">
      <div ref={mapContainerRef} className="w-full h-full z-0" />
      
      {/* Live Badge Overlay */}
      <div className="absolute top-3 left-3 z-10 bg-white/95 backdrop-blur-md px-3 py-1.5 rounded-xl shadow-md border border-slate-200/80 flex items-center gap-2">
        <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-ping"></span>
        <span className="text-xs font-black text-slate-800 tracking-tight">
          {orderStatus === 'on_the_way' ? 'Repartidor en Movimiento GPS' : 'Ruta estimada de entrega'}
        </span>
      </div>

      {driver && (
        <div className="absolute bottom-3 right-3 z-10 bg-slate-900/90 text-white backdrop-blur-md px-3 py-1.5 rounded-xl shadow-md text-[11px] font-bold">
          📍 Conductor: {driver.name} ({driver.vehicle})
        </div>
      )}
    </div>
  );
}
