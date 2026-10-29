const fs = require("fs").promises;
const path = require("path");

const productsFile = path.join(__dirname, "../../data/products.json");

async function getAllProducts() {
    const data = await fs.readFile(productsFile, "utf8");
    return JSON.parse(data);
}

async function getProductById(id) {
    const products = await getAllProducts();
    return products.find(product => product.id === Number(id));
}

async function createProduct(productData) {
    const products = await getAllProducts();

    const newProduct = {
        id: products.length > 0
            ? Math.max(...products.map(product => product.id)) + 1
            : 1,
        name: productData.name,
        description: productData.description,
        price: Number(productData.price),
        quantity: Number(productData.quantity)
    };

    products.push(newProduct);

    await fs.writeFile(
        productsFile,
        JSON.stringify(products, null, 2)
    );

    return newProduct;
}

async function updateProduct(id, productData) {
    const products = await getAllProducts();
    const index = products.findIndex(
        product => product.id === Number(id)
    );

    if (index === -1) {
        return null;
    }

    products[index] = {
        ...products[index],
        ...productData,
        id: Number(id)
    };

    await fs.writeFile(
        productsFile,
        JSON.stringify(products, null, 2)
    );

    return products[index];
}

async function deleteProduct(id) {
    const products = await getAllProducts();
    const filteredProducts = products.filter(
        product => product.id !== Number(id)
    );

    if (filteredProducts.length === products.length) {
        return false;
    }

    await fs.writeFile(
        productsFile,
        JSON.stringify(filteredProducts, null, 2)
    );

    return true;
}

module.exports = {
    getAllProducts,
    getProductById,
    createProduct,
    updateProduct,
    deleteProduct
};