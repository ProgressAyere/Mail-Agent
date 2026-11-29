import { serve } from 'inngest/next';
import { inngest } from '../../../backend/lib/inngest';
import { processEmail } from '../../../backend/inngest/agent';

// This endpoint serves the Inngest agent functions
// Inngest calls this to execute background jobs
export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [processEmail],
});
