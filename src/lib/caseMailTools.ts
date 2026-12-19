export const templates = [
  ['Application received', 'Thank you for your application to UniPathway Education. Our admissions team will review your information and contact you about the next steps.'],
  ['Document follow-up', 'We need further information to continue reviewing your application. Please contact the admissions team for the outstanding items and secure submission instructions.'],
  ['Trial lesson availability', 'Please confirm your preferred course, suitable days and whether you prefer Jhelum or online teaching. We will check availability before confirming a trial.'],
  ['Tutor application received', 'Thank you for your interest in teaching with UniPathway Education. Our recruitment team will review your application and contact you if we need more information.'],
  ['Interview availability', 'Please share two suitable times for an interview, including your time zone and whether you prefer to meet online or in Jhelum. We will confirm the arrangements separately.'],
  ['Follow-up', 'I am following up on our previous correspondence. Please let us know if you need any further help.'],
] as const;

export function signedBody(body:string, sender:string|null) {
  if (!sender || !body.trim()) return body;
  const team = sender==='jobs@unipathway.pk'?'Recruitment team':'Administration';
  const signature = ['Kind regards,',team,'UniPathway Education',sender+' | https://unipathway.pk'].join('\n');
  if(body.trimEnd().endsWith(signature)) return body;
  const split=body.indexOf('\n\nForwarded message from ');
  return split<0 ? body.trimEnd()+'\n\n'+signature : body.slice(0,split).trimEnd()+'\n\n'+signature+body.slice(split);
}

export async function documentPayload(file:File) {
  const name=file.name.replace(/\.[^.]+$/,ext=>ext.toLowerCase());
  if(!/^[a-zA-Z0-9 _-]{1,90}\.(pdf|png|jpg|jpeg)$/.test(name)||file.size>1048576||file.size<5)
    throw Error('Use a PDF, PNG or JPEG up to 1 MB. Use letters, numbers, spaces, hyphens or underscores in the filename.');
  const bytes=new Uint8Array(await file.arrayBuffer());
  const prefix=name.endsWith('.pdf')?[37,80,68,70,45]:name.endsWith('.png')?[137,80,78,71,13,10,26,10]:[255,216,255];
  if(!prefix.every((b,i)=>bytes[i]===b)) throw Error('The file does not match its extension.');
  let raw='';
  for(let i=0;i<bytes.length;i+=8192) raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return {name,data:btoa(raw)};
}
