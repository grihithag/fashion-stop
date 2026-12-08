# FASHION STOP

A responsive dress boutique backed by an Express API and SQLite. The catalog, size availability, shopping carts, and orders are served by the backend; cart contents survive refreshes in an HTTP-only session cookie.

## Run locally

Requirements: Node.js 22.13 or newer and npm.

```sh
npm install
npm run dev
```

Open <http://localhost:3000>. The database is created automatically at `data/store.sqlite` and seeded with sample products the first time the app starts. Copy `.env.example` to `.env` to change the port, environment, or database path. Run `npm test` for the API and checkout tests.

## API

- `GET /api/health` checks that the service is running.
- `GET /api/products` returns products and available sizes.
- `GET /api/cart` creates or reads the visitor's persistent cart.
- `POST /api/cart/items` adds a product and size; `PATCH /api/cart/items` changes its quantity.
- `DELETE /api/cart/items/:productId/:size` removes one line; `DELETE /api/cart` empties the cart.
- `POST /api/checkout` validates delivery details, checks inventory and database prices, and records an order transactionally.

Prices are stored as integer paise and displayed in Indian rupees. Checkout currently supports cash on delivery only; no card details are collected and no online payment provider is connected. Before taking real orders, configure a payment/shipping provider as needed, add customer/order administration and privacy policies, and deploy behind HTTPS with database backups. Fonts and catalog imagery use Google Fonts and Unsplash.