const mongoose = require("mongoose");
const { getNextId } = require("./idCounter");

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: Number, required: true },
    name: { type: String, required: true },
    price: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isInteger,
    },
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
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isInteger,
    },
    moneyMigrationVersion: { type: String, select: false },
    status: { type: String, enum: ["opened", "closed"], default: "opened" },
    fulfillmentStatus: {
      type: String,
      enum: ["processing", "shipped", "delivered", "cancelled"],
      default: "processing",
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "not_required"],
      default: "not_required",
    },
    inventoryDeductionStatus: {
      type: String,
      enum: ["pending", "processing", "deducted"],
      default: "pending",
    },
    stripeSessionId: { type: String, default: undefined, sparse: true, unique: true },
    stripePaymentIntentId: { type: String, default: null },
    confirmationEmailStatus: {
      type: String,
      enum: ["not_sent", "sending", "sent"],
      default: "sent",
    },
    confirmationEmailLockAt: { type: Date, default: null },
    createdAt: { type: String, required: true },
  },
  { collection: "orders", versionKey: false },
);

const Order = mongoose.model("Order", orderSchema);

function normalizeOrder(order) {
  const { _id, ...data } = order;
  return {
    ...data,
    fulfillmentStatus: data.fulfillmentStatus || "processing",
    paymentStatus: data.paymentStatus || "not_required",
    managerNotes: Array.isArray(data.managerNotes)
      ? data.managerNotes
      : typeof data.managerNotes === "string" && data.managerNotes
        ? [data.managerNotes]
        : [],
  };
}

async function getAllOrders(pagination = {}) {
  let query = Order.find().sort({ id: 1 });
  if (pagination.skip !== undefined) {
    query = query.skip(pagination.skip);
  }
  if (pagination.limit !== undefined) {
    query = query.limit(pagination.limit);
  }

  const orders = await query.lean();
  return orders.map(normalizeOrder);
}

async function countOrders() {
  return Order.countDocuments();
}

async function createOrder(orderData) {
  const order = await Order.create({
    ...orderData,
    id: await getNextId("orders"),
    notes: orderData.notes || "",
    managerNotes: [],
    status: "opened",
    fulfillmentStatus: "processing",
    paymentStatus: "pending",
    confirmationEmailStatus: "not_sent",
    createdAt: new Date().toISOString(),
  });

  return normalizeOrder(order.toObject());
}

async function setStripeSessionId(id, stripeSessionId) {
  return normalizeOrderIfPresent(
    await Order.findOneAndUpdate(
      { id: Number(id), paymentStatus: "pending" },
      { $set: { stripeSessionId } },
      { returnDocument: "after", runValidators: true },
    ).lean(),
  );
}

async function getOrderByStripeSessionId(stripeSessionId) {
  return normalizeOrderIfPresent(
    await Order.findOne({ stripeSessionId }).lean(),
  );
}

async function claimInventoryDeduction(stripeSessionId) {
  return normalizeOrderIfPresent(
    await Order.findOneAndUpdate(
      {
        stripeSessionId,
        paymentStatus: { $in: ["pending", "failed"] },
        $or: [
          { inventoryDeductionStatus: "pending" },
          { inventoryDeductionStatus: { $exists: false } },
        ],
      },
      { $set: { inventoryDeductionStatus: "processing" } },
      { returnDocument: "after", runValidators: true },
    ).lean(),
  );
}

async function releaseInventoryDeduction(stripeSessionId) {
  await Order.updateOne(
    {
      stripeSessionId,
      paymentStatus: { $in: ["pending", "failed"] },
      inventoryDeductionStatus: "processing",
    },
    { $set: { inventoryDeductionStatus: "pending" } },
  );
}

async function markOrderPaid(stripeSessionId, stripePaymentIntentId) {
  return normalizeOrderIfPresent(
    await Order.findOneAndUpdate(
      {
        stripeSessionId,
        paymentStatus: { $in: ["pending", "failed"] },
        inventoryDeductionStatus: "processing",
      },
      {
        $set: {
          paymentStatus: "paid",
          stripePaymentIntentId: stripePaymentIntentId || null,
          inventoryDeductionStatus: "deducted",
        },
      },
      { returnDocument: "after", runValidators: true },
    ).lean(),
  );
}

async function markOrderPaymentFailed(stripeSessionId) {
  return normalizeOrderIfPresent(
    await Order.findOneAndUpdate(
      { stripeSessionId, paymentStatus: "pending" },
      { $set: { paymentStatus: "failed" } },
      { returnDocument: "after", runValidators: true },
    ).lean(),
  );
}

async function deletePendingOrder(id) {
  await Order.deleteOne({ id: Number(id), paymentStatus: "pending" });
}

async function claimConfirmationEmail(id) {
  const staleLock = new Date(Date.now() - 5 * 60 * 1000);

  return normalizeOrderIfPresent(
    await Order.findOneAndUpdate(
      {
        id: Number(id),
        paymentStatus: "paid",
        $or: [
          { confirmationEmailStatus: "not_sent" },
          {
            confirmationEmailStatus: "sending",
            confirmationEmailLockAt: { $lt: staleLock },
          },
        ],
      },
      {
        $set: {
          confirmationEmailStatus: "sending",
          confirmationEmailLockAt: new Date(),
        },
      },
      { returnDocument: "after", runValidators: true },
    ).lean(),
  );
}

async function markConfirmationEmailSent(id) {
  await Order.updateOne(
    { id: Number(id), confirmationEmailStatus: "sending" },
    {
      $set: { confirmationEmailStatus: "sent" },
      $unset: { confirmationEmailLockAt: "" },
    },
  );
}

async function releaseConfirmationEmail(id) {
  await Order.updateOne(
    { id: Number(id), confirmationEmailStatus: "sending" },
    {
      $set: { confirmationEmailStatus: "not_sent" },
      $unset: { confirmationEmailLockAt: "" },
    },
  );
}

async function updateOrderFulfillmentStatus(id, fulfillmentStatus) {
  return normalizeOrderIfPresent(
    await Order.findOneAndUpdate(
      { id: Number(id) },
      { $set: { fulfillmentStatus } },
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
  countOrders,
  createOrder,
  setStripeSessionId,
  getOrderByStripeSessionId,
  claimInventoryDeduction,
  releaseInventoryDeduction,
  markOrderPaid,
  markOrderPaymentFailed,
  deletePendingOrder,
  claimConfirmationEmail,
  markConfirmationEmailSent,
  releaseConfirmationEmail,
  updateOrderFulfillmentStatus,
  addManagerNote,
};
