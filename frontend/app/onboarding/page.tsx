'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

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
      // Get the current Supabase session
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      
      if (sessionError || !session) {
        throw new Error('Not authenticated. Please sign in again.');
      }

      const userId = session.user.id;

      // Save preferences to Supabase
      const { error } = await supabase
        .from('user_profiles')
        .upsert({
          id: userId,
          working_hours_start: formData.workingHoursStart,
          working_hours_end: formData.workingHoursEnd,
          timezone: formData.timezone,
          tone: formData.tone,
          autonomy_level: formData.autonomyLevel,
          onboarding_completed: true,
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;

      // Update localStorage with Supabase user ID
      localStorage.setItem('userId', userId);
      localStorage.setItem('userEmail', session.user.email || '');

      // Redirect to dashboard
      router.push('/dashboard');
    } catch (err: unknown) {
      console.error('Onboarding error:', err);
      alert(err instanceof Error ? err.message : 'Failed to save preferences');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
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
            <p className="text-sm text-gray-600 mb-4">
              When should your agent be active?
            </p>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Start Time
                </label>
                <input
                  type="time"
                  value={formData.workingHoursStart}
                  onChange={(e) => setFormData({ ...formData, workingHoursStart: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  End Time
                </label>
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
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Timezone
              </label>
              <select
                value={formData.timezone}
                onChange={(e) => setFormData({ ...formData, timezone: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white"
                required
              >
                <optgroup label="US & Canada">
                  <option value="America/New_York">Eastern Time - New York (UTC-5/-4)</option>
                  <option value="America/Chicago">Central Time - Chicago (UTC-6/-5)</option>
                  <option value="America/Denver">Mountain Time - Denver (UTC-7/-6)</option>
                  <option value="America/Los_Angeles">Pacific Time - Los Angeles (UTC-8/-7)</option>
                  <option value="America/Anchorage">Alaska Time - Anchorage (UTC-9/-8)</option>
                  <option value="Pacific/Honolulu">Hawaii Time - Honolulu (UTC-10)</option>
                </optgroup>
                <optgroup label="Europe">
                  <option value="Europe/London">London (UTC+0/+1)</option>
                  <option value="Europe/Paris">Paris (UTC+1/+2)</option>
                  <option value="Europe/Berlin">Berlin (UTC+1/+2)</option>
                  <option value="Europe/Rome">Rome (UTC+1/+2)</option>
                  <option value="Europe/Madrid">Madrid (UTC+1/+2)</option>
                  <option value="Europe/Amsterdam">Amsterdam (UTC+1/+2)</option>
                  <option value="Europe/Brussels">Brussels (UTC+1/+2)</option>
                  <option value="Europe/Vienna">Vienna (UTC+1/+2)</option>
                  <option value="Europe/Stockholm">Stockholm (UTC+1/+2)</option>
                  <option value="Europe/Oslo">Oslo (UTC+1/+2)</option>
                  <option value="Europe/Copenhagen">Copenhagen (UTC+1/+2)</option>
                  <option value="Europe/Helsinki">Helsinki (UTC+2/+3)</option>
                  <option value="Europe/Athens">Athens (UTC+2/+3)</option>
                  <option value="Europe/Istanbul">Istanbul (UTC+3)</option>
                  <option value="Europe/Moscow">Moscow (UTC+3)</option>
                  <option value="Europe/Zurich">Zurich (UTC+1/+2)</option>
                  <option value="Europe/Dublin">Dublin (UTC+0/+1)</option>
                  <option value="Europe/Lisbon">Lisbon (UTC+0/+1)</option>
                </optgroup>
                <optgroup label="Asia">
                  <option value="Asia/Dubai">Dubai (UTC+4)</option>
                  <option value="Asia/Kolkata">India - Kolkata (UTC+5:30)</option>
                  <option value="Asia/Shanghai">China - Shanghai (UTC+8)</option>
                  <option value="Asia/Hong_Kong">Hong Kong (UTC+8)</option>
                  <option value="Asia/Tokyo">Tokyo (UTC+9)</option>
                  <option value="Asia/Seoul">Seoul (UTC+9)</option>
                  <option value="Asia/Singapore">Singapore (UTC+8)</option>
                  <option value="Asia/Bangkok">Bangkok (UTC+7)</option>
                  <option value="Asia/Jakarta">Jakarta (UTC+7)</option>
                  <option value="Asia/Manila">Manila (UTC+8)</option>
                  <option value="Asia/Taipei">Taipei (UTC+8)</option>
                  <option value="Asia/Karachi">Karachi (UTC+5)</option>
                  <option value="Asia/Dhaka">Dhaka (UTC+6)</option>
                  <option value="Asia/Riyadh">Riyadh (UTC+3)</option>
                  <option value="Asia/Tel_Aviv">Tel Aviv (UTC+2/+3)</option>
                </optgroup>
                <optgroup label="Australia & Pacific">
                  <option value="Australia/Sydney">Sydney (UTC+10/+11)</option>
                  <option value="Australia/Melbourne">Melbourne (UTC+10/+11)</option>
                  <option value="Australia/Brisbane">Brisbane (UTC+10)</option>
                  <option value="Australia/Perth">Perth (UTC+8)</option>
                  <option value="Australia/Adelaide">Adelaide (UTC+9:30/+10:30)</option>
                  <option value="Pacific/Auckland">Auckland (UTC+12/+13)</option>
                  <option value="Pacific/Fiji">Fiji (UTC+12/+13)</option>
                </optgroup>
                <optgroup label="South America">
                  <option value="America/Sao_Paulo">São Paulo (UTC-3/-2)</option>
                  <option value="America/Buenos_Aires">Buenos Aires (UTC-3)</option>
                  <option value="America/Santiago">Santiago (UTC-4/-3)</option>
                  <option value="America/Bogota">Bogotá (UTC-5)</option>
                  <option value="America/Lima">Lima (UTC-5)</option>
                  <option value="America/Mexico_City">Mexico City (UTC-6/-5)</option>
                </optgroup>
                <optgroup label="Africa">
                  <option value="Africa/Cairo">Cairo (UTC+2)</option>
                  <option value="Africa/Johannesburg">Johannesburg (UTC+2)</option>
                  <option value="Africa/Lagos">Lagos (UTC+1)</option>
                  <option value="Africa/Nairobi">Nairobi (UTC+3)</option>
                  <option value="Africa/Casablanca">Casablanca (UTC+0/+1)</option>
                </optgroup>
                <optgroup label="Middle East">
                  <option value="Asia/Jerusalem">Jerusalem (UTC+2/+3)</option>
                  <option value="Asia/Beirut">Beirut (UTC+2/+3)</option>
                  <option value="Asia/Baghdad">Baghdad (UTC+3)</option>
                </optgroup>
              </select>
            </div>
          </div>

          {/* Tone */}
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4">Communication Tone</h2>
            <p className="text-sm text-gray-600 mb-4">
              How should your agent write emails?
            </p>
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
            <p className="text-sm text-gray-600 mb-4">
              How much control do you want?
            </p>
            <div className="space-y-3">
              {[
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
              ].map((option) => (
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
