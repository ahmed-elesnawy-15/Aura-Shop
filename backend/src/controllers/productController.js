const productModel = require("../models/productModel");
const categoryModel = require("../models/categoryModel");

function isValidImageUrl(value) {
  if (typeof value !== "string" || !value.trim() || value.length > 2048) {
    return false;
  }

  if (value.startsWith("/products/")) {
    return !value.includes("..");
  }

  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

async function getAllProducts(req, res) {
  try {
    const products = await productModel.getAllProducts();

    const publicProducts = products.map((product) => ({
      id: product.id,
      name: product.name,
      description: product.description,
      price: product.price,
      categoryId: product.categoryId ?? null,
      imageUrl: product.imageUrl,
    }));

    res.status(200).json({
      success: true,
      count: publicProducts.length,
      data: publicProducts,
    });
  } catch (error) {
    console.error("Error fetching products:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve products",
    });
  }
}

async function createProduct(req, res) {
  try {
    const { name, description, price, quantity, categoryId, imageUrl } = req.body;

    if (
      !name?.trim() ||
      !description?.trim() ||
      price === undefined ||
      quantity === undefined ||
      categoryId === undefined ||
      !isValidImageUrl(imageUrl) ||
      !Number.isFinite(Number(price)) ||
      !Number.isFinite(Number(quantity)) ||
      Number(price) < 0 ||
      !Number.isInteger(Number(quantity)) ||
      Number(quantity) < 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Provide a name, description, photo URL, valid price, and non-negative integer quantity.",
      });
    }
    if (
      categoryId === undefined ||
      categoryId === null ||
      categoryId === "" ||
      !Number.isInteger(Number(categoryId)) ||
      Number(categoryId) <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid category ID.",
      });
    }

    const category = await categoryModel.getCategoryById(Number(categoryId));

    if (!category) {
      return res.status(400).json({
        success: false,
        message: "The selected category does not exist.",
      });
    }

    const newProduct = await productModel.createProduct({
      name: name.trim(),
      description: description.trim(),
      price: Number(price),
      quantity: Number(quantity),
      categoryId: Number(categoryId),
      imageUrl: imageUrl.trim(),
    });

    res.status(201).json({
      success: true,
      data: newProduct,
    });
  } catch (error) {
    console.error("Error creating product:", error);

    res.status(500).json({
      success: false,
      message: "Failed to create product",
    });
  }
}
async function getProductById(req, res) {
  try {
    const product = await productModel.getProductById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const publicProduct = {
      id: product.id,
      name: product.name,
      description: product.description,
      price: product.price,
      categoryId: product.categoryId ?? null,
      imageUrl: product.imageUrl,
    };

    res.status(200).json({
      success: true,
      data: publicProduct,
    });
  } catch (error) {
    console.error("Error fetching product:", error);

    res.status(500).json({
      success: false,
      message: "Failed to retrieve product",
    });
  }
}
async function updateProduct(req, res) {
  try {
    const { name, description, price, quantity, categoryId, imageUrl } = req.body;

    if (
      categoryId === undefined ||
      categoryId === null ||
      categoryId === "" ||
      !Number.isInteger(Number(categoryId)) ||
      Number(categoryId) <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid category ID.",
      });
    }

    const category = await categoryModel.getCategoryById(Number(categoryId));

    if (!category) {
      return res.status(400).json({
        success: false,
        message: "The selected category does not exist.",
      });
    }

    if (
      !name?.trim() ||
      !description?.trim() ||
      !isValidImageUrl(imageUrl) ||
      price === undefined ||
      quantity === undefined ||
      !Number.isFinite(Number(price)) ||
      !Number.isFinite(Number(quantity)) ||
      Number(price) < 0 ||
      !Number.isInteger(Number(quantity)) ||
      Number(quantity) < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Provide valid product data.",
      });
    }

    const updatedProduct = await productModel.updateProduct(req.params.id, {
      name: name.trim(),
      description: description.trim(),
      price: Number(price),
      quantity: Number(quantity),
       categoryId: Number(categoryId),
      imageUrl: imageUrl.trim(),
    });

    if (!updatedProduct) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    res.status(200).json({
      success: true,
      data: updatedProduct,
    });
  } catch (error) {
    console.error("Error updating product:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update product",
    });
  }
}
async function deleteProduct(req, res) {
  try {
    const deleted = await productModel.deleteProduct(req.params.id);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting product:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete product",
    });
  }
}

async function getManagerProducts(req, res) {
  try {
    const products = await productModel.getAllProducts();

    return res.status(200).json({
      success: true,
      count: products.length,
      data: products,
    });
  } catch (error) {
    console.error("Error retrieving manager products:", error);

    return res.status(500).json({
      success: false,
      message: "Could not retrieve products.",
    });
  }
}

module.exports = {
  getAllProducts,
  createProduct,
  getProductById,
  updateProduct,
  deleteProduct,
  getManagerProducts,
};
