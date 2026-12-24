import { db } from "@/lib/db";
import { pagedRows, rowsByIds } from "@/lib/pagedRows";

export type Evidence = {
  kind: string;
  mark?: string;
  progress?: "completed"|"started"|"older";
  when: string;
  detail: string;
  ref: string;
};
export async function moduleHistory(
  tenant: string,
  moduleId: string,
  student: string,
  current: () => boolean,
) {
  if (!tenant || !moduleId || !student) throw Error("Missing scope");
  const source = (table: string, cols: string) =>
    db.from(table).select(cols).eq("tenant_id", tenant);
  const byModule = (table: string, cols: string) =>
    source(table, cols).eq("module_id", moduleId);
  type Item = {
    id: string;
    title: string;
    revision: number;
    assessment_type: string;
  };
  const [register, lessons, briefs, quizzes, sessions] = await Promise.all([
    pagedRows<{ id: string; date: string; status: string; method: string }>(
      () =>
        byModule("attendance_records", "id,date,status,method").eq(
          "student_id",
          student,
        ),
      current,
    ),
    pagedRows<Pick<Item, "id" | "title" | "revision">>(
      () => byModule("unipathway_lessons", "id,title,revision"),
      current,
    ),
    pagedRows<Omit<Item, "revision">>(
      () =>
        byModule("unipathway_assessment_briefs", "id,title,assessment_type"),
      current,
    ),
    pagedRows<Pick<Item, "id" | "title">>(
      () => byModule("quizzes", "id,title"),
      current,
    ),
    pagedRows<Pick<Item, "id" | "title">>(
      () => byModule("live_class_sessions", "id,title"),
      current,
    ),
  ]);
  const ids = (rows: { id: string }[]) => rows.map((r) => r.id);
  const [progress, attempts, results, practice, participation] =
    await Promise.all([
      rowsByIds<{
        lesson_id: string;
        revision: number;
        updated_at: string;
        completed: boolean;
        position_seconds: number;
      }>(
        ids(lessons),
        (batch) => () =>
          db
            .from("unipathway_lesson_progress")
            .select("lesson_id,revision,updated_at,completed,position_seconds")
            .eq("student_id", student)
            .in("lesson_id", batch),
        current,
        "lesson_id",
      ),
      rowsByIds<{
        id: string;
        brief_id: string;
        attempt_no: number;
        submitted_at: string;
        status: string;
      }>(
        ids(briefs),
        (batch) => () =>
          source(
            "unipathway_assessment_attempts",
            "id,brief_id,attempt_no,submitted_at,status",
          )
            .eq("student_id", student)
            .in("brief_id", batch),
        current,
      ),
      rowsByIds<{
        attempt_id: string;
        brief_id: string;
        approved_mark_revision: number;
        released_at: string;
        final_score: number;
      }>(
        ids(briefs),
        (batch) => () =>
          source(
            "unipathway_assessment_released_results",
            "attempt_id,brief_id,approved_mark_revision,released_at,final_score",
          )
            .eq("student_id", student)
            .in("brief_id", batch),
        current,
        "attempt_id",
      ),
      rowsByIds<{ id: string; quiz_id: string; completed_at: string }>(
        ids(quizzes),
        (batch) => () =>
          source("quiz_attempts", "id,quiz_id,completed_at")
            .eq("student_id", student)
            .in("quiz_id", batch),
        current,
      ),
      rowsByIds<{
        id: string;
        session_id: string;
        joined_at: string | null;
        left_at: string | null;
        attendance_minutes: number | null;
      }>(
        ids(sessions),
        (batch) => () =>
          source(
            "live_class_attendance",
            "id,session_id,joined_at,left_at,attendance_minutes",
          )
            .eq("student_id", student)
            .in("session_id", batch),
        current,
      ),
    ]);
  const events: Evidence[] = [];
  for (const r of participation) {
    const title = sessions.find((x) => x.id === r.session_id)!.title;
    if (r.joined_at)
      events.push({
        kind: "Joined class",
        when: r.joined_at,
        detail: title,
        ref: r.id,
      });
    if (r.left_at)
      events.push({
        kind: "Left class",
        when: r.left_at,
        detail:
          title +
          (r.attendance_minutes == null
            ? ""
            : " · " + r.attendance_minutes + " min recorded"),
        ref: r.id,
      });
  }
  for (const r of register)
    events.push({
      kind: "Attendance", mark:r.status,
      when: r.date,
      detail: [r.status, r.method].filter(Boolean).join(" · "),
      ref: r.id,
    });
  for (const r of progress) {
    const lesson = lessons.find((l) => l.id === r.lesson_id)!;
    events.push({
      kind: "Lesson", progress:r.revision!==lesson.revision?"older":r.completed?"completed":"started",
      when: r.updated_at,
      detail:
        lesson.title +
        " · v" +
        r.revision +
        " · " +
        (r.completed ? "Completed" : "In progress") +
        (r.position_seconds ? " · " + r.position_seconds + "s" : "") +
        (r.revision !== lesson.revision ? " · Older version" : ""),
      ref: r.lesson_id,
    });
  }
  for (const r of attempts) {
    const brief = briefs.find((b) => b.id === r.brief_id)!;
    if (r.submitted_at)
      events.push({
        kind: "Submission",
        when: r.submitted_at,
        detail: [
          brief.assessment_type,
          brief.title,
          "Attempt " + r.attempt_no,
          r.status,
        ].join(" · "),
        ref: r.id,
      });
  }
  for (const r of results)
    events.push({
      kind: "Released result",
      when: r.released_at,
      detail:
        briefs.find((b) => b.id === r.brief_id)!.title +
        " · " +
        r.final_score +
        " points · Mark v" +
        r.approved_mark_revision,
      ref: r.attempt_id,
    });
  for (const r of practice)
    if (r.completed_at)
      events.push({
        kind: "Quiz",
        when: r.completed_at,
        detail: quizzes.find((q) => q.id === r.quiz_id)!.title + " · Completed",
        ref: r.id,
      });
  return events.sort((a, b) => Date.parse(b.when) - Date.parse(a.when));
}
