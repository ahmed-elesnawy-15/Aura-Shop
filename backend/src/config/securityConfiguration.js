const fs = require("node:fs");
const path = require("node:path");

const exampleEnvironmentPath = path.resolve(__dirname, "../../.env.example");
const exampleEnvironmentValues = new Set(
  fs
    .readFileSync(exampleEnvironmentPath, "utf8")
    .split(/\r?\n/)
    .filter((line) => line && !line.trimStart().startsWith("#"))
    .map((line) => {
      const separator = line.indexOf("=");
      return separator < 0
        ? ""
        : line
            .slice(separator + 1)
            .trim()
            .replace(/^["']|["']$/g, "");
    })
    .filter(Boolean),
);

function getStartupConfigurationError(environment = process.env) {
  const jwtSecret = environment.JWT_SECRET;
  if (!jwtSecret) {
    return "JWT_SECRET is required.";
  }
  if (jwtSecret.length < 32) {
    return "JWT_SECRET must be at least 32 characters long.";
  }
  if (exampleEnvironmentValues.has(jwtSecret)) {
    return "JWT_SECRET must not match any value in backend/.env.example.";
  }

  const managerPasswordHash = environment.MANAGER_PASSWORD_HASH;
  if (!managerPasswordHash || !managerPasswordHash.startsWith("$2")) {
    return "MANAGER_PASSWORD_HASH must be a bcrypt hash starting with $2.";
  }

  return null;
}

module.exports = getStartupConfigurationError;
