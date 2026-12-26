import type { FeeMode, FeeProgramme } from './januaryFees';
export const technologyTopics: Record<string, string> = {
  design: 'Map a user journey, sketch wireframes and test an interactive mobile interface with feedback.',
  intro:
    'Start with variables, decisions and loops. Build a small program and practise finding errors.',
  python:
    'Use Python functions and collections to work with files, automate tasks and build a small project.',
  web: 'Build responsive pages with HTML, CSS and JavaScript. Test layouts on a phone and desktop.',
  fullstack:
    'Connect a web interface to an API and database. Follow a request from the browser to the server.',
  ai: 'Explore how AI systems use data, compare predictions and evaluate model limitations.',
  genai:
    'Practise prompting and checking outputs with examples from ChatGPT, Gemini and Claude. Learn when to protect sensitive data.',
  agentic:
    'Plan multi-step tasks with tools, approval checks and human review.',
  ml: 'Prepare a dataset, train a model and compare its results on unseen examples.',
  cyber:
    'Learn account protection, secure device settings and how to recognise and report common threats.',
  ethical:
    'Explore authorised security testing in isolated practice labs, responsible disclosure and remediation.',
  aws: 'Explore AWS compute, storage, identity and cost controls through cloud scenarios.',
  azure:
    'Explore Microsoft Azure services, access management and cloud fundamentals.',
  gcp: 'Compare Google Cloud compute, storage and data services for a small business.',
  analytics:
    'Clean data, choose useful charts and explain findings in a dashboard.',
  devops:
    'Follow a project through version control, automated tests and deployment.',
  networking:
    'Study IP addressing, routing and troubleshooting with simulated networks.',
  database:
    'Design related tables and practise SQL queries, joins and reports.',
  office:
    'Create Word documents, Excel spreadsheets and PowerPoint presentations. Organise and share files safely.',
};
export function courseSchedule(programme: FeeProgramme) {
  if (programme === 'tuition') return '';
  return programme === 'acca'
    ? '12 weeks · 3 × 90 min weekly · 36 classes · 54 hours per paper'
    : '8 weeks · 3 × 90 min weekly · 24 classes · 36 hours';
}
const proposed: Record<string, Record<FeeMode, number>> = {
  trading: { online: 30000, centre: 45000 },
  crypto: { online: 20000, centre: 30000 },
  energy: { online: 25000, centre: 35000 },
};
export function tradingRate(id: string, mode: FeeMode) {
  return Object.hasOwn(proposed,id) ? proposed[id][mode] : undefined;
}
export function tradingPrice(id: string, mode: FeeMode) {
  const rate = tradingRate(id,mode);
  return rate
    ? 'Proposed PKR ' + rate.toLocaleString('en-GB') + ' per course'
    : id === 'foundation'
      ? 'From PKR 8,000 · confirm study mode'
      : 'Ask for fees';
}
