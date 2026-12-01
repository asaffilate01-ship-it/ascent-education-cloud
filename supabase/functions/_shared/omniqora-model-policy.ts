/** Optional server-owned model pins. High-impact assessment purposes require a pin.
 * An accepted receipt is a report from the trusted Omniqora gateway, not independent
 * proof of the underlying provider or a declaration that the model is academically valid.
 */
export const MODEL_PURPOSES=['ai-course-builder','ai-study-assistant','ai-grading-assistant','ai-assessment-agent','academic-integrity-agent','teaching-scheduler-agent','omniqora-assessment-advisory','omniqora-comms-assistant'] as const;
const restricted=new Set(['ai-grading-assistant','ai-assessment-agent','academic-integrity-agent','omniqora-assessment-advisory']);
export type ModelPin={provider:string;model:string;policyVersion:string};
export type ModelReceipt=ModelPin&{requestId:string};
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const token=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/.test(v);
function pin(value:unknown):ModelPin{
 if(!record(value)||Object.keys(value).sort().join(',')!=='model,policyVersion,provider'||!token(value.provider)||!token(value.model)||!token(value.policyVersion))throw Error('Invalid approved model policy');
 return {provider:value.provider,model:value.model,policyVersion:value.policyVersion};
}
export function modelPinFor(raw:string|undefined,purpose:string):ModelPin|null{
 if(!MODEL_PURPOSES.some(p=>p===purpose))throw Error('Unknown AI purpose');
 if(!raw){if(restricted.has(purpose))throw Error('Approved assessment model pin required');return null;}
 if(raw.length>12000)throw Error('Invalid model policy');
 const value:unknown=JSON.parse(raw);
 if(!record(value)||Object.keys(value).some(key=>!MODEL_PURPOSES.some(p=>p===key)))throw Error('Invalid model policy');
 const pins=new Map(Object.entries(value).map(([key,v])=>[key,pin(v)]));
 const selected=pins.get(purpose)||null;
 if(!selected&&restricted.has(purpose))throw Error('Approved assessment model pin required');
 return selected;
}
export function verifyModelReceipt(value:unknown,expected:ModelPin|null,requestId:string):ModelReceipt|null{
 if(!expected)return null; // Legacy gateway replies are deliberately not called verified.
 if(!record(value)||Object.keys(value).sort().join(',')!=='model,policyVersion,provider,requestId'||value.requestId!==requestId||value.provider!==expected.provider||value.model!==expected.model||value.policyVersion!==expected.policyVersion)throw Error('Approved model receipt did not match');
 return {...expected,requestId};
}
export function recordedModelName(value:unknown):string{
 if(!record(value)||!token(value.provider)||!token(value.model)||!token(value.policyVersion))throw Error('Model provenance required');
 return value.provider+':'+value.model+'@'+value.policyVersion;
}
