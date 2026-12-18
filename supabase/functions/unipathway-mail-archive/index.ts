import { ingest } from './handler.ts';

Deno.serve((request) => ingest(request, (name) => Deno.env.get(name)));
