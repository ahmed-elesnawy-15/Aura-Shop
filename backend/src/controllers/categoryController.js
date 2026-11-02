
const categoryModel = require("../models/categoryModel");

// GET all categories
async function getAllCategories(req, res) {
    try {
        const categories = await categoryModel.getAllCategories();

        res.status(200).json({
            success: true,
            count: categories.length,
            data: categories
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to retrieve categories."
        });
    }
}

// GET one category by ID
async function getCategoryById(req, res) {
    try {
        const category = await categoryModel.getCategoryById(req.params.id);

        if (!category) {
            return res.status(404).json({
                success: false,
                message: "Category not found."
            });
        }

        res.status(200).json({
            success: true,
            data: category
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to retrieve category."
        });
    }
}

// POST create a category
async function createCategory(req, res) {
    try {
        const { name, description } = req.body;

        if (
            typeof name !== "string" ||
            !name.trim() ||
            typeof description !== "string" ||
            !description.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Name and description are required."
            });
        }

        const newCategory = await categoryModel.createCategory({
            name: name.trim(),
            description: description.trim()
        });

        res.status(201).json({
            success: true,
            message: "Category created successfully.",
            data: newCategory
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to create category."
        });
    }
}

// PUT update a category
async function updateCategory(req, res) {
    try {
        const { name, description } = req.body;

        if (
            typeof name !== "string" ||
            !name.trim() ||
            typeof description !== "string" ||
            !description.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Name and description are required."
            });
        }

        const updatedCategory = await categoryModel.updateCategory(
            req.params.id,
            {
                name: name.trim(),
                description: description.trim()
            }
        );

        if (!updatedCategory) {
            return res.status(404).json({
                success: false,
                message: "Category not found."
            });
        }

        res.status(200).json({
            success: true,
            message: "Category updated successfully.",
            data: updatedCategory
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to update category."
        });
    }
}

// DELETE a category
async function deleteCategory(req, res) {
    try {
        const deleted = await categoryModel.deleteCategory(req.params.id);

        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: "Category not found."
            });
        }

        res.status(200).json({
            success: true,
            message: "Category deleted successfully."
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to delete category."
        });
    }
}

module.exports = {
    getAllCategories,
    getCategoryById,
    createCategory,
    updateCategory,
    deleteCategory
};
