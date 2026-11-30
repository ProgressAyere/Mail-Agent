# Agent Architecture

## Track

**Track 1: Inbox & Calendar**

An autonomous agent that manages email inbox triage, drafts contextually appropriate replies, and schedules meetings based on email content and user preferences.

## Models Used

**Rule-Based Classification System** (No external AI API required for demo)

- **Email Classification**: Pattern matching using keywords and content analysis
  - Categories: `meeting_request`, `needs_reply`, `fyi`, `ignore`
  - Confidence scoring based on keyword matches
  - Context-aware reasoning (e.g., sender patterns, subject line analysis)

- **Draft Generation**: Template-based with tone adaptation
  - Adapts to user preferences (professional, friendly, casual)
  - Context-aware responses based on email content
  - Personalized greetings and closings

**Extensible for AI Integration**:
- Architecture supports drop-in replacement with Claude/GPT APIs
- LLM functions exist in `frontend/backend/lib/llm.js` for future use
- Currently uses deterministic rules for reliable demo performance

## Stack

### Frontend
- **Next.js 15** (App Router) - React framework with server components
- **TypeScript** - Type-safe development
- **Tailwind CSS** - Responsive UI styling
- **Lucide React** - Icon library

### Backend & Infrastructure
- **Supabase**
  - PostgreSQL database with 6 properly linked tables
  - Row Level Security (RLS) on all tables
  - Supabase Auth for Google OAuth
  - Realtime subscriptions for live UI updates
- **Next.js API Routes** - Serverless functions for simulate, approve, reject

### Database Schema
```
threads          → Email conversations (gmail_thread_id, subject, body, sender)
agent_runs       → Agent execution runs (status, summary, timestamps)
run_steps        → Reasoning trace (tool calls, thoughts, actions)
actions          → Draft replies & calendar events (pending approval)
settings         → User preferences (tone, working hours, autonomy)
user_profiles    → Onboarding status (deprecated, using settings)
```

**Foreign Key Relationships**:
- `agent_runs.thread_id` → `threads.id`
- `run_steps.run_id` → `agent_runs.id`
- `actions.run_id` → `agent_runs.id`
- `actions.thread_id` → `threads.id`

## Tools & Permissions

### Email Simulation
- **Trigger**: User clicks "Simulate Email" on dashboard
- **Input**: 4 email types (meeting requests, needs reply, FYI, spam) or random
- **Action**: Creates simulated thread in database, triggers agent processing

### Classification Tool
- **Input**: Email subject, body, sender
- **Process**:
  - Keyword pattern matching (e.g., "meeting", "schedule", "invoice")
  - Sender analysis (promotional emails, noreply addresses)
  - Content structure analysis
- **Output**: Category + confidence score + reasoning

### Decision Tool
- **Input**: Classification result, user settings (tone, autonomy level)
- **Process**:
  - Maps category to action (reply, schedule, ignore)
  - Considers user's tone preference
  - Checks autonomy level for auto-send vs approval
- **Output**: Action type + draft content/meeting details

### Draft Generation
- **Reply Drafts**: Contextual responses matching user's tone
  - Professional: "Hello [name], Thank you for your email..."
  - Friendly: "Hi [name], Thanks for reaching out..."
  - Casual: "Hey [name], Thanks for the message..."
  
- **Meeting Proposals**:
  - Suggests time 2 days ahead at 2:00 PM
  - 30-minute duration
  - Meeting title based on email subject

### Database Actions
- **Create**: Insert draft replies and calendar events into `actions` table
- **Update**: Change action status (pending → approved → sent)
- **Log**: Record every step in `run_steps` for full traceability

### Permissions (Supabase RLS)
```sql
-- Users can only access their own data
CREATE POLICY "own rows" ON actions
  FOR ALL USING (user_id = auth.uid());

CREATE POLICY "own rows" ON agent_runs
  FOR ALL USING (user_id = auth.uid());

CREATE POLICY "own rows" ON run_steps
  FOR ALL USING (user_id = auth.uid());

CREATE POLICY "own rows" ON threads
  FOR ALL USING (user_id = auth.uid());

CREATE POLICY "own rows" ON settings
  FOR ALL USING (user_id = auth.uid());
```

## Decision Flow

### End-to-End Autonomous Run

1. **Trigger**: User simulates incoming email
   ```
   POST /api/simulate
   → Creates thread in database
   → Creates agent_run (status: queued)
   → Calls processMockEmail()
   ```

2. **Fetch Context** (Step 1)
   ```
   agent_run status: queued → running
   Load thread: subject, body, sender
   Load settings: user's tone, working hours, autonomy
   Log: tool_call[fetch_thread]
   ```

3. **Classify Email** (Step 2)
   ```
   Analyze: Keywords, sender, structure
   Classify: meeting_request | needs_reply | fyi | ignore
   Confidence: 0.0 to 1.0
   Log: tool_call[classify] + thought[reasoning]
   ```

4. **Decide Action** (Step 3)
   ```
   IF ignore → Log action, complete
   IF meeting_request → Generate meeting proposal
   IF needs_reply → Generate draft reply
   IF fyi → Log action, complete
   
   Log: thought[decision reasoning]
   ```

5. **Execute Action** (Step 4)
   ```
   Create action record:
   - type: reply | calendar_event
   - status: pending_approval
   - body: generated draft
   - metadata: meeting times (if applicable)
   
   Log: action[draft_reply] or action[book_meeting]
   ```

6. **Complete** (Step 5)
   ```
   agent_run status: running → awaiting_approval | completed
   thread status: processing → done
   Summary: "Reply drafted, waiting for approval"
   ```

### Human-in-the-Loop Approval

7. **User Reviews**
   ```
   Navigate to /approvals
   See draft reply or meeting proposal
   Options: Approve | Edit | Reject
   ```

8. **Approval Actions**
   ```
   IF Approve:
     action status: pending_approval → sent/booked
     Log: action[approve]
     Complete run if no pending actions
   
   IF Reject:
     action status: pending_approval → rejected
     Log: action[reject]
     Complete run if no pending actions
   
   IF Edit:
     Update action.body
     Then approve with edited content
   ```

## Autonomous Capabilities

**What runs without human intervention:**
- ✅ Email classification
- ✅ Category determination with confidence scoring
- ✅ Action decision (reply, schedule, ignore)
- ✅ Draft generation (replies and meeting proposals)
- ✅ All reasoning logged to trace

**What requires human approval:**
- 📧 Sending actual email replies
- 📅 Booking calendar events
- 💰 Any action with real-world consequences

**Reliability Features:**
- ⚠️ Error handling on all database operations
- ⚠️ Try-catch blocks around processing steps
- ⚠️ Failed steps logged to trace
- ⚠️ Runs marked as 'failed' with error message if crashes

## Trace Visibility

Every run produces a complete trace in `run_steps`:

```json
[
  { "idx": 0, "type": "tool_call", "tool": "fetch_thread", "output": {...} },
  { "idx": 1, "type": "tool_call", "tool": "classify", "output": {"category": "needs_reply"} },
  { "idx": 2, "type": "thought", "output": {"text": "Email classified as needs_reply. ..."} },
  { "idx": 3, "type": "thought", "output": {"text": "Decided to reply: ..."} },
  { "idx": 4, "type": "action", "tool": "draft_reply", "output": {"status": "pending_approval"} }
]
```

Visible in UI at `/runs/[id]` with step-by-step breakdown.

## Future Extensions

**When AI APIs are added:**
- Replace `classifyEmail()` with Claude/GPT classification
- Replace `generateReplyDraft()` with LLM generation
- More nuanced understanding of email context
- Multi-turn conversation handling
- Calendar availability checking via Google Calendar API
- Actual email sending via Gmail API

**Current architecture supports these additions without major refactoring.**

## Setup for Judges

1. Clone repository
2. Copy `frontend/.env.local.example` to `frontend/.env.local`
3. Add Supabase credentials (provided in submission)
4. Run `npm install` in `frontend/`
5. Run `npm run dev`
6. Visit `http://localhost:3000`
7. Sign in with Google (see README for OAuth warning)
8. Complete onboarding
9. Click "Simulate Email" to see autonomous run

**Total setup time: < 10 minutes**

## Cost to Run

- **Free tier sufficient**: Supabase free tier, no AI API calls
- **No paid services required** for demo
- **Mock agent** runs entirely on rule-based logic
