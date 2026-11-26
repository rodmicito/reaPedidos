import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.join(__dirname, 'data', 'pedidosya.db');
export const db = new Database(dbPath);

// Enable WAL mode for high performance
db.pragma('journal_mode = WAL');

// Initialize schema
export function initDB() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      phone TEXT,
      address TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      icon TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS restaurants (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      rating REAL NOT NULL,
      delivery_time TEXT NOT NULL,
      delivery_fee REAL NOT NULL,
      banner TEXT NOT NULL,
      logo TEXT NOT NULL,
      category_id TEXT NOT NULL,
      min_order REAL NOT NULL,
      featured INTEGER DEFAULT 0,
      lat REAL DEFAULT -34.5986,
      lng REAL DEFAULT -58.3842
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      price REAL NOT NULL,
      original_price REAL,
      image TEXT NOT NULL,
      category_id TEXT NOT NULL,
      restaurant_id TEXT NOT NULL,
      restaurant_name TEXT NOT NULL,
      rating REAL NOT NULL,
      reviews_count INTEGER DEFAULT 0,
      delivery_time TEXT NOT NULL,
      delivery_fee REAL NOT NULL,
      is_popular INTEGER DEFAULT 0,
      discount_badge TEXT
    );

    CREATE TABLE IF NOT EXISTS coupons (
      code TEXT PRIMARY KEY,
      discount_percent REAL DEFAULT 0,
      discount_fixed REAL DEFAULT 0,
      free_delivery INTEGER DEFAULT 0,
      min_spend REAL DEFAULT 0,
      description TEXT NOT NULL,
      active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      items_json TEXT NOT NULL,
      subtotal REAL NOT NULL,
      delivery_fee REAL NOT NULL,
      tip_amount REAL DEFAULT 0,
      discount_amount REAL DEFAULT 0,
      coupon_code TEXT,
      total REAL NOT NULL,
      payment_method TEXT NOT NULL,
      cash_paid_with REAL,
      status TEXT NOT NULL,
      delivery_address TEXT NOT NULL,
      customer_lat REAL DEFAULT -34.6037,
      customer_lng REAL DEFAULT -58.3816,
      driver_json TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Migrate missing columns on existing orders table (Fase 2 & 3)
  const orderCols = db.prepare("PRAGMA table_info(orders)").all().map(c => c.name);
  const migrations = [
    ['tip_amount', 'REAL DEFAULT 0'],
    ['discount_amount', 'REAL DEFAULT 0'],
    ['coupon_code', 'TEXT'],
    ['payment_method', "TEXT NOT NULL DEFAULT 'credit_card'"],
    ['cash_paid_with', 'REAL'],
    ['customer_lat', 'REAL DEFAULT -34.6037'],
    ['customer_lng', 'REAL DEFAULT -58.3816'],
  ];
  for (const [col, def] of migrations) {
    if (!orderCols.includes(col)) {
      db.exec(`ALTER TABLE orders ADD COLUMN ${col} ${def}`);
    }
  }

  seedInitialData();
}

function seedInitialData() {
  // Check if coupons exist
  const couponCount = db.prepare('SELECT count(*) as count FROM coupons').get();
  if (couponCount.count === 0) {
    const insertCoupon = db.prepare(`
      INSERT INTO coupons (code, discount_percent, discount_fixed, free_delivery, min_spend, description, active)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertCoupon.run('PROMO20', 20, 0, 0, 10, '20% OFF en tu compra', 1);
    insertCoupon.run('ENVIOGRATIS', 0, 0, 1, 0, 'Envío 100% Gratis', 1);
    insertCoupon.run('BIENVENIDO', 0, 4.0, 0, 12, '$4.00 de descuento de bienvenida', 1);
  }

  // Categories seed
  const catCount = db.prepare('SELECT count(*) as count FROM categories').get();
  if (catCount.count === 0) {
    const insertCategory = db.prepare('INSERT INTO categories (id, name, icon) VALUES (?, ?, ?)');
    const initialCategories = [
      ['all', 'Todos', '🍽️'],
      ['burgers', 'Hamburguesas', '🍔'],
      ['pizza', 'Pizzas', '🍕'],
      ['sushi', 'Sushi & Asiática', '🍣'],
      ['chicken', 'Pollo Frito', '🍗'],
      ['drinks', 'Bebidas & Postres', '🧋'],
      ['market', 'Super & Kiosco', '🛒'],
    ];
    for (const cat of initialCategories) {
      insertCategory.run(cat[0], cat[1], cat[2]);
    }
  }

  // Restaurants seed
  const resCount = db.prepare('SELECT count(*) as count FROM restaurants').get();
  if (resCount.count === 0) {
    const insertRestaurant = db.prepare(`
      INSERT INTO restaurants (id, name, rating, delivery_time, delivery_fee, banner, logo, category_id, min_order, featured, lat, lng)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertRestaurant.run(
      'res-1', 'Burger Brothers Gourmet', 4.8, '25-35 min', 1.99,
      'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=150&q=80',
      'burgers', 8.0, 1, -34.5886, -58.3942
    );
    insertRestaurant.run(
      'res-2', 'Bella Napoli Trattoria', 4.9, '30-45 min', 2.49,
      'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=150&q=80',
      'pizza', 12.0, 1, -34.6012, -58.3756
    );
    insertRestaurant.run(
      'res-3', 'Tokyo Roll Master', 4.7, '35-50 min', 0,
      'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1617196034796-73dfa7b1fd56?auto=format&fit=crop&w=150&q=80',
      'sushi', 15.0, 1, -34.5930, -58.3880
    );
    insertRestaurant.run(
      'res-4', 'Crispy Wings & Beer', 4.6, '20-30 min', 1.50,
      'https://images.unsplash.com/photo-1527477321055-43615862e771?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=150&q=80',
      'chicken', 10.0, 0, -34.6110, -58.3790
    );
  }

  // Products seed
  const prodCount = db.prepare('SELECT count(*) as count FROM products').get();
  if (prodCount.count === 0) {
    const insertProduct = db.prepare(`
      INSERT INTO products (id, name, description, price, original_price, image, category_id, restaurant_id, restaurant_name, rating, reviews_count, delivery_time, delivery_fee, is_popular, discount_badge)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertProduct.run(
      'prod-1', 'Monster Bacon Cheddar Smash',
      'Doble medallón smash, queso cheddar abundante, bacon crocante y salsa de la casa.',
      8.99, 11.50,
      'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80',
      'burgers', 'res-1', 'Burger Brothers Gourmet', 4.9, 342, '25-35 min', 1.99, 1, '22% OFF'
    );
    insertProduct.run(
      'prod-2', 'Truffle Mushroom Burger',
      'Carne de novillo, provolone ahumado, champiñones salteados y mayonesa trufada.',
      9.99, null,
      'https://images.unsplash.com/photo-1586190848861-99aa4a171e90?auto=format&fit=crop&w=600&q=80',
      'burgers', 'res-1', 'Burger Brothers Gourmet', 4.8, 198, '25-35 min', 1.99, 1, null
    );
    insertProduct.run(
      'prod-3', 'Pizza Margherita Di Bufala Artesanal',
      'Masa madre 48hs, salsa pomodoro San Marzano, mozzarella di bufala y albahaca fresca.',
      12.50, 15.00,
      'https://images.unsplash.com/photo-1604382354936-07c5d9983bd3?auto=format&fit=crop&w=600&q=80',
      'pizza', 'res-2', 'Bella Napoli Trattoria', 4.9, 512, '30-45 min', 2.49, 1, '15% OFF'
    );
    insertProduct.run(
      'prod-4', 'Combo Sushi Premium Salmon Lover (24 Piezas)',
      'Mix de rolls, nigiris flambeados, spicy salmon tartare y geishas de langostino.',
      18.99, 24.00,
      'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?auto=format&fit=crop&w=600&q=80',
      'sushi', 'res-3', 'Tokyo Roll Master', 4.9, 415, '35-50 min', 0, 1, 'ENVÍO GRATIS'
    );
    insertProduct.run(
      'prod-5', 'Crispy Chicken Wings BBQ (12u)',
      'Alitas crocantes bañadas en barbecue ahumada casera con dip blue cheese.',
      10.50, null,
      'https://images.unsplash.com/photo-1527477321055-43615862e771?auto=format&fit=crop&w=600&q=80',
      'chicken', 'res-4', 'Crispy Wings & Beer', 4.6, 185, '20-30 min', 1.50, 0, null
    );
    insertProduct.run(
      'prod-6', 'Volcán de Dulce de Leche',
      'Bizcocho tibio relleno de dulce de leche colonial fundido con bocha de crema americana.',
      4.80, null,
      'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=600&q=80',
      'drinks', 'res-1', 'Burger Brothers Gourmet', 4.9, 97, '25-35 min', 1.99, 1, null
    );
  }
}
