const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcrypt");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");
const jwt = require("jsonwebtoken");
const request = require("supertest");
const productModel = require("../src/models/productModel");
const orderModel = require("../src/models/orderModel");
const categoryModel = require("../src/models/categoryModel");
const stripeService = require("../src/services/stripeService");
const orderEmailService = require("../src/services/orderEmailService");
const { Counter } = require("../src/models/idCounter");

process.env.JWT_SECRET = "api-tests-only-jwt-secret";
process.env.MANAGER_EMAIL = "manager@example.com";
process.env.MANAGER_PASSWORD_HASH = bcrypt.hashSync("test-manager-password", 4);
process.env.STRIPE_SECRET_KEY = "sk_test_api_tests_only";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_api_tests_only";

const app = require("../src/app");

describe("Store API", () => {
  it("authenticates the configured manager and returns a manager token", async () => {
    const response = await request(app).post("/api/auth/login").send({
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
    const decoded = jwt.decode(response.body.token);
    assert.equal(decoded.exp - decoded.iat, 15 * 60);
  });

  it("reports API health", async () => {
    const response = await request(app).get("/api/health");

    assert.equal(response.status, 200);
    assert.deepEqual(response.body, {
      success: true,
      message: "Store API is healthy",
    });
  });

  it("uses the configured trusted proxy hop count", () => {
    assert.equal(
      app.get("trust proxy"),
      Number(process.env.TRUST_PROXY_HOPS || 0),
    );
    const configuredHopCount = execFileSync(
      process.execPath,
      [
        "-e",
        'process.env.TRUST_PROXY_HOPS = "1"; console.log(require("./src/app").get("trust proxy"));',
      ],
      {
        cwd: require("node:path").resolve(__dirname, ".."),
        encoding: "utf8",
        env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" },
      },
    );
    assert.equal(configuredHopCount.trim(), "1");
  });

  it("rejects orders without required customer information", async () => {
    const response = await request(app).post("/api/orders").send({});

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
    assert.match(response.body.message, /Name, phone/);
  });

  it("rejects an empty cart before creating an order", async () => {
    const response = await request(app).post("/api/orders").send({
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
      assert.equal(response.body.code, "PRICE_CHANGED");
      assert.equal(response.body.items[0].name, "Test Product");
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
      assert.equal(response.body.code, "OUT_OF_STOCK");
      assert.deepEqual(response.body, {
        success: false,
        code: "OUT_OF_STOCK",
        items: [{ productId: 7, name: "Test Product" }],
        message: "The requested product quantity is not available.",
      });
      assert.equal(
        response.body.message,
        "The requested product quantity is not available.",
      );
      assert.equal(
        JSON.stringify(response.body).includes("availableQuantity"),
        false,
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

  it("reclaims an inventory deduction lock older than five minutes", async () => {
    const originalFindOneAndUpdate = orderModel.Order.findOneAndUpdate;
    let updateFilter;
    orderModel.Order.findOneAndUpdate = (filter) => {
      updateFilter = filter;
      return {
        lean: async () => null,
      };
    };

    try {
      await orderModel.claimInventoryDeduction("cs_test_stale_claim");

      const staleProcessingClause = updateFilter.$or.find(
        (clause) => clause.inventoryDeductionStatus === "processing",
      );
      const staleDate = staleProcessingClause.$or.find(
        (clause) => clause.inventoryDeductionLockAt?.$lt,
      ).inventoryDeductionLockAt.$lt;

      assert.ok(Date.now() - staleDate.getTime() >= 5 * 60 * 1000 - 1000);
    } finally {
      orderModel.Order.findOneAndUpdate = originalFindOneAndUpdate;
    }
  });

  it("resumes a deduction after a mid-order crash without decrementing stock twice", async () => {
    const originalFindOneAndUpdate = productModel.Product.findOneAndUpdate;
    const originalFindOne = productModel.Product.findOne;
    let quantity = 3;
    const deductionIds = [];

    productModel.Product.findOneAndUpdate = (filter, update) => ({
      lean: async () => {
        const orderId = filter.inventoryDeductionIds.$ne;

        if (quantity < filter.quantity.$gte || deductionIds.includes(orderId)) {
          return null;
        }

        quantity += update.$inc.quantity;
        deductionIds.push(update.$addToSet.inventoryDeductionIds);
        return { id: 7, quantity };
      },
    });
    productModel.Product.findOne = (filter) => ({
      select() {
        return this;
      },
      lean: async () =>
        deductionIds.includes(filter.inventoryDeductionIds) ? { id: 7 } : null,
    });

    try {
      const firstAttempt = await productModel.decrementStockForOrder(7, 2, 42);
      const recoveredAttempt = await productModel.decrementStockForOrder(
        7,
        2,
        42,
      );

      assert.equal(firstAttempt.alreadyDeducted, false);
      assert.equal(recoveredAttempt.alreadyDeducted, true);
      assert.equal(quantity, 1);
    } finally {
      productModel.Product.findOneAndUpdate = originalFindOneAndUpdate;
      productModel.Product.findOne = originalFindOne;
    }
  });

  it("restores legacy paid-order stock exactly once even without deduction markers", async () => {
    const originalFindOneAndUpdate = productModel.Product.findOneAndUpdate;
    const originalFindOne = productModel.Product.findOne;
    let quantity = 1;
    let restockOrderIds = [];
    productModel.Product.findOneAndUpdate = (filter, update) => ({
      lean: async () => {
        const orderId = filter.inventoryRestockIds.$ne;

        if (restockOrderIds.includes(orderId)) {
          return null;
        }

        quantity += update.$inc.quantity;
        restockOrderIds.push(update.$addToSet.inventoryRestockIds);
        return { id: 7, quantity };
      },
    });
    productModel.Product.findOne = () => ({
      select() {
        return this;
      },
      lean: async () => ({ id: 7 }),
    });

    try {
      const firstRestore = await productModel.restoreStockForOrder(7, 2, 42);
      const retryRestore = await productModel.restoreStockForOrder(7, 2, 42);

      assert.equal(firstRestore.alreadyRestored, false);
      assert.equal(retryRestore.alreadyRestored, true);
      assert.equal(quantity, 3);
    } finally {
      productModel.Product.findOneAndUpdate = originalFindOneAndUpdate;
      productModel.Product.findOne = originalFindOne;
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

  it("stamps new products with the money migration version", async () => {
    const originalFindOne = productModel.Product.findOne;
    const originalCreate = productModel.Product.create;
    let createdData;
    productModel.Product.findOne = () => ({
      sort() {
        return this;
      },
      select() {
        return this;
      },
      lean: async () => null,
    });
    productModel.Product.create = async (data) => {
      createdData = data;
      return { toObject: () => ({ _id: "product-id", ...data }) };
    };

    try {
      await productModel.createProduct({
        name: "Migration-safe product",
        description: "Test product",
        price: 2500,
        quantity: 1,
        imageData: "data:image/png;base64,iVBORw0KGgo=",
      });

      assert.equal(createdData.moneyMigrationVersion, "money-to-cents-v1");
    } finally {
      productModel.Product.findOne = originalFindOne;
      productModel.Product.create = originalCreate;
    }
  });

  it("stamps new orders with the money migration version", async () => {
    const originalFindOneAndUpdate = Counter.findOneAndUpdate;
    const originalCreate = orderModel.Order.create;
    let createdData;
    Counter.findOneAndUpdate = () => ({
      lean: async () => ({ sequence: 42 }),
    });
    orderModel.Order.create = async (data) => {
      createdData = data;
      return { toObject: () => ({ _id: "order-id", ...data }) };
    };

    try {
      await orderModel.createOrder({
        customerName: "Test Customer",
        phone: "555-0100",
        email: "customer@example.com",
        address: "1 Test Street",
        items: [
          { productId: 7, name: "Test Product", price: 1200, quantity: 1 },
        ],
        totalPrice: 1200,
      });

      assert.equal(createdData.moneyMigrationVersion, "money-to-cents-v1");
    } finally {
      Counter.findOneAndUpdate = originalFindOneAndUpdate;
      orderModel.Order.create = originalCreate;
    }
  });

  it("does not return the retired legacy order status", async () => {
    const originalFind = orderModel.Order.find;
    orderModel.Order.find = () => ({
      sort() {
        return this;
      },
      lean: async () => [
        {
          _id: "legacy-order",
          id: 8,
          status: "opened",
          items: [],
          totalPrice: 100,
          createdAt: "2026-01-01",
        },
      ],
    });

    try {
      const [order] = await orderModel.getAllOrders();

      assert.equal(Object.hasOwn(order, "status"), false);
      assert.equal(order.fulfillmentStatus, "processing");
    } finally {
      orderModel.Order.find = originalFind;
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
    orderModel.updateOrderFulfillmentStatus = async (
      id,
      fulfillmentStatus,
    ) => ({
      id: Number(id),
      fulfillmentStatus,
      paymentStatus: "pending",
    });
    const token = jwt.sign({ role: "manager" }, process.env.JWT_SECRET, {
      expiresIn: "5m",
    });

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
    const token = jwt.sign({ role: "manager" }, process.env.JWT_SECRET, {
      expiresIn: "5m",
    });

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

  it("cancels a paid order and restocks its inventory exactly once", async () => {
    const originals = {
      updateOrderFulfillmentStatus: orderModel.updateOrderFulfillmentStatus,
      claimOrderRestock: orderModel.claimOrderRestock,
      markOrderRestocked: orderModel.markOrderRestocked,
      getOrderById: orderModel.getOrderById,
      restoreStockForOrder: productModel.restoreStockForOrder,
    };
    const order = {
      id: 44,
      paymentStatus: "paid",
      fulfillmentStatus: "processing",
      inventoryDeductionStatus: "deducted",
      refundStatus: "not_required",
      items: [{ productId: 7, name: "Test Product", quantity: 1 }],
    };
    let restockCalls = 0;

    orderModel.updateOrderFulfillmentStatus = async (_id, status) => {
      order.fulfillmentStatus = status;
      order.refundStatus = "pending";
      return { ...order, items: order.items };
    };
    orderModel.claimOrderRestock = async () => {
      if (order.inventoryDeductionStatus !== "deducted") {
        return null;
      }

      order.inventoryDeductionStatus = "restocking";
      return { ...order, items: order.items };
    };
    productModel.restoreStockForOrder = async () => {
      restockCalls += 1;
      return { alreadyRestored: false };
    };
    orderModel.markOrderRestocked = async () => {
      order.inventoryDeductionStatus = "restocked";
      return { ...order, items: order.items };
    };
    orderModel.getOrderById = async () => ({ ...order, items: order.items });
    const token = jwt.sign({ role: "manager" }, process.env.JWT_SECRET, {
      expiresIn: "5m",
    });

    try {
      const cancel = () =>
        request(app)
          .patch("/api/orders/44/status")
          .set("Authorization", `Bearer ${token}`)
          .send({ fulfillmentStatus: "cancelled" });

      const firstResponse = await cancel();
      const duplicateResponse = await cancel();

      assert.equal(firstResponse.status, 200);
      assert.equal(duplicateResponse.status, 200);
      assert.equal(order.fulfillmentStatus, "cancelled");
      assert.equal(order.inventoryDeductionStatus, "restocked");
      assert.equal(order.refundStatus, "pending");
      assert.equal(restockCalls, 1);
    } finally {
      orderModel.updateOrderFulfillmentStatus =
        originals.updateOrderFulfillmentStatus;
      orderModel.claimOrderRestock = originals.claimOrderRestock;
      orderModel.markOrderRestocked = originals.markOrderRestocked;
      orderModel.getOrderById = originals.getOrderById;
      productModel.restoreStockForOrder = originals.restoreStockForOrder;
    }
  });

  it("atomically queues the refund when a paid order is cancelled", async () => {
    const originalFindOneAndUpdate = orderModel.Order.findOneAndUpdate;
    let updateArguments;
    orderModel.Order.findOneAndUpdate = (filter, update) => {
      updateArguments = { filter, update };
      return {
        lean: async () => ({
          _id: "paid-order",
          id: 46,
          paymentStatus: "paid",
          ...update.$set,
        }),
      };
    };

    try {
      await orderModel.updateOrderFulfillmentStatus(46, "cancelled");

      assert.equal(updateArguments.filter.paymentStatus, "paid");
      assert.deepEqual(updateArguments.filter.$or, [
        { refundStatus: "not_required" },
        { refundStatus: { $exists: false } },
      ]);
      assert.deepEqual(updateArguments.update.$set, {
        fulfillmentStatus: "cancelled",
        refundStatus: "pending",
        refundError: "",
      });
    } finally {
      orderModel.Order.findOneAndUpdate = originalFindOneAndUpdate;
    }
  });

  it("allows managers to retry a failed refund without issuing it twice", async () => {
    const originals = {
      getOrderById: orderModel.getOrderById,
      claimOrderRefund: orderModel.claimOrderRefund,
      markOrderRefunded: orderModel.markOrderRefunded,
      createRefund: stripeService.getStripeClient().refunds.create,
    };
    const stripe = stripeService.getStripeClient();
    const order = {
      id: 45,
      paymentStatus: "paid",
      fulfillmentStatus: "cancelled",
      refundStatus: "failed",
      refundId: null,
      refundError: "Temporary Stripe failure",
      stripePaymentIntentId: "pi_test_retry_refund",
      stripeSessionId: "cs_test_retry_refund",
    };
    let refundAttempts = 0;
    orderModel.getOrderById = async () => ({ ...order });
    orderModel.claimOrderRefund = async () => {
      if (order.refundStatus !== "failed" && order.refundStatus !== "pending") {
        return null;
      }

      order.refundStatus = "processing";
      return { ...order };
    };
    stripe.refunds.create = async (_payload, options) => {
      refundAttempts += 1;
      assert.equal(options.idempotencyKey, "store-order-refund-45");
      return { id: "re_test_retry_refund" };
    };
    orderModel.markOrderRefunded = async (_id, refundId) => {
      order.refundStatus = "refunded";
      order.refundId = refundId;
      return { ...order };
    };
    const token = jwt.sign({ role: "manager" }, process.env.JWT_SECRET, {
      expiresIn: "5m",
    });

    try {
      const retry = () =>
        request(app)
          .post("/api/orders/45/refund/retry")
          .set("Authorization", `Bearer ${token}`)
          .send({});

      const firstResponse = await retry();
      const duplicateResponse = await retry();

      assert.equal(firstResponse.status, 200);
      assert.equal(firstResponse.body.data.refundStatus, "refunded");
      assert.equal(duplicateResponse.status, 200);
      assert.equal(duplicateResponse.body.data.refundStatus, "refunded");
      assert.equal(refundAttempts, 1);
    } finally {
      orderModel.getOrderById = originals.getOrderById;
      orderModel.claimOrderRefund = originals.claimOrderRefund;
      orderModel.markOrderRefunded = originals.markOrderRefunded;
      stripe.refunds.create = originals.createRefund;
    }
  });

  it("paginates public product results", async () => {
    const originalGetAllProducts = productModel.getAllProducts;
    const originalCountProducts = productModel.countProducts;
    let receivedPagination;
    productModel.getAllProducts = async (pagination) => {
      receivedPagination = pagination;
      return [
        {
          id: 7,
          name: "Test Product",
          price: 1250,
          quantity: 4,
          imageVersion: "updated-image-hash",
        },
      ];
    };
    productModel.countProducts = async () => 21;

    try {
      const response = await request(app).get("/api/products?page=2&limit=10");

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
    const token = jwt.sign({ role: "manager" }, process.env.JWT_SECRET, {
      expiresIn: "5m",
    });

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
    const token = jwt.sign({ role: "manager" }, process.env.JWT_SECRET, {
      expiresIn: "5m",
    });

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
    const token = jwt.sign({ role: "customer" }, process.env.JWT_SECRET, {
      expiresIn: "5m",
    });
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
    const token = jwt.sign({ role: "manager" }, process.env.JWT_SECRET, {
      expiresIn: "5m",
    });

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

  it("restores stock after a failed payment update and an unfulfillable retry", async () => {
    const stripe = stripeService.getStripeClient();
    const originals = {
      constructEvent: stripe.webhooks.constructEvent,
      refund: stripe.refunds.create,
      claimInventoryDeduction: orderModel.claimInventoryDeduction,
      getOrderByStripeSessionId: orderModel.getOrderByStripeSessionId,
      markOrderPaid: orderModel.markOrderPaid,
      releaseInventoryDeduction: orderModel.releaseInventoryDeduction,
      markOrderUnfulfillable: orderModel.markOrderUnfulfillable,
      claimOrderRefund: orderModel.claimOrderRefund,
      markOrderRefunded: orderModel.markOrderRefunded,
      getOrderById: orderModel.getOrderById,
      claimUnfulfillableEmail: orderModel.claimUnfulfillableEmail,
      markUnfulfillableEmailSent: orderModel.markUnfulfillableEmailSent,
      findOneAndUpdate: productModel.Product.findOneAndUpdate,
      findOne: productModel.Product.findOne,
      sendUnfulfillableOrderEmail:
        orderEmailService.sendUnfulfillableOrderEmail,
    };
    const order = {
      id: 44,
      stripeSessionId: "cs_test_retry_stock",
      customerName: "Test Customer",
      email: "customer@example.com",
      items: [
        { productId: 7, name: "Available Item", price: 1000, quantity: 1 },
        { productId: 9, name: "Unavailable Item", price: 2000, quantity: 1 },
      ],
      paymentStatus: "pending",
      fulfillmentStatus: "processing",
      inventoryDeductionStatus: "pending",
      refundStatus: "not_required",
      unfulfillableEmailStatus: "not_sent",
    };
    const products = new Map([
      [
        7,
        {
          id: 7,
          quantity: 3,
          inventoryDeductionIds: [],
          inventoryRestockIds: [],
        },
      ],
      [
        9,
        {
          id: 9,
          quantity: 1,
          inventoryDeductionIds: [],
          inventoryRestockIds: [],
        },
      ],
    ]);
    let markPaidAttempts = 0;

    const getOrder = async () => ({ ...order, items: order.items });
    stripe.webhooks.constructEvent = () => ({
      type: "checkout.session.completed",
      data: {
        object: {
          id: order.stripeSessionId,
          payment_status: "paid",
          payment_intent: "pi_test_retry_stock",
        },
      },
    });
    stripe.refunds.create = async () => ({ id: "re_test_retry_stock" });
    orderModel.claimInventoryDeduction = async () => {
      if (order.inventoryDeductionStatus !== "pending") {
        return null;
      }

      order.inventoryDeductionStatus = "processing";
      return getOrder();
    };
    orderModel.getOrderByStripeSessionId = getOrder;
    orderModel.markOrderPaid = async () => {
      markPaidAttempts += 1;
      if (markPaidAttempts === 1) {
        throw new Error("Temporary order update failure");
      }

      order.paymentStatus = "paid";
      order.inventoryDeductionStatus = "deducted";
      return getOrder();
    };
    orderModel.releaseInventoryDeduction = async () => {
      order.inventoryDeductionStatus = "pending";
      return getOrder();
    };
    orderModel.markOrderUnfulfillable = async (
      _sessionId,
      paymentIntentId,
      items,
    ) => {
      Object.assign(order, {
        paymentStatus: "paid",
        stripePaymentIntentId: paymentIntentId,
        inventoryDeductionStatus: "unavailable",
        fulfillmentStatus: "unfulfillable",
        unfulfillableItems: items,
        refundStatus: "pending",
      });
      return getOrder();
    };
    orderModel.claimOrderRefund = async () =>
      order.refundStatus === "pending" ? getOrder() : null;
    orderModel.markOrderRefunded = async (_id, refundId) => {
      order.refundStatus = "refunded";
      order.refundId = refundId;
      return getOrder();
    };
    orderModel.getOrderById = getOrder;
    orderModel.claimUnfulfillableEmail = async () =>
      order.unfulfillableEmailStatus === "not_sent" ? getOrder() : null;
    orderModel.markUnfulfillableEmailSent = async () => {
      order.unfulfillableEmailStatus = "sent";
    };
    productModel.Product.findOneAndUpdate = (filter, update) => ({
      lean: async () => {
        const product = products.get(filter.id);
        if (
          !product ||
          (filter.quantity && product.quantity < filter.quantity.$gte) ||
          (filter.inventoryDeductionIds &&
            product.inventoryDeductionIds.includes(
              filter.inventoryDeductionIds.$ne,
            )) ||
          (filter.inventoryRestockIds &&
            product.inventoryRestockIds.includes(
              filter.inventoryRestockIds.$ne,
            ))
        ) {
          return null;
        }

        product.quantity += update.$inc.quantity;
        for (const [field, value] of Object.entries(update.$addToSet || {})) {
          if (!product[field].includes(value)) {
            product[field].push(value);
          }
        }
        for (const [field, value] of Object.entries(update.$pull || {})) {
          product[field] = product[field].filter((item) => item !== value);
        }
        return { ...product };
      },
    });
    productModel.Product.findOne = (filter) => ({
      select() {
        return this;
      },
      lean: async () => {
        const product = products.get(filter.id);
        if (
          !product ||
          (filter.inventoryDeductionIds &&
            !product.inventoryDeductionIds.includes(
              filter.inventoryDeductionIds,
            ))
        ) {
          return null;
        }

        return { id: product.id };
      },
    });
    orderEmailService.sendUnfulfillableOrderEmail = async () => {};

    try {
      const firstAttempt = await request(app)
        .post("/api/orders/stripe-webhook")
        .set("Content-Type", "application/json")
        .send("{}");

      assert.equal(firstAttempt.status, 500);
      assert.equal(products.get(7).quantity, 3);
      assert.equal(products.get(9).quantity, 1);

      products.get(9).quantity = 0;
      const retry = await request(app)
        .post("/api/orders/stripe-webhook")
        .set("Content-Type", "application/json")
        .send("{}");

      assert.equal(retry.status, 200);
      assert.equal(order.fulfillmentStatus, "unfulfillable");
      assert.equal(order.refundStatus, "refunded");
      assert.equal(products.get(7).quantity, 3);
      assert.equal(products.get(9).quantity, 0);
    } finally {
      stripe.webhooks.constructEvent = originals.constructEvent;
      stripe.refunds.create = originals.refund;
      orderModel.claimInventoryDeduction = originals.claimInventoryDeduction;
      orderModel.getOrderByStripeSessionId =
        originals.getOrderByStripeSessionId;
      orderModel.markOrderPaid = originals.markOrderPaid;
      orderModel.releaseInventoryDeduction =
        originals.releaseInventoryDeduction;
      orderModel.markOrderUnfulfillable = originals.markOrderUnfulfillable;
      orderModel.claimOrderRefund = originals.claimOrderRefund;
      orderModel.markOrderRefunded = originals.markOrderRefunded;
      orderModel.getOrderById = originals.getOrderById;
      orderModel.claimUnfulfillableEmail = originals.claimUnfulfillableEmail;
      orderModel.markUnfulfillableEmailSent =
        originals.markUnfulfillableEmailSent;
      productModel.Product.findOneAndUpdate = originals.findOneAndUpdate;
      productModel.Product.findOne = originals.findOne;
      orderEmailService.sendUnfulfillableOrderEmail =
        originals.sendUnfulfillableOrderEmail;
    }
  });

  it("does not double-deduct or double-email concurrent and duplicate paid webhooks", async () => {
    const stripe = stripeService.getStripeClient();
    const originals = {
      constructEvent: stripe.webhooks.constructEvent,
      claimInventoryDeduction: orderModel.claimInventoryDeduction,
      getOrderByStripeSessionId: orderModel.getOrderByStripeSessionId,
      markOrderPaid: orderModel.markOrderPaid,
      claimConfirmationEmail: orderModel.claimConfirmationEmail,
      markConfirmationEmailSent: orderModel.markConfirmationEmailSent,
      decrementStockForOrder: productModel.decrementStockForOrder,
      sendOrderConfirmation: orderEmailService.sendOrderConfirmation,
    };
    const order = {
      id: 42,
      stripeSessionId: "cs_test_concurrent_paid",
      customerName: "Test Customer",
      email: "customer@example.com",
      items: [{ productId: 7, name: "Test Product", price: 1000, quantity: 1 }],
      paymentStatus: "pending",
      fulfillmentStatus: "processing",
      inventoryDeductionStatus: "pending",
      confirmationEmailStatus: "not_sent",
    };
    let decrementCount = 0;
    let emailCount = 0;
    let releaseDeduction;
    const deductionGate = new Promise((resolve) => {
      releaseDeduction = resolve;
    });

    stripe.webhooks.constructEvent = () => ({
      type: "checkout.session.completed",
      data: {
        object: {
          id: order.stripeSessionId,
          payment_status: "paid",
          payment_intent: "pi_test_concurrent_paid",
        },
      },
    });
    orderModel.claimInventoryDeduction = async () => {
      if (order.inventoryDeductionStatus !== "pending") {
        return null;
      }

      order.inventoryDeductionStatus = "processing";
      return { ...order, items: order.items };
    };
    orderModel.getOrderByStripeSessionId = async () => ({
      ...order,
      items: order.items,
    });
    orderModel.markOrderPaid = async (_sessionId, paymentIntentId) => {
      order.paymentStatus = "paid";
      order.stripePaymentIntentId = paymentIntentId;
      order.inventoryDeductionStatus = "deducted";
      return { ...order, items: order.items };
    };
    orderModel.claimConfirmationEmail = async () => {
      if (order.confirmationEmailStatus !== "not_sent") {
        return null;
      }

      order.confirmationEmailStatus = "sending";
      return { ...order, items: order.items };
    };
    orderModel.markConfirmationEmailSent = async () => {
      order.confirmationEmailStatus = "sent";
    };
    productModel.decrementStockForOrder = async () => {
      decrementCount += 1;
      await deductionGate;
      return { alreadyDeducted: false };
    };
    orderEmailService.sendOrderConfirmation = async () => {
      emailCount += 1;
    };

    try {
      const firstWebhook = request(app)
        .post("/api/orders/stripe-webhook")
        .set("Content-Type", "application/json")
        .send("{}")
        .then((response) => response);

      while (decrementCount === 0) {
        await new Promise((resolve) => setImmediate(resolve));
      }

      const concurrentDuplicate = await request(app)
        .post("/api/orders/stripe-webhook")
        .set("Content-Type", "application/json")
        .send("{}");
      releaseDeduction();
      const firstResponse = await firstWebhook;
      const laterDuplicate = await request(app)
        .post("/api/orders/stripe-webhook")
        .set("Content-Type", "application/json")
        .send("{}");

      assert.equal(firstResponse.status, 200);
      assert.equal(concurrentDuplicate.status, 500);
      assert.equal(laterDuplicate.status, 200);
      assert.equal(decrementCount, 1);
      assert.equal(emailCount, 1);
      assert.equal(order.paymentStatus, "paid");
    } finally {
      stripe.webhooks.constructEvent = originals.constructEvent;
      orderModel.claimInventoryDeduction = originals.claimInventoryDeduction;
      orderModel.getOrderByStripeSessionId =
        originals.getOrderByStripeSessionId;
      orderModel.markOrderPaid = originals.markOrderPaid;
      orderModel.claimConfirmationEmail = originals.claimConfirmationEmail;
      orderModel.markConfirmationEmailSent =
        originals.markConfirmationEmailSent;
      productModel.decrementStockForOrder = originals.decrementStockForOrder;
      orderEmailService.sendOrderConfirmation = originals.sendOrderConfirmation;
    }
  });

  it("records unfulfillable paid orders and attempts exactly one automatic refund", async () => {
    const stripe = stripeService.getStripeClient();
    const originals = {
      constructEvent: stripe.webhooks.constructEvent,
      claimInventoryDeduction: orderModel.claimInventoryDeduction,
      getOrderByStripeSessionId: orderModel.getOrderByStripeSessionId,
      markOrderUnfulfillable: orderModel.markOrderUnfulfillable,
      claimOrderRefund: orderModel.claimOrderRefund,
      releaseOrderRefund: orderModel.releaseOrderRefund,
      markOrderRefunded: orderModel.markOrderRefunded,
      claimUnfulfillableEmail: orderModel.claimUnfulfillableEmail,
      markUnfulfillableEmailSent: orderModel.markUnfulfillableEmailSent,
      getOrderById: orderModel.getOrderById,
      decrementStockForOrder: productModel.decrementStockForOrder,
      restoreStockForOrder: productModel.restoreStockForOrder,
      createRefund: stripe.refunds.create,
      sendUnfulfillableOrderEmail:
        orderEmailService.sendUnfulfillableOrderEmail,
    };
    const order = {
      id: 43,
      stripeSessionId: "cs_test_unfulfillable",
      customerName: "Test Customer",
      email: "customer@example.com",
      items: [
        { productId: 7, name: "Available Item", price: 1000, quantity: 1 },
        { productId: 9, name: "Out of Stock Item", price: 2000, quantity: 2 },
      ],
      paymentStatus: "pending",
      fulfillmentStatus: "processing",
      inventoryDeductionStatus: "pending",
      refundStatus: "not_required",
      unfulfillableEmailStatus: "not_sent",
    };
    let refundAttempts = 0;
    let notificationCount = 0;
    let restoredItems = 0;
    let releaseRefund;
    const refundGate = new Promise((resolve) => {
      releaseRefund = resolve;
    });

    const getOrder = async () => ({ ...order, items: order.items });
    stripe.webhooks.constructEvent = () => ({
      type: "checkout.session.completed",
      data: {
        object: {
          id: order.stripeSessionId,
          payment_status: "paid",
          payment_intent: "pi_test_unfulfillable",
        },
      },
    });
    orderModel.claimInventoryDeduction = async () => {
      if (order.inventoryDeductionStatus !== "pending") {
        return null;
      }

      order.inventoryDeductionStatus = "processing";
      return getOrder();
    };
    orderModel.getOrderByStripeSessionId = getOrder;
    productModel.decrementStockForOrder = async (productId) =>
      productId === 7 ? { alreadyDeducted: false } : null;
    productModel.restoreStockForOrder = async (
      _productId,
      _quantity,
      orderId,
    ) => {
      assert.equal(orderId, order.id);
      restoredItems += 1;
      return { alreadyRestored: false };
    };
    orderModel.markOrderUnfulfillable = async (
      _sessionId,
      paymentIntentId,
      items,
    ) => {
      Object.assign(order, {
        paymentStatus: "paid",
        stripePaymentIntentId: paymentIntentId,
        inventoryDeductionStatus: "unavailable",
        fulfillmentStatus: "unfulfillable",
        unfulfillableItems: items,
        refundStatus: "pending",
      });
      return getOrder();
    };
    orderModel.claimOrderRefund = async () => {
      if (order.refundStatus !== "pending" && order.refundStatus !== "failed") {
        return null;
      }

      order.refundStatus = "processing";
      return getOrder();
    };
    stripe.refunds.create = async () => {
      refundAttempts += 1;
      await refundGate;
      throw new Error("Stripe refund unavailable");
    };
    orderModel.markOrderRefunded = async (_id, refundId) => {
      order.refundStatus = "refunded";
      order.refundId = refundId;
      return getOrder();
    };
    orderModel.releaseOrderRefund = async (_id, errorMessage) => {
      order.refundStatus = "failed";
      order.refundError = errorMessage;
      return getOrder();
    };
    orderModel.claimUnfulfillableEmail = async () => {
      if (order.unfulfillableEmailStatus !== "not_sent") {
        return null;
      }

      order.unfulfillableEmailStatus = "sending";
      return getOrder();
    };
    orderEmailService.sendUnfulfillableOrderEmail = async (emailOrder) => {
      notificationCount += 1;
      assert.equal(emailOrder.unfulfillableItems[0].name, "Out of Stock Item");
    };
    orderModel.markUnfulfillableEmailSent = async () => {
      order.unfulfillableEmailStatus = "sent";
    };
    orderModel.getOrderById = getOrder;

    try {
      const firstWebhook = request(app)
        .post("/api/orders/stripe-webhook")
        .set("Content-Type", "application/json")
        .send("{}")
        .then((response) => response);

      while (refundAttempts === 0) {
        await new Promise((resolve) => setImmediate(resolve));
      }

      const duplicateWebhook = await request(app)
        .post("/api/orders/stripe-webhook")
        .set("Content-Type", "application/json")
        .send("{}");
      releaseRefund();
      const response = await firstWebhook;

      assert.equal(response.status, 200);
      assert.equal(duplicateWebhook.status, 200);
      assert.equal(order.paymentStatus, "paid");
      assert.equal(order.fulfillmentStatus, "unfulfillable");
      assert.equal(order.inventoryDeductionStatus, "unavailable");
      assert.equal(order.refundStatus, "failed");
      assert.equal(order.unfulfillableEmailStatus, "sent");
      assert.equal(refundAttempts, 1);
      assert.equal(notificationCount, 1);
      assert.equal(restoredItems, 1);
    } finally {
      stripe.webhooks.constructEvent = originals.constructEvent;
      orderModel.claimInventoryDeduction = originals.claimInventoryDeduction;
      orderModel.getOrderByStripeSessionId =
        originals.getOrderByStripeSessionId;
      orderModel.markOrderUnfulfillable = originals.markOrderUnfulfillable;
      orderModel.claimOrderRefund = originals.claimOrderRefund;
      orderModel.releaseOrderRefund = originals.releaseOrderRefund;
      orderModel.markOrderRefunded = originals.markOrderRefunded;
      orderModel.claimUnfulfillableEmail = originals.claimUnfulfillableEmail;
      orderModel.markUnfulfillableEmailSent =
        originals.markUnfulfillableEmailSent;
      orderModel.getOrderById = originals.getOrderById;
      productModel.decrementStockForOrder = originals.decrementStockForOrder;
      productModel.restoreStockForOrder = originals.restoreStockForOrder;
      stripe.refunds.create = originals.createRefund;
      orderEmailService.sendUnfulfillableOrderEmail =
        originals.sendUnfulfillableOrderEmail;
    }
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

  it("rate-limits public stock quote requests and hides stock details", async () => {
    const originalGetProductsByIds = productModel.getProductsByIds;
    const previousTrustProxy = app.get("trust proxy");
    productModel.getProductsByIds = async () => [
      { id: 7, name: "Test Product", price: 1250, quantity: 3 },
    ];
    app.set("trust proxy", 1);

    try {
      let response;
      for (let attempt = 0; attempt < 31; attempt += 1) {
        response = await request(app)
          .post("/api/orders/quote")
          .set("X-Forwarded-For", "192.0.2.40")
          .send({ items: [{ productId: 7, quantity: 4 }] });
      }

      assert.equal(response.status, 429);
      assert.equal(
        response.body.message,
        "Too many quote requests. Please try again later.",
      );
    } finally {
      productModel.getProductsByIds = originalGetProductsByIds;
      app.set("trust proxy", previousTrustProxy);
    }
  });

  it("rate-limits Stripe payment status lookups", async () => {
    const stripe = stripeService.getStripeClient();
    const originalRetrieve = stripe.checkout.sessions.retrieve;
    const originalGetOrder = orderModel.getOrderByStripeSessionId;
    const previousTrustProxy = app.get("trust proxy");
    let retrieveCount = 0;
    stripe.checkout.sessions.retrieve = async () => {
      retrieveCount += 1;
      return { payment_status: "unpaid", status: "open" };
    };
    orderModel.getOrderByStripeSessionId = async () => null;
    app.set("trust proxy", 1);

    try {
      let response;
      for (let attempt = 0; attempt < 31; attempt += 1) {
        response = await request(app)
          .get("/api/orders/payment-status/cs_test_ratelimit")
          .set("X-Forwarded-For", "192.0.2.41");
      }

      assert.equal(response.status, 429);
      assert.equal(
        response.body.message,
        "Too many payment status checks. Please try again later.",
      );
      assert.equal(retrieveCount, 30);
    } finally {
      stripe.checkout.sessions.retrieve = originalRetrieve;
      orderModel.getOrderByStripeSessionId = originalGetOrder;
      app.set("trust proxy", previousTrustProxy);
    }
  });

  it("logs only the error message when Stripe payment lookup fails", async () => {
    const stripe = stripeService.getStripeClient();
    const originalRetrieve = stripe.checkout.sessions.retrieve;
    const originalConsoleError = console.error;
    const previousTrustProxy = app.get("trust proxy");
    let loggedArguments;
    stripe.checkout.sessions.retrieve = async () => {
      throw new Error("Stripe credential detail");
    };
    console.error = (...args) => {
      loggedArguments = args;
    };
    app.set("trust proxy", 1);

    try {
      const response = await request(app)
        .get("/api/orders/payment-status/cs_test_logerror")
        .set("X-Forwarded-For", "192.0.2.42");

      assert.equal(response.status, 500);
      assert.deepEqual(loggedArguments, [
        "Error verifying Stripe payment:",
        "Stripe credential detail",
      ]);
    } finally {
      stripe.checkout.sessions.retrieve = originalRetrieve;
      console.error = originalConsoleError;
      app.set("trust proxy", previousTrustProxy);
    }
  });
});
