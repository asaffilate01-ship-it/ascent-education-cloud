// Only these public identifiers may travel between admissions, teaching and careers.
export const schoolRoutes = [
  { slug: "finance", title: "School of Accounting & Finance", job: "accounting" },
  { slug: "aviation", title: "School of Aviation", job: "aviation" },
  { slug: "hospitality", title: "School of Hospitality", job: "hospitality" },
  { slug: "travel", title: "School of Travel & Tourism", job: "travel" },
  { slug: "beauty", title: "School of Beauty & Wellness", job: "beauty" },
  { slug: "health", title: "School of Health & Social Care", job: "care" },
  { slug: "business", title: "School of Business & Management", job: "business" },
  { slug: "technology", title: "School of Technology", job: "software" },
  { slug: "languages", title: "School of Languages", job: "language" },
  { slug: "tuition", title: "School of STEM & Academic Tuition", job: "tutor" },
  { slug: "construction", title: "School of Construction & Quantity Surveying", job: "surveying" },
  { slug: "creative", title: "School of Creative Arts", job: "design" },
  { slug: "markets", title: "Quantminster Academy · Financial Markets", job: "finance" },
] as const;
export const selectedSchool = (params: URLSearchParams) =>
  schoolRoutes.find(s => s.slug === params.get("school"));
export function schoolLink(path: string, params: URLSearchParams) {
  const school = selectedSchool(params);
  return school ? path + "?school=" + school.slug : path;
}
