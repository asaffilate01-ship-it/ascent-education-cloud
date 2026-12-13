import test from "node:test";
import assert from "node:assert/strict";
import {createHmac} from "node:crypto";
import {createUniPathwayConnectSandbox} from "./unipathway.server.mjs";
const now=Date.parse("2026-12-13T10:00:00Z"),key=Buffer.alloc(32,42).toString("base64url");
const env={MONEYBRIDGE_CONNECT_ENABLED:"true",MONEYBRIDGE_CONNECT_ENVIRONMENT:"SANDBOX",MONEYBRIDGE_CONNECT_ORIGIN:"https://moneybridge.example",MONEYBRIDGE_CONNECT_SANDBOX_KEY:key};
const expected={ok:true,canExecute:false,productionAvailable:false,environment:"synthetic-local",validation:"authenticated-shape-only",requestId:"TEST-00000000-0000-4000-8000-000000000001",productId:"unipathway",amountMinor:12345,replayProtection:"no-state-no-side-effects"};
test("server-only education adapter signs one fixed synthetic GBP-PKR contract",async()=>{
 let requests=0;
 const adapter=createUniPathwayConnectSandbox(env,{clock:()=>now,fetchImpl:async(url,init)=>{
  requests++;assert.equal(url.href,"https://moneybridge.example/api/connect/sandbox/validate");assert.equal(init.method,"POST");assert.equal(init.redirect,"error");assert.equal(init.credentials,"omit");
  assert.deepEqual(JSON.parse(init.body),{schemaVersion:1,environment:"synthetic-local",productId:"unipathway",requestId:expected.requestId,amountMinor:12345,sourceCurrency:"GBP",destinationCountry:"PK"});
  const ts=String(Math.floor(now/1000)),mac=createHmac("sha256",Buffer.from(key,"base64url")).update("moneybridge-connect-sandbox-v1\nPOST\n/api/connect/sandbox/validate\nunipathway\n"+ts+"\n").update(init.body).digest("hex");
  assert.equal(init.headers["x-moneybridge-product"],"unipathway");assert.equal(init.headers["x-moneybridge-timestamp"],ts);assert.equal(init.headers["x-moneybridge-signature"],"v1="+mac);
  return Response.json(expected);
 }});
 assert.deepEqual(await adapter.validateExample(),expected);assert.equal(requests,1);
});
test("default off, wrong environment or absent key reject before network",()=>{
 for(const patch of [{MONEYBRIDGE_CONNECT_ENABLED:"false"},{MONEYBRIDGE_CONNECT_ENVIRONMENT:"PRODUCTION"},{MONEYBRIDGE_CONNECT_SANDBOX_KEY:""},{MONEYBRIDGE_CONNECT_ORIGIN:"http://moneybridge.example"}])assert.throws(()=>createUniPathwayConnectSandbox({...env,...patch},{fetchImpl:()=>assert.fail("network")}));
});
test("wrong product, amount or financial-authority claim cannot pass",async()=>{
 for(const patch of [{canExecute:true},{productionAvailable:true},{productId:"dishbee"},{amountMinor:1},{student:"private"}]){
  const adapter=createUniPathwayConnectSandbox(env,{clock:()=>now,fetchImpl:async()=>Response.json({...expected,...patch})});
  await assert.rejects(()=>adapter.validateExample(),/synthetic validation unavailable/);
 }
});
