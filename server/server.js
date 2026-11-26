import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db, initDB } from './db.js';
import { authenticateToken, optionalAuth, JWT_SECRET } from './middleware/auth.js';

initDB();

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// WebSocket Broadcast
function broadcast(data) {
  const payload = JSON.stringify(data);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  });
}

// -----------------------------------------------------------------------------
// AUTH ENDPOINTS
// -----------------------------------------------------------------------------

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, phone = '', address = '' } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Nombre, email y contraseña son obligatorios.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    return res.status(409).json({ error: 'Ya existe una cuenta con este correo electrónico.' });
  }

  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(password, salt);
  const userId = `usr-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

  db.prepare(`
    INSERT INTO users (id, name, email, password_hash, phone, address)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(userId, name.trim(), normalizedEmail, passwordHash, phone, address);

  const user = { id: userId, name: name.trim(), email: normalizedEmail, phone, address };
  const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });
  res.status(201).json({ message: 'Usuario registrado con éxito', token, user });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email y contraseña requeridos.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const userRecord = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);

  if (!userRecord || !(await bcrypt.compare(password, userRecord.password_hash))) {
    return res.status(401).json({ error: 'Credenciales inválidas.' });
  }

  const user = {
    id: userRecord.id,
    name: userRecord.name,
    email: userRecord.email,
    phone: userRecord.phone,
    address: userRecord.address,
  };

  const token = jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });
  res.json({ message: 'Inicio de sesión exitoso', token, user });
});

app.get('/api/auth/me', authenticateToken, (req, res) => {
  const user = db.prepare('SELECT id, name, email, phone, address, created_at FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado' });
  res.json(user);
});

// -----------------------------------------------------------------------------
// COUPONS ENDPOINT (Fase 2)
// -----------------------------------------------------------------------------

app.post('/api/coupons/validate', (req, res) => {
  const { code, subtotal } = req.body;
  if (!code) return res.status(400).json({ error: 'Código requerido' });

  const coupon = db.prepare('SELECT * FROM coupons WHERE UPPER(code) = ? AND active = 1').get(code.toUpperCase().trim());
  if (!coupon) {
    return res.status(404).json({ error: 'Cupón inválido o expirado' });
  }

  if (subtotal && subtotal < coupon.min_spend) {
    return res.status(400).json({ 
      error: `Este cupón requiere un pedido mínimo de $${coupon.min_spend.toFixed(2)}` 
    });
  }

  res.json({
    valid: true,
    code: coupon.code,
    description: coupon.description,
    discountPercent: coupon.discount_percent,
    discountFixed: coupon.discount_fixed,
    freeDelivery: Boolean(coupon.free_delivery),
  });
});

// -----------------------------------------------------------------------------
// CATALOG ENDPOINTS
// -----------------------------------------------------------------------------

app.get('/api/categories', (req, res) => {
  const categories = db.prepare('SELECT * FROM categories').all();
  res.json(categories);
});

app.get('/api/restaurants', (req, res) => {
  const rows = db.prepare('SELECT * FROM restaurants').all();
  const restaurants = rows.map(r => ({
    id: r.id,
    name: r.name,
    rating: r.rating,
    deliveryTime: r.delivery_time,
    deliveryFee: r.delivery_fee,
    banner: r.banner,
    logo: r.logo,
    category: r.category_id,
    minOrder: r.min_order,
    featured: Boolean(r.featured),
    lat: r.lat,
    lng: r.lng,
  }));
  res.json(restaurants);
});

app.get('/api/products', (req, res) => {
  const { category, search } = req.query;
  let sql = 'SELECT * FROM products WHERE 1=1';
  const params = [];

  if (category && category !== 'all') {
    sql += ' AND category_id = ?';
    params.push(category);
  }

  if (search) {
    sql += ' AND (LOWER(name) LIKE ? OR LOWER(description) LIKE ? OR LOWER(restaurant_name) LIKE ?)';
    const q = `%${search.toLowerCase()}%`;
    params.push(q, q, q);
  }

  const rows = db.prepare(sql).all(...params);
  const products = rows.map(p => ({
    id: p.id,
    name: p.name,
    description: p.description,
    price: p.price,
    originalPrice: p.original_price,
    image: p.image,
    category: p.category_id,
    restaurantId: p.restaurant_id,
    restaurantName: p.restaurant_name,
    rating: p.rating,
    reviewsCount: p.reviews_count,
    deliveryTime: p.delivery_time,
    deliveryFee: p.delivery_fee,
    isPopular: Boolean(p.is_popular),
    discountBadge: p.discount_badge,
  }));

  res.json(products);
});

// -----------------------------------------------------------------------------
// ORDERS & MULTI-ROLE ENDPOINTS (Fase 2, 3, 4)
// -----------------------------------------------------------------------------

app.get('/api/orders/my-orders', authenticateToken, (req, res) => {
  const rows = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
  res.json(formatOrders(rows));
});

app.get('/api/orders', (req, res) => {
  const rows = db.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 50').all();
  res.json(formatOrders(rows));
});

function formatOrders(rows) {
  return rows.map(r => ({
    id: r.id,
    items: JSON.parse(r.items_json),
    subtotal: r.subtotal,
    deliveryFee: r.delivery_fee,
    tipAmount: r.tip_amount,
    discountAmount: r.discount_amount,
    couponCode: r.coupon_code,
    total: r.total,
    paymentMethod: r.payment_method,
    cashPaidWith: r.cash_paid_with,
    status: r.status,
    deliveryAddress: r.delivery_address,
    customerLat: r.customer_lat,
    customerLng: r.customer_lng,
    driver: r.driver_json ? JSON.parse(r.driver_json) : null,
    createdAt: r.created_at,
  }));
}

// Crear nuevo pedido
app.post('/api/orders', optionalAuth, (req, res) => {
  const { 
    items, 
    deliveryAddress, 
    paymentMethod = 'credit_card', 
    cashPaidWith = 0,
    tipAmount = 0, 
    couponCode = null 
  } = req.body;

  if (!items || items.length === 0) {
    return res.status(400).json({ error: 'El carrito no puede estar vacío.' });
  }

  const subtotal = items.reduce((acc, i) => acc + (i.product.price * i.quantity), 0);
  let deliveryFee = Math.min(...items.map(i => i.product.deliveryFee ?? 1.99));
  let discountAmount = 0;

  // Validate coupon if sent
  if (couponCode) {
    const coupon = db.prepare('SELECT * FROM coupons WHERE UPPER(code) = ? AND active = 1').get(couponCode.toUpperCase().trim());
    if (coupon) {
      if (coupon.free_delivery) deliveryFee = 0;
      if (coupon.discount_percent > 0) discountAmount += (subtotal * coupon.discount_percent) / 100;
      if (coupon.discount_fixed > 0) discountAmount += coupon.discount_fixed;
    }
  }

  const total = Number(Math.max(0, subtotal + deliveryFee + tipAmount - discountAmount).toFixed(2));
  const orderId = `ORD-${Math.floor(100000 + Math.random() * 900000)}`;
  const userId = req.user ? req.user.id : null;
  const address = deliveryAddress || (req.user && req.user.address) || 'Av. Corrientes 1234, 4° B';

  // Coordenadas iniciales para el mapa interactivo (Fase 3)
  const customerLat = -34.6037;
  const customerLng = -58.3816;
  const driver = {
    name: 'Carlos Mendoza',
    phone: '+54 9 11 5542-8901',
    vehicle: 'Moto Honda CB125 (Rojo)',
    lat: -34.5886, // Start near restaurant
    lng: -58.3942,
  };

  db.prepare(`
    INSERT INTO orders (
      id, user_id, items_json, subtotal, delivery_fee, tip_amount, discount_amount, coupon_code,
      total, payment_method, cash_paid_with, status, delivery_address, customer_lat, customer_lng, driver_json
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    orderId,
    userId,
    JSON.stringify(items),
    Number(subtotal.toFixed(2)),
    deliveryFee,
    tipAmount,
    Number(discountAmount.toFixed(2)),
    couponCode,
    total,
    paymentMethod,
    cashPaidWith,
    'confirming',
    address,
    customerLat,
    customerLng,
    JSON.stringify(driver)
  );

  const newOrder = {
    id: orderId,
    items,
    subtotal: Number(subtotal.toFixed(2)),
    deliveryFee,
    tipAmount,
    discountAmount: Number(discountAmount.toFixed(2)),
    couponCode,
    total,
    paymentMethod,
    cashPaidWith,
    status: 'confirming',
    deliveryAddress: address,
    customerLat,
    customerLng,
    driver,
    createdAt: new Date().toISOString(),
    estimatedMinutes: 25,
  };

  broadcast({ type: 'ORDER_CREATED', order: newOrder });

  // Simular tracking dinámico con movimiento GPS en vivo
  simulateOrderTimeline(orderId, newOrder);

  res.status(201).json(newOrder);
});

// Actualizar estado de orden manualmente (para panel Restaurante/Repartidor de Fase 4)
app.patch('/api/orders/:id/status', (req, res) => {
  const { status } = req.body;
  const { id } = req.params;

  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id);
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ error: 'Order not found' });

  const updatedOrder = formatOrders([row])[0];
  broadcast({ type: 'ORDER_UPDATED', order: updatedOrder });
  res.json(updatedOrder);
});

// Actualizar ubicación GPS real del repartidor
app.patch('/api/orders/:id/location', (req, res) => {
  const { lat, lng } = req.body;
  const { id } = req.params;

  if (typeof lat !== 'number' || typeof lng !== 'number') {
    return res.status(400).json({ error: 'lat y lng numéricos son requeridos' });
  }

  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ error: 'Order not found' });

  const driver = row.driver_json
    ? JSON.parse(row.driver_json)
    : { name: 'Carlos Mendoza', phone: '+54 9 11 5542-8901', vehicle: 'Moto Honda CB125 (Rojo)' };

  driver.lat = lat;
  driver.lng = lng;

  db.prepare('UPDATE orders SET driver_json = ? WHERE id = ?').run(JSON.stringify(driver), id);
  const updatedRow = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  const updatedOrder = formatOrders([updatedRow])[0];
  broadcast({ type: 'ORDER_UPDATED', order: updatedOrder });
  res.json(updatedOrder);
});

function simulateOrderTimeline(orderId, order) {
  // Timeline: confirming -> preparing -> on_the_way (with GPS movement) -> delivered
  setTimeout(() => {
    db.prepare('UPDATE orders SET status = ? WHERE id = ?').run('preparing', orderId);
    order.status = 'preparing';
    order.estimatedMinutes = 20;
    broadcast({ type: 'ORDER_UPDATED', order });
  }, 4000);

  setTimeout(() => {
    db.prepare('UPDATE orders SET status = ? WHERE id = ?').run('on_the_way', orderId);
    order.status = 'on_the_way';
    order.estimatedMinutes = 12;
    broadcast({ type: 'ORDER_UPDATED', order });

    // GPS Step 1 (Movement halfway)
    setTimeout(() => {
      if (order.driver) {
        order.driver.lat = -34.5960;
        order.driver.lng = -58.3880;
        order.estimatedMinutes = 6;
        db.prepare('UPDATE orders SET driver_json = ? WHERE id = ?').run(JSON.stringify(order.driver), orderId);
        broadcast({ type: 'ORDER_UPDATED', order });
      }
    }, 5000);

    // GPS Step 2 (Arriving)
    setTimeout(() => {
      if (order.driver) {
        order.driver.lat = -34.6025;
        order.driver.lng = -58.3825;
        order.estimatedMinutes = 2;
        db.prepare('UPDATE orders SET driver_json = ? WHERE id = ?').run(JSON.stringify(order.driver), orderId);
        broadcast({ type: 'ORDER_UPDATED', order });
      }
    }, 10000);

  }, 10000);

  setTimeout(() => {
    db.prepare('UPDATE orders SET status = ? WHERE id = ?').run('delivered', orderId);
    order.status = 'delivered';
    order.estimatedMinutes = 0;
    broadcast({ type: 'ORDER_UPDATED', order });
  }, 26000);
}

// WebSocket connection handler
wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ type: 'CONNECTED', message: 'Conectado a PedidosYa Realtime Engine' }));
});

// Serve static frontend build (dist/) in production
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distPath = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

server.listen(PORT, () => {
  console.log(`🚀 PedidosYa Backend Server corriendo en http://localhost:${PORT}`);
  console.log(`📡 WebSocket Realtime disponible en ws://localhost:${PORT}`);
});
