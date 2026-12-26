const { after, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const request = require("supertest");
const Stripe = require("stripe");

process.env.JWT_SECRET = "vercel-handler-tests-only-jwt-secret";
process.env.MANAGER_EMAIL = "manager@example.com";
process.env.MANAGER_PASSWORD_HASH = "$2b$04$test-hash-not-used";
process.env.STRIPE_SECRET_KEY = "sk_test_vercel_handler_tests";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_vercel_handler_tests";

let connectCalls = 0;
let releaseConnection;
let notifyConnectionStarted;
const connectionStarted = new Promise((resolve) => {
  notifyConnectionStarted = resolve;
});
const connectionGate = new Promise((resolve) => {
  releaseConnection = resolve;
});

const databaseModulePath = require.resolve("../src/config/database");
const originalDatabaseModule = require.cache[databaseModulePath];
const databaseModule = new Module(databaseModulePath);
databaseModule.filename = databaseModulePath;
databaseModule.loaded = true;
databaseModule.exports = async () => {
  connectCalls += 1;
  notifyConnectionStarted();
  await connectionGate;
};
require.cache[databaseModulePath] = databaseModule;

const handler = require("../../api/index");
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

after(() => {
  releaseConnection();
  if (originalDatabaseModule) {
    require.cache[databaseModulePath] = originalDatabaseModule;
  } else {
    delete require.cache[databaseModulePath];
  }
});

describe("Vercel serverless handler", () => {
  it("shares database initialization and verifies a signature over the raw webhook body", async () => {
    const healthRequests = [
      request(handler).get("/api/health"),
      request(handler).get("/api/health"),
    ];
    const healthResponsesPromise = Promise.all(healthRequests);

    await connectionStarted;
    await new Promise((resolve) => setTimeout(resolve, 20));
    const concurrentConnectCalls = connectCalls;
    releaseConnection();

    const healthResponses = await healthResponsesPromise;
    assert.equal(concurrentConnectCalls, 1);
    assert.equal(connectCalls, 1);
    for (const response of healthResponses) {
      assert.equal(response.status, 200);
    }

    const payload =
      '{"id":"evt_raw_body_test","object":"event","type":"customer.created","data":{"object":{}}}';
    const signature = stripe.webhooks.generateTestHeaderString({
      payload,
      secret: process.env.STRIPE_WEBHOOK_SECRET,
    });
    const webhookResponse = await request(handler)
      .post("/api/orders/stripe-webhook")
      .set("Stripe-Signature", signature)
      .set("Content-Type", "application/json")
      .send(payload);

    assert.equal(webhookResponse.status, 200);
    assert.deepEqual(webhookResponse.body, { received: true });
    assert.equal(handler.config.api.bodyParser, false);
  });
});
