const mongoose = require("mongoose");
const { getNextId } = require("./idCounter");

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: Number, required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1, validate: Number.isInteger },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    id: { type: Number, required: true, unique: true },
    customerName: { type: String, required: true },
    phone: { type: String, required: true },
    email: { type: String, default: "" },
    address: { type: String, required: true },
    notes: { type: String, default: "" },
    managerNotes: { type: [String], default: [] },
    items: { type: [orderItemSchema], required: true },
    totalPrice: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ["opened", "closed"], default: "opened" },
    createdAt: { type: String, required: true },
  },
  { collection: "orders", versionKey: false },
);

const Order = mongoose.model("Order", orderSchema);

function normalizeOrder(order) {
  const { _id, ...data } = order;
  return {
    ...data,
    managerNotes: Array.isArray(data.managerNotes)
      ? data.managerNotes
      : typeof data.managerNotes === "string" && data.managerNotes
        ? [data.managerNotes]
        : [],
  };
}

async function getAllOrders() {
  const orders = await Order.find().sort({ id: 1 }).lean();
  return orders.map(normalizeOrder);
}

async function createOrder(orderData) {
  const order = await Order.create({
    ...orderData,
    id: await getNextId("orders"),
    notes: orderData.notes || "",
    managerNotes: [],
    status: "opened",
    createdAt: new Date().toISOString(),
  });

  return normalizeOrder(order.toObject());
}

async function updateOrderStatus(id, status) {
  return normalizeOrderIfPresent(
    await Order.findOneAndUpdate(
      { id: Number(id) },
      { $set: { status } },
      { returnDocument: "after", runValidators: true },
    ).lean(),
  );
}

async function addManagerNote(id, note) {
  return normalizeOrderIfPresent(
    await Order.findOneAndUpdate(
      { id: Number(id) },
      { $push: { managerNotes: note } },
      { returnDocument: "after", runValidators: true },
    ).lean(),
  );
}

function normalizeOrderIfPresent(order) {
  return order ? normalizeOrder(order) : null;
}

module.exports = {
  Order,
  getAllOrders,
  createOrder,
  updateOrderStatus,
  addManagerNote,
};
