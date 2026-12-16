const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcrypt");
const crypto = require("node:crypto");
const jwt = require("jsonwebtoken");
const request = require("supertest");
const productModel = require("../src/models/productModel");
const orderModel = require("../src/models/orderModel");
const categoryModel = require("../src/models/categoryModel");
const stripeService = require("../src/services/stripeService");

process.env.JWT_SECRET = "api-tests-only-jwt-secret";
process.env.MANAGER_EMAIL = "manager@example.com";
process.env.MANAGER_PASSWORD_HASH = bcrypt.hashSync(
  "test-manager-password",
  4,
);
process.env.STRIPE_SECRET_KEY = "sk_test_api_tests_only";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_api_tests_only";

const app = require("../src/app");

describe("Store API", () => {
  it("authenticates the configured manager and returns a manager token", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: "MANAGER@example.com",
        password: "test-manager-password",
      });

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.user.role, "manager");
    assert.equal(response.body.user.email, "manager@example.com");
    assert.equal(
      jwt.verify(response.body.token, process.env.JWT_SECRET).role,
      "manager",
    );
  });

  it("reports API health", async () => {
    const response = await request(app).get("/api/health");

    assert.equal(response.status, 200);
    assert.deepEqual(response.body, {
      success: true,
      message: "Store API is healthy",
    });
  });

  it("rejects orders without required customer information", async () => {
    const response = await request(app).post("/api/orders").send({});

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
    assert.match(response.body.message, /Name, phone/);
  });

  it("rejects an empty cart before creating an order", async () => {
    const response = await request(app)
      .post("/api/orders")
      .send({
        customerName: "Test Customer",
        phone: "555-0100",
        email: "customer@example.com",
        address: "1 Test Street",
        items: [],
      });

    assert.equal(response.status, 400);
    assert.equal(response.body.message, "Your cart is empty.");
  });

  it("returns current product prices and a server-calculated quote", async () => {
    const originalGetProductsByIds = productModel.getProductsByIds;
    productModel.getProductsByIds = async () => [
      { id: 7, name: "Test Product", price: 1250, quantity: 5 },
    ];

    try {
      const response = await request(app)
        .post("/api/orders/quote")
        .send({ items: [{ productId: 7, quantity: 2 }] });

      assert.equal(response.status, 200);
      assert.deepEqual(response.body.data, {
        items: [{ productId: 7, price: 1250 }],
        totalPrice: 2500,
      });
    } finally {
      productModel.getProductsByIds = originalGetProductsByIds;
    }
  });

  it("rejects checkout when a quoted product price has changed", async () => {
    const originalGetProductsByIds = productModel.getProductsByIds;
    productModel.getProductsByIds = async () => [
      { id: 7, name: "Test Product", price: 1250, quantity: 5 },
    ];

    try {
      const response = await request(app)
        .post("/api/orders")
        .send({
          customerName: "Test Customer",
          phone: "555-0100",
          email: "customer@example.com",
          address: "1 Test Street",
          items: [{ productId: 7, quantity: 1, price: 1200 }],
        });

      assert.equal(response.status, 409);
      assert.match(response.body.message, /price changed/i);
    } finally {
      productModel.getProductsByIds = originalGetProductsByIds;
    }
  });

  it("rejects a quote when requested quantity exceeds available stock", async () => {
    const originalGetProductsByIds = productModel.getProductsByIds;
    productModel.getProductsByIds = async () => [
      { id: 7, name: "Test Product", price: 1250, quantity: 3 },
    ];

    try {
      const response = await request(app)
        .post("/api/orders/quote")
        .send({ items: [{ productId: 7, quantity: 4 }] });

      assert.equal(response.status, 409);
      assert.equal(
        response.body.message,
        "The requested product quantity is not available.",
      );
    } finally {
      productModel.getProductsByIds = originalGetProductsByIds;
    }
  });

  it("decrements inventory atomically only when enough stock remains", async () => {
    const originalFindOneAndUpdate = productModel.Product.findOneAndUpdate;
    let updateArguments;
    productModel.Product.findOneAndUpdate = (filter, update, options) => {
      updateArguments = { filter, update, options };
      return {
        lean: async () => ({ id: 7, quantity: 1 }),
      };
    };

    try {
      const product = await productModel.decrementStock(7, 2);

      assert.deepEqual(product, { id: 7, quantity: 1 });
      assert.deepEqual(updateArguments, {
        filter: { id: 7, quantity: { $gte: 2 } },
        update: { $inc: { quantity: -2 } },
        options: { returnDocument: "after", runValidators: true },
      });
    } finally {
      productModel.Product.findOneAndUpdate = originalFindOneAndUpdate;
    }
  });

  it("updates the cached image version whenever product image data changes", async () => {
    const originalFindOneAndUpdate = productModel.Product.findOneAndUpdate;
    let updateArguments;
    const imageData = "data:image/png;base64,iVBORw0KGgo=";
    productModel.Product.findOneAndUpdate = (filter, update, options) => {
      updateArguments = { filter, update, options };
      return {
        lean: async () => ({ id: 7, ...update.$set }),
      };
    };

    try {
      await productModel.updateProduct(7, { imageData });

      assert.deepEqual(updateArguments, {
        filter: { id: 7 },
        update: {
          $set: {
            imageData,
            imageVersion: crypto
              .createHash("sha256")
              .update(imageData)
              .digest("hex"),
          },
        },
        options: { returnDocument: "after", runValidators: true },
      });
    } finally {
      productModel.Product.findOneAndUpdate = originalFindOneAndUpdate;
    }
  });

  it("projects image data out of product list queries", async () => {
    const originalFind = productModel.Product.find;
    let selectedFields;
    productModel.Product.find = () => {
      const query = {
        select(fields) {
          selectedFields = fields;
          return query;
        },
        sort() {
          return query;
        },
        lean: async () => [
          { _id: "product-id", id: 7, name: "Test Product", price: 1250 },
        ],
      };

      return query;
    };

    try {
      const products = await productModel.getAllProducts();

      assert.equal(selectedFields, "-imageData");
      assert.equal(products[0].id, 7);
    } finally {
      productModel.Product.find = originalFind;
    }
  });

  it("serves product images with a long cache lifetime", async () => {
    const originalGetProductImageById = productModel.getProductImageById;
    productModel.getProductImageById = async () => ({
      imageData: "data:image/png;base64,iVBORw0KGgo=",
    });

    try {
      const response = await request(app).get("/api/products/7/image");

      assert.equal(response.status, 200);
      assert.match(response.headers["cache-control"], /max-age=86400/);
      assert.equal(
        response.headers["cross-origin-resource-policy"],
        "cross-origin",
      );
      assert.equal(response.headers["content-type"], "image/png");
    } finally {
      productModel.getProductImageById = originalGetProductImageById;
    }
  });

  it("protects manager order routes", async () => {
    const response = await request(app).get("/api/orders");

    assert.equal(response.status, 401);
    assert.equal(response.body.message, "Authentication token is required.");
  });

  it("allows managers to update fulfillment status without changing payment status", async () => {
    const originalUpdateOrderFulfillmentStatus =
      orderModel.updateOrderFulfillmentStatus;
    orderModel.updateOrderFulfillmentStatus = async (id, fulfillmentStatus) => ({
      id: Number(id),
      fulfillmentStatus,
      paymentStatus: "pending",
    });
    const token = jwt.sign(
      { role: "manager" },
      process.env.JWT_SECRET,
      { expiresIn: "5m" },
    );

    try {
      const response = await request(app)
        .patch("/api/orders/7/status")
        .set("Authorization", `Bearer ${token}`)
        .send({ fulfillmentStatus: "shipped" });

      assert.equal(response.status, 200);
      assert.equal(response.body.data.fulfillmentStatus, "shipped");
      assert.equal(response.body.data.paymentStatus, "pending");
    } finally {
      orderModel.updateOrderFulfillmentStatus =
        originalUpdateOrderFulfillmentStatus;
    }
  });

  it("rejects unsupported fulfillment statuses", async () => {
    const originalUpdateOrderFulfillmentStatus =
      orderModel.updateOrderFulfillmentStatus;
    let updateCalled = false;
    orderModel.updateOrderFulfillmentStatus = async () => {
      updateCalled = true;
      return null;
    };
    const token = jwt.sign(
      { role: "manager" },
      process.env.JWT_SECRET,
      { expiresIn: "5m" },
    );

    try {
      const response = await request(app)
        .patch("/api/orders/7/status")
        .set("Authorization", `Bearer ${token}`)
        .send({ fulfillmentStatus: "refunded" });

      assert.equal(response.status, 400);
      assert.equal(updateCalled, false);
    } finally {
      orderModel.updateOrderFulfillmentStatus =
        originalUpdateOrderFulfillmentStatus;
    }
  });

  it("paginates public product results", async () => {
    const originalGetAllProducts = productModel.getAllProducts;
    const originalCountProducts = productModel.countProducts;
    let receivedPagination;
    productModel.getAllProducts = async (pagination) => {
      receivedPagination = pagination;
      return [{
        id: 7,
        name: "Test Product",
        price: 1250,
        quantity: 4,
        imageVersion: "updated-image-hash",
      }];
    };
    productModel.countProducts = async () => 21;

    try {
      const response = await request(app)
        .get("/api/products?page=2&limit=10");

      assert.equal(response.status, 200);
      assert.deepEqual(receivedPagination, { page: 2, limit: 10, skip: 10 });
      assert.deepEqual(response.body.pagination, {
        page: 2,
        limit: 10,
        totalItems: 21,
        totalPages: 3,
      });
      assert.equal(
        response.body.data[0].imageUrl,
        "/api/products/7/image?v=updated-image-hash",
      );
    } finally {
      productModel.getAllProducts = originalGetAllProducts;
      productModel.countProducts = originalCountProducts;
    }
  });

  it("paginates protected manager product results", async () => {
    const originalGetAllProducts = productModel.getAllProducts;
    const originalCountProducts = productModel.countProducts;
    let receivedPagination;
    productModel.getAllProducts = async (pagination) => {
      receivedPagination = pagination;
      return [{ id: 7, name: "Test Product", price: 1250, quantity: 4 }];
    };
    productModel.countProducts = async () => 21;
    const token = jwt.sign(
      { role: "manager" },
      process.env.JWT_SECRET,
      { expiresIn: "5m" },
    );

    try {
      const response = await request(app)
        .get("/api/products/manager/all?page=2&limit=10")
        .set("Authorization", `Bearer ${token}`);

      assert.equal(response.status, 200);
      assert.deepEqual(receivedPagination, { page: 2, limit: 10, skip: 10 });
      assert.deepEqual(response.body.pagination, {
        page: 2,
        limit: 10,
        totalItems: 21,
        totalPages: 3,
      });
    } finally {
      productModel.getAllProducts = originalGetAllProducts;
      productModel.countProducts = originalCountProducts;
    }
  });

  it("paginates protected manager order results", async () => {
    const originalGetAllOrders = orderModel.getAllOrders;
    const originalCountOrders = orderModel.countOrders;
    let receivedPagination;
    orderModel.getAllOrders = async (pagination) => {
      receivedPagination = pagination;
      return [];
    };
    orderModel.countOrders = async () => 0;
    const token = jwt.sign(
      { role: "manager" },
      process.env.JWT_SECRET,
      { expiresIn: "5m" },
    );

    try {
      const response = await request(app)
        .get("/api/orders?page=2&limit=10")
        .set("Authorization", `Bearer ${token}`);

      assert.equal(response.status, 200);
      assert.deepEqual(receivedPagination, { page: 2, limit: 10, skip: 10 });
      assert.deepEqual(response.body.pagination, {
        page: 2,
        limit: 10,
        totalItems: 0,
        totalPages: 0,
      });
    } finally {
      orderModel.getAllOrders = originalGetAllOrders;
      orderModel.countOrders = originalCountOrders;
    }
  });

  it("returns JSON for unknown API routes", async () => {
    const response = await request(app).get("/api/not-a-route");

    assert.equal(response.status, 404);
    assert.deepEqual(response.body, {
      success: false,
      message: "API route not found.",
    });
    assert.equal(response.headers["x-content-type-options"], "nosniff");
  });

  it("returns JSON for malformed request bodies", async () => {
    const response = await request(app)
      .post("/api/orders")
      .set("Content-Type", "application/json")
      .send("{");

    assert.equal(response.status, 400);
    assert.deepEqual(response.body, {
      success: false,
      message: "Invalid request.",
    });
  });

  it("rejects authenticated non-manager users", async () => {
    const token = jwt.sign(
      { role: "customer" },
      process.env.JWT_SECRET,
      { expiresIn: "5m" },
    );
    const response = await request(app)
      .get("/api/orders")
      .set("Authorization", `Bearer ${token}`);

    assert.equal(response.status, 403);
    assert.equal(response.body.message, "Manager access is required.");
  });

  it("protects product management routes", async () => {
    const response = await request(app).post("/api/products").send({});

    assert.equal(response.status, 401);
    assert.equal(response.body.message, "Authentication token is required.");
  });

  it("creates a product with validated cents and manager authorization", async () => {
    const originalGetCategoryById = categoryModel.getCategoryById;
    const originalCreateProduct = productModel.createProduct;
    let createdProduct;
    categoryModel.getCategoryById = async () => ({
      id: 1,
      name: "Accessories",
      description: "Everyday accessories.",
    });
    productModel.createProduct = async (product) => {
      createdProduct = product;
      return { id: 9, ...product };
    };
    const token = jwt.sign(
      { role: "manager" },
      process.env.JWT_SECRET,
      { expiresIn: "5m" },
    );

    try {
      const response = await request(app)
        .post("/api/products")
        .set("Authorization", `Bearer ${token}`)
        .send({
          name: "Test Tote",
          description: "A test tote bag.",
          price: 1299,
          quantity: 3,
          categoryId: 1,
          imageData: "data:image/png;base64,iVBORw0KGgo=",
        });

      assert.equal(response.status, 201);
      assert.equal(response.body.data.id, 9);
      assert.equal(createdProduct.price, 1299);
      assert.equal(createdProduct.quantity, 3);
    } finally {
      categoryModel.getCategoryById = originalGetCategoryById;
      productModel.createProduct = originalCreateProduct;
    }
  });

  it("creates an order and requests Stripe with the stored cent amount", async () => {
    const originalGetProductsByIds = productModel.getProductsByIds;
    const originalCreateOrder = orderModel.createOrder;
    const originalSetStripeSessionId = orderModel.setStripeSessionId;
    const stripe = stripeService.getStripeClient();
    const originalCreateSession = stripe.checkout.sessions.create;
    let createdOrder;
    let stripePayload;
    productModel.getProductsByIds = async () => [
      { id: 7, name: "Test Tote", price: 1299, quantity: 5 },
    ];
    orderModel.createOrder = async (order) => {
      createdOrder = { id: 42, ...order };
      return createdOrder;
    };
    orderModel.setStripeSessionId = async (id, stripeSessionId) => ({
      ...createdOrder,
      stripeSessionId,
    });
    stripe.checkout.sessions.create = async (payload) => {
      stripePayload = payload;
      return {
        id: "cs_test_checkout_success",
        url: "https://checkout.stripe.com/test",
      };
    };

    try {
      const response = await request(app)
        .post("/api/orders")
        .send({
          customerName: "Test Customer",
          phone: "555-0100",
          email: "customer@example.com",
          address: "1 Test Street",
          items: [{ productId: 7, quantity: 2, price: 1299 }],
        });

      assert.equal(response.status, 201);
      assert.equal(response.body.data.orderId, 42);
      assert.equal(createdOrder.totalPrice, 2598);
      assert.equal(stripePayload.line_items[0].price_data.unit_amount, 1299);
    } finally {
      productModel.getProductsByIds = originalGetProductsByIds;
      orderModel.createOrder = originalCreateOrder;
      orderModel.setStripeSessionId = originalSetStripeSessionId;
      stripe.checkout.sessions.create = originalCreateSession;
    }
  });

  it("rejects Stripe webhook requests with invalid signatures", async () => {
    const response = await request(app)
      .post("/api/orders/stripe-webhook")
      .set("Stripe-Signature", "t=1,v1=invalid")
      .set("Content-Type", "application/json")
      .send("{}");

    assert.equal(response.status, 400);
    assert.equal(response.text, "Invalid Stripe webhook signature.");
  });

  it("rate-limits repeated checkout creation requests", async () => {
    let response;

    for (let attempt = 0; attempt < 12; attempt += 1) {
      response = await request(app).post("/api/orders").send({});
    }

    assert.equal(response.status, 429);
    assert.equal(
      response.body.message,
      "Too many checkout attempts. Please try again later.",
    );
  });

  it("rate-limits repeated manager login attempts", async () => {
    let response;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      response = await request(app)
        .post("/api/auth/login")
        .send({ email: "manager@example.com", password: "wrong-password" });
    }

    assert.equal(response.status, 429);
    assert.equal(
      response.body.message,
      "Too many login attempts. Please try again later.",
    );
  });
});
