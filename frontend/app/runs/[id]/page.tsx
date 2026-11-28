'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';

interface ThoughtStep {
  id: string;
  step_number: number;
  thought: string;
  tool_calls?: ToolCall[];
  result?: string;
  created_at: string;
}

interface ToolCall {
  name: string;
  arguments: Record<string, unknown>;
}

interface Run {
  id: string;
  email_subject: string;
  email_body: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  action_taken?: string;
  created_at: string;
  completed_at?: string;
}

export default function RunDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [run, setRun] = useState<Run | null>(null);
  const [steps, setSteps] = useState<ThoughtStep[]>([]);
  const [loading, setLoading] = useState(true);

  const loadRunData = useCallback(async () => {
    try {
      const { data: runData, error: runError } = await supabase
        .from('runs')
        .select('*')
        .eq('id', params.id)
        .single();

      if (runError) throw runError;
      setRun(runData);

      const { data: stepsData, error: stepsError } = await supabase
        .from('thought_steps')
        .select('*')
        .eq('run_id', params.id)
        .order('step_number', { ascending: true });

      if (stepsError) throw stepsError;
      setSteps(stepsData || []);

    } catch (err) {
      console.error('Error loading run data:', err);
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    const userId = localStorage.getItem('userId');
    if (!userId) {
      router.push('/');
      return;
    }

    loadRunData();

    // Set up real-time subscription for thought steps
    const stepsSubscription = supabase
      .channel('steps_changes')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'thought_steps', filter: `run_id=eq.${params.id}` }, 
        () => {
          loadRunData();
        }
      )
      .subscribe();

    return () => {
      stepsSubscription.unsubscribe();
    };
  }, [params.id, router, loadRunData]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'processing':
        return 'bg-blue-100 text-blue-800 animate-pulse';
      case 'failed':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDuration = (start: string, end?: string) => {
    const startDate = new Date(start);
    const endDate = end ? new Date(end) : new Date();
    const seconds = Math.floor((endDate.getTime() - startDate.getTime()) / 1000);
    
    if (seconds < 1) return '< 1s';
    if (seconds < 60) return `${seconds}s`;
    return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  };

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

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center gap-4">
            <Link
              href="/dashboard"
              className="p-2 hover:bg-gray-100 rounded-lg transition"
            >
              <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </Link>
            <div className="flex-1">
              <h1 className="text-2xl font-bold text-gray-900">{run.email_subject}</h1>
              <div className="flex items-center gap-3 mt-1">
                <span className={`px-2 py-1 text-xs font-semibold rounded ${getStatusColor(run.status)}`}>
                  {run.status}
                </span>
                <span className="text-sm text-gray-500">
                  Duration: {formatDuration(run.created_at, run.completed_at)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Email Content */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg border border-gray-200 p-6 sticky top-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Email Content</h2>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-700">Subject</label>
                  <p className="text-sm text-gray-900 mt-1">{run.email_subject}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700">Body</label>
                  <p className="text-sm text-gray-900 mt-1 whitespace-pre-wrap">{run.email_body}</p>
                </div>
                {run.action_taken && (
                  <div className="pt-4 border-t border-gray-200">
                    <label className="text-sm font-medium text-gray-700">Action Taken</label>
                    <p className="text-sm text-gray-900 mt-1">{run.action_taken}</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Thought Steps & Tool Calls */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg border border-gray-200">
              <div className="px-6 py-4 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900">Agent Trace</h2>
                <p className="text-sm text-gray-600 mt-1">Step-by-step reasoning and actions</p>
              </div>

              <div className="p-6">
                {steps.length === 0 ? (
                  <div className="text-center py-12">
                    {run.status === 'processing' ? (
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
                        {/* Connector Line */}
                        {index < steps.length - 1 && (
                          <div className="absolute left-4 top-10 bottom-0 w-0.5 bg-gray-200"></div>
                        )}

                        {/* Step Card */}
                        <div className="relative flex gap-4">
                          {/* Step Number */}
                          <div className="flex-shrink-0 w-8 h-8 bg-indigo-600 text-white rounded-full flex items-center justify-center font-semibold text-sm z-10">
                            {step.step_number}
                          </div>

                          {/* Step Content */}
                          <div className="flex-1 pb-6">
                            {/* Thought */}
                            <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4 mb-3">
                              <div className="flex items-start gap-2">
                                <svg className="w-5 h-5 text-indigo-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                                </svg>
                                <div className="flex-1">
                                  <div className="text-xs font-semibold text-indigo-700 uppercase mb-1">Thought</div>
                                  <p className="text-sm text-gray-900">{step.thought}</p>
                                </div>
                              </div>
                            </div>

                            {/* Tool Calls */}
                            {step.tool_calls && step.tool_calls.length > 0 && (
                              <div className="space-y-2 mb-3">
                                {step.tool_calls.map((tool: ToolCall, toolIndex: number) => (
                                  <div key={toolIndex} className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                                    <div className="flex items-start gap-2">
                                      <svg className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                                      </svg>
                                      <div className="flex-1">
                                        <div className="text-xs font-semibold text-blue-700 uppercase mb-1">
                                          Tool Call: {tool.name}
                                        </div>
                                        <pre className="text-xs text-gray-900 bg-white rounded p-2 overflow-x-auto">
                                          {JSON.stringify(tool.arguments, null, 2)}
                                        </pre>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Result */}
                            {step.result && (
                              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                                <div className="flex items-start gap-2">
                                  <svg className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                  </svg>
                                  <div className="flex-1">
                                    <div className="text-xs font-semibold text-green-700 uppercase mb-1">Result</div>
                                    <p className="text-sm text-gray-900">{step.result}</p>
                                  </div>
                                </div>
                              </div>
                            )}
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
