import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Sample emails for simulation
const sampleEmails = {
  meeting_request: {
    sender: 'Amaka Obi <amaka@example.com>',
    subject: 'Can we meet this week about the partnership?',
    body: 'Hi,\n\nI would love to find 30 minutes this week to talk through the partnership proposal. Are you free Thursday afternoon or Friday morning?\n\nThanks,\nAmaka',
  },
  needs_reply: {
    sender: 'Tunde Bello <tunde@example.com>',
    subject: 'Quick question about the invoice',
    body: 'Hello,\n\nCould you confirm whether invoice #4821 has been paid? Our finance team is closing the month and needs an answer today.\n\nBest,\nTunde',
  },
  fyi: {
    sender: 'Team Updates <updates@example.com>',
    subject: 'Office closed on Monday',
    body: 'Hi all,\n\nJust a heads up that the office will be closed on Monday for maintenance. No action needed.\n\nRegards,\nAdmin',
  },
  ignore: {
    sender: 'Deals <promo@example.com>',
    subject: '50% OFF everything. Today only!!!',
    body: 'Huge sale! Click here to claim your discount before it expires. Unsubscribe at the bottom of this email.',
  },
  '': { // Random fallback
    sender: 'John Doe <john@example.com>',
    subject: 'Follow up on our conversation',
    body: 'Hey,\n\nJust following up on our conversation from last week. Did you get a chance to review the proposal?\n\nBest,\nJohn',
  },
} as const;

type EmailType = keyof typeof sampleEmails;

export async function POST(request: NextRequest) {
  try {
    // Get the authorization header
    const authHeader = request.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Create Supabase client with the user's token
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        global: {
          headers: {
            Authorization: authHeader,
          },
        },
      }
    );

    // Verify the user session
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get the email type from request body
    const body = await request.json().catch(() => ({}));
    const requestedType = body.type as EmailType | undefined;
    
    // Select email type
    const keys = Object.keys(sampleEmails) as EmailType[];
    const type = keys.includes(requestedType!) ? requestedType! : keys[Math.floor(Math.random() * keys.length)];
    const email = sampleEmails[type];

    // Create a unique message ID
    const messageId = `sim-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    // Create admin client for server operations
    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false } }
    );

    // Insert thread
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
        received_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (threadErr) {
      console.error('Thread creation error:', threadErr);
      return NextResponse.json({ error: threadErr.message }, { status: 500 });
    }

    // Insert agent run
    const { data: run, error: runErr } = await supabaseAdmin
      .from('agent_runs')
      .insert({ 
        user_id: user.id, 
        thread_id: thread.id, 
        status: 'queued',
        created_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (runErr) {
      console.error('Run creation error:', runErr);
      return NextResponse.json({ error: runErr.message }, { status: 500 });
    }

    // Try to enqueue with Inngest (optional - will fail gracefully if not configured)
    let queued = false;
    try {
      // Dynamic import to avoid errors if inngest isn't configured
      const { inngest } = await import('../../../backend/lib/inngest');
      await inngest.send({ 
        name: 'email/received', 
        data: { runId: run.id, threadId: thread.id, userId: user.id } 
      });
      queued = true;
    } catch (e) {
      console.warn('Inngest not available, run will stay queued:', e);
      // This is okay - the run is created and can be processed later
    }

    return NextResponse.json({ thread, run, queued }, { status: 200 });

  } catch (error) {
    console.error('Simulate API error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to simulate email' },
      { status: 500 }
    );
  }
}
