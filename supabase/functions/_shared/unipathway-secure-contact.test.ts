import {validateSecureContact} from './unipathway-secure-contact.ts';

const valid={
 tenant_slug:'unipathway',privacy_acknowledged:true,
 name:'Example Learner',email:'STUDENT@EXAMPLE.INVALID',phone:'+923001234567',
 subject:'Course Enquiry',message:'Please tell me about available Level 4 study.',
 captcha_token:'synthetic-turnstile-token-not-live',
};
Deno.test('secure contact parser accepts a restricted UniPathway enquiry only',()=>{
 const parsed=validateSecureContact(valid);
 if(!parsed||parsed.email!=='student@example.invalid'||parsed.subject!=='Course Enquiry'){
  throw new Error('Valid synthetic contact data was not normalised');
 }
});
Deno.test('blank optional topic normalises to General Enquiry',()=>{
 if(validateSecureContact({...valid,subject:''})?.subject!=='General Enquiry')throw Error('Optional subject rejected');
});
Deno.test('invalid, cross-tenant, consentless, malformed and forged requests fail closed',()=>{
 const bad=[
  null,[],{}, {...valid,tenant_slug:'other-centre'},
  {...valid,privacy_acknowledged:false},
  {...valid,privacy_acknowledged:'true'},
  {...valid,captcha_token:'fake'},
  {...valid,name:'A'},
  {...valid,email:'not-an-email'},
  {...valid,subject:'Custom subject with invalid content'},
  {...valid,message:'hi'},
  {...valid,phone:'+1'},
  {...valid,phone:12345},
  {...valid,message:'x'.repeat(5100)},
 ];
 for(const value of bad)if(validateSecureContact(value)!==null)throw new Error('Invalid contact request was accepted');
});

Deno.test('secure recruitment subject is allowlisted',()=>{if(validateSecureContact({...valid,subject:'Recruitment Enquiry'})?.subject!=='Recruitment Enquiry')throw Error('Recruitment topic rejected');});

Deno.test('structured profiles are confined to recruitment and invalid data cannot silently fall back',()=>{const profile={"role":"tutor","subject":"technology","location":"Jhelum","mode":"both","qualifications":"BSc Computing","experience_years":3,"availability":"Monday to Friday, evenings","maximum_level":"level5"};if(validateSecureContact({...valid,subject:'Recruitment Enquiry',candidate_profile:profile})?.candidateProfile?.role!=='tutor')throw Error('Profile lost');for(const input of [{...valid,candidate_profile:profile},{...valid,subject:'Recruitment Enquiry',candidate_profile:{...profile,role:'superadmin'}},{...valid,subject:'Recruitment Enquiry',candidate_profile:null}])if(validateSecureContact(input)!==null)throw Error('Invalid profile accepted');});
