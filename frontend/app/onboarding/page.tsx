'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { LogOut } from 'lucide-react';

const TIMEZONES: { group: string; zones: [string, string][] }[] = [
  {
    group: 'Africa',
    zones: [
      ['Africa/Lagos', 'Lagos (UTC+1)'],
      ['Africa/Cairo', 'Cairo (UTC+2)'],
      ['Africa/Johannesburg', 'Johannesburg (UTC+2)'],
      ['Africa/Nairobi', 'Nairobi (UTC+3)'],
      ['Africa/Casablanca', 'Casablanca (UTC+0/+1)'],
    ],
  },
  {
    group: 'US & Canada',
    zones: [
      ['America/New_York', 'Eastern Time - New York (UTC-5/-4)'],
      ['America/Chicago', 'Central Time - Chicago (UTC-6/-5)'],
      ['America/Denver', 'Mountain Time - Denver (UTC-7/-6)'],
      ['America/Los_Angeles', 'Pacific Time - Los Angeles (UTC-8/-7)'],
      ['America/Anchorage', 'Alaska Time - Anchorage (UTC-9/-8)'],
      ['Pacific/Honolulu', 'Hawaii Time - Honolulu (UTC-10)'],
    ],
  },
  {
    group: 'Europe',
    zones: [
      ['Europe/London', 'London (UTC+0/+1)'],
      ['Europe/Dublin', 'Dublin (UTC+0/+1)'],
      ['Europe/Lisbon', 'Lisbon (UTC+0/+1)'],
      ['Europe/Paris', 'Paris (UTC+1/+2)'],
      ['Europe/Berlin', 'Berlin (UTC+1/+2)'],
      ['Europe/Rome', 'Rome (UTC+1/+2)'],
      ['Europe/Madrid', 'Madrid (UTC+1/+2)'],
      ['Europe/Amsterdam', 'Amsterdam (UTC+1/+2)'],
      ['Europe/Brussels', 'Brussels (UTC+1/+2)'],
      ['Europe/Vienna', 'Vienna (UTC+1/+2)'],
      ['Europe/Zurich', 'Zurich (UTC+1/+2)'],
      ['Europe/Stockholm', 'Stockholm (UTC+1/+2)'],
      ['Europe/Oslo', 'Oslo (UTC+1/+2)'],
      ['Europe/Copenhagen', 'Copenhagen (UTC+1/+2)'],
      ['Europe/Helsinki', 'Helsinki (UTC+2/+3)'],
      ['Europe/Athens', 'Athens (UTC+2/+3)'],
      ['Europe/Istanbul', 'Istanbul (UTC+3)'],
      ['Europe/Moscow', 'Moscow (UTC+3)'],
    ],
  },
  {
    group: 'Asia & Middle East',
    zones: [
      ['Asia/Jerusalem', 'Jerusalem (UTC+2/+3)'],
      ['Asia/Beirut', 'Beirut (UTC+2/+3)'],
      ['Asia/Baghdad', 'Baghdad (UTC+3)'],
      ['Asia/Riyadh', 'Riyadh (UTC+3)'],
      ['Asia/Dubai', 'Dubai (UTC+4)'],
      ['Asia/Karachi', 'Karachi (UTC+5)'],
      ['Asia/Kolkata', 'India - Kolkata (UTC+5:30)'],
      ['Asia/Dhaka', 'Dhaka (UTC+6)'],
      ['Asia/Bangkok', 'Bangkok (UTC+7)'],
      ['Asia/Jakarta', 'Jakarta (UTC+7)'],
      ['Asia/Shanghai', 'China - Shanghai (UTC+8)'],
      ['Asia/Hong_Kong', 'Hong Kong (UTC+8)'],
      ['Asia/Singapore', 'Singapore (UTC+8)'],
      ['Asia/Manila', 'Manila (UTC+8)'],
      ['Asia/Taipei', 'Taipei (UTC+8)'],
      ['Asia/Tokyo', 'Tokyo (UTC+9)'],
      ['Asia/Seoul', 'Seoul (UTC+9)'],
    ],
  },
  {
    group: 'Australia & Pacific',
    zones: [
      ['Australia/Perth', 'Perth (UTC+8)'],
      ['Australia/Adelaide', 'Adelaide (UTC+9:30/+10:30)'],
      ['Australia/Brisbane', 'Brisbane (UTC+10)'],
      ['Australia/Sydney', 'Sydney (UTC+10/+11)'],
      ['Australia/Melbourne', 'Melbourne (UTC+10/+11)'],
      ['Pacific/Auckland', 'Auckland (UTC+12/+13)'],
      ['Pacific/Fiji', 'Fiji (UTC+12/+13)'],
    ],
  },
  {
    group: 'South America & Mexico',
    zones: [
      ['America/Sao_Paulo', 'São Paulo (UTC-3/-2)'],
      ['America/Buenos_Aires', 'Buenos Aires (UTC-3)'],
      ['America/Santiago', 'Santiago (UTC-4/-3)'],
      ['America/Bogota', 'Bogotá (UTC-5)'],
      ['America/Lima', 'Lima (UTC-5)'],
      ['America/Mexico_City', 'Mexico City (UTC-6/-5)'],
    ],
  },
];

const AUTONOMY_OPTIONS = [
  {
    value: 'review' as const,
    label: 'Review Everything',
    description: 'Agent drafts replies but waits for your approval before sending',
  },
  {
    value: 'auto' as const,
    label: 'Auto-pilot',
    description: 'Agent sends simple replies automatically, asks for approval on important emails',
  },
  {
    value: 'suggest' as const,
    label: 'Suggestions Only',
    description: 'Agent only suggests actions, never takes them without you',
  },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    workingHoursStart: '09:00',
    workingHoursEnd: '17:00',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    tone: 'professional' as 'professional' | 'casual' | 'friendly',
    autonomyLevel: 'review' as 'review' | 'auto' | 'suggest',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();

      if (sessionError || !session) {
        throw new Error('Not authenticated. Please sign in again.');
      }

      // Save to the "settings" table, which the agent reads.
      // Review Everything and Suggestions Only both mean draft_only.
      const { error } = await supabase
        .from('settings')
        .upsert({
          user_id: session.user.id,
          working_hours: {
            start: formData.workingHoursStart,
            end: formData.workingHoursEnd,
            days: [1, 2, 3, 4, 5],
            timezone: formData.timezone,
          },
          tone: formData.tone,
          autonomy: formData.autonomyLevel === 'auto' ? 'auto_send' : 'draft_only',
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;

      router.push('/dashboard');
    } catch (err: unknown) {
      console.error('Onboarding error:', err);
      const message =
        err instanceof Error
          ? err.message
          : (err as { message?: string })?.message || 'Failed to save preferences';
      alert(message);
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    localStorage.clear();
    router.push('/');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <button
        onClick={handleSignOut}
        className="group fixed top-4 right-4 p-2 bg-white hover:bg-gray-100 rounded-lg shadow-md transition z-10"
        title="Sign Out"
      >
        <LogOut className="w-5 h-5 text-gray-600 group-hover:text-gray-900" />
        <span className="absolute right-0 top-full mt-2 px-2 py-1 bg-gray-800 text-white text-xs rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
          Sign Out
        </span>
      </button>
      <div className="max-w-2xl w-full bg-white rounded-2xl shadow-xl p-6 sm:p-8">
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">
            Let&apos;s set up your agent
          </h1>
          <p className="text-gray-600">
            Tell us how you work so your agent can help you better
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 sm:space-y-8">
          {/* Working Hours */}
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4">Working Hours</h2>
            <p className="text-sm text-gray-600 mb-4">When should your agent be active?</p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Start Time</label>
                <input
                  type="time"
                  value={formData.workingHoursStart}
                  onChange={(e) => setFormData({ ...formData, workingHoursStart: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">End Time</label>
                <input
                  type="time"
                  value={formData.workingHoursEnd}
                  onChange={(e) => setFormData({ ...formData, workingHoursEnd: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  required
                />
              </div>
            </div>
            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">Timezone</label>
              <select
                value={formData.timezone}
                onChange={(e) => setFormData({ ...formData, timezone: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white"
                required
              >
                {TIMEZONES.map((g) => (
                  <optgroup key={g.group} label={g.group}>
                    {g.zones.map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          </div>

          {/* Tone */}
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4">Communication Tone</h2>
            <p className="text-sm text-gray-600 mb-4">How should your agent write emails?</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(['professional', 'friendly', 'casual'] as const).map((tone) => (
                <button
                  key={tone}
                  type="button"
                  onClick={() => setFormData({ ...formData, tone })}
                  className={`p-4 border-2 rounded-lg text-center transition ${
                    formData.tone === tone
                      ? 'border-indigo-600 bg-indigo-50'
                      : 'border-gray-300 hover:border-gray-400'
                  }`}
                >
                  <div className="font-semibold text-gray-900 capitalize">{tone}</div>
                  <div className="text-xs text-gray-600 mt-1 break-words">
                    {tone === 'professional' && 'Formal and business-like'}
                    {tone === 'friendly' && 'Warm and approachable'}
                    {tone === 'casual' && 'Relaxed and conversational'}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Autonomy Level */}
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4">Autonomy Level</h2>
            <p className="text-sm text-gray-600 mb-4">How much control do you want?</p>
            <div className="space-y-3">
              {AUTONOMY_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setFormData({ ...formData, autonomyLevel: option.value })}
                  className={`w-full p-3 sm:p-4 border-2 rounded-lg text-left transition ${
                    formData.autonomyLevel === option.value
                      ? 'border-indigo-600 bg-indigo-50'
                      : 'border-gray-300 hover:border-gray-400'
                  }`}
                >
                  <div className="text-sm sm:text-base font-semibold text-gray-900">{option.label}</div>
                  <div className="text-xs sm:text-sm text-gray-600 mt-1">{option.description}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-4 pt-4">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 px-6 rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Saving...' : 'Complete Setup'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
