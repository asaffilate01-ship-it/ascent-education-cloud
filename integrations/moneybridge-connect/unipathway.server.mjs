import {createMoneyBridgeSandboxClient} from "./client.mjs";
/** Fixed synthetic operator test only. No student, parent, enrolment, invoice or fee data. */
export function createUniPathwayConnectSandbox(env,options){
 const client=createMoneyBridgeSandboxClient({
  enabled:env?.MONEYBRIDGE_CONNECT_ENABLED==="true",environment:env?.MONEYBRIDGE_CONNECT_ENVIRONMENT,
  origin:env?.MONEYBRIDGE_CONNECT_ORIGIN,productId:"unipathway",key:env?.MONEYBRIDGE_CONNECT_SANDBOX_KEY
 },options);
 return Object.freeze({validateExample:()=>client.validate({requestId:"TEST-00000000-0000-4000-8000-000000000001",amountMinor:12345})});
}
