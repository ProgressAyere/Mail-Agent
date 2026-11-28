# MailAgent: API and Data Contract

The single source of truth between frontend and backend. If something here changes, tell the other person first.

## 1. Auth

- The user signs in with Supabase Google OAuth.
- Every call to our API routes sends the Supabase access token:

```
Authorization: Bearer <access_token>
```

Get it with `supabase.auth.getSession()` → `session.access_token`.

- Errors always come back as `{ "error": "message" }` with a status code: `401` not signed in, `404` not found, `405` wrong method, `409` already handled, `500`/`502` server problem.

## 2. Endpoints

### POST /api/simulate

Creates a fake email and starts an agent run. Used by the **Simulate email** button.

Request body (optional):
```json
{ "type": "meeting_request" }
```
`type` is one of `meeting_request`, `needs_reply`, `fyi`, `ignore`. If left out, a random one is used.

Response `200`:
```json
{
  "thread": { "id": "uuid", "subject": "...", "sender": "...", "status": "new" },
  "run": { "id": "uuid", "status": "queued" },
  "queued": true
}
```
After this, the run appears on the dashboard through Realtime. Navigate to `/runs/<run.id>` to show the trace.

### POST /api/approvals/:id/approve

`:id` is the **action id**. Only works if the action status is `pending_approval`.

Request body (optional, send it if the user edited the draft):
```json
{ "subject": "edited subject", "body": "edited body" }
```
Response `200`: `{ "action": { ...updated action } }`. Status becomes `sent` (replies) or `booked` (calendar events).

### POST /api/approvals/:id/reject

Request body (optional): `{ "reason": "why" }`
Response `200`: `{ "action": { ...updated action } }`. Status becomes `rejected`.

### Settings (no API route)

The frontend reads and writes the `settings` table directly with the Supabase client. Use an upsert keyed on `user_id`:

```js
await supabase.from('settings').upsert({
  user_id: user.id,
  working_hours: { start: '09:00', end: '17:00', days: [1,2,3,4,5], timezone: 'Africa/Lagos' },
  tone: 'professional',
  autonomy: 'draft_only',
  updated_at: new Date().toISOString(),
});
```

## 3. Values (enums)

| Field | Allowed values |
|---|---|
| `threads.category` | `needs_reply`, `meeting_request`, `fyi`, `ignore` (null until classified) |
| `threads.status` | `new`, `processing`, `done`, `failed` |
| `agent_runs.status` | `queued`, `running`, `awaiting_approval`, `completed`, `failed` |
| `run_steps.type` | `thought`, `tool_call`, `tool_result`, `action`, `error` |
| `actions.type` | `reply`, `calendar_event` |
| `actions.status` | `draft`, `sent`, `booked`, `pending_approval`, `rejected` |
| `settings.autonomy` | `draft_only`, `auto_send` |

`working_hours` shape: `{ "start": "09:00", "end": "17:00", "days": [1,2,3,4,5], "timezone": "..." }` (days: 0 = Sunday, 1 = Monday ... 6 = Saturday).

## 4. What each page reads

All reads use the normal Supabase client (anon key). RLS makes sure users only see their own rows.

| Page | Reads |
|---|---|
| `/dashboard` | `agent_runs` newest first, joined with `threads(subject, sender, category)`. Live with Realtime. |
| `/runs/[id]` | `agent_runs` row, plus `run_steps` where `run_id = id` ordered by `idx`. Live with Realtime. |
| `/approvals` | `actions` where `status = 'pending_approval'`, joined with `threads(subject, sender, body)`. |
| `/onboarding` | Upsert into `settings`. |

Example query for the dashboard:
```js
const { data } = await supabase
  .from('agent_runs')
  .select('*, threads(subject, sender, category)')
  .order('created_at', { ascending: false });
```

## 5. Realtime

Turned on for `agent_runs`, `run_steps` and `actions`.

```js
supabase
  .channel('runs')
  .on('postgres_changes',
      { event: '*', schema: 'public', table: 'agent_runs' },
      (payload) => { /* update the feed */ })
  .subscribe();

supabase
  .channel('steps-' + runId)
  .on('postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'run_steps', filter: `run_id=eq.${runId}` },
      (payload) => { /* append payload.new */ })
  .subscribe();
```

## 6. run_steps: what each step looks like

Columns: `run_id, idx, type, tool, input, output, created_at`. Show steps in `idx` order.

| type | tool | input | output |
|---|---|---|---|
| `tool_call` | `fetch_thread` | `{ thread_id }` | `{ subject, sender }` |
| `thought` | null | `{ subject }` or `{}` | `{ text }` (the agent's reasoning) |
| `tool_call` | `classify` | `{ subject }` | `{ category, confidence }` |
| `tool_call` | `check_calendar` | `{ working_hours }` | `{ free_slots: [{ start, end }] }` |
| `tool_call` | `draft_reply` | `{ subject }` | `{ subject, confidence }` |
| `action` | `reply` | `{ action_id }` | `{ status }` |
| `action` | `book_meeting` | `{ action_id, slot }` | `{ status }` |
| `action` | `approve` | `{ action_id, edited }` | `{ status: 'sent' \| 'booked' }` |
| `action` | `reject` | `{ action_id, reason }` | `{ status: 'rejected' }` |
| `error` | any or null | `{}` | `{ message }` |

Suggested display: `thought` as a speech bubble, `tool_call` as a card with the tool name, `action` as a highlighted result, `error` in red.

## 7. Action row (for /approvals)

```json
{
  "id": "uuid",
  "run_id": "uuid",
  "thread_id": "uuid",
  "type": "reply",
  "status": "pending_approval",
  "to_email": "amaka@example.com",
  "subject": "Re: ...",
  "body": "draft text, editable by the user",
  "confidence": 0.62,
  "metadata": null
}
```

For `calendar_event`, `metadata` is `{ "start": "ISO time", "end": "ISO time" }` and `body` is null.

## 8. Run lifecycle

`queued` → `running` → `awaiting_approval` (draft waiting for the user) or `completed` → or `failed`.

When the last pending action of a run is approved or rejected, the run becomes `completed`.

## 9. Env vars

| Name | Used by |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | frontend and API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | frontend |
| `SUPABASE_SERVICE_ROLE_KEY` | API only, never in client code |
| `ANTHROPIC_API_KEY` | agent |
| `ENCRYPTION_KEY` | token encryption (32 bytes, base64) |
| Inngest keys | queue |
