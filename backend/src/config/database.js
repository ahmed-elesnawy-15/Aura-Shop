const mongoose = require("mongoose");
const { Product } = require("../models/productModel");
const { Category } = require("../models/categoryModel");
const { Order } = require("../models/orderModel");
const { Counter } = require("../models/idCounter");

async function assignMissingIds(collectionName) {
  const rawCollection = mongoose.connection.collection(collectionName);
  const documentsWithoutIds = await rawCollection
    .find({ id: { $exists: false } })
    .sort({ _id: 1 })
    .toArray();
  const latestDocument = await rawCollection.findOne(
    { id: { $type: "number" } },
    { sort: { id: -1 }, projection: { id: 1 } },
  );
  let nextId = latestDocument ? latestDocument.id + 1 : 1;

  for (const document of documentsWithoutIds) {
    await rawCollection.updateOne(
      { _id: document._id },
      { $set: { id: nextId } },
    );
    nextId += 1;
  }

  const maximumId = await rawCollection.findOne(
    { id: { $type: "number" } },
    { sort: { id: -1 }, projection: { id: 1 } },
  );

  await Counter.updateOne(
    { _id: collectionName },
    { $max: { sequence: maximumId?.id ?? 0 } },
    { upsert: true },
  );
}

async function connectDatabase() {
  const uri =
    process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/NTI-Store";

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });

  for (const collectionName of ["products", "categories", "orders"]) {
    await assignMissingIds(collectionName);
  }

  await Promise.all([
    Product.init(),
    Category.init(),
    Order.init(),
    Counter.init(),
  ]);

  console.log(`Connected to MongoDB database "${mongoose.connection.name}".`);
}

module.exports = connectDatabase;
