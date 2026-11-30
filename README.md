# T1 - Inbox & Calendar Agent

An intelligent agent that runs your email and your schedule. It reads what comes in, works out what needs an answer, and handles it instead of leaving you a longer to-do list.

---

## ⚠️ IMPORTANT: Google OAuth Verification Notice for Judges

**When testing this application, you will see a Google OAuth warning screen stating "Google hasn't verified this app"**

This is **EXPECTED and NORMAL** for hackathon/development applications. Here's what you need to know:

### What You'll See:
- A warning screen saying "Google hasn't verified this app"
- Message: "The app is requesting access to sensitive info in your Google Account"
- Developer email shown: `ayereprogress2@gmail.com`

### Why This Happens:
Google requires a formal verification process for apps requesting Gmail API access. This verification typically takes **weeks to months** and requires:
- A published privacy policy
- Security assessment
- Domain verification
- Compliance documentation

**For hackathon projects, this verification process is not feasible within the event timeline.**

### How to Proceed (For Testing):
1. Click on "Advanced" at the bottom left
2. Click "Go to [app name] (unsafe)" 
3. Click "Continue" to grant permissions

### Security Note:
- The app only accesses YOUR test account data
- All credentials are stored securely in Supabase
- No data is shared with third parties
- Code is open source and auditable
- OAuth is handled through Supabase Auth (a trusted provider)

**This warning does NOT indicate a security issue - it simply means Google hasn't completed their formal verification process for this development/hackathon application.**

### Quick Test Instructions for Judges:
1. Visit the deployed app URL
2. Click "Sign in with Google"
3. When you see the warning, click "Advanced" → "Go to [app] (unsafe)" → "Continue"
4. Complete onboarding (set your preferences)
5. Click "Simulate Email" on dashboard to see the agent in action
6. View the agent's reasoning trace and approve/reject draft responses

**Test Email Account:** You can use any Google account - the app creates simulated emails for demo purposes.

---

## 🎯 Overview

This AI-powered agent autonomously manages your inbox and calendar, acting as your personal assistant to handle routine communications and scheduling tasks.

## ✨ Example Run

**A meeting request lands. The agent reads the thread, checks your calendar, books the slot, sends the reply and files the follow-up.**

### Key Capabilities

- **Inbox Triage** - Automatically reads, categorizes, and prioritizes incoming emails
- **Replies and Follow-ups** - Drafts contextually appropriate responses and manages follow-up tasks
- **Scheduling** - Checks your calendar availability and books meetings automatically
- **Daily Digest** - Provides summaries of important communications and upcoming events

## 🚀 Features

- **Trigger: An Email Lands** - The system activates when new emails arrive
- Real-time email processing with AI-powered understanding
- Calendar integration for intelligent scheduling
- Automated response generation with approval workflows
- Context-aware decision making using LLM agents

## 🏗️ Project Structure

```
MailAgent/
├── backend/          # Backend API and agent logic
│   ├── inngest/     # Inngest workflow definitions
│   ├── lib/         # Core libraries and utilities
│   ├── pages/       # API routes
│   └── supabase/    # Database migrations and config
├── frontend/         # Next.js frontend application
└── README.md        # This file
```

## 🛠️ Tech Stack

**Backend:**
- Node.js with Inngest for workflow orchestration
- Supabase for database and authentication
- Gmail API for email integration
- OpenAI/Anthropic for AI capabilities

**Frontend:**
- Next.js (React framework)
- Modern UI for monitoring and approvals

## 📋 Prerequisites

- Node.js 18+ installed
- Gmail API credentials
- Supabase account and project
- Inngest account (for workflow orchestration)
- OpenAI or Anthropic API key

## 🚀 Getting Started

### Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables (create `.env.local`):
   ```env
   GOOGLE_CLIENT_ID=your_google_client_id
   GOOGLE_CLIENT_SECRET=your_google_client_secret
   SUPABASE_URL=your_supabase_url
   SUPABASE_SERVICE_ROLE_KEY=your_supabase_key
   OPENAI_API_KEY=your_openai_key
   INNGEST_EVENT_KEY=your_inngest_key
   INNGEST_SIGNING_KEY=your_inngest_signing_key
   ```

4. Run database migrations:
   ```bash
   npm run migrate
   ```

5. Start the backend:
   ```bash
   npm run dev
   ```

### Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables (create `.env.local`):
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:3000
   ```

4. Start the development server:
   ```bash
   npm run dev
   ```

## 🎯 How It Works

1. **Email Arrives** - Gmail API webhook triggers the Inngest workflow
2. **AI Analysis** - LLM agent reads and understands the email context
3. **Calendar Check** - System checks your availability for scheduling requests
4. **Action Decision** - Agent determines appropriate action (reply, schedule, ignore, etc.)
5. **Approval Flow** - For important actions, generates approval request
6. **Execution** - Once approved, executes the action (sends reply, books meeting)
7. **Follow-up** - Files follow-up tasks and updates tracking

## 📊 Database Schema

The system uses Supabase with the following key tables:
- `approvals` - Tracks pending actions requiring user approval
- `email_threads` - Stores email thread information
- `actions_taken` - Logs all automated actions

## 🔒 Security & Privacy

- OAuth 2.0 authentication with Gmail
- Secure credential storage in Supabase
- User approval required for sensitive actions
- All data encrypted at rest and in transit

## 🤝 Contributing

This is a hackathon project. Contributions and suggestions are welcome!

## 📄 License

MIT License - feel free to use this project as inspiration for your own AI agents.

## 🙏 Acknowledgments

Built for the AI Agents Hackathon - Track T1: Inbox & Calendar

---

**Made with ❤️ using AI-powered automation**
