import XpertJobsDraftExport from "@/components/career/XpertJobsDraftExport";
import {downloadText} from '@/lib/downloadText';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { Briefcase, FileText, GraduationCap, Globe, ExternalLink, Download, Sparkles, MapPin, Calendar, Star, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSupabaseQuery } from '@/hooks/useSupabaseQuery';
import { useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import ProgressionPathway from '@/components/career/ProgressionPathway';
import PartnerCareerLinks from '@/components/career/PartnerCareerLinks';
import EntryRequirements from '@/components/career/EntryRequirements';
import AccreditationPartners from '@/components/career/AccreditationPartners';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

function ApplicationLink({url,name,university=false}:{url:unknown;name:string;university?:boolean}){
  let target: URL | undefined;
  try { if(typeof url==='string') target=new URL(url); } catch { /* no published destination */ }
  if(!target||target.protocol!=='https:'||target.username||target.password)
    return <span className="block text-xs text-muted-foreground">No application link available</span>;
  return <Button asChild variant={university?'default':'outline'} size="sm" className={university?'min-h-11 w-full':'min-h-11'}>
    <a href={target.href} target="_blank" rel="noopener noreferrer" aria-label={'Open '+name+' in a new tab'}>
      {university?'Visit university':'View job'} <ExternalLink aria-hidden className="ml-1 size-4"/>
    </a>
  </Button>;
}

export default function StudentCareer() {
  const [cvOpen, setCvOpen] = useState(false);
  const [tab,setTab]=useState('pathway');
  const [selectedCountry, setSelectedCountry] = useState<string>('All');

  const { data: universities, loading: unisLoading, error: unisError, refetch: retryUniversities } = useSupabaseQuery('partner_universities_public', {
    select:'id,name,country,flag,programme,url,fee,ielts,intake',
    filters:[{column:'status',operator:'eq',value:'active'}],
    orderBy: { column: 'country', ascending: true },
  });

  const { data: jobListings, loading: jobsLoading, error: jobsError, refetch: retryJobs } = useSupabaseQuery('job_listings', {
    filters:[{column:'status',operator:'eq',value:'active'}],
    orderBy: { column: 'created_at', ascending: false },
  });

  const { data: programmes } = useSupabaseQuery('programmes', {
    filters: [{ column: 'status', operator: 'eq', value: 'active' }],
  });

  const unis = (universities || []) as any[];
  const jobs = (jobListings || []) as any[];

  const countries = ['All', 'UK', 'Australia', 'Canada', 'USA'];
  const filteredUnis = selectedCountry === 'All'
    ? unis
    : unis.filter((u: any) => u.country === selectedCountry);

  const stats = useMemo(() => ({
    universities: unis.length,
    jobs: jobs.length,
    programmes: programmes.length,
  }), [unis, jobs, programmes]);

  const handleCvGenerate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    downloadText('unipathway-cv-draft.txt', [...fields.entries()].map(([name, value]) => `${name.toUpperCase()}\n${String(value)}`).join('\n\n'));
    setCvOpen(false);
    toast.success('CV text draft downloaded. Review it before sharing.');
  };

  return (
    <DashboardLayout title="Career & Progression" subtitle="Qualification pathways, university progression, CV builder, and job opportunities">
      <div className="mb-6"><PartnerCareerLinks compact /></div>
      <div className="mb-6"><XpertJobsDraftExport /></div>
      {/* Career Tools */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Dialog open={cvOpen} onOpenChange={setCvOpen}>
          <DialogTrigger asChild>
            <button type="button" className="surface-card p-5 text-center hover:shadow-lg transition-default group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-3 group-hover:bg-primary/20 transition-default">
                <FileText className="w-5 h-5 text-primary" />
              </div>
              <p className="text-sm font-semibold">CV Builder</p>
              <p className="text-xs text-muted-foreground mt-0.5">Create professional CV</p>
              <span className="mt-3 inline-block text-xs font-semibold underline">Build CV</span>
            </button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle className="flex items-center gap-2"><Sparkles className="w-4 h-4 text-primary" />CV Builder</DialogTitle><DialogDescription>Create a local text draft. Review your details before sharing it.</DialogDescription></DialogHeader>
            <form onSubmit={handleCvGenerate} className="space-y-3">
              <div><Label htmlFor="cv-name">Full Name</Label><Input id="cv-name" autoComplete="name" name="name" required placeholder="Your full name" /></div>
              <div><Label htmlFor="cv-email">Email</Label><Input id="cv-email" name="email" type="email" required placeholder="email@example.com" /></div>
              <div><Label htmlFor="cv-phone">Phone</Label><Input id="cv-phone" name="phone" type="tel" autoComplete="tel" placeholder="+92" /></div>
              <div><Label htmlFor="cv-summary">Professional Summary</Label><Textarea id="cv-summary" name="summary" rows={3} placeholder="Brief professional summary..." /></div>
              <div><Label htmlFor="cv-skills">Skills (comma-separated)</Label><Input id="cv-skills" name="skills" placeholder="Excel, Communication, Data Analysis" /></div>
              <div><Label htmlFor="cv-experience">Work Experience</Label><Textarea id="cv-experience" name="experience" rows={3} placeholder="Role, Company, Duration..." /></div>
              <Button type="submit" className="w-full"><Download className="w-4 h-4 mr-2" />Download CV text draft</Button>
            </form>
          </DialogContent>
        </Dialog>

        <div className="surface-card p-5 text-center hover:shadow-lg transition-default group">
          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-3 group-hover:bg-primary/20 transition-default">
            <GraduationCap className="w-5 h-5 text-primary" />
          </div>
          <p className="text-sm font-semibold">University Apps</p>
          <p className="text-xs text-muted-foreground mt-0.5">{unisError?'University list unavailable':unisLoading?'Loading universities…':`${stats.universities} partner universities`}</p>
          <Button variant="outline" size="sm" className="mt-3 text-xs" onClick={()=>setTab('universities')}>Browse universities</Button>
        </div>

        <div className="surface-card p-5 text-center hover:shadow-lg transition-default group">
          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-3 group-hover:bg-primary/20 transition-default">
            <Briefcase className="w-5 h-5 text-primary" />
          </div>
          <p className="text-sm font-semibold">Job Board</p>
          <p className="text-xs text-muted-foreground mt-0.5">{jobsError?'Opportunities unavailable':jobsLoading?'Loading opportunities…':`${stats.jobs} opportunities`}</p>
          <Button variant="outline" size="sm" className="mt-3 text-xs" onClick={()=>setTab('jobs')}>Browse jobs</Button>
        </div>

        <div className="surface-card p-5 text-center hover:shadow-lg transition-default cursor-pointer group">
          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-3 group-hover:bg-primary/20 transition-default">
            <Globe className="w-5 h-5 text-primary" />
          </div>
          <p className="text-sm font-semibold">Visa Guide</p>
          <p className="text-xs text-muted-foreground mt-0.5">UK, Canada, Australia, USA</p>
          <Button asChild variant="outline" size="sm" className="mt-3 min-h-11 text-xs"><a href="/international-study#global-visa-guidance">Read visa guide</a></Button>
        </div>
      </div>

      {/* Tabbed Content: Pathway, Requirements, Accreditation, Universities, Jobs */}
      <Tabs value={tab} onValueChange={setTab} className="mb-6">
        <TabsList className="mb-4 h-auto flex-wrap justify-start">
          <TabsTrigger value="pathway">Progression Pathway</TabsTrigger>
          <TabsTrigger value="requirements">Entry Requirements</TabsTrigger>
          <TabsTrigger value="accreditation">Accreditation</TabsTrigger>
          <TabsTrigger value="universities">Universities</TabsTrigger>
          <TabsTrigger value="jobs">Jobs</TabsTrigger>
        </TabsList>

        <TabsContent value="pathway">
          <ProgressionPathway />
        </TabsContent>

        <TabsContent value="requirements">
          <EntryRequirements />
        </TabsContent>

        <TabsContent value="accreditation">
          <AccreditationPartners />
        </TabsContent>

        <TabsContent value="universities">
          <div id="uni-section">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-primary" /> Partner Universities — Top-Up Degrees
              </h3>
              <div className="flex gap-1">
                {countries.map(c => (
                  <button
                    key={c}
                    onClick={() => setSelectedCountry(c)}
                    className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-default ${
                      selectedCountry === c
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-secondary text-muted-foreground hover:bg-accent'
                    }`}
                  >
                    {c === 'All' ? 'All' : c === 'UK' ? '🇬🇧 UK' : c === 'Australia' ? '🇦🇺 AUS' : c === 'Canada' ? '🇨🇦 CAN' : '🇺🇸 USA'}
                  </button>
                ))}
              </div>
            </div>

            {unisLoading ? (
              <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
            ) : unisError ? (<div role="alert" className="space-y-3 rounded border p-4"><p>University options could not be loaded. Retry or contact your adviser.</p><Button variant="outline" onClick={()=>void retryUniversities()}>Retry universities</Button></div>) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
                {filteredUnis.map((uni: any) => (
                  <div key={uni.id} className="surface-card p-4 hover:shadow-lg transition-default group relative overflow-hidden">
                    <div className="absolute top-0 left-0 right-0 h-[2px] gradient-primary opacity-0 group-hover:opacity-100 transition-default" />
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center text-lg">
                          {uni.flag}
                        </div>
                        <div>
                          <p className="text-sm font-semibold group-hover:text-primary transition-default">{uni.name}</p>
                          <p className="text-[10px] text-muted-foreground">{uni.country}</p>
                        </div>
                      </div>

                    </div>
                    <p className="text-xs font-medium mb-2">{uni.programme}</p>
                    <div className="grid grid-cols-2 gap-1.5 text-[10px] text-muted-foreground mb-3">
                      <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {uni.intake || 'TBC'}</span>
                      <span className="flex items-center gap-1"><Star className="w-3 h-3" /> IELTS {uni.ielts || 'TBC'}</span>
                      <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {uni.country}</span>
                      <span className="font-semibold text-primary">{uni.fee || 'Contact'}</span>
                    </div>
                    <ApplicationLink university url={uni.url} name={uni.name}/>
                  </div>
                ))}
                {filteredUnis.length === 0 && !unisLoading && (
                  <div className="col-span-full text-center py-8 text-sm text-muted-foreground">No partner universities found for this country.</div>
                )}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="jobs">
          <div id="jobs-section">
            <h3 className="text-base font-semibold mb-3 flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-primary" /> Job & Internship Opportunities
            </h3>
            {jobsLoading ? (
              <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
            ) : jobsError ? (<div role="alert" className="space-y-3 rounded border p-4"><p>Opportunities could not be loaded. Retry or contact your careers adviser.</p><Button variant="outline" onClick={()=>void retryJobs()}>Retry opportunities</Button></div>) : (
              <div className="space-y-2">
                {jobs.map((job: any) => (
                  <div key={job.id} className="surface-card p-4 flex items-center gap-4 hover:shadow-lg transition-default group">
                    <div className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center shrink-0 group-hover:bg-primary/10 transition-default">
                      <Briefcase className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-default" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{job.title}</p>
                      <p className="text-xs text-muted-foreground">{job.company} · {job.location}</p>
                    </div>
                    <span className="text-[10px] font-medium bg-secondary px-2 py-0.5 rounded hidden sm:inline">{job.type}</span>
                    <span className="text-xs font-medium text-primary hidden md:inline">{job.salary}</span>
                    <span className="text-xs text-muted-foreground hidden sm:inline">Due {job.deadline}</span>
                    <ApplicationLink url={job.url} name={job.title}/>
                  </div>
                ))}
                {jobs.length === 0 && (
                  <div className="text-center py-8 text-sm text-muted-foreground">No job listings available at the moment.</div>
                )}
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </DashboardLayout>
  );
}
