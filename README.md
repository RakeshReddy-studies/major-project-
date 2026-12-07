# Unfazed — Practice Management SaaS for Therapists in India

Unfazed is a full-stack MERN + Socket.io SaaS platform enabling therapists in India to run their private practice end-to-end — client acquisition, timezone-aware scheduling, Razorpay payments & GST invoices, private/shared clinical notes, real-time chat, and tier-gated analytics — through one shareable branded link (`unfazed.in/:slug`).

## Project Structure

- `unfazed-backend/` — Node.js + Express + Mongoose API, centralized `EntitlementService`, Razorpay adapter, `pdfkit` GST invoice generator, `NotificationService` (WhatsApp stub + Nodemailer), and Socket.io chat server.
- `unfazed-frontend/` — React + Vite + Tailwind CSS v4 frontend split into Therapist Dashboard, Client Portal, and Public Branded Link experiences.

## Prerequisites

- Node.js v18+ and npm
- MongoDB (local instance or MongoDB Atlas URI)
- Optional: Razorpay test keys in `unfazed-backend/.env` (the gateway adapter automatically falls back to deterministic local test mode when placeholder keys are present)

## Quick Start

### 1. Backend Setup
```bash
cd unfazed-backend
npm install
# Configure MONGO_URI and JWT_SECRET in .env if needed
npm run seed
npm run dev
```
The API and Socket.io server start on `http://localhost:5000`.

### 2. Frontend Setup
```bash
cd unfazed-frontend
npm install
npm run dev
```
The React client starts on `http://localhost:5173`.

## Demo Credentials (created by `npm run seed`)
- **Therapist (Scale tier)**: `dr.sharma@unfazed.in` / `Password123!` (Branded link: `/dr-sharma`)
- **Therapist (Starter tier)**: `rohan@unfazed.in` / `Password123!` (Branded link: `/rohan-kulkarni`)
- **Client**: `aarav@client.in` / `Password123!`

## Key Architectural Principles Implemented
1. **Centralized Entitlements (`src/services/entitlementService.js`)**: Every gated route calls `requireEntitlement(featureKey)` -> `canAccess(therapistId, featureKey)`, backed by MongoDB `SubscriptionTierConfig` documents. No route or React component checks tier strings directly.
2. **API-Level Private vs. Shared Clinical Notes (`src/controllers/noteController.js`)**: Client-facing routes enforce `{ type: 'shared' }` at both the Mongoose query layer and `serializeClientNote` serializer.
3. **Config-Driven Pricing & Caps**: Monetary values, platform fee rates, GST rates, and active-client/session caps are stored in `SubscriptionTierConfig` and `.env`, never hardcoded.
4. **Isolated Third-Party Adapters**: Razorpay (`src/config/razorpay.js`) and WhatsApp/Email (`src/services/notificationService.js`) sit behind clean service interfaces.
