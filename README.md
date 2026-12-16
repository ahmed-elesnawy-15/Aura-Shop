# NTI Store

A full-stack store application with an Angular frontend and a Node.js/Express
backend. The backend uses MongoDB, Stripe Checkout, JWT authentication, and
SMTP email notifications.

## Project structure

```text
backend/                 Express API
frontend/store-frontend/ Angular application
```

## Technology stack

- Frontend: Angular 22, TypeScript, RxJS
- Backend: Node.js, Express 5
- Database: MongoDB with Mongoose
- Authentication: JWT
- Payments: Stripe Checkout
- Email: Nodemailer with SMTP

## Local setup

### Requirements

- Node.js and npm
- MongoDB
- A Stripe test account
- An SMTP server (Mailpit can be used locally)

### 1. Start the backend

```powershell
cd backend
Copy-Item .env.example .env
npm install
npm start
```

Edit `backend/.env` and provide real local values. Never commit this file or
publish its secrets. The example variables are documented in
[backend/.env.example](backend/.env.example).

The API runs at `http://localhost:3000` by default.

### 2. Start the frontend

Open a second terminal:

```powershell
cd frontend/store-frontend
npm install
npm start
```

The frontend runs at `http://localhost:4200` by default.

## Tests

Run backend tests:

```powershell
cd backend
npm test
```

Run frontend tests:

```powershell
cd frontend/store-frontend
npm test -- --watch=false
```

## Publish this project to GitHub

### 1. Create a GitHub repository

1. Sign in to GitHub.
2. Select **New repository**.
3. Enter a repository name, for example `nti-store`.
4. Choose Public or Private.
5. Do not add an initial README, `.gitignore`, or license because this project
   already has a README and Git configuration.
6. Create the repository.

### 2. Check that secrets and generated folders are excluded

The root [.gitignore](.gitignore) excludes `.env` files, `node_modules`,
Angular build output, caches, and logs. Confirm that no secret or dependency
directory is staged:

```powershell
git status
git check-ignore -v backend/.env
git check-ignore -v backend/node_modules
git check-ignore -v frontend/store-frontend/node_modules
```

Do not commit Stripe secret keys, JWT secrets, MongoDB credentials, SMTP
passwords, or real manager password hashes. `.env.example` contains placeholders
only and may be committed.

### 3. Commit the project

```powershell
git add .
git status
git diff --cached --stat
git commit -m "Initial commit"
```

### 4. Add GitHub as the remote and push

Replace `YOUR_USERNAME` and `YOUR_REPOSITORY`:

```powershell
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git branch -M main
git push -u origin main
```

If the repository has already been initialized on GitHub, use:

```powershell
git remote set-url origin https://github.com/YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
```

For SSH, use:

```powershell
git remote set-url origin git@github.com:YOUR_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
```

### 5. Deploy the application

GitHub hosting is suitable for source control and for deploying the Angular
frontend with GitHub Pages or another static host. The Node.js backend requires
a server or platform that supports persistent Node.js processes, for example
Render, Railway, or a VPS.

Before deploying, make these changes:

1. Replace the hard-coded `http://localhost:3000/api` values in the Angular
   service files with an environment-specific API URL.
2. Set `FRONTEND_URL` on the backend to the deployed frontend origin.
3. Set `MONGODB_URI`, `JWT_SECRET`, `MANAGER_EMAIL`,
   `MANAGER_PASSWORD_HASH`, Stripe keys, and SMTP variables in the hosting
   provider's environment settings.
4. Register the deployed webhook URL with Stripe:
   `https://YOUR-BACKEND/api/orders/stripe-webhook`.
5. Configure CORS for the exact deployed frontend domain.
6. Build and test the frontend before deployment:

```powershell
cd frontend/store-frontend
npm run build
```

## Security reminder

- Never commit `.env` or real credentials.
- Use Stripe test keys for development.
- Rotate any key or password that has previously been committed.
- Restrict MongoDB network access and use a strong database password.
