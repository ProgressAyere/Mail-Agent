export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto bg-white rounded-lg shadow p-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-6">Privacy Policy</h1>
        
        <div className="space-y-6 text-gray-700">
          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">Information We Collect</h2>
            <p>
              Mail Agent accesses your Gmail and Google Calendar data solely to provide automated 
              email management and calendar scheduling services. We collect:
            </p>
            <ul className="list-disc ml-6 mt-2 space-y-1">
              <li>Your email address and profile information</li>
              <li>Gmail messages and metadata</li>
              <li>Calendar events and availability</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">How We Use Your Data</h2>
            <p>Your data is used exclusively to:</p>
            <ul className="list-disc ml-6 mt-2 space-y-1">
              <li>Read and categorize your emails</li>
              <li>Draft responses for your approval</li>
              <li>Schedule meetings based on your calendar availability</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">Data Storage and Security</h2>
            <p>
              Your Google OAuth tokens are encrypted and stored securely. We do not sell, share, 
              or use your data for any purpose other than providing the Mail Agent service.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">Third-Party Services</h2>
            <p>We use the following services:</p>
            <ul className="list-disc ml-6 mt-2 space-y-1">
              <li>Supabase for authentication and database</li>
              <li>Google APIs for Gmail and Calendar access</li>
              <li>OpenAI for AI-powered email responses</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">Your Rights</h2>
            <p>
              You can revoke Mail Agent's access to your Google account at any time through your 
              Google Account settings. You may also request deletion of your data by contacting us.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">Contact</h2>
            <p>
              For privacy concerns or data deletion requests, contact us at: 
              <a href="mailto:ayereprogress2@gmail.com" className="text-indigo-600 hover:underline ml-1">
                ayereprogress2@gmail.com
              </a>
            </p>
          </section>

          <section className="text-sm text-gray-500 pt-6 border-t">
            <p>Last updated: {new Date().toLocaleDateString()}</p>
          </section>
        </div>
      </div>
    </div>
  );
}
