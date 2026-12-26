import { it, expect } from "vitest";
import {
  januaryQuestions,
  januaryQuestion,
} from "@/lib/learning/januaryQuestions";
import { prepareLesson } from "@/lib/learning/lessonPreparation";
import { batch } from "@/lib/learning/intakeReview";
it("keeps 41 module prompts unique across 12 schools and rejects a mismatched title", () => {
  expect(januaryQuestions).toHaveLength(41);
  expect(new Set(januaryQuestions.map((q) => q.prompt)).size).toBe(41);
  expect(new Set(januaryQuestions.map((q) => q.code.split("-")[2])).size).toBe(
    12,
  );
  for (const q of januaryQuestions) {
    expect(januaryQuestion(q.code, q.title)).toBe(q.prompt);
    expect(januaryQuestion(q.code, q.title + " changed")).toBeUndefined();
    const p = {
      id: "p",
      tenant_id: "t",
      course_number: q.code.slice(0, -3),
      status: "draft",
      awarding_body: "UNIPATHWAY_DRAFT",
      title: "Draft",
    };
    const m = {
      id: "m",
      tenant_id: "t",
      programme_id: "p",
      code: q.code,
      title: q.title,
      status: "draft",
    };
    const sections = [
      "Start · 10 min",
      "Explain · 20 min",
      "Applied workshop · 35 min",
      "Tutor solution · 15 min",
      "Exit ticket · 10 min",
      "Formative review",
      "Unexpected key",
    ].map((label, i) => ({ label, text: "section-" + i }));
    const row = {
      tenant_id: "t",
      programme_id: "p",
      module_id: "m",
      programme_code: p.course_number,
      module_code: q.code,
      module_title: q.title,
      batch,
      room: "MAIN20",
      capacity: 20,
      proposed_on: "2027-01-04",
      start_time: "09:00",
      end_time: "10:30",
      lesson_sections: sections,
    };
    const lesson = prepareLesson("t", "m", [p], [m], [row]);
    expect(lesson.body).toContain("section-4");
    expect(lesson.alternative).toContain(q.prompt);
    expect(lesson.alternative).not.toMatch(/section-[3456]/);
    expect(lesson.body).not.toMatch(/section-[356]/);
    expect(row.lesson_sections[4].text).toBe("section-4");
    expect(() =>
      prepareLesson(
        "t",
        "m",
        [p],
        [m],
        [
          {
            ...row,
            lesson_sections: sections.map((s) => ({
              ...s,
              label: "Tutor key",
            })),
          },
        ],
      ),
    ).toThrow();
  }
});
