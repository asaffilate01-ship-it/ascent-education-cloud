import VoiceNotes from "@/components/tuition/VoiceNotes";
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
    live_class_sessions: [{ id: "session", title: "Workshop" }],
    live_class_attendance: [
      {
        id: "sessionRecord",
        session_id: "session",
        joined_at: "2026-12-02T10:00:00Z",
        left_at: "2026-12-02T11:00:00Z",
        attendance_minutes: 60,
      },
    ],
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
    "Left class",
    "Joined class",
    "Attendance",
  ]);
  expect(events[2].detail).toContain("Older version");
  expect(filters).toEqual(
    expect.arrayContaining([
      "live_class_attendance/session_id/session",
      "live_class_attendance/student_id/learner",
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

it("stops the microphone and saves only after preview and explicit confirmation", async () => {
  const stopped = vi.fn();
  const getUserMedia = vi.fn(async () => ({
    getTracks: () => [{ stop: stopped }],
  }));
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = () => "blob:fixture";
      static revokeObjectURL = vi.fn();
    },
  );
  vi.stubGlobal(
    "MediaRecorder",
    class {
      static isTypeSupported = () => true;
      state = "inactive";
      ondataavailable!: (e: { data: Blob }) => void;
      onstop!: () => void;
      constructor(public stream: MediaStream) {}
      start() {
        this.state = "recording";
      }
      stop() {
        this.state = "inactive";
        this.ondataavailable({ data: new Blob(["synthetic test container"]) });
        this.onstop();
      }
    },
  );
  rpc.mockImplementation(async (_, args) => ({
    data: args.p_action === "save" ? { id: args.p_id } : [],
  }));
  render(
    <VoiceNotes
      book="Notes"
      role="student"
      saved
      pageText=""
      append={vi.fn()}
    />,
  );
  expect(getUserMedia).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText(/Voice notes and translation/));
  await screen.findByText("Refresh private clips");
  fireEvent.click(screen.getByText("Record voice"));
  fireEvent.click(await screen.findByText(/Stop ·/));
  const save = await screen.findByText("Save private clip");
  expect(stopped).toHaveBeenCalled();
  expect(rpc).toHaveBeenCalledTimes(1);
  fireEvent.click(save);
  await waitFor(() => expect(rpc).toHaveBeenCalledTimes(3));
  expect(rpc.mock.calls[1][0]).toBe("uni_book_audio");
  expect(rpc.mock.calls[1][1]).toMatchObject({
    p_action: "save",
    p_role: "student",
    p_book: "Notes",
    p_mime: "audio/webm",
  });
});
