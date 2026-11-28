'use client';

export const dynamic = 'force-dynamic';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';

interface Approval {
  id: string;
  run_id: string;
  action_type: string;
  draft_content: string;
  context: Record<string, unknown>;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  email_subject?: string;
}

export default function ApprovalsPage() {
  const router = useRouter();
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editedContent, setEditedContent] = useState('');
  const [processing, setProcessing] = useState<string | null>(null);

  useEffect(() => {
    const initApprovals = async () => {
      // Get Supabase session
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      
      if (sessionError || !session) {
        router.push('/');
        return;
      }

      const userId = session.user.id;
      
      // Update localStorage
      localStorage.setItem('userId', userId);

      loadApprovals(userId);

      // Set up real-time subscription
      const subscription = supabase
        .channel('approvals_changes')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'approvals' }, () => {
          loadApprovals(userId);
        })
        .subscribe();

      return () => {
        subscription.unsubscribe();
      };
    };

    initApprovals();
  }, [router]);

  const loadApprovals = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('approvals')
        .select(`
          *,
          runs!inner(email_subject)
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Flatten the data structure
      const formattedData = data?.map((item) => ({
        ...item,
        email_subject: item.runs?.email_subject,
      })) || [];

      setApprovals(formattedData);
    } catch (err) {
      console.error('Error loading approvals:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (approval: Approval) => {
    setEditingId(approval.id);
    setEditedContent(approval.draft_content);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditedContent('');
  };

  const handleApprove = async (approval: Approval) => {
    setProcessing(approval.id);
    try {
      const content = editingId === approval.id ? editedContent : approval.draft_content;

      const response = await fetch(`/api/approvals/${approval.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      });

      if (!response.ok) {
        throw new Error('Failed to approve');
      }

      // Reset editing state
      setEditingId(null);
      setEditedContent('');

      // Reload approvals
      const userId = localStorage.getItem('userId');
      if (userId) loadApprovals(userId);

    } catch (err) {
      console.error('Approval error:', err);
      const message = err instanceof Error ? err.message : 'Failed to approve';
      alert(message);
    } finally {
      setProcessing(null);
    }
  };

  const handleReject = async (approvalId: string) => {
    if (!confirm('Are you sure you want to reject this action?')) {
      return;
    }

    setProcessing(approvalId);
    try {
      const response = await fetch(`/api/approvals/${approvalId}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!response.ok) {
        throw new Error('Failed to reject');
      }

      // Reload approvals
      const userId = localStorage.getItem('userId');
      if (userId) loadApprovals(userId);

    } catch (err) {
      console.error('Rejection error:', err);
      const message = err instanceof Error ? err.message : 'Failed to reject';
      alert(message);
    } finally {
      setProcessing(null);
    }
  };

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (seconds < 60) return 'just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    return `${Math.floor(seconds / 86400)}d ago`;
  };

  const getActionTypeLabel = (type: string) => {
    switch (type) {
      case 'send_reply':
        return 'Send Reply';
      case 'schedule_meeting':
        return 'Schedule Meeting';
      case 'forward_email':
        return 'Forward Email';
      default:
        return type;
    }
  };

  const getActionTypeIcon = (type: string) => {
    switch (type) {
      case 'send_reply':
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
          </svg>
        );
      case 'schedule_meeting':
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        );
      default:
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        );
    }
  };

  const pendingApprovals = approvals.filter(a => a.status === 'pending');
  const completedApprovals = approvals.filter(a => a.status !== 'pending');

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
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
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Approvals</h1>
              <p className="text-sm text-gray-600">
                {pendingApprovals.length} pending {pendingApprovals.length === 1 ? 'action' : 'actions'}
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Pending Approvals */}
        {pendingApprovals.length > 0 && (
          <div className="mb-8">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Pending Approval</h2>
            <div className="space-y-4">
              {pendingApprovals.map((approval) => (
                <div key={approval.id} className="bg-white rounded-lg border-2 border-indigo-200 shadow-sm">
                  <div className="p-6">
                    {/* Header */}
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-start gap-3">
                        <div className="p-2 bg-indigo-100 rounded-lg">
                          {getActionTypeIcon(approval.action_type)}
                        </div>
                        <div>
                          <h3 className="font-semibold text-gray-900">{getActionTypeLabel(approval.action_type)}</h3>
                          <p className="text-sm text-gray-600">
                            Re: {approval.email_subject || 'No subject'}
                          </p>
                          <p className="text-xs text-gray-500 mt-1">{formatTimeAgo(approval.created_at)}</p>
                        </div>
                      </div>
                      <Link
                        href={`/runs/${approval.run_id}`}
                        className="text-sm text-indigo-600 hover:text-indigo-700"
                      >
                        View trace →
                      </Link>
                    </div>

                    {/* Content */}
                    <div className="mb-4">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        {editingId === approval.id ? 'Edit draft' : 'Draft content'}
                      </label>
                      {editingId === approval.id ? (
                        <textarea
                          value={editedContent}
                          onChange={(e) => setEditedContent(e.target.value)}
                          rows={8}
                          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 font-mono text-sm"
                        />
                      ) : (
                        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                          <p className="text-sm text-gray-900 whitespace-pre-wrap">{approval.draft_content}</p>
                        </div>
                      )}
                    </div>

                    {/* Context */}
                    {approval.context && Object.keys(approval.context).length > 0 && (
                      <details className="mb-4">
                        <summary className="text-sm font-medium text-gray-700 cursor-pointer hover:text-gray-900">
                          View context
                        </summary>
                        <div className="mt-2 bg-gray-50 border border-gray-200 rounded-lg p-3">
                          <pre className="text-xs text-gray-900 overflow-x-auto">
                            {JSON.stringify(approval.context, null, 2)}
                          </pre>
                        </div>
                      </details>
                    )}

                    {/* Actions */}
                    <div className="flex items-center gap-3">
                      {editingId === approval.id ? (
                        <>
                          <button
                            onClick={() => handleApprove(approval)}
                            disabled={processing === approval.id}
                            className="flex-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {processing === approval.id ? 'Approving...' : 'Approve Changes'}
                          </button>
                          <button
                            onClick={handleCancelEdit}
                            disabled={processing === approval.id}
                            className="px-4 py-2 border border-gray-300 hover:bg-gray-50 text-gray-700 font-semibold rounded-lg transition"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => handleApprove(approval)}
                            disabled={processing === approval.id}
                            className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {processing === approval.id ? 'Approving...' : 'Approve'}
                          </button>
                          <button
                            onClick={() => handleEdit(approval)}
                            disabled={processing === approval.id}
                            className="flex-1 px-4 py-2 border border-gray-300 hover:bg-gray-50 text-gray-700 font-semibold rounded-lg transition"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleReject(approval.id)}
                            disabled={processing === approval.id}
                            className="px-4 py-2 border border-red-300 hover:bg-red-50 text-red-600 font-semibold rounded-lg transition"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Completed Approvals */}
        {completedApprovals.length > 0 && (
          <div>
            <h2 className="text-lg font-semibold text-gray-900 mb-4">History</h2>
            <div className="bg-white rounded-lg border border-gray-200 divide-y divide-gray-200">
              {completedApprovals.map((approval) => (
                <div key={approval.id} className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${
                        approval.status === 'approved' ? 'bg-green-100' : 'bg-red-100'
                      }`}>
                        {approval.status === 'approved' ? (
                          <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                        ) : (
                          <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-gray-900">{getActionTypeLabel(approval.action_type)}</span>
                          <span className={`text-xs px-2 py-0.5 rounded ${
                            approval.status === 'approved' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                          }`}>
                            {approval.status}
                          </span>
                        </div>
                        <p className="text-sm text-gray-600">
                          Re: {approval.email_subject || 'No subject'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-sm text-gray-500">{formatTimeAgo(approval.created_at)}</span>
                      <Link
                        href={`/runs/${approval.run_id}`}
                        className="text-sm text-indigo-600 hover:text-indigo-700"
                      >
                        View →
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty State */}
        {approvals.length === 0 && (
          <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
            <svg className="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No approvals yet</h3>
            <p className="text-gray-600 mb-4">Your agent will request approval when it needs your input</p>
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
