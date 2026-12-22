import { academyCatalogue } from "./academyCatalogue";
import { useSearchParams } from "react-router-dom";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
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
  GraduationCap,
  LineChart,
} from "lucide-react";

const de: boolean = false;
const brand = "UniPathway";

type School = {
  slug: string;
  title: string;
  icon: typeof Plane;
  topics: string[];

  host: string;
  path: string;
  occupation?: string;
  guide?: string;
};
const schools: School[] = [
  {
    slug: "finance",
    title: "School of Accounting & Finance",
    icon: Calculator,
    topics: ["Accounting", "ACCA preparation", "Bookkeeping"],

    host: "Explore an accounts assistant project with a supervised finance team.",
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
    ],

    host: "Explore supervised observation with an airport team, airline, private operator or handling company.",
    path: "/schools/aviation/courses",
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

    host: "Ask a tour operator, hotel or travel agency for a supervised itinerary and reservations project.",
    path: "/schools/travel/courses",
  },
  {
    slug: "beauty",
    title: "Beauty & Wellness Academy",
    icon: Sparkles,
    topics: ["Salon service", "Hygiene", "Client care", "Beauty business"],

    host: "Explore salon reception, stock planning and supervised customer service. No invasive procedures or treatment certification.",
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

    host: "Explore non-clinical administration and supervised care service observation. No clinical practice is authorised.",
    path: "/qualifications",
  },
  {
    slug: "business",
    title: "School of Business & Management",
    icon: Briefcase,
    topics: ["Enterprise", "Management", "Marketing"],

    host: "Request a supervised sales, administration or operations project with a local employer.",
    path: "/qualifications",
  },
  {
    slug: "technology",
    title: "School of Technology",
    icon: Monitor,
    topics: ["AI", "Software engineering", "Cloud and IT"],

    host: "Build a fictional demo for a software team and request feedback.",
    path: "/tech-academy",
  },
  {
    slug: "languages",
    title: "School of Languages",
    icon: Languages,
    topics: ["IELTS", "English", "German"],

    host: "Seek a supervised multilingual customer service project.",
    path: "/ielts-preparation",
  },
  {
    slug: "tuition",
    title: "School of Academic Studies",
    icon: BookOpen,
    topics: ["Matric", "FSc", "O and A levels"],

    host: "Ask about supervised peer tutoring and age-appropriate career visits.",
    path: "/tuition",
  },
  {
    slug: "construction",
    title: "School of Construction & Surveying",
    icon: Building,
    topics: ["Quantity surveying", "Estimating", "BOQ"],

    host: "Ask a quantity surveyor for a supervised measurement task using fictional drawings.",
    path: "/quantity-surveying",
  },
  {
    slug: "creative",
    title: "School of Creative Arts",
    icon: Palette,
    topics: ["Design", "Crafts", "Sewing"],

    host: "Develop a portfolio brief with a craft studio or textiles business.",
    path: "/creative-crafts",
  },
  {
    slug: "markets",
    title: "School of Financial Markets",
    icon: LineChart,
    topics: ["Economics", "Risk", "Simulated trading"],

    host: "Explore research and reporting tasks with a finance mentor.",
    path: "/trading-academy",
  },
  {
    slug: "international",
    title: "School of International Studies",
    icon: GraduationCap,
    topics: ["University preparation", "Admissions", "Study abroad"],

    host: "Ask a student services team about a supervised research project.",
    path: "/international-study",
  },
];

export function SchoolDirectory() {
  const [search, setSearch] = useState("");
  const matches = schools.filter((s) =>
    [s.title, ...s.topics, s.host]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  return (
    <section
      className="mx-auto w-full max-w-7xl scroll-mt-24 px-4 py-10 sm:px-6"
      id="study-schools"
      aria-labelledby="study-schools-title"
    >
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-primary">
            {brand} · PK
          </p>
          <h2
            className="mt-2 text-3xl font-bold tracking-tight"
            id="study-schools-title"
          >
            {de ? "Fachbereiche und Akademien" : "Explore our schools"}
          </h2>
        </div>
        <input
          type="search"
          className="min-h-12 w-full rounded-xl border bg-background px-4 text-base sm:w-72"
          aria-label={de ? "Fachbereich finden" : "Find a school"}
          placeholder={
            de ? "Fach oder Beruf suchen" : "Search by school or skill"
          }
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {matches.map(({ slug, title, icon: Icon, topics }) => (
          <Link
            key={slug}
            to={"/schools/" + slug}
            className="group flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-5 text-card-foreground shadow-sm transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="flex items-center justify-between">
              <span className="rounded-xl bg-primary/10 p-3 text-primary">
                <Icon size={22} aria-hidden />
              </span>
              <ArrowUpRight size={19} aria-hidden />
            </span>
            <h3 className="text-lg font-semibold leading-tight">{title}</h3>
            <span className="text-sm leading-relaxed text-muted-foreground">
              {topics.join(" · ")}
            </span>
          </Link>
        ))}
      </div>
      {!matches.length && (
        <button
          type="button"
          className="min-h-12 underline"
          onClick={() => setSearch("")}
        >
          {de
            ? "Keine Treffer – alle anzeigen"
            : "No matches · Show all schools"}
        </button>
      )}
      <p className="mt-4 text-sm text-muted-foreground">
        {de
          ? "Kursinformationen und Berufsorientierung. Termine, Praxisplätze und Förderung sind vorab zu klären."
          : "Explore subjects and course information. Confirm current courses, employer places and funding with the school."}
      </p>
    </section>
  );
}

const labs: [number, string, string][] = [
  [0, "NCFE • Aviation Operations on the Ground (Knowledge)", "L2"],
  [1, "NCFE • Introduction to Cabin Crew", "L2"],
  [2, "NCFE • Travel and Tourism, Aviation certificate", "L3"],
  [3, "NCFE • Travel and Tourism, Aviation diploma", "L3"],
  [4, "OTHM • Airline, Airport and Aviation Management", "L4"],
  [5, "OTHM • Airline, Airport and Aviation Management", "L5"],
  [6, "OTHM • Logistics and Supply Chain Management", "L6"],
  [7, "OTHM • Logistics and Supply Chain Management", "L7"],
  [8, "Passenger Ground Services", "IATA"],
  [9, "Airport Ramp Services with IGOM", "IATA"],
  [10, "Foundation in Travel and Tourism with Amadeus", "IATA"],
  [11, "Cargo Introductory Diploma", "IATA"],
  [12, "Airport services and accessibility", "Professional"],
  [13, "Cabin hospitality and aviation English", "Professional"],
  [14, "Flight planning and dispatch", "Professional"],
  [15, "Airline operations control", "Professional"],
  [16, "Private jet handling and VIP concierge", "Professional"],
  [17, "Charter brokerage and scheduling", "Professional"],
  [18, "Air cargo and freight forwarding", "Professional"],
  [19, "Airline systems and reservations", "Professional"],
  [20, "Airport IT, data and AI", "Professional"],
  [21, "Defensive IT and software testing", "Professional"],
  [22, "Rail, transfers and airline retail", "Professional"],
  [23, "Aviation German and workplace communication", "Professional"],
  [24, "Human factors and safety awareness", "Professional"],
  [25, "Amadeus, Sabre and Travelport reservations", "Certification"],
  [26, "Microsoft Power BI data analysis", "Certification"],
  [27, "AWS cloud foundations", "Certification"],
  [28, "CompTIA IT support", "Certification"],
];
function CourseList({ travel = false }: { travel?: boolean }) {
  const [q, setQ] = useState("");
  const [params, setParams] = useSearchParams();
  const options = academyCatalogue.filter(
    (c) =>
      !travel || [2, 3, 8, 10, 12, 13, 16, 17, 19, 22, 23, 25].includes(c.id),
  );
  const name = (c: (typeof options)[number]) =>
    de ? labs.find((row) => row[0] === c.id)?.[1] || c.title : c.title;
  const rows = options.filter((c) =>
    [c.title, name(c), c.code, c.track, c.level, ...c.topics]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );
  const course = options.find((c) => c.code === params.get("course"));
  const enrol = (code: string, title: string) =>
    "/contact?source=programme&brief=" +
    encodeURIComponent("Programme enquiry: " + code + " · " + title);
  function open(code?: string) {
    const next = new URLSearchParams(params);
    if (code) next.set("course", code);
    else next.delete("course");
    setParams(next);
  }
  if (course)
    return (
      <section
        className="my-8 min-w-0 rounded-2xl border bg-card p-5 sm:p-8"
        aria-label={de ? "Kursbeschreibung" : "Course information"}
      >
        <button
          type="button"
          className="mb-4 min-h-11 font-semibold text-primary underline"
          onClick={() => open()}
        >
          ← {de ? "Zur Kursübersicht" : "All courses"}
        </button>
        <p className="text-sm font-medium">
          {course.code} · {course.level}
        </p>
        <h2 className="my-3 text-2xl font-bold">{name(course)}</h2>
        {de && (
          <p className="mb-3">
            Fachunterricht auf Englisch. Die Kursbezeichnung beschreibt die
            Vorbereitung. Anerkennung, Prüfung und Förderung bitte vor der
            Anmeldung klären.
          </p>
        )}
        <p>{course.description}</p>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div>
            <h3 className="font-semibold">
              {de ? "Themen" : "What you’ll cover"}
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {course.topics.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
          <div className="space-y-3">
            <h3 className="font-semibold">
              {de ? "Organisation" : "Course and delivery"}
            </h3>
            <p>{course.detail}</p>
            <p>
              {de
                ? "Präsenzunterricht oder online je nach Gruppe. Die Lehrkraft gibt das Lernmaterial nach Anmeldung frei."
                : "Classroom or online, subject to the cohort. A tutor assigns lessons, practical work and feedback through your learning account."}
            </p>
            <h3 className="font-semibold">
              {de ? "Zugang und Kosten" : "Entry and fees"}
            </h3>
            <p>
              {de
                ? "Vorkenntnisse, Termine, Dauer, Unterrichtsgebühr und externe Prüfungskosten vorab anfragen."
                : "Ask for entry requirements, location, duration, next intake, tuition price and separate exam costs before applying."}
            </p>
            <p>
              {de
                ? "Keine Zusage für Abschluss oder Praktikum."
                : "Independent study pathway. Official assessment, accreditation, funding and placements require separate confirmation."}
            </p>
            <Link
              className="inline-flex min-h-12 items-center rounded-xl bg-primary px-5 font-semibold text-primary-foreground"
              to={enrol(course.code, name(course))}
            >
              {de ? "Kurs anfragen" : "Enquire about this course"}
            </Link>
          </div>
        </div>
      </section>
    );
  return (
    <section className="my-8" id="course-list">
      <h2 className="text-2xl font-bold">
        {de ? "Kursübersicht" : travel ? "Travel courses" : "Aviation courses"}
      </h2>
      <p className="my-3">
        {de
          ? "Kursinhalte und Lernwege vergleichen. Externe Abschlüsse und Förderung sind gesondert zu klären."
          : "Compare subjects, course content and entry information. External qualifications and funding are subject to approval."}
      </p>
      <input
        className="mb-3 min-h-12 w-full rounded-xl border bg-background px-4"
        aria-label={de ? "Kurse suchen" : "Search courses"}
        placeholder={
          de ? "Fach oder Kurs suchen" : "Search by subject, level or skill"
        }
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <p role="status">
        {rows.length} {de ? "Kurse" : "courses"}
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
              {de
                ? "Unterrichtssprache Englisch · " + c.topics.length + " Themen"
                : c.description}
            </p>
            <Link
              className="mt-auto inline-flex min-h-11 items-center font-semibold text-primary underline"
              to={"?course=" + c.code}
            >
              {de ? "Kursdetails" : "View course information"} →
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}

export default function SchoolPage({
  slug,
  labsOnly,
}: {
  slug?: string;
  labsOnly?: boolean;
}) {
  const school = schools.find((s) => s.slug === slug);
  const aviation = slug === "aviation",
    travel = slug === "travel";
  const [infoParams] = useSearchParams();
  return (
    <main
      className="mx-auto min-h-screen w-full max-w-7xl px-4 pb-28 pt-10 sm:px-8"
      lang={de ? "de" : "en"}
    >
      <nav
        aria-label={de ? "Orientierung" : "School navigation"}
        className="mb-6 flex flex-wrap gap-x-6 font-medium"
      >
        <Link className="inline-flex min-h-12 items-center gap-2" to="/">
          <ArrowLeft size={18} />
          {brand}
        </Link>
        <Link className="inline-flex min-h-12 items-center" to="/schools">
          {de ? "Alle Fachbereiche" : "All schools"}
        </Link>
      </nav>
      {labsOnly || ((aviation || travel) && infoParams.has("course")) ? (
        <CourseList travel={travel} />
      ) : !school ? (
        <>
          <h1 className="text-3xl font-bold">{brand}</h1>
          <SchoolDirectory />
        </>
      ) : (
        <>
          <section className="rounded-3xl bg-primary p-6 text-primary-foreground sm:p-10">
            <school.icon size={36} aria-hidden />
            <h1 className="my-5 text-3xl font-bold tracking-tight sm:text-5xl">
              {school.title}
            </h1>
            <p className="mb-6 max-w-3xl text-lg">
              {school.topics.join(" · ")}
            </p>
            <div className="flex flex-wrap items-center gap-5">
              <Link
                className="inline-flex min-h-12 items-center rounded-xl bg-background px-5 font-semibold text-foreground"
                to={school.path}
              >
                {aviation
                  ? de
                    ? "Luftfahrtkurse"
                    : "All aviation courses"
                  : travel
                    ? de
                      ? "Reisekurse"
                      : "Travel courses"
                    : de
                      ? "Angebote ansehen"
                      : "Explore options"}
              </Link>
            </div>
          </section>
          <div className="my-6 grid gap-5 md:grid-cols-2">
            <section className="rounded-2xl border p-6">
              <h2 className="mb-3 text-xl font-bold">
                {de ? "Unterricht und Beratung" : "How you’ll study"}
              </h2>
              <p>
                {de
                  ? "Die Schule berät zu Einstieg, Präsenzunterricht und Online-Terminen. Aufgaben und Rückmeldungen erhalten Sie nach der Anmeldung im Lernbereich."
                  : "Ask the school about classroom and online options, entry requirements and course fees. Enrolled learners receive assignments and feedback in their private learning area."}
              </p>
              <ul className="mt-4 list-disc pl-5">
                {school.topics.map((topic) => (
                  <li key={topic}>{topic}</li>
                ))}
              </ul>
            </section>
            <section className="rounded-2xl border p-6">
              <h2 className="mb-3 text-xl font-bold">
                {de ? "Berufseinstieg und Praktikum" : "Work experience"}
              </h2>
              <p>{school.host}</p>
              {slug === "languages" && (
                <Link className="block py-3 underline" to="/german-preparation">
                  German preparation
                </Link>
              )}
              {school.guide && (
                <a
                  href={school.guide}
                  className="mt-3 inline-block py-3 font-semibold underline"
                >
                  {school.occupation} ↗
                </a>
              )}
              <p className="mt-3 text-sm text-muted-foreground">
                {de
                  ? "Ausbildung mit Betrieb und Berufsschule klären. Für einen Bildungsgutschein vor Beginn die individuelle Förderfähigkeit sowie die Zulassung von Träger und Maßnahme prüfen."
                  : "Ask about supervised tasks, access, insurance and feedback. No placement, qualification or funding is guaranteed."}
              </p>
            </section>
          </div>
          {(aviation || travel) && <CourseList travel={travel} />}
          <div className="sticky bottom-2 mt-8 flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-background p-3 shadow-lg">
            <Link to="/schools" className="py-3 font-semibold">
              {de ? "Fachbereiche" : "Schools"}
            </Link>
            <Link
              to="/contact"
              className="rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground"
            >
              {de ? "Beratung anfragen" : "Enquire"}
            </Link>
          </div>
        </>
      )}
    </main>
  );
}
