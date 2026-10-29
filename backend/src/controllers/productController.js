const productModel = require("../models/productModel");

async function getAllProducts(req, res) {
    try {
        const products = await productModel.getAllProducts();

        const publicProducts = products.map(product => ({
            id: product.id,
            name: product.name,
            description: product.description,
            price: product.price
        }));

        res.status(200).json({
            success: true,
            count: publicProducts.length,
            data: publicProducts
        });
    } catch (error) {
        console.error("Error fetching products:", error);

        res.status(500).json({
            success: false,
            message: "Failed to retrieve products"
        });
    }
}
async function createProduct(req, res) {
    try {
        const { name, description, price, quantity } = req.body;

        if (
            !name?.trim() ||
            !description?.trim() ||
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
                message: "Provide a name, description, valid price, and non-negative integer quantity."
            });
        }

        const newProduct = await productModel.createProduct({
            name: name.trim(),
            description: description.trim(),
            price: Number(price),
            quantity: Number(quantity)
        });

        res.status(201).json({
            success: true,
            data: newProduct
        });
    } catch (error) {
        console.error("Error creating product:", error);

        res.status(500).json({
            success: false,
            message: "Failed to create product"
        });
    }
}
async function getProductById(req, res) {
    try {
        const product = await productModel.getProductById(req.params.id);

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found"
            });
        }

        const publicProduct = {
            id: product.id,
            name: product.name,
            description: product.description,
            price: product.price
        };

        res.status(200).json({
            success: true,
            data: publicProduct
        });
    } catch (error) {
        console.error("Error fetching product:", error);

        res.status(500).json({
            success: false,
            message: "Failed to retrieve product"
        });
    }
}
async function updateProduct(req, res) {
    try {
        const { name, description, price, quantity } = req.body;

        if (
            !name?.trim() ||
            !description?.trim() ||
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
                message: "Provide valid product data."
            });
        }

        const updatedProduct = await productModel.updateProduct(
            req.params.id,
            {
                name: name.trim(),
                description: description.trim(),
                price: Number(price),
                quantity: Number(quantity)
            }
        );

        if (!updatedProduct) {
            return res.status(404).json({
                success: false,
                message: "Product not found"
            });
        }

        res.status(200).json({
            success: true,
            data: updatedProduct
        });
    } catch (error) {
        console.error("Error updating product:", error);

        res.status(500).json({
            success: false,
            message: "Failed to update product"
        });
    }
}

module.exports = {
    getAllProducts,
    createProduct,
    getProductById,
    updateProduct
};