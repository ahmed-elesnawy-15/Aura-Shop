const Stripe = require("stripe");

let stripeClient;

function getStripeClient() {
  const secretKey = process.env.STRIPE_SECRET_KEY;

  if (!secretKey) {
    throw new Error("STRIPE_SECRET_KEY is not configured.");
  }

  if (!stripeClient) {
    stripeClient = new Stripe(secretKey);
  }

  return stripeClient;
}

function getStripeCurrency() {
  const currency = (process.env.STRIPE_CURRENCY || "usd").toLowerCase();

  if (currency !== "usd") {
    throw new Error("Only USD is currently supported for Stripe payments.");
  }

  return currency;
}

module.exports = { getStripeClient, getStripeCurrency };
