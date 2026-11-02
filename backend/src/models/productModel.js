const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    id: { type: Number, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 0, validate: Number.isInteger },
    categoryId: { type: Number, default: null },
    imageUrl: { type: String, required: true, trim: true },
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

async function getAllProducts() {
  const products = await Product.find().sort({ id: 1 }).lean();
  return products.map(withoutMongoId);
}

async function getProductById(id) {
  return withoutMongoId(await Product.findOne({ id: Number(id) }).lean());
}

async function createProduct(productData) {
  const latestProduct = await Product.findOne().sort({ id: -1 }).select("id").lean();
  const product = await Product.create({
    ...productData,
    id: latestProduct ? latestProduct.id + 1 : 1,
  });

  return withoutMongoId(product.toObject());
}

async function updateProduct(id, productData) {
  return withoutMongoId(
    await Product.findOneAndUpdate(
      { id: Number(id) },
      { $set: productData },
      { returnDocument: "after", runValidators: true },
    ).lean(),
  );
}

async function deleteProduct(id) {
  const result = await Product.deleteOne({ id: Number(id) });
  return result.deletedCount > 0;
}

module.exports = {
  Product,
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};
