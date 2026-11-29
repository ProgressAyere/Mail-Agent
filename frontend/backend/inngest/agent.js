import { inngest } from '../lib/inngest.js';
import { supabaseAdmin } from '../lib/supabaseAdmin.js';
import { analyzeMail } from '../lib/llm.js';
import { sendReply, scheduleMeeting } from '../lib/actions.js';

/**
 * Main email processing workflow
 * Triggered when a new email arrives
 */
export const processEmail = inngest.createFunction(
  { id: 'process-email' },
  { event: 'email/received' },
  async ({ event, step }) => {
    const { userId, emailId, subject, body, from } = event.data;

    // Step 1: Analyze email with AI
    const analysis = await step.run('analyze-email', async () => {
      return await analyzeMail({
        subject,
        body,
        from,
        userId,
      });
    });

    // Step 2: Get user preferences
    const preferences = await step.run('get-preferences', async () => {
      const { data } = await supabaseAdmin
        .from('user_profiles')
        .select('*')
        .eq('id', userId)
        .single();
      return data;
    });

    // Step 3: Decide action based on analysis
    const { action, reasoning } = analysis;

    // Step 4: Create run record
    const run = await step.run('create-run', async () => {
      const { data } = await supabaseAdmin
        .from('runs')
        .insert({
          user_id: userId,
          email_subject: subject,
          email_body: body,
          status: 'processing',
        })
        .select()
        .single();
      return data;
    });

    // Step 5: Log thought step
    await step.run('log-thought', async () => {
      await supabaseAdmin.from('thought_steps').insert({
        run_id: run.id,
        step_number: 1,
        thought: reasoning,
        tool_calls: [{ name: 'analyze_email', arguments: { subject, from } }],
        result: JSON.stringify(action),
      });
    });

    // Step 6: Handle action based on autonomy level
    if (preferences.autonomy_level === 'review' || action.requiresApproval) {
      // Create approval request
      await step.run('create-approval', async () => {
        await supabaseAdmin.from('approvals').insert({
          run_id: run.id,
          user_id: userId,
          action_type: action.type,
          draft_content: action.draft || '',
          context: { emailId, from, subject },
          status: 'pending',
        });
      });

      return { success: true, status: 'pending_approval', runId: run.id };
    }

    // Step 7: Execute action automatically
    await step.run('execute-action', async () => {
      if (action.type === 'send_reply') {
        await sendReply({
          userId,
          emailId,
          content: action.draft,
        });
      } else if (action.type === 'schedule_meeting') {
        await scheduleMeeting({
          userId,
          emailId,
          details: action.meetingDetails,
        });
      }

      // Update run status
      await supabaseAdmin
        .from('runs')
        .update({
          status: 'completed',
          action_taken: `${action.type}: ${action.summary}`,
          completed_at: new Date().toISOString(),
        })
        .eq('id', run.id);
    });

    return { success: true, status: 'completed', runId: run.id };
  }
);

/**
 * Handle approval decisions
 */
export const handleApproval = inngest.createFunction(
  { id: 'handle-approval' },
  { event: 'approval/decided' },
  async ({ event, step }) => {
    const { approvalId, decision, content } = event.data;

    const approval = await step.run('get-approval', async () => {
      const { data } = await supabaseAdmin
        .from('approvals')
        .select('*, runs(*)')
        .eq('id', approvalId)
        .single();
      return data;
    });

    if (decision === 'approved') {
      await step.run('execute-approved-action', async () => {
        const { action_type, context } = approval;
        const userId = approval.user_id;

        if (action_type === 'send_reply') {
          await sendReply({
            userId,
            emailId: context.emailId,
            content: content || approval.draft_content,
          });
        } else if (action_type === 'schedule_meeting') {
          await scheduleMeeting({
            userId,
            emailId: context.emailId,
            details: JSON.parse(content || approval.draft_content),
          });
        }

        // Update approval and run
        await supabaseAdmin
          .from('approvals')
          .update({ status: 'approved' })
          .eq('id', approvalId);

        await supabaseAdmin
          .from('runs')
          .update({
            status: 'completed',
            action_taken: `${action_type} (approved)`,
            completed_at: new Date().toISOString(),
          })
          .eq('id', approval.run_id);
      });
    } else {
      await step.run('reject-action', async () => {
        await supabaseAdmin
          .from('approvals')
          .update({ status: 'rejected' })
          .eq('id', approvalId);

        await supabaseAdmin
          .from('runs')
          .update({ status: 'failed', action_taken: 'User rejected' })
          .eq('id', approval.run_id);
      });
    }

    return { success: true };
  }
);
