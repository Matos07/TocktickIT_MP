# TokTickIT

TokTickIT is an IT Service Desk application consisting of a React + TypeScript + Vite frontend (client) and a Node.js + Express + TypeScript backend (server).

---

## Prerequisites

Before setting up and running the application, make sure you have the following installed on your system:
- **Node.js** (v20.x or v22.x LTS recommended)
- **PostgreSQL** database (running on port `5432` or via Docker)

---

## Getting Started

### 1. Database Setup (Docker Alternative)
If you do not have PostgreSQL running locally on your system, you can spin up a container using Docker:
```bash
docker run --name toktickit-postgres -e POSTGRES_USER=toktickit -e POSTGRES_PASSWORD=toktickit -e POSTGRES_DB=toktickit -p 5432:5432 -d postgres
```

### 2. Environment Variables Configuration
Configure the environment variables for both the client and server:
- **Client**: Copy `client/.env.example` to `client/.env`. By default:
  ```env
  VITE_API_URL="http://localhost:3000"
  ```
- **Server**: Copy `server/.env.example` to `server/.env`. By default:
  ```env
  DATABASE_URL="postgresql://toktickit:toktickit@localhost:5432/toktickit?schema=public"
  PORT=3000
  ```

### 3. Dependency Installation & Database Initialization
Install dependencies and run Prisma migrations and seed data:

#### Client Setup
```bash
cd client
npm install
```

#### Server Setup
```bash
cd server
npm install
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed
```

> **Local Development Seeded Accounts:** `npm run prisma:seed` creates local-only demo accounts (Requesters, IT Staff, and Administrator) with initial password `Password123!` (`mustChangePassword: true`), plus example Tickets across all 8 statuses and example Actions Taken. Never use these credentials outside local development.

---

## Running the Application

### Running the Backend Server
From the `server` directory, start the Express dev server:
```bash
npm run dev
```

### Running the Frontend Client
From the `client` directory, start the Vite dev server:
```bash
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## Running Tests

- **Client Tests (Vitest + RTL)**:
  ```bash
  cd client && npm run test
  ```
- **Server Tests (Vitest + Supertest, Labs 1–4)**:
  ```bash
  cd server && npm run test -- tests/lab-01 tests/lab-02/create-ticket.api.test.ts tests/lab-02/my-tickets.api.test.ts tests/lab-02/attachments.api.test.ts tests/lab-03 tests/lab-04
  ```
- **End-to-End & Responsive Tests (Playwright, from repo root)**:
  ```bash
  npx playwright test e2e/lab-03 e2e/lab-04
  ```