import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import LessonChecks from "@/components/learning/LessonChecks";
import RoomCheck from "@/components/learning/RoomCheck";
import {
  translateLocally,
  transcribeLocally,
} from "@/lib/learning/deviceLanguage";
import { moduleHistory } from "@/lib/learning/moduleHistory";
import type { Lesson } from "@/lib/structuredLessons";
const { rpc, from } = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { rpc, from } }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  rpc.mockReset();
  from.mockReset();
});

it("pauses on a new cue and displays the saved first answer without a grade mutation", async () => {
  const player = document.createElement("video");
  player.pause = vi.fn();
  const item = {
    id: "q1",
    at: 9,
    question: "Which is larger?",
    options: ["Two", "One"],
  };
  rpc
    .mockResolvedValueOnce({ data: [item] })
    .mockResolvedValueOnce({ data: [item] })
    .mockResolvedValueOnce({
      data: {
        id: "q1",
        choice: 0,
        correct: true,
        explanation: "Two exceeds one.",
      },
    });
  render(
    <LessonChecks
      lesson={{ id: "lesson", revision: 4, video_url: "video" } as Lesson}
      video={{ current: player }}
    />,
  );
  fireEvent.click(await screen.findByText("Start practice"));
  await screen.findByText("Two");
  player.currentTime = 9;
  fireEvent.timeUpdate(player);
  fireEvent.timeUpdate(player);
  expect(player.pause).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByText("Two"));
  expect(await screen.findByText("Two exceeds one.")).toBeVisible();
  expect(screen.getByText("One")).toBeDisabled();
  expect(rpc).toHaveBeenLastCalledWith("uni_lesson_checks", {
    p_lesson: "lesson",
    p_revision: 4,
    p_role: "student",
    p_action: "answer",
    p_data: { id: "q1", choice: 0 },
  });
  expect(rpc).toHaveBeenCalledTimes(3);
});

it("does not send speech or translations to a remote fallback", async () => {
  const create = vi.fn();
  vi.stubGlobal("Translator", {
    availability: async () => "downloadable",
    create,
  });
  vi.stubGlobal(
    "SpeechRecognition",
    class {
      start = create;
    },
  );
  await expect(translateLocally("en-GB", "ur-PK", "Notes")).rejects.toThrow(
    /installed/,
  );
  await expect(
    transcribeLocally(new Blob(), "en-GB", new AbortController().signal),
  ).rejects.toThrow(/on-device/);
  expect(create).not.toHaveBeenCalled();
  const destroy = vi.fn();
  vi.stubGlobal("Translator", {
    availability: async () => "available",
    create: async () => ({ translate: async () => "Hallo", destroy }),
  });
  expect(await translateLocally("en-GB", "de-DE", "Hello")).toBe("Hallo");
  expect(destroy).toHaveBeenCalledOnce();
});

it("stops camera and microphone if permission arrives after cancellation", async () => {
  const stop = vi.fn();
  let grant!: (x: unknown) => void;
  const getUserMedia = vi.fn(
    () =>
      new Promise((resolve) => {
        grant = resolve;
      }),
  );
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  render(<RoomCheck />);
  expect(getUserMedia).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Test camera and microphone"));
  fireEvent.click(screen.getByText("Cancel check"));
  grant({ getTracks: () => [{ stop }, { stop }] });
  await waitFor(() => expect(stop).toHaveBeenCalledTimes(2));
});

it("filters module sources and learner rows and refuses incomplete history", async () => {
  const tables: Record<string, unknown[]> = {
    attendance_records: [
      { id: "attendance", date: "2026-12-01", status: "absent" },
    ],
    unipathway_lessons: [{ id: "lesson", title: "Revision", revision: 3 }],
    unipathway_lesson_progress: [
      {
        lesson_id: "lesson",
        revision: 2,
        completed: true,
        updated_at: "2026-12-03",
      },
    ],
    unipathway_assessment_briefs: [
      { id: "brief", title: "Final", assessment_type: "exam" },
    ],
    unipathway_assessment_attempts: [
      {
        id: "attempt",
        brief_id: "brief",
        submitted_at: "2026-12-04",
        attempt_no: 1,
        status: "submitted",
      },
    ],
    unipathway_assessment_released_results: [
      {
        attempt_id: "attempt",
        brief_id: "brief",
        final_score: 80,
        approved_mark_revision: 2,
        released_at: "2026-12-05",
      },
    ],
  };
  const filters: string[] = [];
  let fail = false;
  from.mockImplementation((table: string) => ({
    select() {
      return this;
    },
    eq(k: string, v: string) {
      filters.push([table, k, v].join("/"));
      return this;
    },
    in(k: string, v: string[]) {
      filters.push([table, k, ...v].join("/"));
      return this;
    },
    order() {
      return this;
    },
    range() {
      return Promise.resolve({
        data: tables[table] || [],
        error: fail && table === "quizzes",
      });
    },
  }));
  const read = () => moduleHistory("school", "module", "learner", () => true);
  const events = await read();
  expect(events.map((x) => x.kind)).toEqual([
    "Released result",
    "Submission",
    "Lesson",
    "Attendance",
  ]);
  expect(events[2].detail).toContain("Older version");
  expect(filters).toEqual(
    expect.arrayContaining([
      "attendance_records/tenant_id/school",
      "attendance_records/student_id/learner",
      "unipathway_lessons/module_id/module",
      "unipathway_lesson_progress/lesson_id/lesson",
      "unipathway_assessment_released_results/student_id/learner",
    ]),
  );
  fail = true;
  await expect(read()).rejects.toThrow(/verified/);
});
