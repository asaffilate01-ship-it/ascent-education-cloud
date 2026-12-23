import {careersPrefill} from '@/lib/schoolRoutes';
import BilingualAdmissionsGuide from '@/components/enquiry/BilingualAdmissionsGuide';
import {PUBLIC_MESSAGE_ROUTING_ENABLED,verifyPublicMessageReceipt,publicMessageStatus} from '@/lib/publicMessageDelivery';
import PublicFooter from '@/components/PublicFooter';
import SocialIcons, { SOCIAL_LINKS, WhatsappGlyph } from '@/components/SocialIcons';
import { WHATSAPP_DISPLAY } from '@/lib/publicContact';
import PublicHero from '@/components/PublicHero';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { programmeSubject, courseEnquiryPrefill, courseInterestEditUrl } from '@/lib/courseInterest';
import { internationalAdvicePrefill } from '@/lib/internationalAdvice';
import { consultationPrefill } from '@/lib/consultationRequest';
import { campaignPrefill,campaignContact,campaignWhatsApp,acquisitionContext,acquisitionLandingUrl,acquisitionProgrammes } from '@/lib/januaryCampaign';
import {feeEnquiryNote} from '@/lib/januaryFees';
import {introductoryPrefill,introductoryLandingUrl} from '@/lib/introductoryLearning';
import { Button } from '@/components/ui/button';
import { Mail, Clock, Send, Globe } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import TenantNav from '@/components/TenantNav';
import { supabase } from '@/integrations/supabase/client';
import { useTenantBranding } from '@/hooks/useTenantBranding';
import Seo from '@/components/Seo';
import TurnstileChallenge from '@/components/enquiry/TurnstileChallenge';
import RecruitmentFields,{emptyCandidate} from '@/components/enquiry/RecruitmentFields';
import {readCandidateProfile} from '../../../supabase/functions/_shared/recruitment-profile';
import {FamilyForm,type FamilySelection} from '@/components/enquiry/FamilyForm';
export default function TenantContactPage() {
  const {slug}=useParams();
  const [query]=useSearchParams();
  const location=useLocation();
  const interestKey=['careers','school','course','area','mode','level','advice','request','campaign','interest','market','channel','fee_programme','fee_option','intro','intro_course','window'].map(key=>query.get(key)||'').join(':');
  return <ContactWorkspace key={`${slug||'unipathway'}:${interestKey}:${location.key}`} slug={slug}/>;
}
export function ContactWorkspace({slug,family,onBusy}:{slug?:string;family?:FamilySelection;onBusy?:(v:boolean)=>void}) {
  const [query] = useSearchParams();
  const params=family?new URLSearchParams():query;
  const interest=courseEnquiryPrefill(params);
  const campaign=(slug||'unipathway')==='unipathway'?campaignPrefill(params):null;
  const location=useLocation();
  const allowAdvice=(slug||'unipathway')==='unipathway'&&!interest.summary&&!campaign;
  const consultation=allowAdvice?consultationPrefill(params,location.state):null;
  const advice=allowAdvice?(consultation??internationalAdvicePrefill(params)):null;
  const careers=allowAdvice&&!advice?careersPrefill(params):'';
  const recruitment=campaign?.kind==='recruitment';
  const acquisition=campaign?.kind==='study'?acquisitionContext(params):null;
  const intro=acquisition?introductoryPrefill(params,location.state):null;
  const mailRouting=!recruitment&&PUBLIC_MESSAGE_ROUTING_ENABLED&&(slug||'unipathway')==='unipathway';
  const secureContact=(mailRouting||recruitment||import.meta.env.VITE_UNIPATHWAY_SECURE_CONTACT_ENABLED==='true')&&(slug||'unipathway')==='unipathway';
  const [mailAttempt,setMailAttempt]=useState<{id:string;retry:boolean}|null>(null);
  const [privacyAcknowledged,setPrivacyAcknowledged]=useState(false);
  const [captchaToken,setCaptchaToken]=useState('');
  const [challengeRevision,setChallengeRevision]=useState(0);
  const [formData, setFormData] = useState({ name: '', email: '', phone: '', subject: family?'Course interest - '+family.title:careers?'Other':campaign?.subject??advice?.subject??interest.subject, message: family?'':careers?careers:campaign?.kind==='study'&&acquisition ? campaign.message+feeEnquiryNote(params)+(intro?.note||'') : campaign?.message??advice?.message??interest.message });
  const [candidate,setCandidate]=useState(emptyCandidate);
  const [sending, setSending] = useState(false);
  const pending=useRef(false),alive=useRef(true);
  const [feedback,setFeedback]=useState<{kind:'success'|'error';message:string}|null>(null);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  const { brandName, primaryColor } = useTenantBranding();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if(pending.current||mailAttempt?.retry===false)return;
    const submission=family?{...formData,message:String(new FormData(e.currentTarget).get('enquiry')||'')}:formData;
    if(family&&!privacyAcknowledged)return;
    if (!formData.name || !formData.email || !submission.message) {
      toast.error('Please fill in all required fields');
      return;
    }
    const profile=recruitment&&candidate.experience_years.trim()!==''?readCandidateProfile({...candidate,experience_years:Number(candidate.experience_years)}):null;
    if(recruitment&&!profile){toast.error('Please complete all required academic profile fields.');return;}
    if(secureContact&&!privacyAcknowledged){toast.error('Please read the privacy notice before sending.');return;}
    if(secureContact&&!captchaToken){toast.error('Complete security verification before sending.');return;}
    pending.current=true;onBusy?.(true);setSending(true);setFeedback(null);
    try {
      const endpoint=mailRouting?'unipathway-public-message':secureContact?'unipathway-secure-contact':'contact-form';
      const attempt=mailRouting?(mailAttempt??{id:crypto.randomUUID(),retry:true}):null;
      if(attempt)setMailAttempt(attempt);
      const body=secureContact
        ? {...submission,...(mailRouting&&!family&&!campaign&&interest.summary?{subject:programmeSubject(interest.summary,submission.subject)}:{}),...(recruitment?{subject:'Recruitment Enquiry',candidate_profile:profile}:{}),tenant_slug:'unipathway',privacy_acknowledged:true,captcha_token:captchaToken,...(attempt?{request_id:attempt.id,channel:'admissions'}:{})}
        : {...submission,tenant_slug:slug||'unipathway'};
      const {data,error}=await supabase.functions.invoke(endpoint,{body});
      if(!alive.current)return;
      if(attempt&&!mailAttempt&&[400,403,413,429].includes(error?.context?.status)){
        setMailAttempt(null);
        const status=error.context.status;
        setFeedback({kind:'error',message:status===429?'Please wait before sending another enquiry.':status===403?'Please repeat the security check.':'Check your name, email and phone. Please enter at least 10 characters in your message.'});
        return;
      }
      if(error||(secureContact?data?.ok!==true:data?.success!==true)||(recruitment&&(data?.kind!=='recruitment'||data?.profile_version!==1)))throw new Error('Your message could not be confirmed. Please try again.');
      const receipt=attempt?verifyPublicMessageReceipt(data,attempt.id,'admissions'):null;
      if(receipt&&!receipt.complete){setMailAttempt({id:attempt!.id,retry:receipt.retryAvailable});setFeedback({kind:'success',message:publicMessageStatus(receipt,'admissions')});return;}
      if(receipt)setMailAttempt(null);
      const message=receipt?publicMessageStatus(receipt,'admissions')+' Reference: '+attempt!.id:campaign?.kind==='recruitment'?'Message sent. UniPathway will review your recruitment enquiry and reply using your contact details.':'Message sent. Our admissions team will reply using your contact details.';
      setFeedback({kind:'success',message});toast.success(message);
      setFormData({ name: '', email: '', phone: '', subject: '', message: '' });
      if(recruitment)setCandidate(emptyCandidate);
      if(secureContact)setPrivacyAcknowledged(false);
    } catch {
      if(!alive.current)return;
      const message=mailRouting?'Your message could not be confirmed. Keep this reference and retry the original details after another security check, or contact admissions.':recruitment?'Your recruitment enquiry could not be confirmed. Your details are still here. Please retry or contact info@unipathway.pk.':'Your message could not be confirmed. Your details are still here. Please retry or contact admissions by email.';
      setFeedback({kind:'error',message});toast.error(message);
    } finally {
      pending.current=false;onBusy?.(false);
      if(secureContact){setCaptchaToken('');setChallengeRevision(v=>v+1);}
      if(alive.current)setSending(false);
    }
  };

  if(family)return <FamilyForm selection={family} details={formData} change={setFormData} onSubmit={handleSubmit}
    sending={sending} attempt={mailAttempt} feedback={feedback} secure={secureContact} onToken={setCaptchaToken}
    revision={challengeRevision} token={captchaToken} consent={privacyAcknowledged} agree={setPrivacyAcknowledged}/>;
  return (
    <div className="public-site min-h-dvh bg-background">
      <Seo title="Contact UniPathway — Talk to an Admissions Adviser" description="Speak to a UniPathway adviser about UK and Germany study pathways, diplomas, language courses and visa guidance. Ask about online and in-class learning." canonical="/contact" />
      <TenantNav brandName={brandName} primaryColor={primaryColor} activePage="contact" />

      <main id="main-content" tabIndex={-1} className="py-12 sm:py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="mb-10"><PublicHero topic="guidance">
            <p className="text-label text-success">Talk to UniPathway</p>
            <h1 className="mt-3 text-3xl font-bold sm:text-5xl">Let’s find your next step.</h1>
            <p className="mt-4 text-muted-foreground">{recruitment?'Express your interest in teaching or centre-based academic roles. Tell us about your qualifications and experience; do not send identity documents or sensitive information.':'For students based in Pakistan. Ask about subjects, entry requirements, class times or fees, with online learning across Pakistan and in-class learning in Jhelum.'}</p>
            <div className="mt-6 flex flex-wrap gap-3"><a href="#contact-form" className="inline-flex min-h-11 items-center rounded-lg bg-primary px-5 py-3 font-semibold text-primary-foreground">Send an enquiry</a>{(slug||'unipathway')==='unipathway'&&!recruitment&&<Button asChild variant="outline" className="min-h-11"><Link to="/teach-with-us">Teach with UniPathway</Link></Button>}</div>
            <p className="mt-4 text-sm text-muted-foreground">Use the form below for general questions. Please do not include identity documents or bank details.</p>
          </PublicHero></div>
          {(slug||'unipathway')==='unipathway'&&!campaign&&!interest.summary&&!advice&&<BilingualAdmissionsGuide/>}

          <div className="grid min-w-0 grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
            {/* Contact Info */}
            <div className="min-w-0 space-y-4">
              {WHATSAPP_DISPLAY && (
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <WhatsappGlyph className="w-4 h-4 text-primary" />
                  </div>
                  <div className="min-w-0 [overflow-wrap:anywhere]">
                    <p className="text-xs font-semibold text-muted-foreground uppercase">WhatsApp</p>
                    <p className="text-sm"><a className="inline-flex min-h-11 items-center underline underline-offset-4" href={SOCIAL_LINKS.whatsapp} target="_blank" rel="noopener noreferrer">{WHATSAPP_DISPLAY}</a></p>
                  </div>
                </div>
              )}
              {[
                { icon: Mail, label: 'Email', value: 'admissions@unipathway.pk' },
                { icon: Globe, label: 'Website', value: 'www.unipathway.pk' },
                { icon: Clock, label: 'Office Hours', value: 'Mon-Fri: 9:00 AM - 6:00 PM (PKT)' },
              ].map((item) => (
                <div key={item.label} className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <item.icon className="w-4 h-4 text-primary" />
                  </div>
                  <div className="min-w-0 [overflow-wrap:anywhere]">
                    <p className="text-xs font-semibold text-muted-foreground uppercase">{item.label}</p>
                    <p className="text-sm">{item.icon === Mail ? <a className="inline-flex min-h-11 items-center underline underline-offset-4" href={`mailto:${item.value}`}>{item.value}</a> : item.value}</p>
                  </div>
                </div>
              ))}


              <SocialIcons />

            </div>

            {/* Form */}
            <form id="contact-form" aria-busy={sending} onSubmit={handleSubmit} className="scroll-mt-28 min-w-0 lg:col-span-2 surface-card p-4 sm:p-6">
              <h3 className="text-lg font-bold mb-4">{campaign?.kind==='recruitment'?'Review your recruitment enquiry':intro?intro.title:campaign?'Review your January 2027 enquiry':interest.summary?'Review your course enquiry':consultation?'Review your consultation request':advice?'Review your advice enquiry':'Send us a message'}</h3>
              {acquisition&&<p className="mb-3 rounded-lg border bg-secondary/20 p-3 text-sm">{acquisition.market==='jhelum'?'Jhelum campaign':'Pakistan-wide campaign'} · {acquisition.delivery==='centre'?'In-class preference':'Online preference'} <Link className="ml-2 font-semibold underline" to={intro?introductoryLandingUrl(intro.kind,acquisitionProgrammes.find(p=>p.area===params.get('area'))?.id,acquisition.market,acquisition.delivery,acquisition.channel,intro.courseId):acquisitionLandingUrl(acquisition.market,acquisition.channel,acquisitionProgrammes.find(p=>p.area===params.get('area'))?.id,acquisition.delivery)} state={intro?{introductoryDate:intro.preferredDate,introductoryWindow:intro.window,family:intro.family}:undefined}>{intro?'Change request preferences':'Change learning preference'}</Link></p>}
              {campaign&&<div className="mb-4 rounded-lg border bg-secondary/40 p-3 text-sm"><p className="font-semibold">{campaign.title}</p><p className="mt-1">{campaign.kind==='recruitment'?'Tell us which role and subject you are interested in. Do not upload identity documents or sensitive personal information at this stage.':'Confirm your preferred course and format. Admission is subject to programme availability and eligibility.'}</p><a href={campaignWhatsApp(campaign.kind)} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center font-semibold underline">WhatsApp {campaignContact.whatsapp}</a><p><a href={'mailto:'+campaignContact.email} className="inline-flex min-h-11 items-center underline">{campaignContact.email}</a></p></div>}
              {!campaign&&interest.summary&&<div className="mb-4 rounded-lg border bg-secondary/40 p-3 text-sm"><p className="font-semibold">Your selected study interest</p><p className="mt-1 break-words">{interest.summary}</p><Link className="mt-2 inline-flex min-h-11 items-center font-semibold underline underline-offset-4" to={courseInterestEditUrl(params)}>Change study choices</Link><p className="mt-1 text-muted-foreground">Please review the course, level and study format in your message before sending. Admissions must confirm approval, fees and the next available intake. This is an enquiry, not an application or confirmed place.</p></div>}
              {advice&&<div className="mb-4 rounded-lg border bg-secondary/40 p-3 text-sm"><p className="font-semibold">Your selected advice topic</p><p className="mt-1">{advice.title}</p><Link className="mt-2 inline-flex min-h-11 items-center font-semibold underline underline-offset-4" to={consultation?"/consultation":"/international-study"} state={consultation?location.state:undefined}>{consultation?"Change consultation preferences":"Change advice topic"}</Link><p className="mt-1 text-muted-foreground">Review or edit your message before sending. This is an enquiry, not a service agreement or immigration assessment. Do not include passports, bank statements or other sensitive documents.</p></div>}
              {feedback&&<p role={feedback.kind==='error'?'alert':'status'} className="mb-4 rounded-lg border p-3 text-sm break-words">{feedback.message}</p>}
              {mailAttempt&&<p className="mb-4 break-all rounded-lg border p-3 text-xs">Request reference: {mailAttempt.id}. Original details remain locked while the result is reconciled.</p>}
              <fieldset disabled={sending||!!mailAttempt} className="min-w-0">
              <legend className="sr-only">{recruitment?'Recruitment enquiry details':'Admissions enquiry details'}</legend>
              <div className="grid min-w-0 grid-cols-1 sm:grid-cols-2 gap-4 mb-4 [&>div]:min-w-0">
                <div>
                  <label htmlFor="contact-name" className="text-label mb-1.5 block">Full Name *</label>
                  <input id="contact-name" name="name" required autoComplete="name" value={formData.name} onChange={(e) => setFormData(p => ({ ...p, name: e.target.value }))} className="w-full min-w-0 max-w-full bg-secondary text-base sm:text-sm px-3 py-2.5 rounded-lg outline-none focus:ring-2 focus:ring-primary/20" placeholder="Your name" />
                </div>
                <div>
                  <label htmlFor="contact-email" className="text-label mb-1.5 block">Email *</label>
                  <input id="contact-email" name="email" required autoComplete="email" type="email" value={formData.email} onChange={(e) => setFormData(p => ({ ...p, email: e.target.value }))} className="w-full min-w-0 max-w-full bg-secondary text-base sm:text-sm px-3 py-2.5 rounded-lg outline-none focus:ring-2 focus:ring-primary/20" placeholder="you@example.com" />
                </div>
                <div>
                  <label htmlFor="contact-phone" className="text-label mb-1.5 block">Phone / WhatsApp (Pakistan)</label>
                  <input id="contact-phone" name="phone" type="tel" autoComplete="tel" value={formData.phone} onChange={(e) => setFormData(p => ({ ...p, phone: e.target.value }))} className="w-full min-w-0 max-w-full bg-secondary text-base sm:text-sm px-3 py-2.5 rounded-lg outline-none focus:ring-2 focus:ring-primary/20" placeholder="+92" />
                </div>
                <div>
                  <label htmlFor="contact-subject" className="text-label mb-1.5 block">Subject</label>
                  <select id="contact-subject" name="subject" disabled={recruitment} value={recruitment?'Recruitment Enquiry':formData.subject} onChange={(e) => setFormData(p => ({ ...p, subject: e.target.value }))} className="w-full min-w-0 max-w-full bg-secondary text-base sm:text-sm px-3 py-2.5 rounded-lg outline-none focus:ring-2 focus:ring-primary/20">
                    <option value="">Select a topic</option>
                    <option>Course Enquiry</option>
                    <option>Admissions Enquiry</option>
                    <option>Fee Information</option>
                    <option>Programme Details</option>
                    <option>University Progression</option>
                    <option>Agent Partnership</option>
                    <option>Technical Support</option>
                    {recruitment&&<option>Recruitment Enquiry</option>}
                    <option>Other</option>
                  </select>
                </div>
              </div>
              {recruitment&&<RecruitmentFields value={candidate} onChange={setCandidate}/>}
              <div className="mb-4">
                <label htmlFor="contact-message" className="text-label mb-1.5 block">Message *</label>
                <textarea id="contact-message" name="message" required
                  value={formData.message}
                  onChange={(e) => setFormData(p => ({ ...p, message: e.target.value }))}
                  rows={5}
                  className="w-full min-w-0 max-w-full bg-secondary text-base sm:text-sm px-3 py-2.5 rounded-lg outline-none resize-none focus:ring-2 focus:ring-primary/20"
                  placeholder="How can we help you?"
                />
              </div>
              </fieldset>
              {secureContact&&<div className="mb-4 space-y-3">
                <label className="flex min-h-11 items-start gap-3 text-sm">
                  <input type="checkbox" required disabled={sending} className="mt-1 size-4 shrink-0" checked={privacyAcknowledged} onChange={e=>setPrivacyAcknowledged(e.target.checked)}/>
                  <span>I have read the <Link to="/privacy" className="font-semibold underline underline-offset-4">UniPathway privacy notice</Link> and understand that UniPathway will use these details to respond to my enquiry.</span>
                </label>
                <TurnstileChallenge onToken={setCaptchaToken} resetSignal={challengeRevision}/>
                {!import.meta.env.VITE_TURNSTILE_SITE_KEY&&<p role="status" className="text-sm text-muted-foreground">{recruitment?'Secure recruitment verification is not configured. Please use info@unipathway.pk or WhatsApp above while this service is being activated.':'Secure enquiry verification is not configured. Please contact admissions by email while this service is being activated.'}</p>}
              </div>}
              <Button className="w-full px-3 sm:w-auto sm:px-8" type="submit" disabled={sending||mailAttempt?.retry===false||(secureContact&&(!privacyAcknowledged||!captchaToken))}>
                {sending ? 'Sending...' : <><Send aria-hidden="true" className="hidden w-4 h-4 mr-1.5 sm:block" /><span className="whitespace-normal [overflow-wrap:normal]" >{mailAttempt?'Retry same message':'Send Message'}</span></>}
              </Button>
            </form>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
