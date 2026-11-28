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
      const userId = localStorage.getItem('userId');
      if (!userId) {
        throw new Error('User not authenticated');
      }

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
                  <option value="America/New_York">Eastern Time (ET)</option>
                  <option value="America/Chicago">Central Time (CT)</option>
                  <option value="America/Denver">Mountain Time (MT)</option>
                  <option value="America/Los_Angeles">Pacific Time (PT)</option>
                  <option value="America/Anchorage">Alaska Time (AKT)</option>
                  <option value="Pacific/Honolulu">Hawaii Time (HST)</option>
                </optgroup>
                <optgroup label="Europe">
                  <option value="Europe/London">London (GMT/BST)</option>
                  <option value="Europe/Paris">Paris (CET/CEST)</option>
                  <option value="Europe/Berlin">Berlin (CET/CEST)</option>
                  <option value="Europe/Rome">Rome (CET/CEST)</option>
                  <option value="Europe/Madrid">Madrid (CET/CEST)</option>
                  <option value="Europe/Amsterdam">Amsterdam (CET/CEST)</option>
                  <option value="Europe/Brussels">Brussels (CET/CEST)</option>
                  <option value="Europe/Vienna">Vienna (CET/CEST)</option>
                  <option value="Europe/Stockholm">Stockholm (CET/CEST)</option>
                  <option value="Europe/Oslo">Oslo (CET/CEST)</option>
                  <option value="Europe/Copenhagen">Copenhagen (CET/CEST)</option>
                  <option value="Europe/Helsinki">Helsinki (EET/EEST)</option>
                  <option value="Europe/Athens">Athens (EET/EEST)</option>
                  <option value="Europe/Istanbul">Istanbul (TRT)</option>
                  <option value="Europe/Moscow">Moscow (MSK)</option>
                  <option value="Europe/Zurich">Zurich (CET/CEST)</option>
                  <option value="Europe/Dublin">Dublin (GMT/IST)</option>
                  <option value="Europe/Lisbon">Lisbon (WET/WEST)</option>
                </optgroup>
                <optgroup label="Asia">
                  <option value="Asia/Dubai">Dubai (GST)</option>
                  <option value="Asia/Kolkata">India (IST)</option>
                  <option value="Asia/Shanghai">China (CST)</option>
                  <option value="Asia/Hong_Kong">Hong Kong (HKT)</option>
                  <option value="Asia/Tokyo">Tokyo (JST)</option>
                  <option value="Asia/Seoul">Seoul (KST)</option>
                  <option value="Asia/Singapore">Singapore (SGT)</option>
                  <option value="Asia/Bangkok">Bangkok (ICT)</option>
                  <option value="Asia/Jakarta">Jakarta (WIB)</option>
                  <option value="Asia/Manila">Manila (PHT)</option>
                  <option value="Asia/Taipei">Taipei (CST)</option>
                  <option value="Asia/Karachi">Karachi (PKT)</option>
                  <option value="Asia/Dhaka">Dhaka (BST)</option>
                  <option value="Asia/Riyadh">Riyadh (AST)</option>
                  <option value="Asia/Tel_Aviv">Tel Aviv (IST)</option>
                </optgroup>
                <optgroup label="Australia & Pacific">
                  <option value="Australia/Sydney">Sydney (AEDT/AEST)</option>
                  <option value="Australia/Melbourne">Melbourne (AEDT/AEST)</option>
                  <option value="Australia/Brisbane">Brisbane (AEST)</option>
                  <option value="Australia/Perth">Perth (AWST)</option>
                  <option value="Australia/Adelaide">Adelaide (ACDT/ACST)</option>
                  <option value="Pacific/Auckland">Auckland (NZDT/NZST)</option>
                  <option value="Pacific/Fiji">Fiji (FJT)</option>
                </optgroup>
                <optgroup label="South America">
                  <option value="America/Sao_Paulo">São Paulo (BRT)</option>
                  <option value="America/Buenos_Aires">Buenos Aires (ART)</option>
                  <option value="America/Santiago">Santiago (CLT/CLST)</option>
                  <option value="America/Bogota">Bogotá (COT)</option>
                  <option value="America/Lima">Lima (PET)</option>
                  <option value="America/Mexico_City">Mexico City (CST)</option>
                </optgroup>
                <optgroup label="Africa">
                  <option value="Africa/Cairo">Cairo (EET)</option>
                  <option value="Africa/Johannesburg">Johannesburg (SAST)</option>
                  <option value="Africa/Lagos">Lagos (WAT)</option>
                  <option value="Africa/Nairobi">Nairobi (EAT)</option>
                  <option value="Africa/Casablanca">Casablanca (WET)</option>
                </optgroup>
                <optgroup label="Middle East">
                  <option value="Asia/Jerusalem">Jerusalem (IST)</option>
                  <option value="Asia/Beirut">Beirut (EET)</option>
                  <option value="Asia/Baghdad">Baghdad (AST)</option>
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
