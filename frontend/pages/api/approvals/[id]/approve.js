import { supabaseAdmin } from '../../../../lib/supabaseAdmin';
import { getUser } from '../../../../lib/auth';
import { logStep, closeRunIfDone } from '../../../../lib/actions';
import { sendReply } from '../../../../lib/gmail';

// POST /api/approvals/:id/approve
// Body (optional): { body: "edited text", subject: "edited subject" }
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const user = await getUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });

  const { id } = req.query;
  const { body, subject } = req.body || {};

  const { data: action, error } = await supabaseAdmin
    .from('actions')
    .select('*, threads(gmail_thread_id, is_simulated)')
    .eq('id', id).eq('user_id', user.id).single();

  if (error || !action) return res.status(404).json({ error: 'Action not found' });
  if (!['pending_approval', 'draft'].includes(action.status)) {
    return res.status(409).json({ error: `Action is already ${action.status}` });
  }

  const finalBody = body ?? action.body;
  const finalSubject = subject ?? action.subject;
  const isSimulated = action.threads?.is_simulated;

  // Real emails get sent for real. Simulated ones skip Gmail.
  if (action.type === 'reply' && !isSimulated) {
    try {
      await sendReply({
        userId: user.id, threadId: action.threads?.gmail_thread_id,
        to: action.to_email, subject: finalSubject, body: finalBody,
      });
    } catch (e) {
      await logStep(action.run_id, user.id, 'error', 'send_reply', { id }, { message: e.message });
      return res.status(502).json({ error: 'Failed to send email' });
    }
  }

  const newStatus = action.type === 'calendar_event' ? 'booked' : 'sent';

  const { data: updated, error: upErr } = await supabaseAdmin
    .from('actions')
    .update({ status: newStatus, body: finalBody, subject: finalSubject, updated_at: new Date().toISOString() })
    .eq('id', id).select().single();

  if (upErr) return res.status(500).json({ error: upErr.message });

  await logStep(action.run_id, user.id, 'action', 'approve',
    { action_id: id, edited: body != null || subject != null },
    { status: newStatus });
  await closeRunIfDone(action.run_id);

  return res.status(200).json({ action: updated });
}
