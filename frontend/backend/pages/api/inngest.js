import { serve } from 'inngest/next';
import { inngest } from '../../lib/inngest';
import { processEmail } from '../../inngest/agent';

// Inngest calls this route to run the agent.
export default serve({ client: inngest, functions: [processEmail] });
