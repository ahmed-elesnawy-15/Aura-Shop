const mongoose = require("mongoose");

const counterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    sequence: { type: Number, required: true, default: 0 },
  },
  { collection: "counters", versionKey: false },
);

const Counter = mongoose.model("Counter", counterSchema);

async function getNextId(collectionName) {
  const counter = await Counter.findOneAndUpdate(
    { _id: collectionName },
    { $inc: { sequence: 1 } },
    { returnDocument: "after", upsert: true, setDefaultsOnInsert: true },
  ).lean();

  return counter.sequence;
}

module.exports = { Counter, getNextId };
