import { serve } from 'inngest/next';
import { Inngest } from 'inngest';

// Create a simple Inngest client
const inngest = new Inngest({ id: 'email-agent' });

// For now, we'll serve without functions
// Once backend is properly set up, import the processEmail function
export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [],
});

// TODO: Import and add processEmail function when backend is ready
// import { processEmail } from '../../../backend/inngest/agent';
// functions: [processEmail]
