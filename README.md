# 🛍️ Aura Shop — Full-Stack E-Commerce Platform

<p align="center">
  A modern full-stack e-commerce application built with the MEAN stack, featuring secure authentication, online payments, and automated email notifications.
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

The project combines an Angular frontend with a Node.js and Express backend, using MongoDB for data persistence.

It integrates JWT-based authentication, Stripe Checkout for online payments, and Nodemailer for email notifications through SMTP.

The application demonstrates practical implementation of full-stack development concepts, RESTful API integration, database management, authentication, and third-party service integration.

## ✨ Core Features

- **Modern Frontend:** Angular 22 application built with TypeScript and RxJS.
- **Backend API:** RESTful API developed using Node.js and Express 5.
- **Database Management:** MongoDB integration using Mongoose.
- **Authentication:** JWT-based authentication.
- **Online Payments:** Stripe Checkout integration.
- **Email Notifications:** Automated email functionality using Nodemailer and SMTP.
- **Environment Configuration:** Sensitive configuration managed through environment variables.

## 🛠️ Technology Stack

### Frontend
| Technology | Purpose |
|---|---|
| Angular 22 | Frontend framework |
| TypeScript | Application development |
| RxJS | Reactive programming |
| HTML5 / CSS3 | Structure and styling |

### Backend
| Technology | Purpose |
|---|---|
| Node.js | JavaScript runtime |
| Express 5 | Backend framework |
| Mongoose | MongoDB object modeling |
| JWT | Authentication |
| Stripe | Payment processing |
| Nodemailer | Email notifications |

### Database & External Services
- MongoDB
- Stripe Checkout
- SMTP Email Service

## 🏗️ Project Architecture

The application follows a client-server architecture.

```text
Aura-Shop/
│
├── backend/
│   ├── Express API
│   ├── Routes
│   ├── Controllers
│   ├── Models
│   ├── Middleware
│   ├── Configuration
│   └── package.json
│
├── frontend/
│   └── store-frontend/
│       ├── Angular Application
│       ├── Components
│       ├── Services
│       ├── Environments
│       └── package.json
│
├── .gitignore
└── README.md
```

*The structure above provides a high-level overview of the project.*

### Application Workflow

```text
       Customer
           |
           v
    Angular Frontend
           |
           v
      Express API
           |
     +-----+------+
     |     |      |
     v     v      v
  MongoDB Stripe SMTP
```

## ⚙️ Getting Started

Follow these instructions to run Aura Shop locally.

### Prerequisites

Make sure you have installed:

- Node.js and npm
- MongoDB or a MongoDB Atlas account
- Git
- A Stripe account for test payments
- SMTP credentials for email functionality

### 1. Clone the Repository

```bash
git clone https://github.com/ahmed-elesnawy-15/Aura-Shop.git
```

Navigate to the project directory:

```bash
cd Aura-Shop
```

### 2. Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Create your local environment file:

**Windows PowerShell:**
```powershell
Copy-Item .env.example .env
```

Install dependencies:

```bash
npm install
```

Configure the required environment variables inside `backend/.env`.

Start the backend:

```bash
npm start
```

The backend API runs at:

```text
http://localhost:3000
```

### 3. Frontend Setup

Open another terminal and navigate to the Angular application:

```bash
cd frontend/store-frontend
```

Install dependencies:

```bash
npm install
```

Start the Angular development server:

```bash
npm start
```

The frontend runs at:

```text
http://localhost:4200
```

Open the application in your browser:

```text
http://localhost:4200
```

## 🔐 Environment Configuration

The backend requires environment variables to configure database access, authentication, payments, and email services.

Create a `.env` file inside the backend directory using `.env.example` as a template.

Important configuration variables include:

| Variable | Description |
|---|---|
| `PORT` | Backend server port |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | JWT signing secret |
| `MANAGER_EMAIL` | Manager account email |
| `MANAGER_PASSWORD_HASH` | Manager password hash |
| `STRIPE_SECRET_KEY` | Stripe secret API key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |
| `FRONTEND_URL` | Frontend application URL |
| SMTP variables | Email service configuration |

Refer to [`backend/.env.example`](backend/.env.example) for the actual variable names and configuration structure.

**Security Notice:** Never commit your `.env` file or expose secret keys, database credentials, JWT secrets, or SMTP passwords.

## 💳 Payment Integration

Aura Shop integrates Stripe Checkout to handle online payment processing.

The payment integration uses Stripe's test environment during development.

Payment workflow:

1. Customer initiates checkout.
2. Backend creates a Stripe Checkout Session.
3. Customer is redirected to Stripe Checkout.
4. Stripe processes the test payment.
5. Backend handles payment confirmation through the configured webhook.

Webhook endpoint:

```text
/api/orders/stripe-webhook
```

The complete URL depends on your deployed backend domain.

## 📧 Email Integration

The application uses Nodemailer with SMTP to support email notifications.

SMTP configuration is managed through backend environment variables.

This allows the backend to communicate with an external email service without exposing email credentials in the frontend.

## 🧪 Testing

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

### Production Build

To generate an Angular production build:

```bash
cd frontend/store-frontend
npm run build
```

## 🚀 Deployment

The application is designed to be deployed using separate hosting services for the frontend, backend, and database.

| Component | Deployment Platform |
|---|---|
| Angular Frontend | Vercel |
| Node.js Backend | Render |
| MongoDB Database | MongoDB Atlas |
| Payment Processing | Stripe |
| Email Service | SMTP Provider |

### Deployment Requirements

Before deployment:

1. Replace hardcoded localhost API URLs with environment-specific API configuration.
2. Configure the production MongoDB connection string.
3. Set the required environment variables in the backend hosting platform.
4. Configure CORS to allow the deployed frontend domain.
5. Configure Stripe production or test credentials as appropriate.
6. Register the deployed Stripe webhook endpoint.
7. Update frontend success and cancellation URLs where required.
8. Test authentication, payments, database operations, and email functionality.

**Live Demo:** Coming Soon.

## 🔒 Security Practices

- Environment variables are used for sensitive configuration.
- JWT is used for authentication.
- Stripe secret credentials remain on the backend.
- Database credentials must never be exposed publicly.
- SMTP credentials are stored outside the frontend.
- `.gitignore` excludes environment files and generated dependencies.

## 🎯 Project Goals

This project focuses on applying practical full-stack development skills through the implementation of:

- Modern frontend development with Angular.
- RESTful API development with Express.
- Database integration with MongoDB.
- Authentication and authorization concepts.
- Third-party payment integration.
- Backend email services.
- Application configuration and deployment.

## 👨‍💻 Author

**Ahmed Sabry Hamed Elesnawy**

Full-Stack Web Developer | MEAN Stack Developer

- GitHub: [@ahmed-elesnawy-15](https://github.com/ahmed-elesnawy-15)
- Project Repository: [Aura-Shop](https://github.com/ahmed-elesnawy-15/Aura-Shop)

---

<p align="center">
  Developed as part of the <strong>NTI Training Program</strong>.
</p>

<p align="center">
  ⭐ If you find this project interesting, consider giving it a star!
</p>