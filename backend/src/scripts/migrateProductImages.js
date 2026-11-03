const fs = require("node:fs/promises");
const path = require("node:path");
const mongoose = require("mongoose");
require("dotenv").config();

const imageDirectory = path.resolve(
  __dirname,
  "../../../frontend/store-frontend/public/products",
);
const mimeTypes = {
  ".gif": "image/gif",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

function getLegacyImageFile(imageUrl) {
  if (typeof imageUrl !== "string") {
    return null;
  }

  const match = /^\/?products\/([^/\\]+)$/i.exec(imageUrl.trim());
  if (!match) {
    return null;
  }

  const imagePath = path.resolve(imageDirectory, match[1]);
  return imagePath.startsWith(`${imageDirectory}${path.sep}`) ? imagePath : null;
}

async function migrateProductImages() {
  const uri =
    process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/NTI-Store";
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });

  const products = mongoose.connection.collection("products");
  const cursor = products.find({
    $or: [
      { imageUrl: { $exists: true, $ne: "" } },
      { imageData: { $exists: false } },
      { imageData: "" },
    ],
  });
  let migrated = 0;
  let unresolved = 0;

  for await (const product of cursor) {
    if (typeof product.imageData === "string" && product.imageData.startsWith("data:image/")) {
      if (product.imageUrl) {
        await products.updateOne(
          { _id: product._id },
          { $unset: { imageUrl: "" } },
        );
      }
      continue;
    }

    const imagePath = getLegacyImageFile(product.imageUrl);
    const mimeType = imagePath
      ? mimeTypes[path.extname(imagePath).toLowerCase()]
      : null;

    if (!imagePath || !mimeType) {
      console.error(
        `Cannot migrate product ${product.id ?? product._id}: image reference is not a supported local products image.`,
      );
      unresolved += 1;
      continue;
    }

    try {
      const image = await fs.readFile(imagePath);
      await products.updateOne(
        { _id: product._id },
        {
          $set: { imageData: `data:${mimeType};base64,${image.toString("base64")}` },
          $unset: { imageUrl: "" },
        },
      );
      migrated += 1;
    } catch (error) {
      if (error.code !== "ENOENT") {
        throw error;
      }

      console.error(
        `Cannot migrate product ${product.id ?? product._id}: image file is missing.`,
      );
      unresolved += 1;
    }
  }

  if (unresolved > 0) {
    throw new Error(
      `${unresolved} product image(s) could not be migrated; keep the image files until these records are fixed.`,
    );
  }

  console.log(`Migrated ${migrated} product image(s) into MongoDB.`);
}

migrateProductImages()
  .catch((error) => {
    console.error("Product image migration failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
