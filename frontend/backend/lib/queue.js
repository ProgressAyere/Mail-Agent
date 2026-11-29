// Puts a job on the queue so the agent can process it.
// Works even if Inngest isn't set up yet: the run just stays "queued".
export async function enqueue(payload) {
  try {
    const { inngest } = await import('./inngest');
    await inngest.send({ name: 'email/received', data: payload });
    return true;
  } catch (e) {
    console.warn('Queue not available yet:', e.message);
    return false;
  }
}
