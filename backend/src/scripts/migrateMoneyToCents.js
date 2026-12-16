require("dotenv").config();
const mongoose = require("mongoose");

const migrationId = "money-to-cents-v1";

function toCents(amount, field) {
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0) {
    throw new Error(`Cannot migrate invalid amount in ${field}.`);
  }

  const cents = Math.round(amount * 100);

  if (!Number.isSafeInteger(cents)) {
    throw new Error(`Amount in ${field} is too large to migrate.`);
  }

  return cents;
}

async function migrateMoneyToCents() {
  const uri =
    process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/NTI-Store";
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });

  const migrations = mongoose.connection.collection("schemaMigrations");
  const existingMigration = await migrations.findOne({ _id: migrationId });

  if (existingMigration?.state === "completed") {
    console.log("Money migration is already complete.");
    return;
  }

  const products = mongoose.connection.collection("products");
  const orders = mongoose.connection.collection("orders");
  const productDocuments = await products
    .find({ moneyMigrationVersion: { $ne: migrationId } })
    .toArray();
  const orderDocuments = await orders
    .find({ moneyMigrationVersion: { $ne: migrationId } })
    .toArray();

  if (!existingMigration) {
    await migrations.insertOne({
      _id: migrationId,
      state: "in_progress",
      startedAt: new Date(),
    });
  } else {
    await migrations.updateOne(
      { _id: migrationId },
      { $set: { state: "in_progress", resumedAt: new Date() } },
    );
  }

  try {
    for (const product of productDocuments) {
      await products.updateOne(
        { _id: product._id, moneyMigrationVersion: { $ne: migrationId } },
        {
          $set: {
            price: toCents(product.price, `product ${product.id} price`),
            moneyMigrationVersion: migrationId,
          },
        },
      );
    }

    for (const order of orderDocuments) {
      if (!Array.isArray(order.items)) {
        throw new Error(`Cannot migrate invalid items in order ${order.id}.`);
      }

      await orders.updateOne(
        { _id: order._id, moneyMigrationVersion: { $ne: migrationId } },
        {
          $set: {
            items: order.items.map((item, index) => ({
              ...item,
              price: toCents(
                item.price,
                `order ${order.id} item ${index + 1} price`,
              ),
            })),
            totalPrice: toCents(order.totalPrice, `order ${order.id} total`),
            moneyMigrationVersion: migrationId,
          },
        },
      );
    }

    await migrations.updateOne(
      { _id: migrationId },
      { $set: { state: "completed", completedAt: new Date() } },
    );

    console.log(
      `Converted ${productDocuments.length} products and ${orderDocuments.length} orders to cents.`,
    );
  } catch (error) {
    await migrations.updateOne(
      { _id: migrationId },
      { $set: { state: "failed", failedAt: new Date() } },
    );
    throw error;
  }
}

migrateMoneyToCents()
  .catch((error) => {
    console.error("Money migration failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
