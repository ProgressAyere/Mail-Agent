import { supabaseAdmin } from '../../lib/supabaseAdmin';
import { getUser } from '../../lib/auth';
import { sampleEmails } from '../../lib/sampleEmails';
import { enqueue } from '../../lib/queue';

// POST /api/simulate
// Body (optional): { type: "meeting_request" | "needs_reply" | "fyi" | "ignore" }
// Creates a fake thread, a queued run, and puts a job on the queue.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const user = await getUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });

  const keys = Object.keys(sampleEmails);
  const requested = req.body?.type;
  const type = keys.includes(requested) ? requested : keys[Math.floor(Math.random() * keys.length)];
  const email = sampleEmails[type];

  const messageId = `sim-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const { data: thread, error: threadErr } = await supabaseAdmin
    .from('threads')
    .insert({
      user_id: user.id,
      gmail_thread_id: messageId,
      gmail_message_id: messageId,
      subject: email.subject,
      sender: email.sender,
      snippet: email.body.slice(0, 120),
      body: email.body,
      status: 'new',
      is_simulated: true,
    })
    .select().single();

  if (threadErr) return res.status(500).json({ error: threadErr.message });

  const { data: run, error: runErr } = await supabaseAdmin
    .from('agent_runs')
    .insert({ user_id: user.id, thread_id: thread.id, status: 'queued' })
    .select().single();

  if (runErr) return res.status(500).json({ error: runErr.message });

  const queued = await enqueue({ runId: run.id, threadId: thread.id, userId: user.id });

  return res.status(200).json({ thread, run, queued });
}
