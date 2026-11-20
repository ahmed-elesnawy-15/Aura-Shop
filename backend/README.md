# Backend

## Stripe Checkout setup

1. Copy `.env.example` to `.env` and set `STRIPE_SECRET_KEY` to a Stripe test-mode secret key. Keep real keys out of source control.
2. Leave `STRIPE_CURRENCY=usd` unless the application’s currency handling is updated; USD is currently the supported checkout currency.
3. Start the API with `npm run dev`.
4. For local webhook testing, install and authenticate the Stripe CLI, then run:

   ```text
   stripe listen --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired --forward-to localhost:3000/api/orders/stripe-webhook
   ```

5. Copy the signing secret printed by the CLI into `STRIPE_WEBHOOK_SECRET` in `.env`, then restart the API.

The checkout session and its line-item prices are created by the backend. The order remains pending until Stripe confirms payment. A successful return URL alone does not confirm payment; the frontend verifies the Checkout Session with the backend, and the signed webhook provides the server-to-server confirmation.

## API tests

Run the backend HTTP API tests with:

```text
npm test
```

These tests use the in-process Express app and do not require MongoDB, live Stripe credentials, or a running server. They cover health, checkout input validation, manager-route authorization, and webhook signature rejection.
