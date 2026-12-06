# Abay Hire - Setup Instructions

## Prerequisites

- Node.js 18+
- PostgreSQL database
- pnpm

## Setup

1. **Install dependencies**
   ```bash
   pnpm install
   ```

2. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` with your database credentials:
   - `DATABASE_URL`: Your runtime PostgreSQL connection string (pooled URL if you use Neon/Supabase poolers)
   - `DIRECT_URL`: Your direct PostgreSQL connection string for Prisma CLI commands and migrations
   - `BETTER_AUTH_SECRET`: Generate a secure secret key (min 32 chars)
   - `BETTER_AUTH_URL`: Your app URL (http://localhost:3000 for dev)
   - `NEXT_PUBLIC_BETTER_AUTH_URL`: Public auth origin used by browser requests
   - `NEXT_PUBLIC_APP_URL`: Frontend app URL (can match BETTER_AUTH_URL in local dev)

   For identity verification with SebeVerify, also set these. They are
   **server only**: never give them a `NEXT_PUBLIC_` prefix.
   - `SEBEVERIFY_API_KEY`: the project's API key (`svk_<key_id>.<secret>`). It stays on the server.
   - `SEBEVERIFY_PROJECT_ID`: the SebeVerify project ID.
   - `SEBEVERIFY_WEBHOOK_SECRET`: the project's webhook secret, from the Webhooks page of the SebeVerify dashboard. Used to check that webhooks really come from SebeVerify.
   - `SEBEVERIFY_BACKEND_URL` (optional): defaults to `https://api.sebeverify.et`.

   In the SebeVerify dashboard, set the project's webhook URL to
   `https://<your domain>/api/webhooks/sebeverify`. SebeVerify only sends
   webhooks to public `https://` addresses, so this part does not work on
   `localhost`.

   How verification works:
   1. The browser asks `POST /api/verification/session`. That route starts a
      SebeVerify session with the API key and saves the session ID with the user.
   2. The browser gets only the session's short-lived client token and opens
      SebeVerify with it (`sebeverify-sdk`, `start(session)`).
   3. SebeVerify sends the result to `/api/webhooks/sebeverify`. The route
      checks the signature, then marks the user verified or failed.

3. **Generate Prisma client**
   ```bash
   pnpm prisma:generate
   ```

4. **Push database schema**
   ```bash
   pnpm prisma db push
   ```

   Or run migrations:
   ```bash
   pnpm prisma migrate dev
   ```

5. **Run the development server**
   ```bash
   pnpm dev
   ```

6. **Open http://localhost:3000**

## Project Structure

```
abayhire/
├── app/                    # Next.js App Router pages
│   ├── api/auth/[...all]/  # Auth API route
│   ├── jobs/              # Job listings
│   ├── (auth)/           # Auth pages (signin, signup)
│   └── (protected)/     # Protected pages
├── actions/               # Server actions
├── lib/                 # Core libraries
│   ├── auth.ts          # Better-auth config
│   ├── auth-client.ts  # Auth client
│   └── db.ts          # Prisma client
└── prisma/
    └── schema.prisma    # Database schema
```

## Features

- User registration/login with email & password
- Role-based access (JOB_SEEKER / EMPLOYER)
- Job listings and search
- Job applications
- Employer job management
- Protected routes

## Tech Stack

- Next.js 16 (App Router)
- TypeScript
- Better-auth for authentication
- Prisma ORM with PostgreSQL
- Tailwind CSS
- Zod for validation

## Key Files

- `lib/auth.ts` - Better-auth configuration
- `prisma/schema.prisma` - Database schema with User, Session, Account, Job, Application models
- `actions/index.ts` - Server actions for jobs and applications
- `app/api/auth/[...all]/route.ts` - Auth API handler
