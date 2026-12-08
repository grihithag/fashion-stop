const assert = require("node:assert/strict");
const { once } = require("node:events");
const test = require("node:test");
const { DatabaseSync } = require("node:sqlite");
const { createApp, initializeDatabase, seedDatabase } = require("../server");

async function withStore(run) {
  const database = new DatabaseSync(":memory:");
  initializeDatabase(database);
  seedDatabase(database);
  const server = createApp(database).listen(0, "127.0.0.1");
  await once(server, "listening");
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  try {
    await run({ baseUrl, database });
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    database.close();
  }
}

function jsonRequest(baseUrl, route, { method = "GET", body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  if (cookie) headers.cookie = cookie;
  return fetch(`${baseUrl}${route}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}

test("serves seeded products and their available sizes", async () => {
  await withStore(async ({ baseUrl }) => {
    const response = await jsonRequest(baseUrl, "/api/products");
    const result = await response.json();
    assert.equal(response.status, 200);
    assert.equal(result.products.length, 40);
    assert.equal(new Set(result.products.map(product => product.image)).size, result.products.length);
    assert.deepEqual(result.products[0].sizes.map(({ size }) => size), ["XS", "S", "M", "L", "XL"]);
    assert.equal(result.products[0].priceCents, 1062400);
    assert.ok(result.products.some(product => product.category === "Sarees"));
    assert.ok(result.products.some(product => product.category === "Lehengas"));
    assert.ok(result.products.some(product => product.category === "Kurta sets"));
    assert.ok(result.products.some(product => product.category === "Men"));
    assert.ok(result.products.some(product => product.category === "Kids"));
  });
});

test("seeds new collections without resetting existing inventory", async () => {
  await withStore(async ({ database }) => {
    database.prepare("UPDATE inventory SET quantity = 4 WHERE product_id = 1 AND size = 'M'").run();
    seedDatabase(database);
    assert.equal(database.prepare("SELECT COUNT(*) AS count FROM products").get().count, 40);
    assert.equal(database.prepare("SELECT COUNT(*) AS count FROM inventory").get().count, 200);
    assert.equal(database.prepare("SELECT quantity FROM inventory WHERE product_id = 1 AND size = 'M'").get().quantity, 4);
  });
});

test("persists a cart and creates an order using database prices", async () => {
  await withStore(async ({ baseUrl, database }) => {
    const addResponse = await jsonRequest(baseUrl, "/api/cart/items", {
      method: "POST",
      body: { productId: 1, size: "M", quantity: 2 }
    });
    assert.equal(addResponse.status, 200);
    const cookie = addResponse.headers.get("set-cookie").split(";")[0];
    const cart = (await addResponse.json()).cart;
    assert.equal(cart.itemCount, 2);
    assert.equal(cart.subtotalCents, 2124800);
    assert.equal(cart.shippingCents, 0);

    const checkoutResponse = await jsonRequest(baseUrl, "/api/checkout", {
      method: "POST",
      cookie,
      body: {
        name: "Taylor Shopper",
        email: "taylor@example.com",
        phone: "+1 555 123 4567",
        address: "10 Market Street",
        city: "Portland",
        region: "Oregon",
        postalCode: "97201",
        paymentMethod: "cash_on_delivery"
      }
    });
    const result = await checkoutResponse.json();
    assert.equal(checkoutResponse.status, 201);
    assert.match(result.order.reference, /^JB-[A-F0-9]{16}$/);
    assert.equal(result.order.totalCents, 2124800);
    assert.equal(database.prepare("SELECT quantity FROM inventory WHERE product_id = 1 AND size = 'M'").get().quantity, 8);
    assert.equal(database.prepare("SELECT COUNT(*) AS count FROM order_items").get().count, 1);

    const refreshedCart = await jsonRequest(baseUrl, "/api/cart", { cookie });
    assert.equal((await refreshedCart.json()).cart.itemCount, 0);
  });
});

test("rejects malformed checkout data without writing an order", async () => {
  await withStore(async ({ baseUrl, database }) => {
    const response = await jsonRequest(baseUrl, "/api/checkout", {
      method: "POST",
      body: {
        name: "Taylor Shopper",
        email: "not-an-email",
        phone: "+1 555 123 4567",
        address: "10 Market Street",
        city: "Portland",
        region: "Oregon",
        postalCode: "97201",
        paymentMethod: "cash_on_delivery"
      }
    });
    assert.equal(response.status, 400);
    assert.equal(database.prepare("SELECT COUNT(*) AS count FROM orders").get().count, 0);
  });
});

test("rejects cart quantities above the available size stock", async () => {
  await withStore(async ({ baseUrl, database }) => {
    database.prepare("UPDATE inventory SET quantity = 1 WHERE product_id = 1 AND size = 'M'").run();
    const response = await jsonRequest(baseUrl, "/api/cart/items", {
      method: "POST",
      body: { productId: 1, size: "M", quantity: 2 }
    });
    assert.equal(response.status, 409);
    assert.match((await response.json()).error, /not enough stock/i);
    assert.equal(database.prepare("SELECT quantity FROM inventory WHERE product_id = 1 AND size = 'M'").get().quantity, 1);
    assert.equal(database.prepare("SELECT COUNT(*) AS count FROM cart_items").get().count, 0);
  });
});