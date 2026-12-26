import AcademyPractice from "@/components/AcademyPractice";
import WhatsAppWidget from '@/components/WhatsAppWidget';
import { academyCatalogue, isTravelCourse } from "./academyCatalogue";
import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Search,
  ArrowUpRight,
  ArrowLeft,
  BookOpen,
  Briefcase,
  Heart,
  Plane,
  Sparkles,
  MapPin,
  Monitor,
  Calculator,
  Languages,
  Building,
  Palette,
  Hotel,
  LineChart,
} from "lucide-react";

import { matchesLocalSearch } from "@/lib/localSearch";
import PublicNav from "@/components/PublicNav";
import PublicFooter from "@/components/PublicFooter";
import { routePhase, registerInterestUrl } from "@/lib/launchPhases";
import type { STUDY_AREAS } from "@/lib/courseInterest";

type School = {
  slug: string;
  title: string;
  icon: typeof Plane;
  topics: string[];
  area: typeof STUDY_AREAS[number]["id"];
  description: string;
  path?: string;
};
const schools: School[] = [
  {
    slug: "finance",
    title: "School of Accounting & Finance",
    icon: Calculator,
    topics: ["ACCA preparation", "AAT enquiries", "Bookkeeping", "Financial markets"],
    area: "accounting",
    description: "Compare bookkeeping and accounting skills with professional exam preparation. Ask which papers match your previous study.",
    path: "/finance-academy",
  },
  {
    slug: "aviation",
    title: "School of Aviation",
    icon: Plane,
    topics: [
      "Ground operations",
      "Cabin crew",
      "Flight dispatch",
      "Airline systems",
      "IATA exam preparation enquiries",
      "PCAA licensing guidance",
    ],
    area: "aviation",
    description: "Explore airport operations, passenger services and the role of a flight dispatcher. Ask admissions which routes are planned in Pakistan and whether any practical training or industry recognition is included.",
  },
  {
    slug: "hospitality",
    title: "School of Hospitality",
    icon: Hotel,
    topics: ["Hotel operations", "Guest services", "Food and beverage service", "Food hygiene"],
    area: "hospitality",
    description: "Explore front desk operations, guest care and food service. Compare hospitality management diplomas and ask which practical sessions are available.",
    path: "/qualifications?q=hospitality+tourism",
  },
  {
    slug: "travel",
    title: "School of Travel & Tourism",
    icon: MapPin,
    topics: [
      "Travel agency",
      "Tour operations",
      "Rail and hotels",
      "Amadeus and GDS",
    ],
    area: "travel",
    path: "/qualifications?q=tourism",
    description: "Explore itinerary planning, ticketing and travel reservations. Ask which booking systems are available and whether the course includes supervised practice.",
  },
  {
    slug: "beauty",
    title: "School of Beauty & Wellness",
    icon: Sparkles,
    topics: ["Salon service", "Hygiene", "Client care", "Beauty business"],
    area: "beauty",
    description: "Planned women’s training covers make-up, skincare, salon hygiene and client care. Check practical attendance and kit requirements before applying.",
    path: "/beauty-aesthetics",
  },
  {
    slug: "health",
    title: "School of Health & Social Care",
    icon: Heart,
    topics: [
      "Care administration",
      "Safeguarding",
      "Communication",
      "Health services",
    ],
    area: "health",
    description: "Explore communication, safeguarding and service administration. Check the qualification level and any workplace requirements with admissions.",
    path: "/qualifications?q=health+social",
  },
  {
    slug: "business",
    title: "School of Business & Management",
    icon: Briefcase,
    topics: ["Enterprise", "Management", "Marketing"],
    area: "business",
    description: "Compare routes in entrepreneurship, marketing and management. Check entry requirements for your preferred qualification level.",
    path: "/qualifications?q=business",
  },
  {
    slug: "technology",
    title: "School of Technology",
    icon: Monitor,
    topics: ["AI", "Software engineering", "Cloud and IT", "Microsoft, AWS and Cisco certification preparation"],
    area: "technology",
    description: "Explore programming, cloud infrastructure and AI. Ask about prerequisites, software and computer access for practical work.",
    path: "/tech-academy",
  },
  {
    slug: "languages",
    title: "School of Languages",
    icon: Languages,
    topics: ["IELTS preparation", "English", "German exam preparation"],
    area: "languages",
    description: "Choose English language support, IELTS preparation or German. Ask about starting levels and preparation for your target exam.",
    path: "/ielts-preparation",
  },
  {
    slug: "tuition",
    title: "School of STEM & Academic Tuition",
    icon: BookOpen,
    topics: ["Classes 9–12", "Matric and FSc", "O and A levels", "Maths, sciences and computing"],
    area: "tuition",
    description: "Choose your class and exam board. Explore maths, physics, chemistry, biology, computer science and ICT, alongside English and commerce.",
    path: "/tuition",
  },
  {
    slug: "construction",
    title: "School of Construction & Quantity Surveying",
    icon: Building,
    topics: ["Quantity surveying", "Estimating", "BOQ"],
    area: "construction",
    description: "Explore measurement, cost estimates and bills of quantities. Check which software and drawing skills your course requires.",
    path: "/quantity-surveying",
  },
  {
    slug: "creative",
    title: "School of Creative Arts",
    icon: Palette,
    topics: ["Design", "Crafts", "Sewing"],
    area: "creative",
    description: "Explore materials, garment making and design. Ask which tools and supplies are needed for your chosen subject.",
    path: "/creative-crafts",
  },
  {
    slug: "markets",
    title: "Quantminster Academy · Financial Markets",
    icon: LineChart,
    topics: ["Economics", "Risk", "Simulated trading"],
    area: "markets",
    description: "Study financial markets and risk through simulations. This is education only and does not involve live trading.",
    path: "/trading-academy",
  },
];
const sections = [
  ["Technology, business & care", ["technology", "business", "finance", "health"]],
  ["Travel, hospitality & practical skills", ["travel", "hospitality", "aviation", "construction"]],
  ["Arts, beauty, languages & tuition", ["creative", "beauty", "languages", "tuition"]],
] as const;

const enquiry = (course: string, area = "qualifications") =>
  "/contact?" + new URLSearchParams({ area, course }) + "#contact-form";

const routes = [
  {
    title: "Qualifications",
    detail: "Browse proposed qualifications. Ask about NCFE and Highfield availability and centre approval.",
    links: [
      ...["OTHM", "Qualifi", "ATHE", "Pearson BTEC"].map(body => [body, "/qualifications?body=" + encodeURIComponent(body)]),
      ["Ask about NCFE", enquiry("NCFE qualifications")],
      ["Ask about Highfield", enquiry("Highfield qualifications")],
    ],
  },
  {
    title: "Professional & exam preparation",
    detail: "Check preparation options, exam fees and recognition separately. Ask about licensing before choosing an aviation route.",
    links: [
      ["ACCA", "/finance-academy"], ["Ask about AAT", enquiry("AAT preparation", "accounting")],
      ["Tech certification prep", "/tech-academy"], ["Language prep", "/schools/languages"],
      ["Quantminster Academy", "/trading-academy"], ["IATA & PCAA enquiries", "/schools/aviation"],
    ],
  },
  {
    title: "Degree pathways & study abroad",
    detail: "Compare foundation preparation, a foundation degree and a bachelor’s degree. A university must confirm entry, credit transfer and any top-up route.",
    links: [
      ["Foundation preparation", "/qualifications?q=foundation"],
      ["Ask about a foundation degree", enquiry("Foundation degree entry and progression")],
      ...[4,5,6].map(level => ["Level "+level, "/qualifications?level="+level]),
      ["Degree completion and top-ups", "/university-progression"],
      ["Study abroad guidance", "/international-study"],
    ],
  },
];

function ClassLinks() {
  return <nav className="flex flex-wrap gap-2" aria-label="Tuition by class">
    {[9,10,11,12].map(year => <Link className="inline-flex min-h-11 items-center rounded-lg border px-4 font-semibold hover:underline" key={year} to={"/tuition/class-"+year}>Class {year}</Link>)}
  </nav>;
}

export function SchoolDirectory({contact=false}:{contact?:boolean}={}) {
  const searchBox = useRef<HTMLInputElement>(null);
  const [params] = useSearchParams();
  const [search, setSearch] = useState(() => (params.get("school") || "").slice(0,120));
  const matches = schools.filter(s => s.slug !== "markets" && matchesLocalSearch(
    [s.title, ...s.topics, s.description, s.slug === "finance" ? "Quantminster Academy" : "",
      s.slug === "tuition" ? "Class 9 Class 10 Class 11 Class 12" : ""].join(" "), search));
  const pathways = routes.filter(route => matchesLocalSearch(
    [route.title, route.detail, ...route.links.map(([label]) => label)].join(" "), search));
  return (
    <section
      className="mx-auto w-full max-w-7xl scroll-mt-24 px-4 py-10 sm:px-6"
      id="study-schools"
      aria-labelledby="study-schools-title"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#0d2944] p-5 text-white sm:p-7">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-200">
            Study in Pakistan
          </p>
          <h2
            className="mt-2 text-3xl font-bold tracking-tight"
            id="study-schools-title"
          >
            Explore our schools
          </h2>
        </div>
        <div className="w-full sm:max-w-sm">
          <div className="relative">
            <Search aria-hidden className="absolute left-3 top-3.5 size-5 text-slate-500" />
            <input
          id="directory-search"
          ref={searchBox}
          type="search"
          className="min-h-12 w-full rounded-xl bg-white pl-10 pr-3 text-base text-slate-900 placeholder:text-slate-500 focus-visible:ring-4 focus-visible:ring-emerald-300"
          aria-label="Find a school" aria-describedby="directory-count"
          maxLength={120}
          placeholder="School, exam or qualification"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div id="directory-count" aria-live="polite" aria-atomic="true" className="mt-2 text-sm text-slate-200">
            {matches.length} {matches.length===1 ? "school" : "schools"} · {pathways.length} {pathways.length===1 ? "pathway" : "pathways"}
          </div>
        </div>
      </div>
      {!search && <nav aria-label="Jump to study options" className="mb-3 flex flex-wrap gap-2 text-sm font-semibold">
        {[
          ["school-classes", "Classes 9–12"],
          ["school-route-0", "Qualifications"],
          ["school-route-1", "Exam prep"],
          ["school-route-2", "Degrees & study abroad"],
        ].map(([id,label]) => <button type="button" key={id} className="min-h-11 rounded-full border bg-card px-4 hover:border-primary hover:text-primary" onClick={()=>{
          const target = document.getElementById(id);
          target?.focus({preventScroll:true});
          target?.scrollIntoView({block:"start",behavior:"instant"});
        }}>{label}</button>)}
      </nav>}
      {search && <button type="button" className="min-h-11 font-semibold underline" onClick={()=>{ setSearch(""); searchBox.current?.focus(); }}>Clear search</button>}
      {contact&&<div className="my-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-muted p-3">
       <Link className="inline-flex min-h-11 items-center font-semibold text-primary underline" to="/study-with-us">Ask about a course</Link>
       <WhatsAppWidget inline />
      </div>}
      {sections.map(([name, slugs]) => {
        const group = slugs.flatMap(slug => matches.filter(s => s.slug === slug));
        if (!group.length) return null;
        return <section key={name} className="mt-7">
        <h3 className="mb-3 text-lg font-semibold">{name}</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {group.map(({ slug, title, icon: Icon, topics }) => (
          <Link
            key={slug}
            to={"/schools/" + slug}
            className="group flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-5 text-card-foreground shadow-sm transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="flex items-center justify-between">
              <span className="rounded-xl bg-emerald-50 p-3 text-emerald-800 group-hover:bg-emerald-100">
                <Icon size={22} aria-hidden />
              </span>
              <ArrowUpRight size={19} className="text-muted-foreground group-hover:text-primary motion-safe:transition-transform motion-safe:group-hover:translate-x-1" aria-hidden />
            </span>
            <h4 className="text-lg font-semibold leading-tight tracking-tight">{title}</h4>
            <span className="text-sm leading-relaxed text-muted-foreground">
              {topics.join(" · ")}
            </span>
          </Link>
        ))}
        </div>
        </section>;
      })}
      {matches.some(s=>s.slug==="tuition") && <div id="school-classes" tabIndex={-1} className="mt-5 scroll-mt-28 flex flex-wrap items-center gap-3">
        <strong>Find tuition by class</strong><ClassLinks />
      </div>}
      {!matches.length && !pathways.length && (
        <p role="status">No matches. Try another subject or qualification.</p>
      )}

      {pathways.length > 0 && <div className="mt-10 grid gap-6 border-t pt-7 lg:grid-cols-3">
        {pathways.map(({title,detail,links},index) => <section id={"school-route-"+index} tabIndex={-1} key={title} className="min-w-0 scroll-mt-28">
          <h3 className="text-xl font-semibold">{title}</h3>
          <p className="my-3 text-sm leading-relaxed text-muted-foreground">{detail}</p>
          <div className="flex flex-wrap gap-x-4">
            {links.map(([label,to]) => <Link key={label} className="inline-flex min-h-11 items-center py-2 text-sm font-semibold text-primary underline underline-offset-4" to={to}>{label}</Link>)}
          </div>
        </section>)}
      </div>}
    </section>
  );
}

function CourseList({ travel = false }: { travel?: boolean }) {
  const [q, setQ] = useState("");
  const [params, setParams] = useSearchParams();
  const options = academyCatalogue.filter(
    (c) =>
      !travel || isTravelCourse(c.id),
  );
  const name = (c: (typeof options)[number]) =>
    c.title;
  const [track,setTrack]=useState("");
  const rows = options.filter((c) => (!track || c.track===track) &&
    [c.title, name(c), c.code, c.track, c.level, ...c.topics]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  const course = options.find((c) => c.code === params.get("course"));
  const enrol = (code: string, title: string) =>
    enquiry(code + " · " + title, travel ? "travel" : "aviation");
  function open(code?: string) {
    const next = new URLSearchParams(params);
    if (code) next.set("course", code);
    else next.delete("course");
    setParams(next);
  }
  if (params.has("course") && !course) return <section role="alert">That course is unavailable in this school. <button className="min-h-11 underline" onClick={() => open()}>View all courses</button></section>;
  if (course)
    return (
      <section
        className="my-8 min-w-0 rounded-2xl border bg-card p-5 sm:p-8"
        aria-label={"Course information"}
      >
        <button
          type="button"
          className="mb-4 min-h-11 font-semibold text-primary underline"
          onClick={() => open()}
        >
          ← {"All courses"}
        </button>
        <p className="text-sm font-medium">
          {course.code} · {course.level}
        </p>
        <h2 className="my-3 text-2xl font-bold">{name(course)}</h2>
        
        <p>{course.description}</p>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div>
            <h3 className="font-semibold">
              {"What you’ll cover"}
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {course.topics.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
          <div className="space-y-3">
            <h3 className="font-semibold">
              {"Course and delivery"}
            </h3>
            <p>{course.detail}</p>
            <p>
              {"Classroom or online, subject to the cohort. A tutor assigns lessons, practical work and feedback through your learning account."}
            </p>
            <h3 className="font-semibold">
              {"Entry and fees"}
            </h3>
            <p>
              {"Ask for entry requirements, location, duration, next intake, tuition price and separate exam costs before applying."}
            </p>
            <p>
              {"Independent study pathway. Official assessment, accreditation, funding and placements require separate confirmation."}
            </p>
            <Link
              className="inline-flex min-h-12 items-center rounded-xl bg-primary px-5 font-semibold text-primary-foreground"
              to={enrol(course.code, name(course))}
            >
              {"Enquire about this course"}
            </Link>
          </div>
        </div>
      </section>
    );
  return (
    <section className="my-8" id="course-list">
      <h2 className="text-2xl font-bold">
        {travel ? "Travel courses" : "Aviation courses"}
      </h2>
      <p className="my-3">
        {"Compare subjects, course content and entry information. External qualifications and funding are subject to approval."}
      </p>
      <input
        className="mb-3 min-h-12 w-full rounded-xl border bg-background px-4"
        aria-label={"Search courses"}
        placeholder={
          "Search by subject, level or skill"
        }
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <select aria-label="Course track" value={track} onChange={e=>setTrack(e.target.value)} className="min-h-12 w-full min-w-0 rounded-xl border bg-background px-3 sm:w-auto">
          <option value="">All tracks</option>
          {[...new Set(options.map(c=>c.track))].map(t=><option key={t} value={t}>{t}</option>)}
        </select>
        {(q||track)&&<button type="button" className="min-h-11 px-3 font-semibold underline" onClick={()=>{setTrack("");setQ("")}}>Clear filters</button>}
      </div>
      <p role="status">
        {rows.length} {"courses"}
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((c) => (
          <article
            key={c.code}
            className="flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-5 text-card-foreground shadow-sm"
          >
            <span className="text-sm font-semibold text-primary">
              {c.code} · {c.level}
            </span>
            <h3 className="text-lg font-semibold">{name(c)}</h3>
            <p className="text-sm text-muted-foreground">
              {c.description}
            </p>
            <Link
              className="mt-auto inline-flex min-h-11 items-center font-semibold text-primary underline"
              to={"?course=" + c.code}
            >
              {"View course information"} →
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}

export default function SchoolPage({slug,catalogue,practice}: {slug?: string; catalogue?: boolean; practice?:boolean}) {
  const [params] = useSearchParams();
  const academy = slug === "travel" || slug === "aviation";
  const school = schools.find(item => item.slug === slug);
  return <div className="public-site min-h-dvh bg-background">
    <PublicNav />
    <main id="main-content" className={school ? "mx-auto max-w-7xl px-4 pb-24 pt-5 sm:px-8" : "pb-24"}>
      {practice && slug==="aviation" ? <>
        <Link className="inline-flex min-h-12 items-center underline" to="/schools/aviation">Back to Aviation Academy</Link>
        <h1 className="text-center text-3xl font-semibold">Airport passenger service practice</h1>
        <AcademyPractice subject="aviation" />
        <div className="flex flex-wrap justify-center gap-5">
        <Link className="inline-flex min-h-12 items-center font-semibold underline" to="/schools/aviation/courses">View aviation courses</Link>
        <Link className="inline-flex min-h-12 items-center rounded-full bg-[#1455bd] px-5 font-bold text-white" to="/study-with-us?school=aviation">Study with us</Link></div>
      </> : academy && (catalogue || params.has("course")) ? <>
        <Link className="inline-flex min-h-12 items-center underline" to={"/schools/"+slug}>Back to school</Link>
        <h1 className="text-3xl font-semibold">{school?.title}</h1>
        <CourseList key={slug} travel={slug==="travel"} />
        {slug==="aviation" && <Link className="inline-flex min-h-12 items-center py-3 font-semibold underline" to="/schools/aviation/labs">Try passenger service practice</Link>}
      </> : !school ? <>
        <h1 className="sr-only">UniPathway schools</h1>
        <SchoolDirectory contact />
      </> : <>
        <Link className="mb-4 inline-flex min-h-12 items-center gap-2 font-semibold" to="/schools">
          <ArrowLeft size={18} aria-hidden />All schools
        </Link>
        <header className="rounded-3xl bg-gradient-to-br from-[#0d2944] via-[#103754] to-[#075448] p-6 text-white sm:p-10">
          <school.icon size={54} className="rounded-2xl bg-white/10 p-3 text-emerald-200 ring-1 ring-white/20" aria-hidden />
          <h1 className="my-5 text-3xl font-bold tracking-tight sm:text-5xl">{school.title}</h1>
          <p className="max-w-3xl text-lg">{school.description}</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link className="rounded-full px-5 py-3 font-bold ring-1 ring-white/60 bg-[#1455bd] text-white hover:bg-[#103f91] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary" to={"/study-with-us?school="+school.slug}>Study with us</Link>
            {academy && <Link className="py-3 font-semibold underline" to={"/schools/"+slug+"/courses"}>View course information</Link>}
            {school.path && <Link className="inline-flex min-h-12 items-center font-semibold underline" to={school.path}>
              {school.path.startsWith("/qualifications") ? "Browse qualifications" : "View course details"}
            </Link>}
            {slug === "finance" && <Link className="py-3 underline" to="/trading-academy">Quantminster Academy</Link>}
            {slug === "languages" && <Link className="py-3 underline" to="/german-preparation">German preparation</Link>}
            <Link className="inline-flex min-h-12 items-center rounded-xl bg-background px-5 font-semibold text-foreground" to={registerInterestUrl(school.area)}>
            {school.path && routePhase(school.path) === 1 ? "Enquire about enrolment" : "Register interest"}
            </Link>
          </div>
        </header>
        <Link to={"/find-a-course?school="+school.slug} className="mt-5 flex items-center gap-4 rounded-2xl border bg-card p-5 shadow-sm hover:border-primary">
          <Calculator className="size-7 shrink-0 text-primary" aria-hidden/>
          <span><strong className="block">Compare online and in-class fees</strong>
          <span className="text-sm text-muted-foreground">See course details, guide prices and options for requesting a quote.</span></span>
          <ArrowUpRight aria-hidden className="ml-auto shrink-0"/>
        </Link>
        {slug === "tuition" && <div className="mt-6"><ClassLinks /></div>}
        <div className="mt-8 grid gap-8 md:grid-cols-2">
          <section>
            <h2 className="text-2xl font-semibold">Subjects of interest</h2>
            <p className="my-3 text-muted-foreground">Choose a subject to ask admissions about availability, fees and teaching staff.</p>
            <ul className="divide-y">{school.topics.map(topic => <li key={topic}>
              <Link className="flex min-h-12 items-center justify-between gap-2 py-3 font-semibold text-primary hover:underline"
                to={"/contact?" + new URLSearchParams({subject:"Course Enquiry",area:school.area,course:school.title+" – "+topic})+"#contact-form"}>
                {topic}<ArrowUpRight size={18} aria-hidden />
              </Link>
            </li>)}</ul>
          </section>
          <section className="rounded-2xl bg-muted p-6">
            <h2 className="text-xl font-semibold">Before you enrol</h2>
            <p className="mt-3">Ask about entry requirements, your teacher’s experience and online or in-person timetables. Admissions must confirm your place before you can start.</p>
            <Link className="block py-3 font-semibold underline" to={"/contact?" + new URLSearchParams({area:school.area,course:school.title+" – teaching staff and class times"})+"#contact-form"}>Ask about teachers and class times</Link>
            <Link className="inline-flex min-h-12 items-center font-semibold underline" to="/login">Sign in to the learning portal</Link>
            <div className="flex flex-wrap gap-x-5">
              <Link className="py-3 underline" to="/student/courses">My enrolled courses</Link>
              <Link className="py-3 underline" to="/lecturer/teaching">My teaching</Link>
            </div>
            <h2 className="mt-5 text-xl font-semibold">Teaching and jobs</h2>
            <div className="flex flex-wrap gap-x-6">
              <Link className="py-3 underline" to={"/teach-with-us?school="+slug}>Teach with UniPathway</Link>
              <Link className="py-3 underline" to={"/jobs?school="+slug}>Jobs and opportunities</Link>
            </div>
          </section>
        </div>
      </>}
    </main>
    <PublicFooter />
  </div>;
}
