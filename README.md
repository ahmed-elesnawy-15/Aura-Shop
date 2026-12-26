# 🛍️ Aura Shop | Full-Stack E-Commerce Platform

<p align="center">
  A modern, full-stack e-commerce platform built with the MEAN stack, featuring secure authentication, online payments, order management, and automated email notifications.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Angular-22-DD0031?logo=angular&logoColor=white" alt="Angular">
  <img src="https://img.shields.io/badge/Node.js-Backend-339933?logo=nodedotjs&logoColor=white" alt="Node.js">
  <img src="https://img.shields.io/badge/Express.js-5-000000?logo=express&logoColor=white" alt="Express">
  <img src="https://img.shields.io/badge/MongoDB-Database-47A248?logo=mongodb&logoColor=white" alt="MongoDB">
  <img src="https://img.shields.io/badge/TypeScript-Language-3178C6?logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Stripe-Payments-635BFF?logo=stripe&logoColor=white" alt="Stripe">
</p>

---

## 📖 Overview

**Aura Shop** is a full-stack e-commerce application developed as part of the National Telecommunication Institute (NTI) training program.

Built using the MEAN stack, the platform combines an Angular frontend with a Node.js and Express backend, supported by MongoDB for data persistence.

It integrates JWT-based authentication, Stripe Checkout for online payment processing, and Nodemailer for transactional email notifications through SMTP.

The application also includes order fulfillment management, product and category seeding, secure manager authentication, and a dedicated workflow for handling payments and order statuses.

The project demonstrates practical software engineering concepts, including RESTful API development, database management, authentication, payment processing, and third-party service integration.

## ✨ Key Features

### 🛒 E-Commerce Functionality
- Product catalog and product details.
- Shopping and checkout workflow.
- Product and category data management.
- Order creation and tracking.
- Currency formatting and price management.

### 🔐 Authentication & Security
- JWT-based authentication.
- Secure manager authentication using bcrypt password hashing.
- Environment-based configuration for sensitive credentials.
- Protected backend operations.

### 💳 Payment Processing
- Stripe Checkout integration.
- Backend-generated checkout sessions.
- Stripe webhook integration for payment confirmation.
- Separate payment and order fulfillment statuses.
- Integer-based currency storage to avoid floating-point precision issues.

### 📦 Order Management
- Dedicated manager Orders page.
- Order fulfillment status management.
- Supported fulfillment states:
  - Processing
  - Shipped
  - Delivered
  - Cancelled
- Payment status managed independently from fulfillment status.
- Paid orders with unavailable stock are flagged for manager action, the customer is emailed, and an automatic refund is attempted.
- Cancelling a paid order restores stock exactly once and queues an explicit manager refund action.

### 📧 Email Notifications
- Automated order-confirmation emails.
- Nodemailer SMTP integration.
- Mailpit integration for local email testing.
- Configurable SMTP settings for production environments.

### 🌍 Additional Capabilities
- Angular development and production environments.
- Arabic right-to-left (RTL) interface support.
- MongoDB data seeding.
- Database migration utilities.

---

## 🛠️ Technology Stack

### Frontend

| Technology | Purpose |
|---|---|
| Angular 22 | Frontend framework |
| TypeScript | Application development |
| RxJS | Reactive programming |
| HTML5 | Page structure |
| CSS3 | Styling and responsive interfaces |

### Backend

| Technology | Purpose |
|---|---|
| Node.js | JavaScript runtime |
| Express 5 | Backend framework |
| Mongoose | MongoDB object modeling |
| JWT | Authentication |
| bcrypt | Password hashing |
| Stripe | Payment processing |
| Nodemailer | Email delivery |

### Database & External Services

| Technology | Purpose |
|---|---|
| MongoDB | Database |
| Stripe Checkout | Online payment processing |
| Stripe Webhooks | Payment event handling |
| Mailpit | Local SMTP testing |
| SMTP | Email communication |

---

## 🏗️ System Architecture

Aura Shop follows a client-server architecture in which the Angular frontend communicates with the Express REST API.

The backend handles authentication, business logic, database operations, payment processing, and email notifications.

### Project Structure

```text
Aura-Shop/
│
├── backend/
│   ├── Routes/
│   ├── Controllers/
│   ├── Models/
│   ├── Middleware/
│   ├── Configuration/
│   ├── generatePasswordHash.js
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   └── store-frontend/
│       ├── src/
│       │   ├── app/
│       │   └── environments/
│       ├── public/
│       └── package.json
│
├── .gitignore
└── README.md
```

*This is a simplified representation of the project structure.*

### Application Architecture

```text
                  CUSTOMER
                     |
                     v
              ANGULAR FRONTEND
                     |
                     | HTTP Requests
                     v
                EXPRESS API
                     |
          +----------+----------+
          |          |          |
          v          v          v
       MongoDB     Stripe     Nodemailer
                    |            |
                    v            v
              Stripe Webhook   SMTP Server
                                 |
                                 v
                               Mailpit
                           (Local Testing)
```

---

## ⚙️ Getting Started

Follow these instructions to run Aura Shop locally.

### Prerequisites

Make sure you have installed:

- Node.js and npm.
- MongoDB or a MongoDB Atlas account.
- Git.
- A Stripe account with test API keys.
- Mailpit for local email testing.
- An SMTP provider for production email delivery.

### 1. Clone the Repository

```bash
git clone https://github.com/ahmed-elesnawy-15/Aura-Shop.git
```

Navigate to the project directory:

```bash
cd Aura-Shop
```

### 2. Backend Installation

Open your first terminal:

```bash
cd backend
```

Install dependencies:

```bash
npm ci
```

### 3. Configure Environment Variables

Create your local environment file.

In Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Open `backend/.env` and configure the required variables.

### 4. Configure Manager Authentication

Generate a bcrypt password hash:

```bash
node generatePasswordHash.js
```

Enter a password containing at least 12 characters.

Copy the generated hash into your `.env` file:

```env
MANAGER_EMAIL=your-manager-email@example.com
MANAGER_PASSWORD_HASH=your-generated-bcrypt-hash
JWT_SECRET=your-long-random-secret
```

Replace the example values with your actual configuration.

### 5. Configure Database and External Services

Configure the following:

- MongoDB connection string.
- Stripe test secret key.
- Stripe webhook secret.
- Frontend application URL.
- SMTP configuration.

For local development, the example configuration uses local MongoDB and Mailpit.

Mailpit SMTP configuration:

```text
SMTP Host: 127.0.0.1
SMTP Port: 1025
SMTP Authentication: Disabled
Web Interface: http://localhost:8025
```

Start Mailpit before testing email notifications.

Open its web interface to inspect captured emails.

### 6. Database Migration (Existing Databases Only)

Aura Shop stores product prices, order item prices, and order totals as integer USD cents.

If you have an existing database containing records from an older version that stored prices in dollars, back up the database first.

Then run the migration once:

```bash
npm run migrate:money-to-cents
```

**Important:**
- Only run this migration against an existing database containing the old dollar-based records.
- Do not run it against a fresh database.
- Do not execute it more than once.
- It is not automatically executed by `npm start`.

### 7. Seed Sample Data

To populate the database with sample categories and products:

```bash
npm run seed
```

The seed command is safe to rerun. It adds missing sample categories and products without replacing existing products. Each sample product uses its own image under `frontend/store-frontend/public/products/`.

### 8. Start the Backend Server

Once configuration and database setup are complete:

```bash
npm start
```

The backend API runs at:

```text
http://localhost:3000
```

### 9. Frontend Installation

Open a second terminal from the repository root:

```bash
cd frontend/store-frontend
```

Install dependencies:

```bash
npm ci
```

Start the Angular development server:

```bash
npm start
```

Open the application:

```text
http://localhost:4200
```

---

## 🔐 Environment Configuration

The backend uses environment variables to manage database access, authentication, payments, and email services.

The following table describes the important configuration variables.

| Variable | Description |
|---|---|
| `PORT` | Backend server port |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | JWT signing secret |
| `MANAGER_EMAIL` | Manager account email |
| `MANAGER_PASSWORD_HASH` | Manager bcrypt password hash |
| `TRUST_PROXY_HOPS` | Number of trusted reverse-proxy hops; use `1` on Render |
| `STRIPE_SECRET_KEY` | Stripe secret API key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |
| `FRONTEND_URL` | Frontend application URL |
| `SMTP_HOST` | SMTP server hostname |
| `SMTP_PORT` | SMTP server port |
| `SMTP_SECURE` | SMTP secure connection setting |
| `SMTP_FROM` | Sender email address |
| `SMTP_USER` | Optional SMTP username |
| `SMTP_PASS` | Optional SMTP password |

Refer to [`backend/.env.example`](backend/.env.example) for the actual configuration structure and default values.

The API refuses to start unless `JWT_SECRET` is at least 32 characters and
`MANAGER_PASSWORD_HASH` is a bcrypt hash. Rotating `JWT_SECRET` revokes all
existing manager sessions. `TRUST_PROXY_HOPS` defaults to `0`; set it to `1`
when deploying behind Render's single reverse proxy, and otherwise configure
the exact number of trusted proxy hops in front of the API.

### Email Configuration

Nodemailer acts as the SMTP client used by the backend.

Mailpit is used as a local SMTP server to capture and inspect outgoing messages during development.

For production, configure a real SMTP provider.

---

## 💵 Price Storage & Currency Handling

Aura Shop uses integer-based currency storage.

Product prices, order item prices, and order totals are stored and transmitted by the API as integer USD cents.

For example:

| Display Price | Stored Value |
|---|---:|
| $10.00 | 1000 |
| $25.50 | 2550 |
| $99.99 | 9999 |

The storefront and manager interface format these values for display, while manager price inputs remain in dollars.

This approach avoids floating-point precision problems when handling financial calculations.

---

## 💳 Stripe Payment Integration

Aura Shop integrates Stripe Checkout to handle online payments.

### Payment Workflow

1. Customer initiates the checkout process.
2. Angular sends the checkout request to the backend.
3. Express creates a Stripe Checkout Session.
4. Customer is redirected to Stripe Checkout.
5. Stripe processes the payment.
6. Stripe sends payment events to the backend webhook.
7. Backend processes the event and updates the corresponding payment status.

### Stripe Webhook Endpoint

```text
/api/orders/stripe-webhook
```

For local development, Stripe CLI can forward webhook events to:

```text
http://localhost:3000/api/orders/stripe-webhook
```

Use the webhook signing secret generated by Stripe CLI in your local environment.

For deployment, register the corresponding production webhook URL in your Stripe dashboard.

### Payment & Fulfillment Status

The application maintains payment status separately from order fulfillment status.

The manager Orders page supports the following fulfillment states:

| Status | Description |
|---|---|
| Processing | Order is being prepared |
| Shipped | Order has been shipped |
| Delivered | Order has been delivered |
| Cancelled | Order has been cancelled |

New orders start with the `Processing` fulfillment status.

Important behavior:

- Stripe controls payment status through payment events.
- Managers control fulfillment status.
- Updating fulfillment status does not automatically modify payment status.
- Cancelling a paid order restores its stock once and sets its refund status to `pending`; a manager must issue or retry the refund from the Orders page.
- Existing orders without a fulfillment status are displayed as `Processing`.
- If Stripe captures payment but stock can no longer be fulfilled, the order is marked `unfulfillable`, its refund is attempted automatically, and the customer is emailed. A failed refund remains flagged for retry from the manager Orders page. Review the unavailable item, confirm the refund state, and contact the customer if the automated email or refund failed.

---

## 📧 Email Notification System

The backend uses Nodemailer to send order-confirmation emails through SMTP.

### Local Development

Mailpit captures outgoing messages without delivering them to real recipients.

Configuration:

```text
SMTP Host: 127.0.0.1
SMTP Port: 1025
Web Interface: http://localhost:8025
```

### Production

For deployment, configure an external SMTP provider using the backend environment variables.

Email credentials must remain on the backend and must never be exposed in Angular.

---

## 🧪 Testing & Build

### Backend Tests

```bash
cd backend
npm test
```

### Frontend Tests

```bash
cd frontend/store-frontend
npm test -- --watch=false
```

### Angular Production Build

```bash
cd frontend/store-frontend
npx ng build
npm run build
```

Both commands build without `API_URL` and use the same-origin `/api` fallback.
Use `API_URL` with `npm run build` when deploying the frontend separately from
the backend.

The production build uses the same-origin `/api` URL by default. To use a
separate API host, set `API_URL` to its absolute URL ending in `/api` when
building; the build generates a temporary environment override. Do not edit
the development environment file for deployment.

The development server uses:

```text
src/environments/environment.development.ts
```

---

## 📸 Screenshots

### Storefront

The storefront below shows the four products added by the seed script.

<img src="docs/screenshots/home.png" alt="Aura Shop storefront with the seeded product catalog" width="100%">

### Arabic RTL storefront

<img src="docs/screenshots/arabic-rtl.png" alt="Aura Shop storefront in Arabic right-to-left layout" width="100%">

### Manager login

<img src="docs/screenshots/manager-login.png" alt="Aura Shop manager login page" width="100%">

---

## 🌐 Production Build API URL

This repository currently documents and supports local development; it does not
include hosting-provider configuration files. A production Angular build uses
the same-origin `/api` fallback unless a build-time `API_URL` is provided.

From `frontend/store-frontend`, run `npm run build` for same-origin use. To
point the frontend at a separate backend, set `API_URL` to the absolute HTTP(S)
backend API URL including the `/api` path and with no query string. For example,
in PowerShell:

```powershell
$env:API_URL = "https://your-backend.example.com/api"
npm run build
```

Set the same `API_URL` in any build environment used to create the production
bundle. The backend CORS origin must match the frontend origin, and
`FRONTEND_URL`, MongoDB, Stripe webhook, and SMTP settings must be configured
separately. The Express app trusts one reverse-proxy hop; the setting in
`backend/src/app.js` must match the actual network path.

---

## ▲ Deploying the Backend to Vercel

Create a Vercel project for this repository and set its **Root Directory** to
the repository root. The root [`api/index.js`](api/index.js) function imports
the existing Express app in `backend/src/app.js`, initializes the database
through the existing `connectDatabase` path, and reuses that connection across
warm invocations. [`vercel.json`](vercel.json) installs the backend dependencies
without running a backend build, pins the function to Node.js 22.x, and rewrites
all incoming paths to the function so the existing `/api/...` routes and Stripe
webhook endpoint are handled by Express.

Configure these backend environment variables in the Vercel project. Use
private, environment-specific values; do not commit real credentials:

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB connection string for the production database |
| `JWT_SECRET` | Secret used to sign manager authentication tokens |
| `MANAGER_PASSWORD_HASH` | bcrypt hash for the manager password |
| `MANAGER_EMAIL` | Email address allowed to sign in as the manager |
| `FRONTEND_URL` | Deployed frontend origin allowed by backend CORS |
| `TRUST_PROXY_HOPS` | Trusted proxy count; set to `1` on Vercel |
| `STRIPE_SECRET_KEY` | Stripe secret API key |
| `STRIPE_WEBHOOK_SECRET` | Signing secret for the production Stripe webhook |

Set the Stripe webhook destination to
`https://<your-backend-domain>/api/orders/stripe-webhook`.

Deploy the frontend as a **separate Vercel project** with its Root Directory set
to `frontend/store-frontend`. Set its build-time `API_URL` to
`https://<your-backend-domain>/api` so the production frontend calls the
backend project.

---

## 🔒 Security Practices

Aura Shop follows several security practices:

- Sensitive configuration is managed through environment variables.
- JWT is used for authentication.
- Manager passwords are stored using bcrypt hashing.
- Stripe secret keys remain on the backend.
- MongoDB credentials are never exposed in frontend code.
- SMTP credentials are stored outside the Angular application.
- `.gitignore` excludes environment files and generated dependencies.

**Never commit `.env` files, API secrets, database passwords, or SMTP credentials to GitHub.**

---

## 🎯 Project Objectives

This project demonstrates practical experience in:

- Full-stack application development.
- Angular frontend architecture.
- RESTful API development.
- MongoDB database integration.
- Authentication and password security.
- Online payment processing.
- Webhook-based payment event handling.
- Order fulfillment management.
- SMTP email integration.
- Local application configuration.

---

## 👨‍💻 Author

**Ahmed Sabry Hamed Elesnawy**

Full-Stack Web Developer | MEAN Stack Developer

- GitHub: [@ahmed-elesnawy-15](https://github.com/ahmed-elesnawy-15)
- Project Repository: [Aura Shop](https://github.com/ahmed-elesnawy-15/Aura-Shop)

---

<p align="center">
  Developed as part of the <strong>National Telecommunication Institute (NTI) Training Program</strong>.
</p>

<p align="center">
  ⭐ If you find this project interesting, consider giving it a star!
</p>