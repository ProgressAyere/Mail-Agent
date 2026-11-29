import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Get authorization header
    const authHeader = request.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Verify user
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        global: { headers: { Authorization: authHeader } },
      }
    );

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const { body: editedBody, subject: editedSubject } = body;

    // Create admin client
    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false } }
    );

    // Fetch the action
    const { data: action, error: fetchError } = await supabaseAdmin
      .from('actions')
      .select('*, threads(gmail_thread_id, is_simulated)')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (fetchError || !action) {
      return NextResponse.json({ error: 'Action not found' }, { status: 404 });
    }

    if (!['pending_approval', 'draft'].includes(action.status)) {
      return NextResponse.json(
        { error: `Action is already ${action.status}` },
        { status: 409 }
      );
    }

    const finalBody = editedBody ?? action.body;
    const finalSubject = editedSubject ?? action.subject;

    // For simulated emails, we just mark as sent/booked
    // For real emails, you would send via Gmail API here
    const newStatus = action.type === 'calendar_event' ? 'booked' : 'sent';

    // Update the action
    const { data: updated, error: updateError } = await supabaseAdmin
      .from('actions')
      .update({
        status: newStatus,
        body: finalBody,
        subject: finalSubject,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    // Log the approval step
    await logStep(supabaseAdmin, action.run_id, user.id, 'action', 'approve', {
      action_id: id,
      edited: editedBody != null || editedSubject != null,
    }, {
      status: newStatus,
    });

    // Check if run is complete
    await closeRunIfDone(supabaseAdmin, action.run_id);

    return NextResponse.json({ action: updated }, { status: 200 });

  } catch (error) {
    console.error('Approval error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Approval failed' },
      { status: 500 }
    );
  }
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

// Check if all actions in a run are done, if so mark run as completed
async function closeRunIfDone(supabase: any, runId: string) {
  if (!runId) return;

  const { count } = await supabase
    .from('actions')
    .select('id', { count: 'exact', head: true })
    .eq('run_id', runId)
    .eq('status', 'pending_approval');

  if (count === 0) {
    await supabase
      .from('agent_runs')
      .update({
        status: 'completed',
        finished_at: new Date().toISOString(),
      })
      .eq('id', runId);
  }
}
