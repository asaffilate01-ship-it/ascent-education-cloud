import {transport} from './handler.ts';
Deno.serve(request=>transport(request,key=>Deno.env.get(key)));
