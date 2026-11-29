'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';
import { LogOut } from 'lucide-react';

interface Run {
  id: string;
  status: 'queued' | 'running' | 'awaiting_approval' | 'completed' | 'failed';
  summary: string | null;
  created_at: string;
  threads: { subject: string | null; category: string | null } | null;
}

const EMAIL_TYPES = [
  { value: '', label: 'Random email' },
  { value: 'meeting_request', label: 'Meeting request' },
  { value: 'needs_reply', label: 'Needs a reply' },
  { value: 'fyi', label: 'FYI' },
  { value: 'ignore', label: 'Spam / ignore' },
];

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

const timeAgo = (d: string) => {
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};

export default function DashboardPage() {
  const router = useRouter();
  const [runs, setRuns] = useState<Run[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [emailType, setEmailType] = useState('');
  const [userEmail, setUserEmail] = useState('');

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
      localStorage.clear();
      router.push('/');
    } catch (error) {
      console.error('Sign out error:', error);
    }
  };

  const loadData = useCallback(async () => {
    try {
      const { data: runsData, error: runsError } = await supabase
        .from('agent_runs')
        .select('id, status, summary, created_at, threads(subject, category)')
        .order('created_at', { ascending: false })
        .limit(20);
      if (runsError) throw runsError;
      setRuns((runsData as unknown as Run[]) || []);

      const { count, error: countError } = await supabase
        .from('actions')
        .select('id', { count: 'exact', head: true })
        .in('status', ['pending_approval', 'draft']);
      if (countError) throw countError;
      setPendingCount(count || 0);
    } catch (err) {
      console.error('Error loading dashboard data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let mounted = true;

    const initDashboard = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session || !mounted) {
        if (!session) router.push('/');
        return;
      }
      
      setUserEmail(session.user.email || '');
      await loadData();

      if (!mounted) return;

      // Set up realtime subscription
      channel = supabase.channel('dashboard-changes');
      
      channel
        .on('postgres_changes', { event: '*', schema: 'public', table: 'agent_runs' }, () => {
          if (mounted) loadData();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'actions' }, () => {
          if (mounted) loadData();
        })
        .subscribe();
    };

    initDashboard();

    return () => {
      mounted = false;
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [router]); // Only depend on router, not loadData

  const handleSimulateEmail = async () => {
    setSimulating(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.push('/');
        return;
      }

      const response = await fetch('/api/simulate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(emailType ? { type: emailType } : {}),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Simulation failed');

      // Jump straight to the live trace
      router.push(`/runs/${data.run.id}`);
    } catch (err) {
      console.error('Simulation error:', err);
      alert(err instanceof Error ? err.message : 'Failed to simulate email');
    } finally {
      setSimulating(false);
    }
  };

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
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
              <p className="text-sm text-gray-600 truncate">{userEmail}</p>
            </div>
            <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
              <Link
                href="/approvals"
                className="relative inline-flex items-center gap-2 px-3 sm:px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition text-sm sm:text-base"
              >
                <span>Approvals</span>
                {pendingCount > 0 && (
                  <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs font-bold rounded-full h-6 w-6 flex items-center justify-center">
                    {pendingCount}
                  </span>
                )}
              </Link>
              <Link
                href="/onboarding"
                className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition text-sm sm:text-base"
              >
                Settings
              </Link>
              <button
                onClick={handleSignOut}
                className="group relative inline-flex items-center gap-2 px-3 sm:px-4 py-2 border border-red-300 rounded-lg hover:bg-red-50 transition text-sm sm:text-base text-red-600"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4 sm:w-5 sm:h-5" />
                <span className="hidden group-hover:inline absolute right-full mr-2 px-2 py-1 bg-gray-900 text-white text-xs rounded whitespace-nowrap">
                  Sign Out
                </span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8 bg-white rounded-lg border border-gray-200 p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 mb-1">Test Your Agent</h2>
              <p className="text-sm text-gray-600">Simulate an incoming email to see how your agent handles it</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <select
                value={emailType}
                onChange={(e) => setEmailType(e.target.value)}
                className="px-3 py-3 border border-gray-300 rounded-lg bg-white text-sm"
              >
                {EMAIL_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
              <button
                onClick={handleSimulateEmail}
                disabled={simulating}
                className="px-4 sm:px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {simulating ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    Simulating...
                  </>
                ) : (
                  'Simulate Email'
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Recent Activity</h2>
          </div>
          <div className="divide-y divide-gray-200">
            {runs.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-gray-600">No activity yet</p>
                <p className="text-sm text-gray-500 mt-1">Simulate an email to get started</p>
              </div>
            ) : (
              runs.map((run) => (
                <Link
                  key={run.id}
                  href={`/runs/${run.id}`}
                  className="block px-4 sm:px-6 py-4 hover:bg-gray-50 transition"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-0">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
                        <span className={`px-2 py-1 text-xs font-semibold rounded w-fit ${statusColor(run.status)}`}>
                          {run.status.replace('_', ' ')}
                        </span>
                        {run.threads?.category && (
                          <span className="px-2 py-1 text-xs rounded w-fit bg-gray-100 text-gray-700">
                            {run.threads.category.replace('_', ' ')}
                          </span>
                        )}
                        <h3 className="text-sm font-medium text-gray-900 truncate">
                          {run.threads?.subject || 'No subject'}
                        </h3>
                      </div>
                      {run.summary && (
                        <p className="text-sm text-gray-600 mt-1 line-clamp-2">{run.summary}</p>
                      )}
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-4 sm:ml-4">
                      <span className="text-sm text-gray-500 whitespace-nowrap">{timeAgo(run.created_at)}</span>
                      <span className="text-gray-400">›</span>
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
