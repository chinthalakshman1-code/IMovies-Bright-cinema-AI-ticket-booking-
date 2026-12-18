# IMovies — Complete Movie Ticket Booking Platform (MERN Stack)

## 1. Project Overview
**IMovies** is a full-stack, production-structured movie ticket booking platform built with the MERN stack. Customers can discover movies, use the built-in **AI Voice Assistant** to navigate, book shows, and select seats by voice, explore theatres and showtimes, select live seats with atomic double-booking prevention, apply coupons, pay directly via **My QR (UPI QR)** with UTR verification, download QR-verified PDF tickets, and manage or cancel bookings. Administrators have a dedicated role-protected dashboard for analytics, movies, theatres, screens/seat layouts, shows, bookings, users, My QR payment verification, coupons, and live QR ticket verification.

---

## 2. Technology Stack
- **Frontend:** React 18, Vite, Tailwind CSS v4, React Router DOM v7, Axios, Lucide React, Sonner, Day.js, Web Speech API (AI Voice Assistant), `html5-qrcode`, PWA (Manifest + Service Worker + Offline Fallback)
- **Backend:** Node.js, Express.js, Mongoose (MongoDB), JWT (HTTP-only cookies + refresh rotation), bcryptjs, Zod, Helmet, Express Rate Limit, Multer
- **Payments:** Direct **My QR (UPI QR)** dynamic & custom QR receiver + UTR verification + Admin Approve/Reject workflow
- **Tickets & Media & Email:** PDFKit, QRCode, Cloudinary (with local Data URI upload fallback), Nodemailer

---

## 3. Folder Structure
```text
ZMovies/
├── client/
│   ├── public/
│   │   ├── icons/icon.svg
│   │   ├── manifest.webmanifest
│   │   ├── offline.html
│   │   └── sw.js
│   ├── src/
│   │   ├── components/
│   │   │   ├── admin/          # AdminLayout
│   │   │   ├── common/         # Logo, Skeletons, ConfirmDialog, CityModal, VoiceAssistant
│   │   │   ├── layout/         # Navbar, Footer, CustomerLayout
│   │   │   ├── movies/         # MovieCard
│   │   │   └── seats/          # SeatMap
│   │   ├── context/            # AuthContext, CityContext, VoiceAssistantContext
│   │   ├── pages/
│   │   │   ├── admin/          # AdminLogin, Dashboard, Movies, Theatres, Shows, Bookings, Users, Payments, Coupons, VerifyTicket, Reports, Settings
│   │   │   └── user/           # Home, Movies, MovieDetails, Cities, Theatres, ShowSelection, SeatSelection, BookingSummary, Payment, BookingConfirmation, MyBookings, BookingDetails, Login, Register, ForgotPassword, ResetPassword, Profile, AccountSettings, InfoPages
│   │   ├── routes/             # ProtectedRoute, AdminRoute
│   │   ├── services/           # Axios API client with refresh interceptor
│   │   ├── utils/              # Formatters
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vercel.json
│   └── vite.config.js
├── server/
│   ├── config/                 # db, env, cloudinary, razorpay, mailer
│   ├── controllers/            # auth, movie, theatre, show, reservation, booking, payment, coupon, admin, notification, upload
│   ├── middleware/             # auth, errorHandler, rateLimiter, upload, validate
│   ├── models/                 # User, Movie, Theatre, Screen, Show, SeatReservation, Booking, Payment, Coupon, Notification, City, Settings
│   ├── routes/                 # Modular Express routers
│   ├── services/               # seatService, pdfService, emailService, cloudinaryService, paymentService
│   ├── tests/                  # Automated integration test suite
│   ├── utils/                  # tokens, sanitize, pricing, seatLayout, validators
│   ├── .env.example
│   ├── app.js
│   ├── package.json
│   ├── seed.js
│   └── server.js
├── .gitignore
├── package.json
├── render.yaml                 # Render backend Blueprint config
├── vercel.json                 # Vercel frontend config (repo root)
└── README.md
```

---

## 4. Prerequisites
- **Node.js** v18+ (tested on Node v26.14.0)
- **npm** v9+
- **MongoDB** Server running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas connection string

---

## 5. Installation
```bash
npm run install:all
```

---

## 6. MongoDB Setup
- **Local:** Ensure MongoDB service (`mongod`) is running on `127.0.0.1:27017`.
- **Atlas:** Create a cluster in MongoDB Atlas, allow your IP in Network Access, and copy the connection string into `server/.env` as `MONGO_URI`.

---

## 7. Environment Configuration
Copy the example files and fill in your credentials:
- `server/.env.example` → `server/.env`
- `client/.env.example` → `client/.env`

---

## 8. My QR (Direct UPI Payment) Setup
1. Sign in to the Admin Portal (`/admin/login`) and open **Policy & Settings** (`/admin/settings`).
2. Enter your **UPI ID** (e.g. `yourname@okaxis`), **Payee / Merchant Name**, and optionally upload your own personal **My QR** image (or leave blank to auto-generate an exact-amount UPI QR from your UPI ID).
3. When customers pay via **My QR** and submit their **UTR / Transaction Reference ID**, go to **Payments** (`/admin/payments`) in the Admin Dashboard and click **Approve** (or **Reject**) to issue the ticket immediately.

---

## 9. Cloudinary Setup
1. Sign in to [Cloudinary](https://cloudinary.com/) Dashboard.
2. Copy `Cloud Name`, `API Key`, and `API Secret` into `server/.env` (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`).

---

## 10. Nodemailer Setup
Configure SMTP credentials in `server/.env`:
- `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS`, `EMAIL_FROM`
- Works with Gmail App Passwords, Mailtrap, Ethereal, or Resend SMTP.

---

## 11. Database Seeding
```bash
npm run seed
```
This idempotent script seeds:
- 8 cities (`Hyderabad`, `Bengaluru`, `Chennai`, `Mumbai`, `Delhi`, `Vijayawada`, `Visakhapatnam`, `Pune`)
- 14 movies (Now Showing & Coming Soon)
- 9 theatres with configurable multi-category screens
- Upcoming shows across multiple days & time slots
- Sample coupons (`WELCOME20`, `IMOVIES100`, `IMAX15`)
- Default Admin & Sample Customer accounts

---

## 12. Running Frontend and Backend
```bash
npm run dev
```
- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:5000
- **Health Check:** http://localhost:5000/api/health

*(Note on Windows PowerShell: if `npm.ps1` is blocked by ExecutionPolicy, use `npm.cmd run dev` or `cmd /c npm run dev`.)*

---

## 13. Admin Login Configuration
Configure `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, and `ADMIN_PHONE` in `server/.env` before running `npm run seed`.
Default local seed credentials (in `server/.env` / `.env.example`):
- **Admin Portal:** http://localhost:5173/admin/login (`admin@imovies.local` / `Admin@IMovies2026` — change before production)
- **Sample Customer:** `user@imovies.local` / `User@IMovies2026`

---

## 14. Testing
Run automated backend integration tests:
```bash
npm test
```
Build production frontend bundle:
```bash
npm run build
```

---

## 15. Production Deployment (Render Backend + Vercel Frontend)

This repository includes ready-to-use deployment files:
- [`render.yaml`](render.yaml) — Render Blueprint for the Express API (`server/`)
- [`client/vercel.json`](client/vercel.json) & [`vercel.json`](vercel.json) — Vercel SPA routing + PWA cache headers for the React/Vite app (`client/`)

### Step 1: MongoDB Atlas Setup
1. Create a free cluster in [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Under **Database Access**, create a database user with read/write permissions.
3. Under **Network Access**, allow access from anywhere (`0.0.0.0/0`) so Render's dynamic IPs can connect.
4. Copy the connection string (replace `<password>` and append `/imovies` before `?`, e.g., `mongodb+srv://user:pass@cluster.mongodb.net/imovies?retryWrites=true&w=majority`).

### Step 2: Deploy Backend to Render (`server/`)
1. Push this project to a GitHub repository.
2. Open [Render Dashboard](https://dashboard.render.com/) → **New +** → **Blueprint** (auto-detects `render.yaml`) OR **Web Service** with:
   - **Root Directory:** `server`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
3. Add Environment Variables on Render:
   - `NODE_ENV` = `production`
   - `MONGO_URI` = your MongoDB Atlas URI
   - `CLIENT_URL` = temporary `http://localhost:5173` (update after Step 3 with your Vercel URL, e.g., `https://your-app.vercel.app,https://*.vercel.app`)
   - `JWT_SECRET`, `JWT_REFRESH_SECRET`, `QR_SIGNING_SECRET` = strong random strings (auto-generated if using `render.yaml`)
   - `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PHONE`, `ADMIN_PASSWORD` = your production admin account credentials
   - Optional: `CLOUDINARY_*` and `EMAIL_*`
4. Copy your deployed Render URL (e.g., `https://imovies-api.onrender.com`) and verify `https://imovies-api.onrender.com/api/health` returns `"status": "ok"`.
5. Seed the production Atlas database **once**:
   - Either open **Render Dashboard → Shell** and run `npm run seed`, or run locally with your Atlas `MONGO_URI`:
     ```bash
     cd server
     MONGO_URI="mongodb+srv://..." ADMIN_PASSWORD="StrongPassword@123" npm run seed
     ```

### Step 3: Deploy Frontend to Vercel (`client/`)
1. Open [Vercel Dashboard](https://vercel.com/) → **Add New Project** → import your GitHub repository.
2. Configure **Project Settings**:
   - **Framework Preset:** Vite
   - **Root Directory:** `client`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add **Environment Variable** on Vercel:
   - `VITE_API_URL` = `https://your-render-service.onrender.com/api`
4. Click **Deploy** and copy your live Vercel URL (e.g., `https://imovies.vercel.app`).

### Step 4: Connect Vercel Origin Back to Render CORS
1. Go back to **Render → Environment** and update `CLIENT_URL` to your live Vercel URL:
   - Example: `https://imovies.vercel.app,https://*.vercel.app`
2. Save changes (Render restarts automatically) so HTTP-only cookies and CORS work seamlessly between Vercel and Render.
