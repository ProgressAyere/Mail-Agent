import { inngest } from '../lib/inngest.js';
import { supabaseAdmin } from '../lib/supabaseAdmin.js';
import { classifyEmail, decideAction } from '../lib/llm.js';
import { createAction, logStep } from '../lib/actions.js';

/**
 * Main email processing workflow
 * Triggered when a new email arrives
 */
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
        return { thread, settings };
      });

      const { thread, settings } = ctx;

      // 2. Classify
      const cls = await step.run('classify', async () => {
        const out = await classifyEmail({
          subject: thread.subject,
          body: thread.body,
          sender: thread.sender,
        });
        const category = out.category || 'needs_reply';
        await logStep(runId, userId, 'tool_call', 'classify', { subject: thread.subject },
          { category, confidence: out.confidence });
        await supabaseAdmin.from('threads').update({ category }).eq('id', threadId);
        return { category, confidence: out.confidence, reasoning: out.reasoning };
      });

      await logStep(runId, userId, 'thought', null, {},
        { text: `Email classified as ${cls.category}. ${cls.reasoning}` });

      // 3. Decide action
      const decision = await step.run('decide-action', async () => {
        const result = await decideAction({
          subject: thread.subject,
          body: thread.body,
          sender: thread.sender,
          category: cls.category,
          settings: settings || {},
        });
        await logStep(runId, userId, 'thought', null, {},
          { text: `Decided to ${result.action}: ${result.reasoning}` });
        return result;
      });

      // 4. Execute action
      const summary = await step.run('execute-action', async () => {
        if (decision.action === 'ignore') {
          await logStep(runId, userId, 'action', 'ignore', {}, { reason: decision.reasoning });
          return 'Email ignored (spam or low priority)';
        }

        if (decision.action === 'reply') {
          const action = await createAction({
            userId, runId, threadId,
            type: 'reply',
            toEmail: thread.sender,
            subject: `Re: ${thread.subject}`,
            body: decision.draft,
            confidence: decision.confidence,
          });
          
          let status = action.status;
          if (status === 'sent') {
            try {
              // If you have Gmail integration, send here
              // await sendGmailReply(...)
              status = 'sent';
            } catch (e) {
              status = 'pending_approval';
              await supabaseAdmin.from('actions').update({ status }).eq('id', action.id);
              await logStep(runId, userId, 'error', 'send_reply', {}, { message: e.message });
            }
          }
          await logStep(runId, userId, 'action', 'draft_reply', { action_id: action.id }, { status });
          return status === 'sent' ? 'Reply sent' : 'Reply drafted, waiting approval';
        }

        if (decision.action === 'schedule') {
          const cal = await createAction({
            userId, runId, threadId,
            type: 'calendar_event',
            toEmail: thread.sender,
            subject: decision.eventTitle || 'Meeting',
            body: decision.eventBody || '',
            confidence: decision.confidence,
            metadata: { start: decision.start, end: decision.end },
          });
          
          let calStatus = cal.status;
          if (calStatus === 'sent') {
            // If you have calendar integration, book here
            // await bookGoogleCalendar(...)
            if (calStatus === 'sent') {
              calStatus = 'booked';
              await supabaseAdmin.from('actions').update({ status: calStatus }).eq('id', cal.id);
            }
          }
          await logStep(runId, userId, 'action', 'book_meeting', { action_id: cal.id, slot: decision.start }, { status: calStatus });
          return calStatus === 'booked' ? 'Meeting booked' : 'Meeting drafted, waiting approval';
        }

        return 'No action taken';
      });

      // 4. Finish
      await step.run('finish', async () => {
        await supabaseAdmin.from('threads').update({ status: 'done' }).eq('id', threadId);
        await supabaseAdmin.from('agent_runs').update({
          status: summary.includes('waiting approval') ? 'awaiting_approval' : 'completed',
          summary,
          finished_at: new Date().toISOString(),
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
