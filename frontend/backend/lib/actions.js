import { supabaseAdmin } from './supabaseAdmin';

// Decide what happens to a new action the agent produced.
// Below the confidence threshold -> always needs approval.
// Otherwise: auto_send sends it, draft_only keeps it as a draft.
export function decideStatus(settings, confidence) {
  const threshold = settings?.confidence_threshold ?? 0.8;
  if (confidence == null || confidence < threshold) return 'pending_approval';
  return settings?.autonomy === 'auto_send' ? 'sent' : 'draft';
}

// Used by the agent to create an action with the right status.
// Returns { action, shouldSend } so the caller sends the email if needed.
export async function createAction({ userId, runId, threadId, type = 'reply', toEmail, subject, body, confidence, metadata }) {
  const { data: settings } = await supabaseAdmin
    .from('settings').select('*').eq('user_id', userId).maybeSingle();

  const status = decideStatus(settings, confidence);

  const { data: action, error } = await supabaseAdmin
    .from('actions')
    .insert({
      user_id: userId, run_id: runId, thread_id: threadId, type,
      status, to_email: toEmail, subject, body, confidence, metadata,
    })
    .select().single();

  if (error) throw error;
  return { action, shouldSend: status === 'sent' };
}

// Append a step to a run's trace (idx counts up from 0).
export async function logStep(runId, userId, type, tool, input, output) {
  const { data } = await supabaseAdmin
    .from('run_steps').select('idx').eq('run_id', runId)
    .order('idx', { ascending: false }).limit(1);
  const idx = (data?.[0]?.idx ?? -1) + 1;
  await supabaseAdmin.from('run_steps').insert({
    run_id: runId, user_id: userId, idx, type, tool, input, output,
  });
}

// If a run has no more pending approvals, mark it completed.
export async function closeRunIfDone(runId) {
  if (!runId) return;
  const { count } = await supabaseAdmin
    .from('actions').select('id', { count: 'exact', head: true })
    .eq('run_id', runId).eq('status', 'pending_approval');
  if (count === 0) {
    await supabaseAdmin.from('agent_runs')
      .update({ status: 'completed', finished_at: new Date().toISOString() })
      .eq('id', runId);
  }
}
