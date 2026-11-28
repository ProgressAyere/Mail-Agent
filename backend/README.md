# Backend - Mail Agent API

This is the backend service for the Inbox & Calendar Agent. It handles email processing, AI agent logic, and calendar management.

## 📁 Project Structure

```
backend/
├── inngest/              # Inngest workflow definitions
│   └── agent.js         # Main email processing agent workflow
├── lib/                 # Core libraries and utilities
│   ├── actions.js       # Email action handlers (reply, schedule, etc.)
│   ├── auth.js          # Authentication logic
│   ├── gmail.js         # Gmail API integration
│   ├── inngest.js       # Inngest client setup
│   ├── llm.js           # LLM integration (OpenAI/Anthropic)
│   ├── queue.js         # Queue management
│   ├── sampleEmails.js  # Sample data for testing
│   ├── supabaseAdmin.js # Supabase admin client
│   └── tools.js         # AI agent tools and utilities
├── pages/               # Next.js API routes
│   └── api/
│       ├── approvals/   # Approval workflow endpoints
│       ├── inngest.js   # Inngest webhook endpoint
│       └── simulate.js  # Email simulation endpoint
└── supabase/            # Database configuration
    └── migrations/      # SQL migration files
        └── 001_schema.sql
```

## 🚀 Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```

2. Set up environment variables in `.env.local`:
   ```env
   GOOGLE_CLIENT_ID=your_google_client_id
   GOOGLE_CLIENT_SECRET=your_google_client_secret
   SUPABASE_URL=your_supabase_url
   SUPABASE_SERVICE_ROLE_KEY=your_supabase_key
   OPENAI_API_KEY=your_openai_key
   INNGEST_EVENT_KEY=your_inngest_key
   INNGEST_SIGNING_KEY=your_inngest_signing_key
   ```

3. Run database migrations:
   ```bash
   npm run migrate
   ```

4. Start the development server:
   ```bash
   npm run dev
   ```

## 📡 API Endpoints

### Inngest Webhook
- `POST /api/inngest` - Inngest event webhook

### Approvals
- `POST /api/approvals/[id]/approve` - Approve a pending action
- `POST /api/approvals/[id]/reject` - Reject a pending action

### Testing
- `POST /api/simulate` - Simulate email arrival for testing

## 🤖 Agent Workflow

The main agent workflow is defined in `inngest/agent.js` and handles:

1. Email arrival triggers
2. AI analysis of email content
3. Calendar availability checks
4. Action decision making
5. Approval flow management
6. Action execution (reply, schedule, etc.)

## 🔧 Key Components

- **Gmail Integration**: OAuth2 authentication and email operations
- **LLM Agent**: Intelligent email understanding and response generation
- **Inngest Workflows**: Reliable, event-driven processing
- **Supabase**: Database for approvals, threads, and action logs

## 🧪 Testing

Use the simulate endpoint to test the agent with sample emails:

```bash
curl -X POST http://localhost:3000/api/simulate \
  -H "Content-Type: application/json" \
  -d '{"emailType": "meeting_request"}'
```
