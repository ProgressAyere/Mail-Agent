# Backend - Mail Agent Server-Side Logic

This folder contains server-side logic for the Mail Agent, organized separately for clarity.

**Important:** This is NOT a separate server! All code runs within the Next.js app in the `frontend` folder.

## 📁 Structure

```
backend/
├── inngest/              # Inngest workflow definitions (future use)
│   └── agent.js         # Main email processing agent workflow
├── lib/                 # Server-side utilities and helpers
│   ├── actions.js       # Email action handlers (reply, schedule, etc.)
│   ├── auth.js          # Authentication utilities
│   ├── gmail.js         # Gmail API integration
│   ├── inngest.js       # Inngest client setup
│   ├── llm.js           # LLM integration (OpenAI/Anthropic)
│   ├── queue.js         # Queue management
│   ├── sampleEmails.js  # Sample data for testing
│   ├── supabaseAdmin.js # Supabase admin client (server-side)
│   └── tools.js         # AI agent tools and utilities
├── pages/api/           # Next.js API routes (server-side endpoints)
│   ├── approvals/       # Approval workflow endpoints
│   ├── inngest.js       # Inngest webhook endpoint
│   └── simulate.js      # Email simulation endpoint
└── supabase/            # Database configuration
    └── migrations/      # SQL migration files
```

## 🎯 Purpose

This folder organizes server-side code separately from UI code for better maintainability:

- **Backend logic** = Server-side API routes, database operations, external API calls
- **Frontend (app/)** = UI components, client-side code, pages

## 🔑 Architecture

```
Mail Agent = One Next.js App
├── UI (frontend/app/)        → User interface
├── API Routes (backend/lib/) → Server-side logic
└── Supabase                  → Database + Auth (the actual backend)
```

## ⚠️ Note

All environment variables are in `frontend/.env.local` (the parent folder).
This `backend/` folder does NOT have its own `.env` file.

