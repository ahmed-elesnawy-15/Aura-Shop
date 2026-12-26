const app = require("../backend/src/app");
const connectDatabase = require("../backend/src/config/database");

let databaseConnectionPromise;

async function ensureDatabaseConnection() {
  if (!databaseConnectionPromise) {
    databaseConnectionPromise = connectDatabase().catch((error) => {
      databaseConnectionPromise = undefined;
      throw error;
    });
  }

  await databaseConnectionPromise;
}

async function handler(request, response) {
  await ensureDatabaseConnection();
  return app(request, response);
}

module.exports = handler;
module.exports.config = {
  api: {
    bodyParser: false,
  },
};
