# Frontend - Inbox & Calendar Agent

Modern Next.js frontend for the Mail Agent hackathon project.

## 📁 Pages Structure

### Public Pages
- **`/`** - Homepage with "Sign in with Google" button
- **`/auth/callback`** - OAuth callback handler (not visible to users)

### Authenticated Pages
- **`/onboarding`** - User preferences setup (working hours, tone, autonomy level)
  - Replaces `/settings` - same page serves both purposes
- **`/dashboard`** - Main hub with:
  - Live run feed
  - "Simulate Email" button
  - Pending approvals count badge
- **`/runs/[id]`** - **⭐ The demo winner!** 
  - Complete agent trace showing:
    - Thought steps
    - Tool calls with arguments
    - Results for each step
  - Real-time updates as agent processes
- **`/approvals`** - Approval management:
  - Edit draft content
  - Approve or reject actions
  - View approval history

## 🛠️ Tech Stack

- **Next.js 15+** with App Router
- **TypeScript** for type safety
- **Tailwind CSS** for styling
- **Supabase** for database and real-time updates
- **Lucide React** for icons

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- Supabase project set up
- Google OAuth credentials

### Installation

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create `.env.local` file:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   NEXT_PUBLIC_API_URL=http://localhost:3000
   GOOGLE_CLIENT_ID=your_google_client_id
   GOOGLE_CLIENT_SECRET=your_google_client_secret
   BACKEND_API_URL=http://localhost:3001
   ```

3. Run the development server:
   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000)

## 📊 Database Tables Used

The frontend expects these Supabase tables:

### `user_profiles`
```sql
- id (uuid, primary key)
- email (text)
- working_hours_start (time)
- working_hours_end (time)
- timezone (text)
- tone (text)
- autonomy_level (text)
- onboarding_completed (boolean)
- created_at (timestamp)
- updated_at (timestamp)
```

### `runs`
```sql
- id (uuid, primary key)
- user_id (uuid, foreign key)
- email_subject (text)
- email_body (text)
- status (text) - 'pending' | 'processing' | 'completed' | 'failed'
- action_taken (text)
- created_at (timestamp)
- completed_at (timestamp)
```

### `thought_steps`
```sql
- id (uuid, primary key)
- run_id (uuid, foreign key)
- step_number (integer)
- thought (text)
- tool_calls (jsonb)
- result (text)
- created_at (timestamp)
```

### `approvals`
```sql
- id (uuid, primary key)
- user_id (uuid, foreign key)
- run_id (uuid, foreign key)
- action_type (text)
- draft_content (text)
- context (jsonb)
- status (text) - 'pending' | 'approved' | 'rejected'
- created_at (timestamp)
- updated_at (timestamp)
```

## 🎨 Design Features

### Real-time Updates
- Dashboard auto-updates when new runs arrive
- Run detail page streams thought steps live
- Approval count badge updates in real-time

### Responsive Design
- Mobile-friendly layouts
- Tailwind CSS utility classes
- Clean, modern UI with Geist font

### User Experience
- Smooth transitions and hover states
- Loading states for all async operations
- Clear visual hierarchy
- Inline editing for approvals

## 🔄 API Routes

The frontend includes these Next.js API routes that forward to the backend:

- `POST /api/auth/callback` - Exchange OAuth code for tokens
- `GET /api/auth/google` - Initiate Google OAuth flow
- `POST /api/simulate` - Trigger email simulation
- `POST /api/approvals/[id]/approve` - Approve an action
- `POST /api/approvals/[id]/reject` - Reject an action

## 🎯 Key Components

### Real-time Subscriptions
Using Supabase real-time:
```typescript
const subscription = supabase
  .channel('runs_changes')
  .on('postgres_changes', { event: '*', schema: 'public', table: 'runs' }, () => {
    // Reload data
  })
  .subscribe();
```

### Authentication Flow
1. User clicks "Sign in with Google"
2. Redirected to Google OAuth
3. Returns to `/auth/callback`
4. Tokens saved, redirects to `/onboarding` or `/dashboard`

## 📱 Screenshots & Demo

The `/runs/[id]` page is designed to be the star of your demo:
- Shows the agent's reasoning process
- Displays tool calls with formatted JSON
- Color-coded steps (thought, tool call, result)
- Vertical timeline with connecting lines
- Real-time updates as the agent works

## 🚀 Deployment

### Build for Production
```bash
npm run build
npm start
```

### Environment Variables
Make sure all production environment variables are set:
- Supabase production URL and keys
- Google OAuth production credentials
- Backend API production URL

### Vercel Deployment
This Next.js app is ready for Vercel:
```bash
vercel deploy
```

## 🤝 Integration with Backend

The frontend expects the backend to:
1. Handle Google OAuth token exchange and storage
2. Provide `/api/simulate` endpoint for testing
3. Provide approval endpoints for approve/reject
4. Manage Inngest workflows for email processing

## 📄 License

MIT License - Part of the Mail Agent hackathon project
