// Calls Claude and returns parsed JSON.
// Needs env: ANTHROPIC_API_KEY (optional: ANTHROPIC_MODEL)
export async function askJSON({ system, user }) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-20250514',
      max_tokens: 1000,
      system: system + '\n\nRespond with a single JSON object only. No markdown, no extra text.',
      messages: [{ role: 'user', content: user }],
    }),
  });

  if (!res.ok) throw new Error(`LLM error ${res.status}: ${await res.text()}`);

  const data = await res.json();
  const text = data.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  return JSON.parse(text.replace(/```json|```/g, '').trim());
}

// Classify an email into categories
export async function classifyEmail({ subject, body, sender }) {
  if (!process.env.ANTHROPIC_API_KEY) {
    // Fallback to simple rules if no API key
    if (subject?.toLowerCase().includes('meeting') || body?.toLowerCase().includes('schedule')) {
      return { category: 'meeting_request', confidence: 0.7, reasoning: 'Contains meeting-related keywords' };
    }
    if (subject?.toLowerCase().includes('fyi') || subject?.toLowerCase().includes('update')) {
      return { category: 'fyi', confidence: 0.6, reasoning: 'Looks like an informational email' };
    }
    if (sender?.includes('promo') || sender?.includes('deals') || subject?.includes('sale')) {
      return { category: 'ignore', confidence: 0.8, reasoning: 'Looks like promotional email' };
    }
    return { category: 'needs_reply', confidence: 0.5, reasoning: 'Default classification' };
  }

  return askJSON({
    system: 'You are an email classifier. Return JSON with: category (meeting_request|needs_reply|fyi|ignore), confidence (0-1), reasoning (string)',
    user: `From: ${sender}\nSubject: ${subject}\n\n${body?.slice(0, 500)}`,
  });
}

// Decide what action to take
export async function decideAction({ subject, body, sender, category, settings }) {
  if (!process.env.ANTHROPIC_API_KEY) {
    // Fallback to simple rules if no API key
    if (category === 'ignore') {
      return { action: 'ignore', reasoning: 'Email is spam or low priority', confidence: 0.8 };
    }
    if (category === 'meeting_request') {
      return {
        action: 'schedule',
        reasoning: 'Email requests a meeting',
        confidence: 0.7,
        eventTitle: 'Meeting',
        start: new Date(Date.now() + 86400000 * 2).toISOString(), // 2 days from now
        end: new Date(Date.now() + 86400000 * 2 + 1800000).toISOString(), // +30min
      };
    }
    if (category === 'fyi') {
      return { action: 'ignore', reasoning: 'No action needed, FYI only', confidence: 0.6 };
    }
    // needs_reply
    const tone = settings?.tone || 'professional';
    return {
      action: 'reply',
      reasoning: 'Email needs a response',
      confidence: 0.6,
      draft: `Thank you for your email. I'll review this and get back to you soon.\n\nBest regards`,
    };
  }

  const tone = settings?.tone || 'professional';
  return askJSON({
    system: `You are an email assistant. User's preferred tone: ${tone}. Return JSON with: action (reply|schedule|ignore), reasoning, confidence (0-1). If reply: include "draft" (string). If schedule: include "eventTitle", "start" (ISO date), "end" (ISO date).`,
    user: `From: ${sender}\nSubject: ${subject}\nCategory: ${category}\n\n${body?.slice(0, 500)}\n\nWhat should I do?`,
  });
}
