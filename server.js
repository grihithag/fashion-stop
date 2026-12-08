const path = require("node:path");
const { existsSync, mkdirSync } = require("node:fs");
const { randomBytes } = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
const express = require("express");
const rateLimit = require("express-rate-limit");
const helmet = require("helmet");
const { z } = require("zod");

const ROOT = __dirname;
if (existsSync(path.join(ROOT, ".env"))) process.loadEnvFile(path.join(ROOT, ".env"));
const SIZES = ["XS", "S", "M", "L", "XL"];
const FREE_SHIPPING_THRESHOLD_CENTS = 500000;
const SHIPPING_CENTS = 19900;
const SESSION_COOKIE = "ff_session";

const seedProducts = [
  { id: 1, slug: "sunday-midi", name: "The Sunday Midi", priceCents: 1062400, color: "Denim", colorHex: "#71808b", category: "Everyday", label: "Bestseller", image: "photo-1591369822096-ffd140ec948f", imagePosition: "center 30%", lastPiece: false },
  { id: 2, slug: "petal-wrap", name: "Petal Wrap Dress", priceCents: 1278200, color: "Blush", colorHex: "#d49a91", category: "New in", label: "Just arrived", image: "photo-1596783074918-c84cb06531ca", imagePosition: "center 34%", lastPiece: false },
  { id: 3, slug: "dinner-date", name: "The Dinner Date", priceCents: 1560400, color: "Plum", colorHex: "#692c4d", category: "Occasion", label: "", image: "photo-1566174053879-31528523f8ae", imagePosition: "center 32%", lastPiece: false },
  { id: 4, slug: "sunday-in-bloom", name: "Sunday in Bloom", priceCents: 1145400, color: "Red floral", colorHex: "#a43f32", category: "Everyday", label: "", image: "photo-1572804013427-4d7ca7268217", imagePosition: "center 32%", lastPiece: false },
  { id: 5, slug: "afterglow-slip", name: "The Afterglow Slip", priceCents: 1427600, color: "Cinnamon", colorHex: "#aa6953", category: "Occasion", label: "Low stock", image: "photo-1595777457583-95e059d581b8", imagePosition: "center 35%", lastPiece: true },
  { id: 6, slug: "easy-shirt-dress", name: "Easy Does It Shirt Dress", priceCents: 979400, color: "Ivory", colorHex: "#e7e1d7", category: "New in", label: "New color", image: "photo-1632149877166-f75d49000351", imagePosition: "center 38%", lastPiece: false },
  { id: 7, slug: "little-wildflower", name: "The Little Wildflower", priceCents: 1211800, color: "Sky blue", colorHex: "#8eaebe", category: "Everyday", label: "", image: "photo-1539008835657-9e8e9680c956", imagePosition: "center 34%", lastPiece: true },
  { id: 8, slug: "one-more-toast", name: "One More Toast", priceCents: 1643400, color: "Cherry red", colorHex: "#a43f32", category: "Occasion", label: "Just arrived", image: "photo-1550614000-4895a10e1bfd", imagePosition: "center 36%", lastPiece: false },
  { id: 9, slug: "amalfi-linen-midi", name: "The Amalfi Linen Midi", priceCents: 1178600, color: "Ivory", colorHex: "#e8e0d1", category: "Vacation", label: "Light & lovely", image: "photo-1496747611176-843222e1e57c", imagePosition: "center 32%", lastPiece: false },
  { id: 10, slug: "studio-shirt-dress", name: "The Studio Shirt Dress", priceCents: 1128800, color: "Burgundy", colorHex: "#702d48", category: "Workwear", label: "An everyday essential", image: "photo-1585487000160-6ebcfceb0d03", imagePosition: "center 30%", lastPiece: false },
  { id: 11, slug: "coastline-maxi", name: "The Coastline Maxi", priceCents: 1394400, color: "Teal", colorHex: "#188e91", category: "Vacation", label: "Just arrived", image: "photo-1495385794356-15371f348c31", imagePosition: "center 32%", lastPiece: false },
  { id: 12, slug: "rose-garden-wrap", name: "The Rose Garden Wrap", priceCents: 1527200, color: "Ivory", colorHex: "#eee9df", category: "Wedding guest", label: "Made to celebrate", image: "photo-1515372039744-b8f02a3ae446", imagePosition: "center 34%", lastPiece: false },
  { id: 13, slug: "midnight-slip", name: "The Midnight Slip", priceCents: 1477400, color: "Black", colorHex: "#302f2d", category: "Evening", label: "After dark", image: "photo-1566206091558-7f218b696731", imagePosition: "center 32%", lastPiece: false },
  { id: 14, slug: "meadow-ceremony-midi", name: "The Meadow Ceremony Midi", priceCents: 1610200, color: "Blue", colorHex: "#8199ae", category: "Wedding guest", label: "A lovely entrance", image: "photo-1539109136881-3be0616acf4b", imagePosition: "center 34%", lastPiece: false },
  { id: 15, slug: "saturday-picnic-dress", name: "The Saturday Picnic Dress", priceCents: 1029200, color: "Red", colorHex: "#b73128", category: "Weekend", label: "Easy days", image: "photo-1485230895905-ec40ba36b9bc", imagePosition: "center 34%", lastPiece: false },
  { id: 16, slug: "city-column-dress", name: "The City Column Dress", priceCents: 1261600, color: "Red", colorHex: "#a43f32", category: "Workwear", label: "Polished & easy", image: "photo-1529139574466-a303027c1d8b", imagePosition: "center 32%", lastPiece: false },
  { id: 17, slug: "sunbeam-two-piece", name: "The Sunbeam Two-Piece", priceCents: 1311400, color: "Marigold", colorHex: "#e3ad20", category: "Sets", label: "The co-ord edit", image: "photo-1515886657613-9f3515b0c78f", imagePosition: "center 32%", lastPiece: false },
  { id: 18, slug: "contrast-co-ord", name: "The Contrast Co-ord", priceCents: 1361200, color: "Black & white", colorHex: "#3a3836", category: "Sets", label: "Wear together or apart", image: "photo-1509631179647-0177331693ae", imagePosition: "center 32%", lastPiece: false },
  { id: 19, slug: "riviera-set", name: "The Riviera Set", priceCents: 1427600, color: "Green & stripe", colorHex: "#557451", category: "Sets", label: "Two-piece look", image: "photo-1469334031218-e382a71b716b", imagePosition: "center 32%", lastPiece: false },
  { id: 20, slug: "denim-duo", name: "The Denim Duo", priceCents: 1228400, color: "Washed denim", colorHex: "#708394", category: "Sets", label: "A fresh classic", image: "photo-1503342217505-b0a15ec3261c", imagePosition: "center 32%", lastPiece: false },
  { id: 21, slug: "noor-anarkali", name: "Noor Hand-Embroidered Anarkali", priceCents: 699900, color: "Rose pink", colorHex: "#be6b79", category: "Indian wear", label: "Festive favorite", image: "19956008", imagePosition: "center 30%", lastPiece: false },
  { id: 22, slug: "zariya-kurta-set", name: "Zariya Printed Kurta Set", priceCents: 349900, color: "Saffron", colorHex: "#d98b31", category: "Kurta sets", label: "New in", image: "28213774", imagePosition: "center 28%", lastPiece: false },
  { id: 23, slug: "meenakari-lehenga", name: "Meenakari Bridal Lehenga", priceCents: 1899900, color: "Ruby red", colorHex: "#9f1d35", category: "Lehengas", label: "Bridal edit", image: "14952771", imagePosition: "center 26%", lastPiece: false },
  { id: 24, slug: "nira-silk-saree", name: "Nira Banarasi Silk Saree", priceCents: 849900, color: "Blue", colorHex: "#3e6094", category: "Sarees", label: "Silk collection", image: "28517491", imagePosition: "center 28%", lastPiece: false },
  { id: 25, slug: "saaz-indowestern", name: "Saaz Velvet Indo-Western", priceCents: 749900, color: "Indigo", colorHex: "#31466f", category: "Indian wear", label: "Occasion wear", image: "12461121", imagePosition: "center 32%", lastPiece: false },
  { id: 26, slug: "gulab-chikankari", name: "Gulab Floral Kurta Set", priceCents: 429900, color: "Floral blue", colorHex: "#728ca8", category: "Kurta sets", label: "Handcrafted", image: "25632766", imagePosition: "center 30%", lastPiece: false },
  { id: 27, slug: "rangrez-sharara", name: "Rangrez Mirror-Work Sharara", priceCents: 579900, color: "Fuchsia", colorHex: "#b83d72", category: "Indian wear", label: "Party edit", image: "13636095", imagePosition: "center 28%", lastPiece: false },
  { id: 28, slug: "kaashi-organza-saree", name: "Kaashi Organza Saree", priceCents: 629900, color: "Ivory gold", colorHex: "#d2b36a", category: "Sarees", label: "Limited piece", image: "7920055", imagePosition: "center 30%", lastPiece: true },
  { id: 29, slug: "kumkum-crop-lehenga", name: "Kumkum Festive Crop Lehenga", priceCents: 949900, color: "Marigold", colorHex: "#e0a12b", category: "Lehengas", label: "Just arrived", image: "5393856", imagePosition: "center 28%", lastPiece: false },
  { id: 30, slug: "palash-cotton-suit", name: "Palash Cotton Suit Set", priceCents: 299900, color: "Forest green", colorHex: "#496b4d", category: "Kurta sets", label: "Everyday Indian", image: "31861623", imagePosition: "center 32%", lastPiece: false },
  { id: 31, slug: "arya-kurta", name: "Arya Embroidered Orange Kurta", priceCents: 399900, color: "Orange", colorHex: "#c87932", category: "Men", label: "Wedding edit", image: "7956933", imagePosition: "center 28%", lastPiece: false },
  { id: 32, slug: "veer-nehru-jacket", name: "Veer Festive Yellow Kurta Set", priceCents: 549900, color: "Yellow", colorHex: "#d9a51f", category: "Men", label: "New in", image: "29138637", imagePosition: "center 30%", lastPiece: false },
  { id: 33, slug: "kabir-linen-shirt", name: "Kabir White Linen Shirt", priceCents: 249900, color: "White", colorHex: "#e8e4da", category: "Men", label: "Everyday classic", image: "9637778", imagePosition: "center 30%", lastPiece: false },
  { id: 34, slug: "raj-bandhgala", name: "Rajiv Wedding Sherwani", priceCents: 799900, color: "Wine", colorHex: "#6f263d", category: "Men", label: "Occasion wear", image: "5465927", imagePosition: "center 28%", lastPiece: false },
  { id: 35, slug: "aditya-casual-set", name: "Aditya Casual Cotton Shirt", priceCents: 299900, color: "White", colorHex: "#e7e1d7", category: "Men", label: "Weekend edit", image: "17728717", imagePosition: "center 32%", lastPiece: false },
  { id: 36, slug: "chotu-lehenga", name: "Tara Twirl Kids Lehenga", priceCents: 279900, color: "Orange & green", colorHex: "#b76436", category: "Kids", label: "Festive favorite", image: "12100636", imagePosition: "center 28%", lastPiece: false },
  { id: 37, slug: "mintu-sherwani", name: "Mintu Junior Sherwani", priceCents: 349900, color: "Ivory gold", colorHex: "#cbb57a", category: "Kids", label: "Mini occasion", image: "40964799", imagePosition: "center 28%", lastPiece: false },
  { id: 38, slug: "pari-anarkali", name: "Pari Green Kids Anarkali", priceCents: 229900, color: "Green", colorHex: "#56824b", category: "Kids", label: "New in", image: "11392710", imagePosition: "center 28%", lastPiece: false },
  { id: 39, slug: "aarav-ethnic-set", name: "Aarav Cotton Ethnic Set", priceCents: 199900, color: "Saffron", colorHex: "#d49438", category: "Kids", label: "Everyday Indian", image: "17015449", imagePosition: "center 30%", lastPiece: false },
  { id: 40, slug: "meera-party-frock", name: "Meera Polka-Dot Party Dress", priceCents: 249900, color: "Black & white", colorHex: "#383838", category: "Kids", label: "Party edit", image: "9998353", imagePosition: "center 30%", lastPiece: false }
];

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function openDatabase(filePath = process.env.DB_FILE || "./data/store.sqlite") {
  const resolvedPath = path.resolve(ROOT, filePath);
  mkdirSync(path.dirname(resolvedPath), { recursive: true });
  const database = new DatabaseSync(resolvedPath);
  initializeDatabase(database);
  seedDatabase(database);
  return database;
}

function initializeDatabase(database) {
  database.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
      color TEXT NOT NULL,
      color_hex TEXT NOT NULL,
      category TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT '',
      image TEXT NOT NULL,
      image_position TEXT NOT NULL,
      last_piece INTEGER NOT NULL DEFAULT 0 CHECK (last_piece IN (0, 1))
    );

    CREATE TABLE IF NOT EXISTS inventory (
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      size TEXT NOT NULL CHECK (size IN ('XS', 'S', 'M', 'L', 'XL')),
      quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
      PRIMARY KEY (product_id, size)
    );

    CREATE TABLE IF NOT EXISTS carts (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS cart_items (
      cart_id TEXT NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id),
      size TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 10),
      PRIMARY KEY (cart_id, product_id, size),
      FOREIGN KEY (product_id, size) REFERENCES inventory(product_id, size)
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY,
      reference TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      city TEXT NOT NULL,
      region TEXT NOT NULL,
      postal_code TEXT NOT NULL,
      subtotal_cents INTEGER NOT NULL CHECK (subtotal_cents >= 0),
      shipping_cents INTEGER NOT NULL CHECK (shipping_cents >= 0),
      total_cents INTEGER NOT NULL CHECK (total_cents >= 0),
      payment_method TEXT NOT NULL CHECK (payment_method = 'cash_on_delivery'),
      status TEXT NOT NULL DEFAULT 'confirmed',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id),
      product_name TEXT NOT NULL,
      size TEXT NOT NULL,
      unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
      quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 10)
    );
  `);
}

function runTransaction(database, operation) {
  database.exec("BEGIN IMMEDIATE");
  try {
    const result = operation();
    database.exec("COMMIT");
    return result;
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

function seedDatabase(database) {
  const insertProduct = database.prepare(`
    INSERT INTO products (id, slug, name, price_cents, color, color_hex, category, label, image, image_position, last_piece)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (id) DO UPDATE SET
      slug = excluded.slug,
      name = excluded.name,
      price_cents = excluded.price_cents,
      color = excluded.color,
      color_hex = excluded.color_hex,
      category = excluded.category,
      label = excluded.label,
      image = excluded.image,
      image_position = excluded.image_position,
      last_piece = excluded.last_piece
  `);
  const insertInventory = database.prepare("INSERT OR IGNORE INTO inventory (product_id, size, quantity) VALUES (?, ?, ?)");
  runTransaction(database, () => {
    for (const product of seedProducts) {
      insertProduct.run(product.id, product.slug, product.name, product.priceCents, product.color, product.colorHex,
        product.category, product.label, product.image, product.imagePosition, Number(product.lastPiece));
      const startingQuantity = product.lastPiece || product.label === "Low stock" ? 2 : 10;
      for (const size of SIZES) insertInventory.run(product.id, size, startingQuantity);
    }
  });
}

function validate(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) {
    const message = result.error.issues.map(issue => `${issue.path.join(".")}: ${issue.message}`).join("; ");
    throw new HttpError(400, message);
  }
  return result.data;
}

function readCartId(request, response, database) {
  const cookie = request.headers.cookie?.split(";").map(value => value.trim()).find(value => value.startsWith(`${SESSION_COOKIE}=`));
  const requestedId = cookie?.slice(SESSION_COOKIE.length + 1);
  const existing = /^[a-f0-9]{64}$/.test(requestedId || "")
    ? database.prepare("SELECT id FROM carts WHERE id = ?").get(requestedId)
    : null;
  if (existing) return existing.id;

  const cartId = randomBytes(32).toString("hex");
  database.prepare("INSERT INTO carts (id) VALUES (?)").run(cartId);
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  response.append("Set-Cookie", `${SESSION_COOKIE}=${cartId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${secure}`);
  return cartId;
}

function getProducts(database) {
  const products = database.prepare("SELECT * FROM products ORDER BY id").all();
  const getSizes = database.prepare("SELECT size, quantity FROM inventory WHERE product_id = ? ORDER BY CASE size WHEN 'XS' THEN 1 WHEN 'S' THEN 2 WHEN 'M' THEN 3 WHEN 'L' THEN 4 ELSE 5 END");
  return products.map(product => ({
    id: product.id,
    slug: product.slug,
    name: product.name,
    priceCents: product.price_cents,
    color: product.color,
    colorHex: product.color_hex,
    category: product.category,
    label: product.label,
    image: product.image,
    imagePosition: product.image_position,
    lastPiece: Boolean(product.last_piece),
    sizes: getSizes.all(product.id).map(({ size, quantity }) => ({ size, inStock: quantity > 0 }))
  }));
}

function shippingFor(subtotalCents) {
  return subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : SHIPPING_CENTS;
}

function getCart(database, cartId) {
  const items = database.prepare(`
    SELECT ci.product_id, ci.size, ci.quantity, p.slug, p.name, p.price_cents,
      p.color, p.image, p.image_position, inventory.quantity AS stock
    FROM cart_items ci
    JOIN products p ON p.id = ci.product_id
    JOIN inventory ON inventory.product_id = ci.product_id AND inventory.size = ci.size
    WHERE ci.cart_id = ?
    ORDER BY ci.rowid
  `).all(cartId).map(item => ({
    productId: item.product_id,
    slug: item.slug,
    name: item.name,
    priceCents: item.price_cents,
    color: item.color,
    image: item.image,
    imagePosition: item.image_position,
    size: item.size,
    quantity: item.quantity,
    stock: item.stock,
    lineTotalCents: item.price_cents * item.quantity
  }));
  const itemCount = items.reduce((total, item) => total + item.quantity, 0);
  const subtotalCents = items.reduce((total, item) => total + item.lineTotalCents, 0);
  const shippingCents = items.length ? shippingFor(subtotalCents) : 0;
  return { items, itemCount, subtotalCents, shippingCents, totalCents: subtotalCents + shippingCents };
}

const cartItemSchema = z.object({
  productId: z.number().int().positive(),
  size: z.enum(SIZES),
  quantity: z.number().int().min(1).max(10).default(1)
}).strict();

const quantitySchema = z.object({
  productId: z.number().int().positive(),
  size: z.enum(SIZES),
  quantity: z.number().int().min(0).max(10)
}).strict();

const checkoutSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(7).max(25).regex(/^[+()0-9 .-]+$/),
  address: z.string().trim().min(5).max(180),
  city: z.string().trim().min(2).max(90),
  region: z.string().trim().min(2).max(90),
  postalCode: z.string().trim().min(3).max(16),
  paymentMethod: z.literal("cash_on_delivery")
}).strict();

function createApp(database) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", process.env.NODE_ENV === "production" ? 1 : false);
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        "default-src": ["'self'"],
        "base-uri": ["'self'"],
        "connect-src": ["'self'"],
        "font-src": ["'self'", "https://fonts.gstatic.com"],
        "form-action": ["'self'"],
        "frame-ancestors": ["'none'"],
        "img-src": ["'self'", "https://images.unsplash.com", "https://images.pexels.com", "data:"],
        "object-src": ["'none'"],
        "script-src": ["'self'"],
        "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        "upgrade-insecure-requests": process.env.NODE_ENV === "production" ? [] : null
      }
    }
  }));
  app.use(express.json({ limit: "16kb" }));

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 120,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many requests. Please try again shortly." }
  });
  const checkoutLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many checkout attempts. Please try again shortly." }
  });
  app.use("/api", apiLimiter);

  app.get("/", (request, response) => response.sendFile(path.join(ROOT, "index.html")));
  app.get("/store.js", (request, response) => response.sendFile(path.join(ROOT, "public", "store.js")));
  app.get("/api/health", (request, response) => response.json({ status: "ok" }));
  app.get("/api/products", (request, response) => response.json({ products: getProducts(database) }));

  app.get("/api/cart", (request, response) => {
    const cartId = readCartId(request, response, database);
    response.json({ cart: getCart(database, cartId) });
  });

  app.post("/api/cart/items", (request, response) => {
    const item = validate(cartItemSchema, request.body);
    const cartId = readCartId(request, response, database);
    const stock = database.prepare("SELECT quantity FROM inventory WHERE product_id = ? AND size = ?").get(item.productId, item.size);
    if (!stock) throw new HttpError(404, "That dress or size is not available.");
    const current = database.prepare("SELECT quantity FROM cart_items WHERE cart_id = ? AND product_id = ? AND size = ?").get(cartId, item.productId, item.size)?.quantity || 0;
    if (current + item.quantity > Math.min(stock.quantity, 10)) throw new HttpError(409, "There is not enough stock for that quantity.");
    database.prepare(`
      INSERT INTO cart_items (cart_id, product_id, size, quantity) VALUES (?, ?, ?, ?)
      ON CONFLICT (cart_id, product_id, size) DO UPDATE SET quantity = excluded.quantity
    `).run(cartId, item.productId, item.size, current + item.quantity);
    database.prepare("UPDATE carts SET updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(cartId);
    response.status(200).json({ cart: getCart(database, cartId) });
  });

  app.patch("/api/cart/items", (request, response) => {
    const item = validate(quantitySchema, request.body);
    const cartId = readCartId(request, response, database);
    const stock = database.prepare("SELECT quantity FROM inventory WHERE product_id = ? AND size = ?").get(item.productId, item.size);
    if (!stock) throw new HttpError(404, "That dress or size is not available.");
    if (item.quantity > Math.min(stock.quantity, 10)) throw new HttpError(409, "There is not enough stock for that quantity.");
    if (item.quantity === 0) {
      database.prepare("DELETE FROM cart_items WHERE cart_id = ? AND product_id = ? AND size = ?").run(cartId, item.productId, item.size);
    } else {
      database.prepare(`
        INSERT INTO cart_items (cart_id, product_id, size, quantity) VALUES (?, ?, ?, ?)
        ON CONFLICT (cart_id, product_id, size) DO UPDATE SET quantity = excluded.quantity
      `).run(cartId, item.productId, item.size, item.quantity);
    }
    database.prepare("UPDATE carts SET updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(cartId);
    response.json({ cart: getCart(database, cartId) });
  });

  app.delete("/api/cart/items/:productId/:size", (request, response) => {
    const productId = Number(request.params.productId);
    if (!Number.isSafeInteger(productId) || productId < 1 || !SIZES.includes(request.params.size)) {
      throw new HttpError(400, "Invalid cart item.");
    }
    const cartId = readCartId(request, response, database);
    database.prepare("DELETE FROM cart_items WHERE cart_id = ? AND product_id = ? AND size = ?").run(cartId, productId, request.params.size);
    response.json({ cart: getCart(database, cartId) });
  });

  app.delete("/api/cart", (request, response) => {
    const cartId = readCartId(request, response, database);
    database.prepare("DELETE FROM cart_items WHERE cart_id = ?").run(cartId);
    response.json({ cart: getCart(database, cartId) });
  });

  app.post("/api/checkout", checkoutLimiter, (request, response) => {
    const customer = validate(checkoutSchema, request.body);
    const cartId = readCartId(request, response, database);
    const order = runTransaction(database, () => {
      const cart = getCart(database, cartId);
      if (!cart.items.length) throw new HttpError(400, "Your bag is empty.");

      for (const item of cart.items) {
        if (item.quantity > item.stock) throw new HttpError(409, `${item.name} in size ${item.size} is no longer available in that quantity.`);
      }

      const subtotalCents = cart.subtotalCents;
      const shippingCents = shippingFor(subtotalCents);
      const reference = `JB-${randomBytes(8).toString("hex").toUpperCase()}`;
      const orderResult = database.prepare(`
        INSERT INTO orders (reference, customer_name, email, phone, address, city, region, postal_code,
          subtotal_cents, shipping_cents, total_cents, payment_method)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(reference, customer.name, customer.email, customer.phone, customer.address, customer.city,
        customer.region, customer.postalCode, subtotalCents, shippingCents, subtotalCents + shippingCents, customer.paymentMethod);

      const insertOrderItem = database.prepare(`
        INSERT INTO order_items (order_id, product_id, product_name, size, unit_price_cents, quantity)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      const decrementStock = database.prepare(`
        UPDATE inventory SET quantity = quantity - ? WHERE product_id = ? AND size = ? AND quantity >= ?
      `);
      for (const item of cart.items) {
        insertOrderItem.run(orderResult.lastInsertRowid, item.productId, item.name, item.size, item.priceCents, item.quantity);
        const updated = decrementStock.run(item.quantity, item.productId, item.size, item.quantity);
        if (updated.changes !== 1) throw new HttpError(409, "Stock changed while placing your order. Please review your bag.");
      }
      database.prepare("DELETE FROM cart_items WHERE cart_id = ?").run(cartId);
      database.prepare("UPDATE carts SET updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(cartId);
      return { reference, subtotalCents, shippingCents, totalCents: subtotalCents + shippingCents, status: "confirmed", paymentMethod: customer.paymentMethod };
    });
    response.status(201).json({ order });
  });

  app.use("/api", (request, response) => response.status(404).json({ error: "API route not found." }));
  app.use((error, request, response, next) => {
    if (response.headersSent) return next(error);
    if (error instanceof HttpError) return response.status(error.status).json({ error: error.message });
    if (error.type === "entity.parse.failed") return response.status(400).json({ error: "Request body must be valid JSON." });
    if (error.type === "entity.too.large") return response.status(413).json({ error: "Request body is too large." });
    console.error(error);
    return response.status(500).json({ error: "Something went wrong. Please try again." });
  });

  return app;
}

if (require.main === module) {
  const database = openDatabase();
  const port = Number(process.env.PORT) || 3000;
  const server = createApp(database).listen(port, () => console.log(`FASHION STOP is running at http://localhost:${port}`));
  const shutdown = () => server.close(() => {
    database.close();
    process.exit(0);
  });
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

module.exports = { createApp, initializeDatabase, openDatabase, seedDatabase };