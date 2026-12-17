const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const apiUrl = process.env.API_URL?.trim();

let configuration = "production";
let generatedEnvironmentPath;

if (apiUrl) {
  let parsedApiUrl;
  try {
    parsedApiUrl = new URL(apiUrl);
  } catch {
    console.error("API_URL must be an absolute HTTP or HTTPS URL.");
    process.exit(1);
  }

  const normalizedApiUrl = apiUrl.replace(/\/+$/, "");
  if (
    !["http:", "https:"].includes(parsedApiUrl.protocol) ||
    !parsedApiUrl.pathname.replace(/\/+$/, "").endsWith("/api") ||
    parsedApiUrl.search ||
    parsedApiUrl.hash
  ) {
    console.error("API_URL must be an HTTP(S) URL whose path ends in /api.");
    process.exit(1);
  }

  generatedEnvironmentPath = path.resolve(
    __dirname,
    "../src/environments/environment.production.generated.ts",
  );
  const environmentSource = `export const environment = {\n  production: true,\n  apiUrl: ${JSON.stringify(normalizedApiUrl)},\n};\n`;
  fs.writeFileSync(generatedEnvironmentPath, environmentSource);
  configuration = "production,production-api-url";
}

const angularCliPath = require.resolve("@angular/cli/bin/ng.js");
try {
  const result = spawnSync(
    process.execPath,
    [angularCliPath, "build", `--configuration=${configuration}`],
    { stdio: "inherit" },
  );

  if (result.error) {
    throw result.error;
  }
  process.exitCode = result.status ?? 1;
} finally {
  if (generatedEnvironmentPath) {
    fs.rmSync(generatedEnvironmentPath, { force: true });
  }
}
