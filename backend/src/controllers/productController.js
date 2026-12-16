const productModel = require("../models/productModel");
const categoryModel = require("../models/categoryModel");
const parsePagination = require("../utils/pagination");

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_SIGNATURES = {
  jpeg: (buffer) =>
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff,
  png: (buffer) =>
    buffer.length >= 8 &&
    buffer
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  webp: (buffer) =>
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP",
  gif: (buffer) =>
    buffer.length >= 6 &&
    ["GIF87a", "GIF89a"].includes(buffer.toString("ascii", 0, 6)),
};

function isValidImageData(value) {
  if (typeof value !== "string") {
    return false;
  }

  const match =
    /^data:image\/(jpeg|png|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/.exec(
      value,
    );
  if (!match) {
    return false;
  }

  const [, format, encoded] = match;
  const imageBuffer = Buffer.from(encoded, "base64");
  if (
    imageBuffer.length === 0 ||
    imageBuffer.length > MAX_IMAGE_BYTES ||
    imageBuffer.toString("base64") !== encoded ||
    !IMAGE_SIGNATURES[format](imageBuffer)
  ) {
    return false;
  }

  return true;
}

function toApiProduct(product) {
  const { _id, imageData, imageVersion, ...data } = product;
  return {
    ...data,
    imageUrl: `/api/products/${product.id}/image?v=${encodeURIComponent(imageVersion || "0")}`,
  };
}

async function getAllProducts(req, res) {
  try {
    const pagination = parsePagination(req.query);

    if (!pagination) {
      return res.status(400).json({
        success: false,
        message: "Page and limit must be positive integers.",
      });
    }

    const [products, totalItems] = await Promise.all([
      productModel.getAllProducts(pagination),
      productModel.countProducts(),
    ]);

    const publicProducts = products.map((product) => {
      const { quantity, ...publicProduct } = toApiProduct(product);
      return {
        ...publicProduct,
        categoryId: product.categoryId ?? null,
      };
    });

    res.status(200).json({
      success: true,
      count: totalItems,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        totalItems,
        totalPages: Math.ceil(totalItems / pagination.limit),
      },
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
    const {
      name,
      description,
      price,
      quantity,
      categoryId,
      imageData,
    } = req.body;

    if (
      !name?.trim() ||
      !description?.trim() ||
      price === undefined ||
      quantity === undefined ||
      categoryId === undefined ||
      !isValidImageData(imageData) ||
      !Number.isSafeInteger(Number(price)) ||
      !Number.isFinite(Number(quantity)) ||
      Number(price) < 0 ||
      !Number.isInteger(Number(quantity)) ||
      Number(quantity) < 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Provide a name, description, valid photo, valid price, and non-negative integer quantity.",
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
      imageData,
    });

    res.status(201).json({
      success: true,
      data: toApiProduct(newProduct),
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

    const { quantity, ...publicProduct } = toApiProduct(product);
    publicProduct.categoryId = product.categoryId ?? null;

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

async function getProductImage(req, res) {
  try {
    const product = await productModel.getProductImageById(req.params.id);
    const match =
      product && isValidImageData(product.imageData)
        ? /^data:image\/(jpeg|png|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/.exec(
            product.imageData,
          )
        : null;

    if (!match) {
      return res.status(404).json({
        success: false,
        message: "Product image not found.",
      });
    }

    const [, contentType, encodedImage] = match;
    res.set("Content-Type", `image/${contentType}`);
    res.set("X-Content-Type-Options", "nosniff");
    res.set("Cross-Origin-Resource-Policy", "cross-origin");
    res.set("Cache-Control", "public, max-age=86400, stale-while-revalidate=604800");
    return res.status(200).send(Buffer.from(encodedImage, "base64"));
  } catch (error) {
    console.error("Error fetching product image:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve product image.",
    });
  }
}
async function updateProduct(req, res) {
  try {
    const {
      name,
      description,
      price,
      quantity,
      categoryId,
      imageData,
    } = req.body;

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
      (imageData !== undefined && !isValidImageData(imageData)) ||
      price === undefined ||
      quantity === undefined ||
      !Number.isSafeInteger(Number(price)) ||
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
      ...(imageData !== undefined ? { imageData } : {}),
    });

    if (!updatedProduct) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    res.status(200).json({
      success: true,
      data: toApiProduct(updatedProduct),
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
    const pagination = parsePagination(req.query);

    if (!pagination) {
      return res.status(400).json({
        success: false,
        message: "Page and limit must be positive integers.",
      });
    }

    const [products, totalItems] = await Promise.all([
      productModel.getAllProducts(pagination),
      productModel.countProducts(),
    ]);

    return res.status(200).json({
      success: true,
      count: totalItems,
      pagination: {
        page: pagination.page,
        limit: pagination.limit,
        totalItems,
        totalPages: Math.ceil(totalItems / pagination.limit),
      },
      data: products.map(toApiProduct),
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
  getProductImage,
  updateProduct,
  deleteProduct,
  getManagerProducts,
};
