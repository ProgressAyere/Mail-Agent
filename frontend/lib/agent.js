import { inngest } from '../lib/inngest';
import { supabaseAdmin } from '../lib/supabaseAdmin';
import { logStep, createAction } from '../lib/actions';
import { askJSON } from '../lib/llm';
import { getFreeSlots } from '../lib/tools';
import { sendReply } from '../lib/gmail';

const CATEGORIES = ['needs_reply', 'meeting_request', 'fyi', 'ignore'];

export const processEmail = inngest.createFunction(
  { id: 'process-email', retries: 2 },
  { event: 'email/received' },
  async ({ event, step }) => {
    const { runId, threadId, userId } = event.data;

    try {
      // 1. Fetch the thread
      const ctx = await step.run('fetch-thread', async () => {
        await supabaseAdmin.from('agent_runs')
          .update({ status: 'running', started_at: new Date().toISOString() }).eq('id', runId);
        await supabaseAdmin.from('threads').update({ status: 'processing' }).eq('id', threadId);

        const { data: thread } = await supabaseAdmin.from('threads').select('*').eq('id', threadId).single();
        const { data: settings } = await supabaseAdmin.from('settings').select('*').eq('user_id', userId).maybeSingle();

        await logStep(runId, userId, 'tool_call', 'fetch_thread', { thread_id: threadId },
          { subject: thread.subject, sender: thread.sender });

        return { thread, settings: settings || { tone: 'professional', autonomy: 'draft_only', confidence_threshold: 0.8 } };
      });

      const { thread, settings } = ctx;

      // 2. Classify
      const cls = await step.run('classify', async () => {
        const out = await askJSON({
          system: 'You triage emails. Classify into exactly one category: needs_reply, meeting_request, fyi, ignore. Give a confidence from 0 to 1 and one or two sentences of reasoning.',
          user: `From: ${thread.sender}\nSubject: ${thread.subject}\n\n${thread.body}\n\nReturn JSON: {"category": "...", "confidence": 0.0, "reasoning": "..."}`,
        });
        const category = CATEGORIES.includes(out.category) ? out.category : 'needs_reply';

        await logStep(runId, userId, 'thought', null, { subject: thread.subject }, { text: out.reasoning });
        await logStep(runId, userId, 'tool_call', 'classify', { subject: thread.subject },
          { category, confidence: out.confidence });
        await supabaseAdmin.from('threads').update({ category }).eq('id', threadId);
        return { category, confidence: out.confidence, reasoning: out.reasoning };
      });

      let summary = '';
      let pending = false;

      // 3. Tool loop (a fixed path per category)
      if (cls.category === 'fyi' || cls.category === 'ignore') {
        summary = cls.category === 'fyi' ? 'Marked as FYI. No action needed.' : 'Ignored as low value.';
        await step.run('log-no-action', async () => {
          await logStep(runId, userId, 'thought', null, {}, { text: `No reply needed. ${cls.reasoning}` });
        });
      } else {
        let slots = [];
        if (cls.category === 'meeting_request') {
          slots = await step.run('check-calendar', async () => {
            const free = getFreeSlots(settings.working_hours);
            await logStep(runId, userId, 'tool_call', 'check_calendar',
              { working_hours: settings.working_hours }, { free_slots: free });
            return free;
          });
        }

        const draft = await step.run('draft-reply', async () => {
          const slotText = slots.length
            ? `\nFree slots you can offer (ISO times): ${JSON.stringify(slots)}\nPick the best one and mention it in the reply in plain language.`
            : '';
          const out = await askJSON({
            system: `You write email replies for the user. Tone: ${settings.tone}. Keep it short and natural. Sign off without a name placeholder. Give a confidence from 0 to 1 for how safe this reply is to send without review.`,
            user: `From: ${thread.sender}\nSubject: ${thread.subject}\n\n${thread.body}${slotText}\n\nReturn JSON: {"subject": "...", "body": "...", "confidence": 0.0, "reasoning": "...", "chosen_slot_index": 0}`,
          });
          await logStep(runId, userId, 'thought', null, {}, { text: out.reasoning });
          await logStep(runId, userId, 'tool_call', 'draft_reply', { subject: thread.subject },
            { subject: out.subject, confidence: out.confidence });
          return out;
        });

        const result = await step.run('create-actions', async () => {
          const toEmail = (thread.sender.match(/<(.+)>/) || [null, thread.sender])[1];

          const { action } = await createAction({
            userId, runId, threadId, type: 'reply', toEmail,
            subject: draft.subject, body: draft.body, confidence: draft.confidence,
          });
          let status = action.status;

          // Auto-send path
          if (status === 'sent' && !thread.is_simulated) {
            try {
              await sendReply({ userId, threadId: thread.gmail_thread_id, to: toEmail, subject: draft.subject, body: draft.body });
            } catch (e) {
              status = 'pending_approval';
              await supabaseAdmin.from('actions').update({ status }).eq('id', action.id);
              await logStep(runId, userId, 'error', 'send_reply', {}, { message: e.message });
            }
          }
          await logStep(runId, userId, 'action', 'reply', { action_id: action.id }, { status });
          let anyPending = status === 'pending_approval';

          if (slots.length) {
            const slot = slots[draft.chosen_slot_index] || slots[0];
            const { action: cal } = await createAction({
              userId, runId, threadId, type: 'calendar_event', toEmail,
              subject: `Meeting: ${thread.subject}`, body: null, confidence: draft.confidence,
              metadata: { start: slot.start, end: slot.end },
            });
            let calStatus = cal.status;
            if (calStatus === 'sent') {
              calStatus = 'booked';
              await supabaseAdmin.from('actions').update({ status: calStatus }).eq('id', cal.id);
            }
            await logStep(runId, userId, 'action', 'book_meeting', { action_id: cal.id, slot }, { status: calStatus });
            anyPending = anyPending || calStatus === 'pending_approval';
          }
          return { status, anyPending };
        });

        pending = result.anyPending;
        summary = pending ? 'Draft ready, waiting for your approval.' : `Reply handled (${result.status}).`;
      }

      // 4. Finish
      await step.run('finish', async () => {
        await supabaseAdmin.from('threads').update({ status: 'done' }).eq('id', threadId);
        await supabaseAdmin.from('agent_runs').update({
          status: pending ? 'awaiting_approval' : 'completed',
          summary,
          finished_at: pending ? null : new Date().toISOString(),
        }).eq('id', runId);
      });

      return { ok: true, category: cls.category };
    } catch (e) {
      await supabaseAdmin.from('agent_runs')
        .update({ status: 'failed', summary: e.message, finished_at: new Date().toISOString() }).eq('id', runId);
      await supabaseAdmin.from('threads').update({ status: 'failed' }).eq('id', threadId);
      await logStep(runId, userId, 'error', null, {}, { message: e.message });
      return { ok: false, error: e.message };
    }
  }
);
