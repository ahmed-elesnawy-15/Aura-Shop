const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const getStartupConfigurationError = require("../src/config/securityConfiguration");

const validEnvironment = {
  JWT_SECRET: "a-secure-test-secret-with-more-than-32-characters",
  MANAGER_PASSWORD_HASH: "$2b$12$example-bcrypt-hash",
};

describe("Startup security configuration", () => {
  it("rejects a missing JWT secret", () => {
    assert.equal(
      getStartupConfigurationError({
        ...validEnvironment,
        JWT_SECRET: "",
      }),
      "JWT_SECRET is required.",
    );
  });

  it("rejects a JWT secret shorter than 32 characters", () => {
    assert.equal(
      getStartupConfigurationError({
        ...validEnvironment,
        JWT_SECRET: "short-secret",
      }),
      "JWT_SECRET must be at least 32 characters long.",
    );
  });

  it("rejects a JWT secret matching a value from the example environment", () => {
    assert.equal(
      getStartupConfigurationError({
        ...validEnvironment,
        JWT_SECRET: "replace-with-a-long-random-secret",
      }),
      "JWT_SECRET must not match any value in backend/.env.example.",
    );
  });

  it("continues validating configuration when the example file is missing", () => {
    const path = require("node:path");
    const missingExampleFile = path.join(
      __dirname,
      `missing-example-${process.pid}.env`,
    );
    const sampleValues =
      getStartupConfigurationError.readExampleEnvironmentValues(
        missingExampleFile,
      );

    assert.deepEqual([...sampleValues], []);
    assert.equal(
      getStartupConfigurationError(
        {
          ...validEnvironment,
          JWT_SECRET: "replace-with-a-long-random-secret",
        },
        sampleValues,
      ),
      "JWT_SECRET must not match any value in backend/.env.example.",
    );
    assert.equal(
      getStartupConfigurationError(
        { ...validEnvironment, JWT_SECRET: "short-secret" },
        sampleValues,
      ),
      "JWT_SECRET must be at least 32 characters long.",
    );
  });

  it("rejects a missing manager password hash", () => {
    assert.equal(
      getStartupConfigurationError({
        ...validEnvironment,
        MANAGER_PASSWORD_HASH: "",
      }),
      "MANAGER_PASSWORD_HASH must be a bcrypt hash starting with $2.",
    );
  });

  it("rejects a manager password hash without a bcrypt prefix", () => {
    assert.equal(
      getStartupConfigurationError({
        ...validEnvironment,
        MANAGER_PASSWORD_HASH: "replace-with-bcrypt-hash",
      }),
      "MANAGER_PASSWORD_HASH must be a bcrypt hash starting with $2.",
    );
  });

  it("does not start the database when authentication configuration is invalid", () => {
    const { spawnSync } = require("node:child_process");
    const path = require("node:path");
    const result = spawnSync(process.execPath, ["src/server.js"], {
      cwd: path.resolve(__dirname, ".."),
      encoding: "utf8",
      env: {
        ...process.env,
        JWT_SECRET: "",
        MONGODB_URI: "mongodb://127.0.0.1:1/unreachable",
      },
    });

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /JWT_SECRET is required/);
    assert.doesNotMatch(result.stderr, /Failed to start the server/);
  });
});
