const mongoose = require("mongoose");
const { getNextId } = require("./idCounter");
const STALE_OPERATION_MS = 5 * 60 * 1000;
const MONEY_MIGRATION_VERSION = "money-to-cents-v1";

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
    fulfillmentStatus: {
      type: String,
      enum: [
        "processing",
        "shipped",
        "delivered",
        "cancelled",
        "unfulfillable",
      ],
      default: "processing",
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "not_required"],
      default: "not_required",
    },
    inventoryDeductionStatus: {
      type: String,
      enum: [
        "pending",
        "processing",
        "deducted",
        "unavailable",
        "restocking",
        "restocked",
        "restock_failed",
      ],
      default: "pending",
    },
    inventoryDeductionLockAt: { type: Date, default: null },
    inventoryRestockLockAt: { type: Date, default: null },
    unfulfillableItems: {
      type: [
        {
          productId: { type: Number, required: true },
          name: { type: String, required: true },
          quantity: { type: Number, required: true },
        },
      ],
      default: [],
    },
    unfulfillableEmailStatus: {
      type: String,
      enum: ["not_sent", "sending", "sent", "failed"],
      default: "not_sent",
    },
    unfulfillableEmailLockAt: { type: Date, default: null },
    refundStatus: {
      type: String,
      enum: ["not_required", "pending", "processing", "refunded", "failed"],
      default: "not_required",
    },
    refundId: { type: String, default: null },
    refundError: { type: String, default: "" },
    refundLockAt: { type: Date, default: null },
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
  const { _id, status: _legacyStatus, ...data } = order;
  return {
    ...data,
    fulfillmentStatus: data.fulfillmentStatus || "processing",
    paymentStatus: data.paymentStatus || "not_required",
    inventoryDeductionStatus: data.inventoryDeductionStatus || "pending",
    unfulfillableItems: data.unfulfillableItems || [],
    unfulfillableEmailStatus:
      data.unfulfillableEmailStatus || "not_sent",
    refundStatus: data.refundStatus || "not_required",
    refundId: data.refundId || null,
    refundError: data.refundError || "",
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
    moneyMigrationVersion: MONEY_MIGRATION_VERSION,
    id: await getNextId("orders"),
    notes: orderData.notes || "",
    managerNotes: [],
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

async function getOrderById(id) {
  return normalizeOrderIfPresent(
    await Order.findOne({ id: Number(id) }).lean(),
  );
}

async function claimInventoryDeduction(stripeSessionId) {
  const staleLock = new Date(Date.now() - STALE_OPERATION_MS);

  return normalizeOrderIfPresent(
    await Order.findOneAndUpdate(
      {
        stripeSessionId,
        paymentStatus: { $in: ["pending", "failed"] },
        $or: [
          { inventoryDeductionStatus: "pending" },
          { inventoryDeductionStatus: { $exists: false } },
          {
            inventoryDeductionStatus: "processing",
            $or: [
              { inventoryDeductionLockAt: { $lt: staleLock } },
              { inventoryDeductionLockAt: { $exists: false } },
            ],
          },
        ],
      },
      {
        $set: {
          inventoryDeductionStatus: "processing",
          inventoryDeductionLockAt: new Date(),
        },
      },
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
    {
      $set: { inventoryDeductionStatus: "pending" },
      $unset: { inventoryDeductionLockAt: "" },
    },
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
          inventoryDeductionLockAt: null,
        },
      },
      { returnDocument: "after", runValidators: true },
    ).lean(),
  );
}

async function markOrderUnfulfillable(
  stripeSessionId,
  stripePaymentIntentId,
  unavailableItems,
) {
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
          inventoryDeductionStatus: "unavailable",
          inventoryDeductionLockAt: null,
          fulfillmentStatus: "unfulfillable",
          unfulfillableItems: unavailableItems,
          refundStatus: "pending",
          refundError: "",
        },
      },
      { returnDocument: "after", runValidators: true },
    ).lean(),
  );
}

async function claimUnfulfillableEmail(id) {
  const staleLock = new Date(Date.now() - STALE_OPERATION_MS);

  return normalizeOrderIfPresent(
    await Order.findOneAndUpdate(
      {
        id: Number(id),
        fulfillmentStatus: "unfulfillable",
        $or: [
          { unfulfillableEmailStatus: { $in: ["not_sent", "failed"] } },
          {
            unfulfillableEmailStatus: "sending",
            $or: [
              { unfulfillableEmailLockAt: { $lt: staleLock } },
              { unfulfillableEmailLockAt: { $exists: false } },
            ],
          },
        ],
      },
      {
        $set: {
          unfulfillableEmailStatus: "sending",
          unfulfillableEmailLockAt: new Date(),
        },
      },
      { returnDocument: "after", runValidators: true },
    ).lean(),
  );
}

async function markUnfulfillableEmailSent(id) {
  await Order.updateOne(
    { id: Number(id), unfulfillableEmailStatus: "sending" },
    {
      $set: { unfulfillableEmailStatus: "sent" },
      $unset: { unfulfillableEmailLockAt: "" },
    },
  );
}

async function releaseUnfulfillableEmail(id) {
  await Order.updateOne(
    { id: Number(id), unfulfillableEmailStatus: "sending" },
    {
      $set: { unfulfillableEmailStatus: "failed" },
      $unset: { unfulfillableEmailLockAt: "" },
    },
  );
}

async function claimOrderRefund(id) {
  const staleLock = new Date(Date.now() - STALE_OPERATION_MS);

  return normalizeOrderIfPresent(
    await Order.findOneAndUpdate(
      {
        id: Number(id),
        refundStatus: {
          $in: ["pending", "failed", "processing"],
        },
        $or: [
          { refundStatus: { $in: ["pending", "failed"] } },
          {
            refundStatus: "processing",
            $or: [
              { refundLockAt: { $lt: staleLock } },
              { refundLockAt: { $exists: false } },
            ],
          },
        ],
      },
      {
        $set: {
          refundStatus: "processing",
          refundLockAt: new Date(),
          refundError: "",
        },
      },
      { returnDocument: "after", runValidators: true },
    ).lean(),
  );
}

async function markOrderRefunded(id, refundId) {
  return normalizeOrderIfPresent(
    await Order.findOneAndUpdate(
      { id: Number(id), refundStatus: "processing" },
      {
        $set: { refundStatus: "refunded", refundId, refundError: "" },
        $unset: { refundLockAt: "" },
      },
      { returnDocument: "after", runValidators: true },
    ).lean(),
  );
}

async function releaseOrderRefund(id, errorMessage) {
  return normalizeOrderIfPresent(
    await Order.findOneAndUpdate(
      { id: Number(id), refundStatus: "processing" },
      {
        $set: {
          refundStatus: "failed",
          refundError: String(errorMessage).slice(0, 500),
        },
        $unset: { refundLockAt: "" },
      },
      { returnDocument: "after", runValidators: true },
    ).lean(),
  );
}

async function setStripePaymentIntentId(id, stripePaymentIntentId) {
  return normalizeOrderIfPresent(
    await Order.findOneAndUpdate(
      { id: Number(id), stripePaymentIntentId: null },
      { $set: { stripePaymentIntentId } },
      { returnDocument: "after", runValidators: true },
    ).lean(),
  );
}

async function claimOrderRestock(id) {
  const staleLock = new Date(Date.now() - STALE_OPERATION_MS);

  return normalizeOrderIfPresent(
    await Order.findOneAndUpdate(
      {
        id: Number(id),
        paymentStatus: "paid",
        fulfillmentStatus: "cancelled",
        $or: [
          { inventoryDeductionStatus: { $in: ["deducted", "restock_failed"] } },
          {
            inventoryDeductionStatus: "restocking",
            $or: [
              { inventoryRestockLockAt: { $lt: staleLock } },
              { inventoryRestockLockAt: { $exists: false } },
            ],
          },
        ],
      },
      {
        $set: {
          inventoryDeductionStatus: "restocking",
          inventoryRestockLockAt: new Date(),
        },
      },
      { returnDocument: "after", runValidators: true },
    ).lean(),
  );
}

async function markOrderRestocked(id) {
  return normalizeOrderIfPresent(
    await Order.findOneAndUpdate(
      { id: Number(id), inventoryDeductionStatus: "restocking" },
      {
        $set: { inventoryDeductionStatus: "restocked" },
        $unset: { inventoryRestockLockAt: "" },
      },
      { returnDocument: "after", runValidators: true },
    ).lean(),
  );
}

async function failOrderRestock(id) {
  return normalizeOrderIfPresent(
    await Order.findOneAndUpdate(
      { id: Number(id), inventoryDeductionStatus: "restocking" },
      {
        $set: { inventoryDeductionStatus: "restock_failed" },
        $unset: { inventoryRestockLockAt: "" },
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
  const orderId = Number(id);

  if (fulfillmentStatus === "cancelled") {
    const paidOrder = await Order.findOneAndUpdate(
      {
        id: orderId,
        paymentStatus: "paid",
        $or: [
          { refundStatus: "not_required" },
          { refundStatus: { $exists: false } },
        ],
        fulfillmentStatus: { $ne: "unfulfillable" },
      },
      {
        $set: {
          fulfillmentStatus,
          refundStatus: "pending",
          refundError: "",
        },
      },
      { returnDocument: "after", runValidators: true },
    ).lean();

    if (paidOrder) {
      return normalizeOrder(paidOrder);
    }
  }

  const order = await Order.findOneAndUpdate(
    { id: orderId, fulfillmentStatus: { $ne: "unfulfillable" } },
    { $set: { fulfillmentStatus } },
    { returnDocument: "after", runValidators: true },
  ).lean();

  if (!order) {
    return null;
  }

  return normalizeOrder(order);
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
  getOrderById,
  claimInventoryDeduction,
  releaseInventoryDeduction,
  markOrderPaid,
  markOrderUnfulfillable,
  claimUnfulfillableEmail,
  markUnfulfillableEmailSent,
  releaseUnfulfillableEmail,
  claimOrderRefund,
  markOrderRefunded,
  releaseOrderRefund,
  setStripePaymentIntentId,
  claimOrderRestock,
  markOrderRestocked,
  failOrderRestock,
  markOrderPaymentFailed,
  deletePendingOrder,
  claimConfirmationEmail,
  markConfirmationEmailSent,
  releaseConfirmationEmail,
  updateOrderFulfillmentStatus,
  addManagerNote,
};
