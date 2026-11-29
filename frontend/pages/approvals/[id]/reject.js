import { supabaseAdmin } from '../../../../lib/supabaseAdmin';
import { getUser } from '../../../../lib/auth';
import { logStep, closeRunIfDone } from '../../../../lib/actions';

// POST /api/approvals/:id/reject
// Body (optional): { reason: "why" }
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const user = await getUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });

  const { id } = req.query;
  const { reason } = req.body || {};

  const { data: action, error } = await supabaseAdmin
    .from('actions').select('*')
    .eq('id', id).eq('user_id', user.id).single();

  if (error || !action) return res.status(404).json({ error: 'Action not found' });
  if (!['pending_approval', 'draft'].includes(action.status)) {
    return res.status(409).json({ error: `Action is already ${action.status}` });
  }

  const { data: updated, error: upErr } = await supabaseAdmin
    .from('actions')
    .update({
      status: 'rejected',
      metadata: { ...(action.metadata || {}), reject_reason: reason || null },
      updated_at: new Date().toISOString(),
    })
    .eq('id', id).select().single();

  if (upErr) return res.status(500).json({ error: upErr.message });

  await logStep(action.run_id, user.id, 'action', 'reject',
    { action_id: id, reason: reason || null }, { status: 'rejected' });
  await closeRunIfDone(action.run_id);

  return res.status(200).json({ action: updated });
}
