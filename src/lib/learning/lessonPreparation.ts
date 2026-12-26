import { januaryQuestion } from "./januaryQuestions";
const learnerSections = new Set([
  "Opening · 10 min",
  "Paired exercise · 20 min",
  "Independent case · 25 min",
  "Exit ticket · 10 min",
  "Start · 10 min",
  "Explain · 20 min",
  "Applied workshop · 35 min",
]);
import { checkedProposals, type Programme, type Unit } from "./intakeReview";
export function prepareLesson(
  tenant: string,
  moduleId: string,
  programmes: Programme[],
  units: Unit[],
  queue: unknown,
) {
  if (
    !tenant ||
    !moduleId ||
    programmes?.length !== 1 ||
    units?.length !== 1 ||
    units[0]?.id !== moduleId
  )
    throw Error("Unknown destination");
  const rows = checkedProposals(queue, tenant, programmes, units);
  if (rows.length !== 1 || rows[0].module_id !== moduleId)
    throw Error("Missing proposal");
  const row = rows[0];
  const title = (row.module_code + " · " + row.module_title).slice(0, 150);
  const included = row.lesson_sections.filter((s) =>
    learnerSections.has(s.label.trim()),
  );
  if (!included.length) throw Error("No recognised learner sections");
  const prompt = januaryQuestion(row.module_code, row.module_title);
  const alternative =
    prompt &&
    included.filter((s) => s.label.trim() === "Exit ticket · 10 min").length ===
      1
      ? included
          .map(
            (s) =>
              s.label.trim() +
              "\n" +
              (s.label.trim() === "Exit ticket · 10 min"
                ? prompt
                : s.text.trim()),
          )
          .join("\n\n")
      : undefined;
  const body = included
    .map((s) => s.label.trim() + "\n" + s.text.trim())
    .join("\n\n");
  if (body.length > 50000 || (alternative?.length ?? 0) > 50000)
    throw Error("Lesson too long");
  return {
    title,
    body,
    alternative,
    retained: row.lesson_sections.length - included.length,
  };
}
