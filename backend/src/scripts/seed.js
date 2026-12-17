require("dotenv").config();
const fs = require("node:fs/promises");
const path = require("node:path");
const connectDatabase = require("../config/database");
const categoryModel = require("../models/categoryModel");
const productModel = require("../models/productModel");

const categories = [
  {
    name: "Clothing",
    description: "Clothes and fashion accessories.",
  },
  {
    name: "Accessories",
    description: "Accessories for everyday use.",
  },
  {
    name: "Home & Living",
    description: "Products for home and everyday living.",
  },
];

const products = [
  {
    name: "Everyday Tote",
    description: "A versatile everyday tote in a neutral style.",
    price: 2499,
    quantity: 12,
    category: "Accessories",
    imageFile: "products/everyday-tote.jpg",
  },
  {
    name: "Weekend Layer",
    description: "A comfortable layer for relaxed weekend outfits.",
    price: 4599,
    quantity: 8,
    category: "Clothing",
    imageFile: "products/weekend-layer.jpg",
  },
  {
    name: "Soft Throw",
    description: "A soft throw for a calm and comfortable home.",
    price: 3299,
    quantity: 10,
    category: "Home & Living",
    imageFile: "products/soft-throw.jpg",
  },
  {
    name: "Daily Scarf",
    description: "A lightweight scarf designed for everyday wear.",
    price: 1899,
    quantity: 15,
    category: "Accessories",
    imageFile: "products/daily-scarf.jpg",
  },
];

async function seed() {
  await connectDatabase();

  const categoryIds = new Map();
  let insertedCategories = 0;

  for (const categoryData of categories) {
    const existingCategory = await categoryModel.Category.findOne({
      name: categoryData.name,
    }).lean();
    const category =
      existingCategory || (await categoryModel.createCategory(categoryData));

    if (!existingCategory) {
      insertedCategories += 1;
    }

    categoryIds.set(category.name, category.id);
  }

  let insertedProducts = 0;

  for (const productData of products) {
    const existingProduct = await productModel.Product.findOne({
      name: productData.name,
    })
      .select("id")
      .lean();

    if (existingProduct) {
      continue;
    }

    const { category, imageFile, ...product } = productData;
    const imagePath = path.resolve(
      __dirname,
      "../../../frontend/store-frontend/public",
      imageFile,
    );
    const imageData = `data:image/jpeg;base64,${(
      await fs.readFile(imagePath)
    ).toString("base64")}`;

    await productModel.createProduct({
      ...product,
      categoryId: categoryIds.get(category),
      imageData,
      moneyMigrationVersion: "money-to-cents-v1",
    });
    insertedProducts += 1;
  }

  console.log(
    `Seed complete. Added ${insertedCategories} categories and ${insertedProducts} products.`,
  );
}

seed()
  .catch((error) => {
    console.error("Could not seed the store:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    const mongoose = require("mongoose");
    await mongoose.disconnect();
  });
