import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {courseInterestEnquiryUrl,STUDY_AREAS,STUDY_MODES} from '@/lib/courseInterest';
import {campaignContact} from '@/lib/januaryCampaign';
import {whatsappUrl} from '@/lib/publicContact';

const urAreas:Record<string,string>={tuition:'جماعت 9 تا 12 کی ٹیوشن',qualifications:'برطانوی تعلیمی اسناد',vocational:'پیشہ ورانہ اور مختصر کورسز',technology:'ٹیکنالوجی اور ڈیجیٹل مہارتیں',accounting:'اکاؤنٹنگ اور فنانس',languages:'آئیلٹس اور دیگر زبانیں',construction:'کوانٹیٹی سروےنگ اور تعمیراتی لاگت',creative:'آرٹ، دستکاری اور سلائی',beauty:'بیوٹی اور تندرستی',aviation:'ہوا بازی',hospitality:'مہمان نوازی',travel:'سفر اور سیاحت',health:'صحت اور سماجی نگہداشت',business:'کاروبار اور انتظام',markets:'مالیاتی منڈیاں'};
const urModes:Record<string,string>={undecided:'مشورہ درکار ہے',online:'پاکستان بھر میں آن لائن',centre:'جہلم میں کلاس، اگر دستیاب ہو',blended:'آن لائن اور سینٹر میں مشترکہ تعلیم'};

export default function BilingualAdmissionsGuide(){
 const [language,setLanguage]=useState<'en'|'ur'>('en');
 const [area,setArea]=useState<string>('tuition');
 const [mode,setMode]=useState<string>('undecided');
 const ur=language==='ur';
 const selected=STUDY_AREAS.find(item=>item.id===area);
 const delivery=STUDY_MODES.find(item=>item.id===mode);
 const message=ur
  ? 'السلام علیکم، میں یونی پاتھ وے میں '+(urAreas[area]||'تعلیم')+' کے بارے میں معلومات چاہتا ہوں۔ ترجیح: '+urModes[mode]+'۔ براہ کرم اہلیت، منظوری، فیس اور اگلے دستیاب داخلے کی تفصیل بتائیں۔'
  : 'Hello UniPathway. I would like information about '+selected?.label+'. Preferred format: '+delivery?.label+'. Please confirm eligibility, approval, fees and the next available intake.';
 const wa=whatsappUrl(campaignContact.international,message);
 return <details className="surface-card mb-8 rounded-2xl border p-4 sm:p-6">
  <summary className="min-h-11 cursor-pointer text-lg font-semibold">Course enquiry guide <span lang="ur" dir="rtl">داخلہ رہنمائی</span></summary>
  <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Guide language">
   <Button type="button" variant={ur?'outline':'default'} aria-pressed={!ur} onClick={()=>setLanguage('en')}>English</Button>
   <Button type="button" variant={ur?'default':'outline'} aria-pressed={ur} onClick={()=>setLanguage('ur')}><span lang="ur">اردو</span></Button>
  </div>
  <div lang={language} dir={ur?'rtl':'ltr'} className="mt-4 space-y-4">
   <p className="text-sm text-muted-foreground">{ur?'کورس اور طریقہ تعلیم منتخب کریں۔ یہ صرف معلومات کی درخواست ہے، داخلہ یا نشست کی تصدیق نہیں۔':'Choose a subject and study format. This is an enquiry, not confirmed admission or a reserved place.'}</p>
   <div className="grid gap-4 sm:grid-cols-2">
    <label className="text-sm font-medium">{ur?'کورس':'Study area'}<select className="mt-1 min-h-12 w-full rounded-lg border bg-background px-3" value={area} onChange={e=>setArea(e.target.value)}>{STUDY_AREAS.map(item=><option key={item.id} value={item.id}>{ur?urAreas[item.id]:item.label}</option>)}</select></label>
    <label className="text-sm font-medium">{ur?'طریقہ تعلیم':'Study format'}<select className="mt-1 min-h-12 w-full rounded-lg border bg-background px-3" value={mode} onChange={e=>setMode(e.target.value)}>{STUDY_MODES.map(item=><option key={item.id} value={item.id}>{ur?urModes[item.id]:item.label}</option>)}</select></label>
   </div>
   <div className="flex flex-wrap gap-3">
    <Button asChild className="min-h-11"><Link to={courseInterestEnquiryUrl({area,mode})}>{ur?'درخواست کا جائزہ لیں':'Review course enquiry'}</Link></Button>
    {wa&&<Button asChild variant="outline" className="min-h-11"><a href={wa} target="_blank" rel="noopener noreferrer">{ur?'واٹس ایپ پر پیغام تیار کریں':'Prepare WhatsApp message'}</a></Button>}
   </div>
   <p className="text-xs text-muted-foreground">{ur?'پیغام بھیجنے سے پہلے خود جائزہ لیں۔ شناختی یا مالی دستاویزات واٹس ایپ پر نہ بھیجیں۔':'Review the message yourself before sending. Do not share identity or financial documents through WhatsApp.'}</p>
  </div>
 </details>;
}
