const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcrypt");
const request = require("supertest");

process.env.JWT_SECRET = "auth-rate-limit-test-secret-long-enough";
process.env.MANAGER_EMAIL = "manager@example.com";
process.env.MANAGER_PASSWORD_HASH = bcrypt.hashSync(
  "test-manager-password",
  4,
);
process.env.TRUST_PROXY_HOPS = "1";

const app = require("../src/app");

describe("Global login failure limit", () => {
  it("allows the manager to log in after 20 failed attempts across IPs", async () => {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const response = await request(app)
        .post("/api/auth/login")
        .set("X-Forwarded-For", `192.0.2.${attempt + 1}`)
        .send({ email: "manager@example.com", password: "wrong-password" });
      assert.equal(response.status, 401);
    }

    const managerLogin = await request(app)
      .post("/api/auth/login")
      .set("X-Forwarded-For", "192.0.2.21")
      .send({
        email: "manager@example.com",
        password: "test-manager-password",
      });

    assert.equal(managerLogin.status, 200);
    assert.equal(managerLogin.body.success, true);
  });
});
