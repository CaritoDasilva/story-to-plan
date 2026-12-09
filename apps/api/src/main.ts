import { composeApp } from './compose';
import { registerShutdown, startServer } from './http/server';

// Process bootstrap only: everything testable lives in compose.ts and http/server.ts.
const { app, queue } = await composeApp(process.env);
registerShutdown(app, process, { queue });
const address = await startServer({ app, port: Number(process.env.PORT ?? 3001) });
console.log(`Story-to-Plan API listening on ${address} (provider: ${process.env.LLM_PROVIDER ?? 'mock'})`);
