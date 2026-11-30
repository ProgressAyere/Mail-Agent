'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';
import { LogOut } from 'lucide-react';

type Json = Record<string, unknown> | null;

interface RunStep {
  id: string;
  idx: number;
  type: 'thought' | 'tool_call' | 'tool_result' | 'action' | 'error';
  tool: string | null;
  input: Json;
  output: Json;
  created_at: string;
}

interface Run {
  id: string;
  status: 'queued' | 'running' | 'awaiting_approval' | 'completed' | 'failed';
  summary: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
  threads: {
    subject: string | null;
    sender: string | null;
    body: string | null;
    category: string | null;
  } | null;
}

const statusColor = (status: string) => {
  switch (status) {
    case 'completed':
      return 'bg-green-100 text-green-800';
    case 'running':
      return 'bg-blue-100 text-blue-800 animate-pulse';
    case 'awaiting_approval':
      return 'bg-amber-100 text-amber-800';
    case 'failed':
      return 'bg-red-100 text-red-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
};

const formatDuration = (start: string, end?: string | null) => {
  const seconds = Math.floor(
    ((end ? new Date(end) : new Date()).getTime() - new Date(start).getTime()) / 1000
  );
  if (seconds < 1) return '< 1s';
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
};

function JsonBox({ data }: { data: Json }) {
  if (!data || Object.keys(data).length === 0) return null;
  return (
    <pre className="text-xs text-gray-900 bg-white rounded p-2 overflow-x-auto mt-1 max-w-full break-words whitespace-pre-wrap">
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}

function StepCard({ step }: { step: RunStep }) {
  if (step.type === 'thought') {
    const text = (step.output as { text?: string } | null)?.text;
    return (
      <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-3 sm:p-4">
        <div className="text-xs font-semibold text-indigo-700 uppercase mb-1">Thought</div>
        <p className="text-sm text-gray-900 break-words">{text}</p>
      </div>
    );
  }

  if (step.type === 'error') {
    const message = (step.output as { message?: string } | null)?.message;
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-3 sm:p-4">
        <div className="text-xs font-semibold text-red-700 uppercase mb-1">Error</div>
        <p className="text-sm text-gray-900 break-words">{message}</p>
      </div>
    );
  }

  if (step.type === 'action') {
    return (
      <div className="bg-green-50 border border-green-200 rounded-lg p-3 sm:p-4">
        <div className="text-xs font-semibold text-green-700 uppercase mb-1 break-words">
          Action: {step.tool}
        </div>
        <JsonBox data={step.output} />
      </div>
    );
  }

  // tool_call and tool_result
  return (
    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 sm:p-4">
      <div className="text-xs font-semibold text-blue-700 uppercase mb-1 break-words">
        Tool: {step.tool}
      </div>
      <div className="text-xs text-gray-600">Input</div>
      <JsonBox data={step.input} />
      <div className="text-xs text-gray-600 mt-2">Output</div>
      <JsonBox data={step.output} />
    </div>
  );
}

export default function RunDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [run, setRun] = useState<Run | null>(null);
  const [steps, setSteps] = useState<RunStep[]>([]);
  const [loading, setLoading] = useState(true);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    localStorage.clear();
    router.push('/');
  };

  const loadRunData = useCallback(async () => {
    try {
      const { data: runData, error: runError } = await supabase
        .from('agent_runs')
        .select('*, threads(subject, sender, body, category)')
        .eq('id', id)
        .single();
      if (runError) throw runError;
      setRun(runData as Run);

      const { data: stepsData, error: stepsError } = await supabase
        .from('run_steps')
        .select('*')
        .eq('run_id', id)
        .order('idx', { ascending: true });
      if (stepsError) throw stepsError;
      setSteps((stepsData as RunStep[]) || []);
    } catch (err) {
      console.error('Error loading run data:', err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let mounted = true;

    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session || !mounted) {
        if (!session) router.push('/');
        return;
      }

      await loadRunData();

      if (!mounted) return;

      channel = supabase.channel(`run-${id}`);
      
      channel
        .on('postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'run_steps', filter: `run_id=eq.${id}` },
          () => { if (mounted) loadRunData(); })
        .on('postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'agent_runs', filter: `id=eq.${id}` },
          () => { if (mounted) loadRunData(); })
        .subscribe();
    };

    init();

    return () => {
      mounted = false;
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [id, router]); // Remove loadRunData from dependencies

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!run) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Run not found</h2>
          <Link href="/dashboard" className="text-indigo-600 hover:text-indigo-700">
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const thread = run.threads;
  const inProgress = run.status === 'queued' || run.status === 'running';

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 flex-1">
              <Link href="/dashboard" className="p-2 hover:bg-gray-100 rounded-lg transition">
                <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </Link>
              <div className="flex-1">
                <h1 className="text-2xl font-bold text-gray-900">{thread?.subject || 'Run'}</h1>
                <div className="flex flex-wrap items-center gap-3 mt-1">
                  <span className={`px-2 py-1 text-xs font-semibold rounded ${statusColor(run.status)}`}>
                    {run.status.replace('_', ' ')}
                  </span>
                  {thread?.category && (
                    <span className="px-2 py-1 text-xs font-semibold rounded bg-gray-100 text-gray-800">
                      {thread.category.replace('_', ' ')}
                    </span>
                  )}
                  <span className="text-sm text-gray-500">
                    Duration: {formatDuration(run.started_at || run.created_at, run.finished_at)}
                  </span>
                </div>
              </div>
            </div>
            <button
              onClick={handleSignOut}
              className="group p-2 hover:bg-gray-100 rounded-lg transition relative"
              title="Sign Out"
            >
              <LogOut className="w-5 h-5 text-gray-600 group-hover:text-gray-900" />
              <span className="absolute right-0 top-full mt-2 px-2 py-1 bg-gray-800 text-white text-xs rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                Sign Out
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg border border-gray-200 p-6 lg:sticky lg:top-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Email</h2>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-700">From</label>
                  <p className="text-sm text-gray-900 mt-1">{thread?.sender}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700">Body</label>
                  <p className="text-sm text-gray-900 mt-1 whitespace-pre-wrap">{thread?.body}</p>
                </div>
                {run.summary && (
                  <div className="pt-4 border-t border-gray-200">
                    <label className="text-sm font-medium text-gray-700">Outcome</label>
                    <p className="text-sm text-gray-900 mt-1">{run.summary}</p>
                  </div>
                )}
                {run.status === 'awaiting_approval' && (
                  <Link
                    href="/approvals"
                    className="block text-center bg-indigo-600 text-white text-sm font-semibold rounded-lg py-2 hover:bg-indigo-700"
                  >
                    Review draft
                  </Link>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg border border-gray-200">
              <div className="px-6 py-4 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900">Agent Trace</h2>
                <p className="text-sm text-gray-600 mt-1">Step-by-step reasoning and actions</p>
              </div>

              <div className="p-6">
                {steps.length === 0 ? (
                  <div className="text-center py-12">
                    {inProgress ? (
                      <>
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
                        <p className="text-gray-600">Agent is thinking...</p>
                      </>
                    ) : (
                      <p className="text-gray-600">No steps recorded</p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-6">
                    {steps.map((step, index) => (
                      <div key={step.id} className="relative">
                        {index < steps.length - 1 && (
                          <div className="absolute left-4 top-10 bottom-0 w-0.5 bg-gray-200"></div>
                        )}
                        <div className="relative flex gap-4">
                          <div className="flex-shrink-0 w-8 h-8 bg-indigo-600 text-white rounded-full flex items-center justify-center font-semibold text-sm z-10">
                            {step.idx + 1}
                          </div>
                          <div className="flex-1 pb-2">
                            <StepCard step={step} />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
