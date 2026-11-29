import { createClient } from '@supabase/supabase-js';

// Mock agent that processes emails using simple rules (no AI needed)
export async function processMockEmail(runId: string, threadId: string, userId: string) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );

  try {
    // 1. Update run to running
    await supabase
      .from('agent_runs')
      .update({ status: 'running', started_at: new Date().toISOString() })
      .eq('id', runId);

    await supabase
      .from('threads')
      .update({ status: 'processing' })
      .eq('id', threadId);

    // 2. Fetch thread and settings
    const { data: thread } = await supabase
      .from('threads')
      .select('*')
      .eq('id', threadId)
      .single();

    const { data: settings } = await supabase
      .from('settings')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (!thread) throw new Error('Thread not found');

    // Add step: Fetched thread
    await logStep(supabase, runId, userId, 'tool_call', 'fetch_thread', 
      { thread_id: threadId },
      { subject: thread.subject, sender: thread.sender }
    );

    await sleep(500); // Simulate processing

    // 3. Classify email using simple rules
    const classification = classifyEmail(thread.subject, thread.body, thread.sender);
    
    await logStep(supabase, runId, userId, 'tool_call', 'classify',
      { subject: thread.subject },
      { category: classification.category, confidence: classification.confidence }
    );

    await supabase
      .from('threads')
      .update({ category: classification.category })
      .eq('id', threadId);

    await sleep(500);

    // Add thought step
    await logStep(supabase, runId, userId, 'thought', null, {},
      { text: `Email classified as ${classification.category}. ${classification.reasoning}` }
    );

    await sleep(500);

    // 4. Decide action
    const decision = decideAction(classification.category, thread, settings);

    await logStep(supabase, runId, userId, 'thought', null, {},
      { text: `Decided to ${decision.action}: ${decision.reasoning}` }
    );

    await sleep(500);

    // 5. Execute action
    let summary = '';
    
    if (decision.action === 'ignore') {
      await logStep(supabase, runId, userId, 'action', 'ignore', {}, 
        { reason: decision.reasoning }
      );
      summary = 'Email ignored (spam or low priority)';
    } 
    else if (decision.action === 'reply') {
      // Create reply action
      const { data: action } = await supabase
        .from('actions')
        .insert({
          user_id: userId,
          run_id: runId,
          thread_id: threadId,
          type: 'reply',
          status: 'pending_approval',
          to_email: thread.sender,
          subject: `Re: ${thread.subject}`,
          body: decision.draft,
          confidence: decision.confidence,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .select()
        .single();

      await logStep(supabase, runId, userId, 'action', 'draft_reply',
        { action_id: action?.id },
        { status: 'pending_approval' }
      );

      summary = 'Reply drafted, waiting for approval';
    }
    else if (decision.action === 'schedule') {
      // Create calendar action
      const { data: action } = await supabase
        .from('actions')
        .insert({
          user_id: userId,
          run_id: runId,
          thread_id: threadId,
          type: 'calendar_event',
          status: 'pending_approval',
          to_email: thread.sender,
          subject: decision.eventTitle || 'Meeting',
          body: decision.eventBody || `Meeting with ${thread.sender?.split('<')[0].trim()}`,
          confidence: decision.confidence,
          metadata: { start: decision.start, end: decision.end },
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .select()
        .single();

      await logStep(supabase, runId, userId, 'action', 'book_meeting',
        { action_id: action?.id, slot: decision.start },
        { status: 'pending_approval' }
      );

      summary = 'Meeting drafted, waiting for approval';
    }

    await sleep(500);

    // 6. Finish
    await supabase
      .from('threads')
      .update({ status: 'done' })
      .eq('id', threadId);

    await supabase
      .from('agent_runs')
      .update({
        status: summary.includes('waiting for approval') ? 'awaiting_approval' : 'completed',
        summary,
        finished_at: new Date().toISOString(),
      })
      .eq('id', runId);

    return { success: true };

  } catch (error) {
    console.error('Mock agent error:', error);
    
    await supabase
      .from('agent_runs')
      .update({
        status: 'failed',
        summary: error instanceof Error ? error.message : 'Processing failed',
        finished_at: new Date().toISOString(),
      })
      .eq('id', runId);

    await supabase
      .from('threads')
      .update({ status: 'failed' })
      .eq('id', threadId);

    return { success: false, error };
  }
}

// Simple rule-based email classification
function classifyEmail(subject: string, body: string, sender: string) {
  const subjectLower = subject?.toLowerCase() || '';
  const bodyLower = body?.toLowerCase() || '';
  const senderLower = sender?.toLowerCase() || '';

  // Check for spam/promotional
  if (
    senderLower.includes('promo') ||
    senderLower.includes('deals') ||
    senderLower.includes('noreply') ||
    subjectLower.includes('sale') ||
    subjectLower.includes('discount') ||
    subjectLower.includes('50% off') ||
    bodyLower.includes('unsubscribe')
  ) {
    return {
      category: 'ignore' as const,
      confidence: 0.9,
      reasoning: 'Promotional or spam email detected',
    };
  }

  // Check for meeting requests
  if (
    subjectLower.includes('meet') ||
    subjectLower.includes('schedule') ||
    subjectLower.includes('calendar') ||
    bodyLower.includes('meeting') ||
    bodyLower.includes('schedule') ||
    bodyLower.includes('available') ||
    bodyLower.includes('free')
  ) {
    return {
      category: 'meeting_request' as const,
      confidence: 0.85,
      reasoning: 'Email contains meeting-related keywords',
    };
  }

  // Check for FYI/Updates
  if (
    subjectLower.includes('fyi') ||
    subjectLower.includes('update') ||
    subjectLower.includes('notice') ||
    subjectLower.includes('announcement') ||
    bodyLower.includes('no action needed') ||
    bodyLower.includes('heads up')
  ) {
    return {
      category: 'fyi' as const,
      confidence: 0.75,
      reasoning: 'Informational email, no action required',
    };
  }

  // Default: needs reply
  return {
    category: 'needs_reply' as const,
    confidence: 0.7,
    reasoning: 'Email appears to need a response',
  };
}

// Decide what action to take based on classification
function decideAction(
  category: string,
  thread: any,
  settings: any
) {
  const tone = settings?.tone || 'professional';

  if (category === 'ignore') {
    return {
      action: 'ignore' as const,
      reasoning: 'Email is spam or low priority',
      confidence: 0.9,
    };
  }

  if (category === 'meeting_request') {
    // Suggest a meeting in 2 days at 2pm
    const startTime = new Date();
    startTime.setDate(startTime.getDate() + 2);
    startTime.setHours(14, 0, 0, 0);
    
    const endTime = new Date(startTime);
    endTime.setMinutes(30);

    return {
      action: 'schedule' as const,
      reasoning: 'Email requests a meeting time',
      confidence: 0.8,
      eventTitle: `Meeting: ${thread.subject}`,
      eventBody: `Meeting with ${thread.sender?.split('<')[0].trim()}`,
      start: startTime.toISOString(),
      end: endTime.toISOString(),
    };
  }

  if (category === 'fyi') {
    return {
      action: 'ignore' as const,
      reasoning: 'No action needed, informational only',
      confidence: 0.7,
    };
  }

  // needs_reply
  const draft = generateReplyDraft(thread, tone);
  
  return {
    action: 'reply' as const,
    reasoning: 'Email needs a response',
    confidence: 0.75,
    draft,
  };
}

// Generate a simple reply based on tone
function generateReplyDraft(thread: any, tone: string) {
  const greeting = tone === 'casual' ? 'Hey' : tone === 'friendly' ? 'Hi' : 'Hello';
  const closing = tone === 'casual' ? 'Thanks!' : tone === 'friendly' ? 'Best regards' : 'Kind regards';
  
  const senderName = thread.sender?.split('<')[0].trim() || 'there';

  if (thread.body?.toLowerCase().includes('invoice')) {
    return `${greeting} ${senderName},\n\nThank you for reaching out about the invoice. I'll look into this and get back to you with an update shortly.\n\n${closing}`;
  }

  if (thread.body?.toLowerCase().includes('question')) {
    return `${greeting} ${senderName},\n\nThanks for your question. I'll review this and provide you with a detailed response soon.\n\n${closing}`;
  }

  return `${greeting} ${senderName},\n\nThank you for your email. I've received your message and will get back to you shortly.\n\n${closing}`;
}

// Log a step in the run trace
async function logStep(
  supabase: any,
  runId: string,
  userId: string,
  type: string,
  tool: string | null,
  input: any,
  output: any
) {
  const { data } = await supabase
    .from('run_steps')
    .select('idx')
    .eq('run_id', runId)
    .order('idx', { ascending: false })
    .limit(1);

  const idx = (data?.[0]?.idx ?? -1) + 1;

  await supabase.from('run_steps').insert({
    run_id: runId,
    user_id: userId,
    idx,
    type,
    tool,
    input,
    output,
    created_at: new Date().toISOString(),
  });
}

// Helper to simulate processing delay
function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
