require("dotenv").config();

const getStartupConfigurationError = require("./config/securityConfiguration");

const app = require("./app");
const connectDatabase = require("./config/database");

const PORT = process.env.PORT || 3000;

const configurationError = getStartupConfigurationError();
if (configurationError) {
  console.error(`Invalid backend configuration: ${configurationError}`);
  process.exitCode = 1;
} else {
  startServer();
}

async function startServer() {
  try {
    await connectDatabase();

    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start the server:", error);
    process.exitCode = 1;
  }
}