const mongoose = require("mongoose");
const { getNextId } = require("./idCounter");

const categorySchema = new mongoose.Schema(
  {
    id: { type: Number, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
  },
  { collection: "categories", versionKey: false },
);

const Category = mongoose.model("Category", categorySchema);

function withoutMongoId(document) {
  if (!document) {
    return null;
  }

  const { _id, ...category } = document;
  return category;
}

async function getAllCategories() {
  const categories = await Category.find().sort({ id: 1 }).lean();
  return categories.map(withoutMongoId);
}

async function getCategoryById(id) {
  return withoutMongoId(await Category.findOne({ id: Number(id) }).lean());
}

async function createCategory(categoryData) {
  const category = await Category.create({
    ...categoryData,
    id: await getNextId("categories"),
  });

  return withoutMongoId(category.toObject());
}

async function updateCategory(id, categoryData) {
  return withoutMongoId(
    await Category.findOneAndUpdate(
      { id: Number(id) },
      { $set: categoryData },
      { returnDocument: "after", runValidators: true },
    ).lean(),
  );
}

async function deleteCategory(id) {
  const result = await Category.deleteOne({ id: Number(id) });
  return result.deletedCount > 0;
}

module.exports = {
  Category,
  getAllCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};
