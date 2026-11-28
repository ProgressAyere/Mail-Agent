export default function TermsPage() {
  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto bg-white rounded-lg shadow p-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-6">Terms of Service</h1>
        
        <div className="space-y-6 text-gray-700">
          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">Acceptance of Terms</h2>
            <p>
              By accessing and using Mail Agent, you accept and agree to be bound by these Terms of Service. 
              If you do not agree to these terms, please do not use the service.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">Service Description</h2>
            <p>
              Mail Agent is an AI-powered email and calendar management assistant that:
            </p>
            <ul className="list-disc ml-6 mt-2 space-y-1">
              <li>Reads and categorizes your Gmail messages</li>
              <li>Drafts email responses for your review and approval</li>
              <li>Schedules meetings based on your calendar availability</li>
              <li>Requires explicit approval before taking any action</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">User Responsibilities</h2>
            <p>You agree to:</p>
            <ul className="list-disc ml-6 mt-2 space-y-1">
              <li>Provide accurate information during registration</li>
              <li>Maintain the security of your account credentials</li>
              <li>Review all AI-generated drafts before approval</li>
              <li>Use the service in compliance with applicable laws</li>
              <li>Not use the service for spam or malicious purposes</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">Service Availability</h2>
            <p>
              Mail Agent is provided "as is" for demonstration and testing purposes. We do not guarantee 
              uninterrupted access or error-free operation. This is a hackathon project and may have limitations.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">Data and Privacy</h2>
            <p>
              Your use of Mail Agent is also governed by our Privacy Policy. We access your Gmail and 
              Calendar data only to provide the service, and you retain full ownership of your data.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">Limitation of Liability</h2>
            <p>
              Mail Agent and its developers are not liable for any damages resulting from the use or 
              inability to use the service, including but not limited to email miscommunication, 
              scheduling conflicts, or data loss.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">Account Termination</h2>
            <p>
              You may terminate your account at any time by revoking access through your Google Account 
              settings. We reserve the right to suspend or terminate accounts that violate these terms.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">Changes to Terms</h2>
            <p>
              We reserve the right to modify these terms at any time. Continued use of the service 
              after changes constitutes acceptance of the modified terms.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-gray-900 mb-3">Contact</h2>
            <p>
              For questions about these terms, contact us at: 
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
