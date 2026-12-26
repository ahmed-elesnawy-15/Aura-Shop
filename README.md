# 🛍️ Aura Shop — Full-Stack E-Commerce Platform

<p align="center">
  A modern, secure, and responsive e-commerce platform built with the MEAN stack.
  <br />
  Featuring product management, secure authentication, Stripe payments, order processing, and automated email notifications.
</p>

<p align="center">
  <a href="https://aura-shop-frontend-teal.vercel.app/"><strong>🚀 Live Demo</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/ahmed-elesnawy-15/Aura-Shop"><strong>📂 Source Code</strong></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Angular-22-DD0031?logo=angular&logoColor=white" alt="Angular 22" />
  <img src="https://img.shields.io/badge/Node.js-Backend-339933?logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Express.js-5-000000?logo=express&logoColor=white" alt="Express 5" />
  <img src="https://img.shields.io/badge/MongoDB-Database-47A248?logo=mongodb&logoColor=white" alt="MongoDB" />
  <img src="https://img.shields.io/badge/TypeScript-Language-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Stripe-Payments-635BFF?logo=stripe&logoColor=white" alt="Stripe" />
  <img src="https://img.shields.io/badge/Deployment-Vercel-000000?logo=vercel&logoColor=white" alt="Vercel" />
</p>

---

## 🌐 Live Demo

**Explore the deployed application:**

### [🚀 Open Aura Shop](https://aura-shop-frontend-teal.vercel.app/)

The live frontend is hosted on Vercel. The application uses a separately deployed backend API.

---

## 📖 Overview

**Aura Shop** is a full-stack e-commerce platform developed as part of the **National Telecommunication Institute (NTI) training program**.

Built with the MEAN stack, it combines an Angular frontend with a Node.js and Express backend, using MongoDB for persistent data storage.

The platform provides a complete shopping experience, including product browsing, cart management, checkout, secure manager authentication, online payments, and order fulfillment.

It integrates:

- **JWT authentication** for protected operations.
- **Stripe Checkout** for online payment processing.
- **Stripe Webhooks** for reliable payment event handling.
- **Nodemailer** for automated transactional emails.
- **MongoDB and Mongoose** for data persistence and management.

The project demonstrates practical full-stack engineering, application security, REST API development, database management, payment workflows, and third-party service integration.

## ✨ Key Features

### 🛒 E-Commerce Experience

- Responsive storefront and product catalog.
- Product details and product browsing.
- Shopping cart and checkout workflow.
- Favorites management.
- Product and category management.
- Server-side price validation.
- Inventory tracking and stock management.
- Currency formatting and price handling.

### 🔐 Authentication & Security

- JWT-based authentication.
- Secure manager login with bcrypt password hashing.
- Protected manager routes and operations.
- Authentication guards and HTTP interceptors.
- Login and API rate limiting.
- Environment-based configuration for sensitive credentials.
- Startup validation for critical security settings.
- Trusted reverse-proxy configuration.

### 💳 Payment Processing

- Stripe Checkout integration.
- Backend-generated checkout sessions.
- Stripe webhook signature verification.
- Automatic payment status updates.
- Protection against duplicate payment processing.
- Separate payment and fulfillment statuses.
- Integer-based currency storage to avoid floating-point precision issues.
- Refund handling and recovery workflows.

### 📦 Order & Inventory Management

- Dedicated manager dashboard.
- Order listing and management.
- Order fulfillment status updates.
- Inventory deduction and restoration.
- Protection against duplicate stock deductions.
- Atomic inventory operations.
- Automatic refund attempts for paid orders that cannot be fulfilled.
- Manager refund retry workflow.

Supported fulfillment statuses:

| Status | Description |
|---|---|
| Processing | Order is being prepared |
| Shipped | Order has been shipped |
| Delivered | Order has been delivered |
| Cancelled | Order has been cancelled |

Payment status is managed independently from fulfillment status.

### 📧 Email Notifications

- Automated order-confirmation emails.
- Nodemailer SMTP integration.
- Mailpit support for local email testing.
- Configurable SMTP settings for production.

### 🌍 Additional Capabilities

- Arabic right-to-left (RTL) interface support.
- Angular development and production environments.
- MongoDB database seeding.
- Database migration utilities.
- Product image caching.
- Paginated product and order results.
- Production build configuration.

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
| Stripe Checkout | Online payments |
| Stripe Webhooks | Payment event handling |
| SMTP | Email communication |
| Mailpit | Local email testing |
| Vercel | Application hosting |

---

## 🏗️ System Architecture

Aura Shop follows a client-server architecture. The Angular application communicates with the Express REST API over HTTP.

The backend handles authentication, business logic, database operations, payment processing, inventory management, and email notifications.

### Architecture Overview

```text
                    CUSTOMER
                       |
                       v
               ANGULAR FRONTEND
                    (Vercel)
                       |
                 HTTP Requests
                       |
                       v
                  EXPRESS API
                    (Vercel)
                       |
          +------------+------------+
          |            |            |
          v            v            v
       MongoDB       Stripe      Nodemailer
       Database      Checkout       |
                       |             v
                       v          SMTP Server
                 Stripe Webhook
```

### Project Structure

```text
Aura-Shop/
│
├── backend/
│   ├── api/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── models/
│   │   └── routes/
│   ├── test/
│   ├── .env.example
│   ├── package.json
│   └── vercel.json
│
├── frontend/
│   └── store-frontend/
│       ├── public/
│       ├── scripts/
│       ├── src/
│       │   ├── app/
│       │   └── environments/
│       ├── angular.json
│       └── package.json
│
├── docs/
│   └── screenshots/
│
├── .gitignore
└── README.md
```

*This is a simplified representation of the project structure.*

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
cd Aura-Shop
```

### 2. Install Backend Dependencies

```bash
cd backend
npm ci
```

### 3. Configure Environment Variables

Create your local environment file.

On Windows CMD:

```cmd
copy .env.example .env
```

On PowerShell:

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

Configure the following environment variables:

- MongoDB connection string.
- JWT secret.
- Manager email and password hash.
- Stripe secret API key.
- Stripe webhook signing secret.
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

- Only run this migration against an existing database containing old dollar-based records.
- Do not run it against a fresh database.
- Do not execute it more than once.
- It is not automatically executed by `npm start`.

### 7. Seed Sample Data

Populate the database with sample categories and products:

```bash
npm run seed
```

The seed command is safe to rerun. It adds missing sample categories and products without replacing existing products.

Each sample product uses its own image under:

```text
frontend/store-frontend/public/products/
```

### 8. Start the Backend Server

From the `backend` directory:

```bash
npm start
```

The backend API runs at:

```text
http://localhost:3000
```

### 9. Install and Start the Frontend

Open a second terminal from the repository root:

```bash
cd frontend/store-frontend
npm ci
npm start
```

Open the application:

```text
http://localhost:4200
```

---

## 🔐 Environment Configuration

The backend uses environment variables to manage database access, authentication, payments, and email services.

| Variable | Description |
|---|---|
| `PORT` | Backend server port |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | JWT signing secret |
| `MANAGER_EMAIL` | Manager account email |
| `MANAGER_PASSWORD_HASH` | Manager bcrypt password hash |
| `TRUST_PROXY_HOPS` | Number of trusted reverse-proxy hops |
| `STRIPE_SECRET_KEY` | Stripe secret API key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |
| `FRONTEND_URL` | Frontend application URL |
| `SMTP_HOST` | SMTP server hostname |
| `SMTP_PORT` | SMTP server port |
| `SMTP_SECURE` | SMTP secure connection setting |
| `SMTP_FROM` | Sender email address |
| `SMTP_USER` | Optional SMTP username |
| `SMTP_PASS` | Optional SMTP password |

Refer to [`backend/.env.example`](backend/.env.example) for the actual configuration structure.

The API refuses to start unless `JWT_SECRET` is at least 32 characters and `MANAGER_PASSWORD_HASH` is a bcrypt hash.

Rotating `JWT_SECRET` revokes all existing manager sessions.

`TRUST_PROXY_HOPS` defaults to `0`. Configure it to match the actual reverse-proxy network path in your deployment environment.

### Email Configuration

Nodemailer acts as the SMTP client used by the backend.

- **Local development:** Mailpit captures and displays outgoing messages.
- **Production:** Configure a real SMTP provider.

Email credentials must remain on the backend and must never be exposed in Angular.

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
3. Express validates the order and creates a Stripe Checkout Session.
4. Customer is redirected to Stripe Checkout.
5. Stripe processes the payment.
6. Stripe sends payment events to the backend webhook.
7. Backend verifies the webhook signature.
8. Backend processes the event and updates the corresponding payment status.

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

Important behavior:

- Stripe controls payment status through payment events.
- Managers control fulfillment status.
- Updating fulfillment status does not automatically modify payment status.
- Cancelling a paid order restores its stock exactly once and sets its refund status to `pending`.
- Managers can issue or retry refunds from the Orders page.
- Existing orders without a fulfillment status are displayed as `Processing`.
- If Stripe captures payment but stock can no longer be fulfilled, the order is marked `unfulfillable`, its refund is attempted automatically, and the customer is emailed.
- Failed automatic refunds remain flagged for manager action.

---

## 📧 Email Notification System

The backend uses Nodemailer to send order-confirmation emails through SMTP.

### Local Development

Mailpit captures outgoing messages without delivering them to real recipients.

```text
SMTP Host: 127.0.0.1
SMTP Port: 1025
Web Interface: http://localhost:8025
```

### Production

Configure an external SMTP provider using the backend environment variables.

SMTP credentials must remain private and must never be included in the Angular application.

---

## 🧪 Testing & Production Build

Aura Shop includes backend and frontend automated tests.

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

The production build uses the same-origin `/api` URL by default.

To use a separately hosted backend, provide a build-time `API_URL` ending in `/api`.

For example, in PowerShell:

```powershell
$env:API_URL = "https://your-backend.example.com/api"
npm run build
```

The build generates a temporary environment override rather than modifying the development environment file.

---

## 📸 Screenshots

### Storefront

The storefront displays the product catalog populated by the database seed script.

![Aura Shop Storefront](docs/screenshots/home.png)

### Arabic RTL Interface

The application also supports Arabic language layouts and right-to-left text direction.

![Aura Shop Arabic RTL Interface](docs/screenshots/arabic-rtl.png)

### Manager Login

A dedicated authentication page protects manager operations.

![Aura Shop Manager Login](docs/screenshots/manager-login.png)

---

## ▲ Deployment

The frontend and backend are deployed as separate Vercel projects.

### Frontend Deployment

- Hosting provider: Vercel.
- Root Directory: `frontend/store-frontend`.
- Configure the production build command and output directory according to the Angular project configuration.
- Set `API_URL` to the deployed backend API URL ending in `/api`.

### Backend Deployment

Create a separate Vercel project using this repository.

Set the Root Directory to:

```text
backend
```

The [`api/index.js`](backend/api/index.js) function imports the existing Express app in `backend/src/app.js`, initializes the database through the existing `connectDatabase` path, and reuses that connection across warm invocations.

The backend dependencies are installed from `backend/package.json`, while [`backend/vercel.json`](backend/vercel.json) rewrites incoming paths to the function.

No separate backend build step is needed.

### Backend Production Environment Variables

Configure these variables in the backend Vercel project:

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | Production MongoDB connection string |
| `JWT_SECRET` | JWT signing secret |
| `MANAGER_PASSWORD_HASH` | Manager bcrypt password hash |
| `MANAGER_EMAIL` | Manager login email |
| `FRONTEND_URL` | Deployed frontend origin |
| `TRUST_PROXY_HOPS` | Trusted reverse-proxy count |
| `STRIPE_SECRET_KEY` | Stripe secret API key |
| `STRIPE_WEBHOOK_SECRET` | Production webhook signing secret |
| `SMTP_HOST` | Production SMTP hostname |
| `SMTP_PORT` | Production SMTP port |
| `SMTP_SECURE` | SMTP security setting |
| `SMTP_FROM` | Sender email |
| `SMTP_USER` | Optional SMTP username |
| `SMTP_PASS` | Optional SMTP password |

Set the Stripe webhook destination to:

```text
https://<your-backend-domain>/api/orders/stripe-webhook
```

Ensure that:

- The frontend `API_URL` points to the deployed backend.
- Backend CORS allows the deployed frontend origin.
- `FRONTEND_URL` matches the frontend origin.
- MongoDB, Stripe, and SMTP credentials are configured securely.
- The trusted proxy setting matches the actual hosting network path.

---

## 🔒 Security Practices

Aura Shop implements several security measures:

- Sensitive configuration is managed through environment variables.
- JWT is used for manager authentication.
- Manager passwords are stored using bcrypt hashing.
- Critical authentication configuration is validated at startup.
- Login and sensitive API operations are rate-limited.
- Protected operations require manager authorization.
- Stripe webhook signatures are verified.
- Duplicate payment events are handled safely.
- MongoDB credentials are never exposed in frontend code.
- Stripe secret keys remain on the backend.
- SMTP credentials are stored outside the Angular application.
- `.gitignore` excludes environment files and generated dependencies.

**Never commit `.env` files, API secrets, database passwords, or SMTP credentials to GitHub.**

---

## 🎯 Project Objectives

This project demonstrates practical experience in:

- Full-stack application development.
- Angular application architecture.
- RESTful API development.
- MongoDB database integration.
- Authentication and authorization.
- Application security and rate limiting.
- Online payment processing.
- Webhook-based payment event handling.
- Inventory and order management.
- Transactional email integration.
- Automated testing.
- Production configuration and deployment.

---

## 👨‍💻 Author

**Ahmed Sabry Hamed Elesnawy**

Full-Stack Web Developer | MEAN Stack Developer

- GitHub: [@ahmed-elesnawy-15](https://github.com/ahmed-elesnawy-15)
- Project Repository: [Aura Shop](https://github.com/ahmed-elesnawy-15/Aura-Shop)
- Live Demo: [Aura Shop on Vercel](https://aura-shop-frontend-teal.vercel.app/)

---

<p align="center">
  Developed as part of the <strong>National Telecommunication Institute (NTI) Training Program</strong>.
</p>

<p align="center">
  ⭐ If you find this project interesting, consider giving it a star!
</p>