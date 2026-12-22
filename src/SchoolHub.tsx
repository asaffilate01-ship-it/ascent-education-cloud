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
const base = "https://itechlounge.co.uk/aviation.html?country=PK#";
type School = {
  slug: string;
  title: string;
  icon: typeof Plane;
  topics: string[];
  scenario: string;
  answer: string;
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
    scenario: "Reconcile a fictional cashbook against a statement.",
    answer:
      "Match amounts and dates, then list outstanding items and duplicates separately.",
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
    scenario:
      "A boarding list and a gate count differ by one. What would you record in a fictional shift handover?",
    answer:
      "Record both counts, the source and time. Flag the discrepancy to the duty lead and request a confirmed reconciliation.",
    host: "Explore supervised observation with an airport team, airline, private operator or handling company.",
    path: "/schools/aviation/labs",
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
    scenario:
      "A delayed flight breaks a rail connection. Prepare two alternatives for a fictional customer.",
    answer:
      "Check change conditions, accessible transfer time and the full price. Obtain agreement before any change.",
    host: "Ask a tour operator, hotel or travel agency for a supervised itinerary and reservations project.",
    path: "/schools/aviation",
  },
  {
    slug: "beauty",
    title: "Beauty & Wellness Academy",
    icon: Sparkles,
    topics: ["Salon service", "Hygiene", "Client care", "Beauty business"],
    scenario:
      "Plan a salon timetable for three appointments using two workstations.",
    answer:
      "Allow for setup, cleaning and staff breaks. Check the plan with a supervisor before confirming times.",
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
    scenario:
      "A caller asks for a fictional client’s appointment details. What must be checked?",
    answer:
      "Protect confidentiality, verify the approved contact route and ask the authorised lead when unsure.",
    host: "Explore non-clinical administration and supervised care service observation. No clinical practice is authorised.",
    path: "/qualifications",
  },
  {
    slug: "business",
    title: "School of Business & Management",
    icon: Briefcase,
    topics: ["Enterprise", "Management", "Marketing"],
    scenario:
      "A small supplier receives twice its usual orders. Draft a fulfilment plan.",
    answer:
      "Compare demand to capacity. Prioritise confirmed delivery dates and report shortfalls.",
    host: "Request a supervised sales, administration or operations project with a local employer.",
    path: "/qualifications",
  },
  {
    slug: "technology",
    title: "School of Technology",
    icon: Monitor,
    topics: ["AI", "Software engineering", "Cloud and IT"],
    scenario: "Write acceptance checks for a classroom booking screen.",
    answer:
      "Cover availability, conflicting requests and accessible error messages.",
    host: "Build a fictional demo for a software team and request feedback.",
    path: "/tech-academy",
  },
  {
    slug: "languages",
    title: "School of Languages",
    icon: Languages,
    topics: ["IELTS", "English", "German"],
    scenario: "Explain a change of meeting time in two short sentences.",
    answer: "State the new time and date clearly. Ask the reader to confirm.",
    host: "Seek a supervised multilingual customer service project.",
    path: "/ielts-preparation",
  },
  {
    slug: "tuition",
    title: "School of Academic Studies",
    icon: BookOpen,
    topics: ["Matric", "FSc", "O and A levels"],
    scenario: "Create a seven-day revision timetable for two subjects.",
    answer:
      "Space study blocks, include breaks and review mistakes before the next practice paper.",
    host: "Ask about supervised peer tutoring and age-appropriate career visits.",
    path: "/tuition",
  },
  {
    slug: "construction",
    title: "School of Construction & Surveying",
    icon: Building,
    topics: ["Quantity surveying", "Estimating", "BOQ"],
    scenario: "Find the floor area of a four by five metre room.",
    answer:
      "Multiply length and width to get 20 square metres. Record units and state any exclusions.",
    host: "Ask a quantity surveyor for a supervised measurement task using fictional drawings.",
    path: "/quantity-surveying",
  },
  {
    slug: "creative",
    title: "School of Creative Arts",
    icon: Palette,
    topics: ["Design", "Crafts", "Sewing"],
    scenario: "Prepare a cost sheet for ten handmade bags.",
    answer:
      "Include material waste, time, packaging and delivery before pricing each item.",
    host: "Develop a portfolio brief with a craft studio or textiles business.",
    path: "/creative-crafts",
  },
  {
    slug: "markets",
    title: "School of Financial Markets",
    icon: LineChart,
    topics: ["Economics", "Risk", "Simulated trading"],
    scenario:
      "Explain why one successful practice trade cannot establish skill.",
    answer:
      "One result may be chance. Compare a longer record, losses and costs using simulated data only.",
    host: "Explore research and reporting tasks with a finance mentor.",
    path: "/trading-academy",
  },
  {
    slug: "international",
    title: "School of International Studies",
    icon: GraduationCap,
    topics: ["University preparation", "Admissions", "Study abroad"],
    scenario: "Compare two programme entry requirements.",
    answer:
      "Use current university information and separate mandatory conditions from preferences.",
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
          ? "Berufsorientierung und Übungsangebote. Termine, Praxisplätze und Förderung sind vorab zu klären."
          : "Explore subjects and sample activities. Confirm current courses, employer places and funding with the school."}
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
function Practice() {
  const [q, setQ] = useState("");
  const [saved, setSaved] = useState<number[]>(() => {
    try {
      const ids = JSON.parse(sessionStorage.getItem("school-plan-PK") || "[]");
      return labs
        .filter(([id]) => Array.isArray(ids) && ids.includes(id))
        .map(([id]) => id);
    } catch {
      return [];
    }
  });
  const [only, setOnly] = useState(false);
  function toggle(id: number) {
    const next = saved.includes(id)
      ? saved.filter((x) => x !== id)
      : [...saved, id];
    setSaved(next);
    try {
      sessionStorage.setItem("school-plan-PK", JSON.stringify(next));
    } catch {
      /* Keep this view usable without storage. */
    }
  }
  const rows = labs.filter(
    ([id, title, level]) =>
      (!only || saved.includes(id)) &&
      (title + " " + level).toLowerCase().includes(q.toLowerCase().trim()),
  );
  return (
    <section id="practice" className="mt-8 scroll-mt-24">
      <h2 className="text-2xl font-bold">
        {de ? "Luftfahrtlabore" : "Aviation practice library"}
      </h2>
      <p className="my-3">
        {de
          ? "Unabhängige Übungen auf Englisch. Keine offizielle Prüfung."
          : "Independent exercises and mock exams. No official award or licence credit."}
      </p>
      <div className="mb-5 flex flex-wrap gap-3">
        <input
          className="min-h-12 w-full rounded-xl border bg-background px-4 sm:w-72"
          aria-label={de ? "Übungen suchen" : "Search practice"}
          value={q}
          placeholder={de ? "z. B. Flugplanung" : "e.g. IATA, dispatch"}
          type="search"
          onChange={(e) => setQ(e.target.value)}
        />
        <button
          className="min-h-12 rounded-xl border px-4"
          type="button"
          aria-pressed={only}
          onClick={() => setOnly(!only)}
        >
          {only
            ? de
              ? "Alle anzeigen"
              : "Show all"
            : de
              ? "Merkliste"
              : "Saved"}{" "}
          ({saved.length})
        </button>
      </div>
      <p role="status">
        {rows.length} {de ? "Lernwege" : "study routes"}
      </p>
      <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map(([id, title, level]) => (
          <article
            key={id}
            className="flex flex-col gap-3 rounded-2xl border bg-card p-5 text-card-foreground"
          >
            <span className="text-sm font-semibold text-primary">{level}</span>
            <h3 className="font-semibold">{title}</h3>
            <div className="mt-auto flex flex-wrap items-center gap-x-4 text-sm font-semibold">
              <a
                referrerPolicy="no-referrer"
                className="py-3 underline"
                href={base + "9/" + id}
              >
                {de ? "Lernen & Test" : "Study & mock"}
              </a>
              <a
                referrerPolicy="no-referrer"
                className="py-3 underline"
                href={base + "10/" + id}
              >
                {de ? "Übung" : "Lab"}
              </a>
              <button
                type="button"
                aria-pressed={saved.includes(id)}
                className="min-h-11 rounded-lg border px-3"
                onClick={() => toggle(id)}
              >
                {saved.includes(id)
                  ? de
                    ? "Entfernen"
                    : "Remove"
                  : de
                    ? "Merken"
                    : "Save"}
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
function SubjectWorkshop({ slug }: { slug: string }) {
  const [result, setResult] = useState<number | null>(null);
  const examples: Record<string, [string, string[], number, string]> = de
    ? {
        travel: [
          "Eine Reise kostet 310 € für den Flug und 95 € je Hotelnacht. Wie hoch ist die Summe für zwei Nächte?",
          ["405 €", "500 €", "595 €"],
          1,
          "310 € + 2 × 95 € = 500 €. Weitere Leistungen vor der Buchung prüfen.",
        ],
        health: [
          "Wie üben Sie die Aufnahme am Empfang?",
          [
            "Mit echten Patientendaten",
            "Mit einem Foto einer Patientenakte",
            "Mit einem frei erfundenen Fall",
          ],
          2,
          "Für Unterricht und Rollenspiele nur fiktive Daten verwenden.",
        ],
        beauty: [
          "Für einen Termin sind 35 Minuten und danach 10 Minuten für die Vorbereitung vorgesehen. Wann ist der Platz ab 10 Uhr wieder frei?",
          ["10.45 Uhr", "10.35 Uhr", "10.40 Uhr"],
          0,
          "35 + 10 = 45 Minuten. Die Vorbereitungszeit gehört in den Kalender.",
        ],
        aviation: [
          "Im Übungsflugplan steht 15.00 UTC, am Zielort gilt UTC+2. Welche Ortszeit ist das?",
          ["13.00 Uhr", "17.00 Uhr", "15.00 Uhr"],
          1,
          "Zum UTC-Wert zwei Stunden addieren. In der Übergabe die Zeitzone nennen.",
        ],
      }
    : {
        travel: [
          "A fictional itinerary includes a 310-unit fare and two hotel nights at 95 units each. What is the total?",
          ["405", "500", "595"],
          1,
          "310 + 2 × 95 = 500 units. Check exclusions before quoting.",
        ],
        health: [
          "Which record should you use for a reception role-play?",
          [
            "A real patient file",
            "A photo of an appointment list",
            "A fictional case",
          ],
          2,
          "Use fictional data and keep personal information out of learning exercises.",
        ],
        beauty: [
          "A 35-minute appointment starts at 10am and needs 10 minutes of reset time. When is the room free?",
          ["10.45am", "10.35am", "10.40am"],
          0,
          "35 + 10 = 45 minutes. Allow for preparation before the next booking.",
        ],
        aviation: [
          "A fictional arrival is at 15:00 UTC in a UTC+2 location. What time is it locally?",
          ["13:00", "17:00", "15:00"],
          1,
          "Add the two-hour offset and label the time zone in your handover.",
        ],
      };
  const quiz = examples[slug];
  if (!quiz) return null;
  return (
    <fieldset className="my-6 min-w-0 rounded-2xl border p-5">
      <legend className="px-2 font-bold">
        {de ? "Wissen testen" : "Quick knowledge check"}
      </legend>
      <p>{quiz[0]}</p>
      <div className="my-4 flex flex-wrap gap-3">
        {quiz[1].map((option, i) => (
          <button
            type="button"
            key={option}
            className="min-h-12 rounded-xl border px-4 font-medium aria-pressed:bg-primary aria-pressed:text-primary-foreground"
            aria-pressed={result === i}
            onClick={() => setResult(i)}
          >
            {option}
          </button>
        ))}
      </div>
      <p role="status">
        {result === null
          ? ""
          : result === quiz[2]
            ? (de ? "Richtig. " : "Correct. ") + quiz[3]
            : de
              ? "Noch einmal versuchen."
              : "Try again. Review the example above."}
      </p>
    </fieldset>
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
      {labsOnly ? (
        <Practice />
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
                    ? "Alle Luftfahrtübungen"
                    : "All aviation exercises"
                  : travel
                    ? de
                      ? "Luftfahrtakademie"
                      : "Aviation Academy"
                    : de
                      ? "Angebote ansehen"
                      : "Explore options"}
              </Link>
              {(aviation || travel) && (
                <a
                  className="py-3 underline"
                  href={aviation ? "#practice" : base + "10/desk"}
                >
                  {de ? "Zum Praxistraining" : "Open practical training"}
                </a>
              )}
            </div>
          </section>
          <div className="my-6 grid gap-5 md:grid-cols-2">
            <section className="rounded-2xl border p-6">
              <h2 className="mb-3 text-xl font-bold">
                {de ? "Praxisaufgabe" : "Try a classroom activity"}
              </h2>
              <p>{school.scenario}</p>
              <details className="mt-4">
                <summary className="cursor-pointer py-3 font-semibold text-primary">
                  {de ? "Lösung vergleichen" : "Compare your approach"}
                </summary>
                <p>{school.answer}</p>
              </details>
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
          <SubjectWorkshop slug={school.slug} />
          {(aviation || travel) && (
            <div className="flex flex-wrap gap-4">
              {[
                [12, de ? "Lernplan" : "Study dashboard"],
                [2, "IATA"],
                [5, de ? "Praktikum" : "Placements"],
                [8, de ? "Anerkennung" : "Approvals"],
                [
                  travel ? "9/10" : "4",
                  travel ? "Amadeus" : de ? "Flugdienstberatung" : "Dispatch",
                ],
              ].map(([key, label]) => (
                <a
                  className="py-3 font-semibold underline"
                  referrerPolicy="no-referrer"
                  key={key}
                  href={base + key}
                >
                  {label} ↗
                </a>
              ))}
            </div>
          )}
          {aviation && (
            <>
              <a className="inline-block py-3 underline" href={base + "11"}>
                Pakistan dispatch training and OJT planner
              </a>
              <Practice />
            </>
          )}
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
