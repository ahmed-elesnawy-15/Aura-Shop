const mongoose = require("mongoose");
const crypto = require("node:crypto");
const MONEY_MIGRATION_VERSION = "money-to-cents-v1";

const productSchema = new mongoose.Schema(
  {
    id: { type: Number, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    price: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isInteger,
    },
    quantity: { type: Number, required: true, min: 0, validate: Number.isInteger },
    categoryId: { type: Number, default: null },
    imageData: { type: String, required: true },
    imageVersion: { type: String, default: "0" },
    moneyMigrationVersion: { type: String, select: false },
    inventoryDeductionIds: { type: [String], default: [], select: false },
    inventoryRestockIds: { type: [String], default: [], select: false },
  },
  { collection: "products", versionKey: false },
);

const Product = mongoose.model("Product", productSchema);

function withoutMongoId(product) {
  if (!product) {
    return null;
  }

  const { _id, ...data } = product;
  return data;
}

async function getAllProducts(pagination = {}) {
  let query = Product.find().select("-imageData").sort({ id: 1 });
  if (pagination.skip !== undefined) {
    query = query.skip(pagination.skip);
  }
  if (pagination.limit !== undefined) {
    query = query.limit(pagination.limit);
  }

  const products = await query.lean();
  return products.map(withoutMongoId);
}

async function getProductsByIds(ids) {
  const products = await Product.find({ id: { $in: ids } })
    .select("id name price quantity")
    .lean();
  return products.map(withoutMongoId);
}

async function countProducts() {
  return Product.countDocuments();
}

async function getProductById(id) {
  return withoutMongoId(
    await Product.findOne({ id: Number(id) }).select("-imageData").lean(),
  );
}

async function getProductImageById(id) {
  return withoutMongoId(
    await Product.findOne({ id: Number(id) })
      .select("id imageData")
      .lean(),
  );
}

async function createProduct(productData) {
  const latestProduct = await Product.findOne().sort({ id: -1 }).select("id").lean();
  const product = await Product.create({
    ...productData,
    moneyMigrationVersion: MONEY_MIGRATION_VERSION,
    imageVersion: getImageVersion(productData.imageData),
    id: latestProduct ? latestProduct.id + 1 : 1,
  });

  return withoutMongoId(product.toObject());
}

async function updateProduct(id, productData) {
  const updatedData = { ...productData };

  if (Object.hasOwn(productData, "imageData")) {
    updatedData.imageVersion = getImageVersion(productData.imageData);
  }

  return withoutMongoId(
    await Product.findOneAndUpdate(
      { id: Number(id) },
      { $set: updatedData },
      { returnDocument: "after", runValidators: true },
    ).lean(),
  );
}

function getImageVersion(imageData) {
  return crypto.createHash("sha256").update(imageData).digest("hex");
}

async function deleteProduct(id) {
  const result = await Product.deleteOne({ id: Number(id) });
  return result.deletedCount > 0;
}

async function decrementStock(id, quantity) {
  return withoutMongoId(
    await Product.findOneAndUpdate(
      { id: Number(id), quantity: { $gte: quantity } },
      { $inc: { quantity: -quantity } },
      { returnDocument: "after", runValidators: true },
    ).lean(),
  );
}

async function incrementStock(id, quantity) {
  return withoutMongoId(
    await Product.findOneAndUpdate(
      { id: Number(id) },
      { $inc: { quantity } },
      { returnDocument: "after", runValidators: true },
    ).lean(),
  );
}

async function decrementStockForOrder(id, quantity, orderId) {
  const deductionId = String(orderId);
  const updatedProduct = await Product.findOneAndUpdate(
    {
      id: Number(id),
      quantity: { $gte: quantity },
      inventoryDeductionIds: { $ne: deductionId },
    },
    {
      $inc: { quantity: -quantity },
      $addToSet: { inventoryDeductionIds: deductionId },
      $pull: { inventoryRestockIds: deductionId },
    },
    { returnDocument: "after", runValidators: true },
  ).lean();

  if (updatedProduct) {
    return { product: withoutMongoId(updatedProduct), alreadyDeducted: false };
  }

  const existingDeduction = await Product.findOne({
    id: Number(id),
    inventoryDeductionIds: deductionId,
  })
    .select("id")
    .lean();

  if (existingDeduction) {
    return { product: withoutMongoId(existingDeduction), alreadyDeducted: true };
  }

  return null;
}

async function restoreStockForOrder(id, quantity, orderId) {
  const deductionId = String(orderId);
  const restoredProduct = await Product.findOneAndUpdate(
    {
      id: Number(id),
      inventoryRestockIds: { $ne: deductionId },
    },
    {
      $inc: { quantity },
      $pull: { inventoryDeductionIds: deductionId },
      $addToSet: { inventoryRestockIds: deductionId },
    },
    { returnDocument: "after", runValidators: true },
  ).lean();

  if (restoredProduct) {
    return { product: withoutMongoId(restoredProduct), alreadyRestored: false };
  }

  const existingProduct = await Product.findOne({ id: Number(id) })
    .select("id")
    .lean();

  if (existingProduct) {
    return { product: withoutMongoId(existingProduct), alreadyRestored: true };
  }

  return null;
}

module.exports = {
  Product,
  getAllProducts,
  getProductsByIds,
  countProducts,
  getProductById,
  getProductImageById,
  createProduct,
  updateProduct,
  deleteProduct,
  decrementStock,
  incrementStock,
  decrementStockForOrder,
  restoreStockForOrder,
};
