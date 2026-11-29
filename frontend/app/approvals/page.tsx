'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';
import { LogOut } from 'lucide-react';

interface Action {
  id: string;
  run_id: string | null;
  type: 'reply' | 'calendar_event';
  status: 'draft' | 'pending_approval' | 'sent' | 'booked' | 'rejected';
  to_email: string | null;
  subject: string | null;
  body: string | null;
  confidence: number | null;
  metadata: { start?: string; end?: string; reject_reason?: string | null } | null;
  created_at: string;
  threads: { subject: string | null; sender: string | null } | null;
}

const isOpen = (a: Action) => a.status === 'pending_approval' || a.status === 'draft';

const typeLabel = (t: string) => (t === 'calendar_event' ? 'Schedule Meeting' : 'Send Reply');

const timeAgo = (d: string) => {
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};

const fmtTime = (iso?: string) => (iso ? new Date(iso).toLocaleString() : '');

async function authHeaders() {
  const { data: { session } } = await supabase.auth.getSession();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${session?.access_token ?? ''}`,
  };
}

export default function ApprovalsPage() {
  const router = useRouter();
  const [actions, setActions] = useState<Action[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editedBody, setEditedBody] = useState('');
  const [processing, setProcessing] = useState<string | null>(null);

  const loadActions = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('actions')
        .select('*, threads(subject, sender)')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setActions((data as Action[]) || []);
    } catch (err) {
      console.error('Error loading approvals:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let mounted = true;

    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session || !mounted) {
        if (!session) router.push('/');
        return;
      }
      
      await loadActions();

      if (!mounted) return;

      channel = supabase.channel('actions-changes');
      
      channel
        .on('postgres_changes', { event: '*', schema: 'public', table: 'actions' }, () => {
          if (mounted) loadActions();
        })
        .subscribe();
    };

    init();

    return () => {
      mounted = false;
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [router]); // Remove loadActions from dependencies

  const handleApprove = async (a: Action) => {
    setProcessing(a.id);
    try {
      const edited = editingId === a.id;
      const res = await fetch(`/api/approvals/${a.id}/approve`, {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify(edited ? { body: editedBody } : {}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to approve');
      setEditingId(null);
      setEditedBody('');
      await loadActions();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to approve');
    } finally {
      setProcessing(null);
    }
  };

  const handleReject = async (id: string) => {
    if (!confirm('Are you sure you want to reject this action?')) return;
    setProcessing(id);
    try {
      const res = await fetch(`/api/approvals/${id}/reject`, {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to reject');
      await loadActions();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to reject');
    } finally {
      setProcessing(null);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    localStorage.clear();
    router.push('/');
  };

  const open = actions.filter(isOpen);
  const history = actions.filter((a) => !isOpen(a));

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Link href="/dashboard" className="p-2 hover:bg-gray-100 rounded-lg transition">
                <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </Link>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Approvals</h1>
                <p className="text-sm text-gray-600">
                  {open.length} waiting for review
                </p>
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

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {open.length > 0 && (
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Waiting for review</h2>
            <div className="space-y-4">
              {open.map((a) => {
                const editing = editingId === a.id;
                const busy = processing === a.id;
                const isReply = a.type === 'reply';
                return (
                  <div key={a.id} className="bg-white rounded-lg border-2 border-indigo-200 shadow-sm">
                    <div className="p-6">
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold text-gray-900">{typeLabel(a.type)}</h3>
                            <span className={`text-xs px-2 py-0.5 rounded font-semibold ${
                              a.status === 'pending_approval'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-gray-100 text-gray-800'
                            }`}>
                              {a.status === 'pending_approval' ? 'Needs approval' : 'Draft'}
                            </span>
                            {a.confidence != null && (
                              <span className="text-xs text-gray-500">
                                Confidence {Math.round(a.confidence * 100)}%
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-gray-600">
                            Re: {a.threads?.subject || a.subject || 'No subject'}
                          </p>
                          <p className="text-xs text-gray-500 mt-1">
                            To {a.to_email || a.threads?.sender} · {timeAgo(a.created_at)}
                          </p>
                        </div>
                        {a.run_id && (
                          <Link href={`/runs/${a.run_id}`} className="text-sm text-indigo-600 hover:text-indigo-700">
                            View trace →
                          </Link>
                        )}
                      </div>

                      <div className="mb-4">
                        {isReply ? (
                          <>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              {editing ? 'Edit draft' : 'Draft reply'}
                            </label>
                            {editing ? (
                              <textarea
                                value={editedBody}
                                onChange={(e) => setEditedBody(e.target.value)}
                                rows={8}
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 font-mono text-sm"
                              />
                            ) : (
                              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                                <p className="text-sm text-gray-900 whitespace-pre-wrap">{a.body}</p>
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                            <p className="text-sm font-medium text-gray-900">{a.subject}</p>
                            <p className="text-sm text-gray-700 mt-1">
                              {fmtTime(a.metadata?.start)} to {fmtTime(a.metadata?.end)}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        {editing ? (
                          <>
                            <button
                              onClick={() => handleApprove(a)}
                              disabled={busy}
                              className="flex-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg transition disabled:opacity-50"
                            >
                              {busy ? 'Sending...' : 'Approve Changes'}
                            </button>
                            <button
                              onClick={() => { setEditingId(null); setEditedBody(''); }}
                              disabled={busy}
                              className="px-4 py-2 border border-gray-300 hover:bg-gray-50 text-gray-700 font-semibold rounded-lg transition"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => handleApprove(a)}
                              disabled={busy}
                              className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-lg transition disabled:opacity-50"
                            >
                              {busy ? 'Working...' : 'Approve'}
                            </button>
                            {isReply && (
                              <button
                                onClick={() => { setEditingId(a.id); setEditedBody(a.body || ''); }}
                                disabled={busy}
                                className="flex-1 px-4 py-2 border border-gray-300 hover:bg-gray-50 text-gray-700 font-semibold rounded-lg transition"
                              >
                                Edit
                              </button>
                            )}
                            <button
                              onClick={() => handleReject(a.id)}
                              disabled={busy}
                              className="px-4 py-2 border border-red-300 hover:bg-red-50 text-red-600 font-semibold rounded-lg transition"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {history.length > 0 && (
          <div>
            <h2 className="text-lg font-semibold text-gray-900 mb-4">History</h2>
            <div className="bg-white rounded-lg border border-gray-200 divide-y divide-gray-200">
              {history.map((a) => {
                const good = a.status === 'sent' || a.status === 'booked';
                return (
                  <div key={a.id} className="p-4 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-gray-900">{typeLabel(a.type)}</span>
                        <span className={`text-xs px-2 py-0.5 rounded ${
                          good ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                        }`}>
                          {a.status}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600">
                        Re: {a.threads?.subject || a.subject || 'No subject'}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-sm text-gray-500">{timeAgo(a.created_at)}</span>
                      {a.run_id && (
                        <Link href={`/runs/${a.run_id}`} className="text-sm text-indigo-600 hover:text-indigo-700">
                          View →
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {actions.length === 0 && (
          <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No approvals yet</h3>
            <p className="text-gray-600 mb-4">Your agent will ask for approval when it needs your input</p>
            <Link
              href="/dashboard"
              className="inline-block px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg transition"
            >
              Go to Dashboard
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
