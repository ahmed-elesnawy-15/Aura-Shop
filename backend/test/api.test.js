const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const request = require("supertest");

process.env.JWT_SECRET = "api-tests-only-jwt-secret";
process.env.STRIPE_SECRET_KEY = "sk_test_api_tests_only";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_api_tests_only";

const app = require("../src/app");

describe("Store API", () => {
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

  it("protects manager order routes", async () => {
    const response = await request(app).get("/api/orders");

    assert.equal(response.status, 401);
    assert.equal(response.body.message, "Authentication token is required.");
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

  it("rejects Stripe webhook requests with invalid signatures", async () => {
    const response = await request(app)
      .post("/api/orders/stripe-webhook")
      .set("Stripe-Signature", "t=1,v1=invalid")
      .set("Content-Type", "application/json")
      .send("{}");

    assert.equal(response.status, 400);
    assert.equal(response.text, "Invalid Stripe webhook signature.");
  });
});
