import { handle } from "./gateway.ts";
Deno.serve((request) => handle(request, (key) => Deno.env.get(key)));
