import { useState } from "react";
import { db } from "@/lib/db";
import { batch } from "@/lib/learning/intakeReview";
import { prepareLesson } from "@/lib/learning/lessonPreparation";
import { Button } from "@/components/ui/button";
export type Destination = { tenant: string; programme: string; module: string };
export default function ProposalHandoff({
  target,
  load,
  existing,
}: {
  target: Destination;
  load: (draft: { title: string; body: string }) => void;
  existing: string[];
}) {
  const [failed, fail] = useState(false),
    [busy, lock] = useState(false);
  const [lesson, preview] = useState<ReturnType<typeof prepareLesson>>();
  const [replace, choose] = useState(false);
  const content =
    replace && lesson?.alternative ? lesson.alternative : lesson?.body;
  async function open() {
    lock(true);
    fail(false);
    preview(undefined);
    choose(false);
    try {
      const { tenant, programme, module } = target;
      const [p, m, q] = await Promise.all([
        db
          .from("programmes")
          .select("id,tenant_id,title,course_number,status,awarding_body")
          .eq("tenant_id", tenant)
          .eq("id", programme)
          .limit(2),
        db
          .from("modules")
          .select("id,tenant_id,programme_id,code,title,status")
          .eq("tenant_id", tenant)
          .eq("id", module)
          .eq("programme_id", programme)
          .limit(2),
        db
          .from("uni_teaching_review_queue")
          .select(
            "tenant_id,programme_id,module_id,programme_code,module_code,module_title,lesson_sections,proposed_on,start_time,end_time,room,capacity,batch",
          )
          .eq("tenant_id", tenant)
          .eq("programme_id", programme)
          .eq("module_id", module)
          .eq("batch", batch)
          .limit(2),
      ]);
      if (p.error || m.error || q.error) throw Error();
      preview(prepareLesson(tenant, module, p.data, m.data, q.data));
    } catch {
      fail(true);
    } finally {
      lock(false);
    }
  }
  return (
    <section
      className="space-y-3 rounded-xl border p-4 text-sm"
      aria-label="Proposed lesson handover"
    >
      <h3 className="font-bold">January lesson preparation</h3>
      <p>
        Only recognised learner sections go into the editor. Check for answers
        before saving. The timetable, room and staffing stay in review.
      </p>
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={() => void open()}
      >
        {busy ? "Checking…" : "Preview proposed lesson"}
      </Button>
      {failed && (
        <p role="alert">
          Could not match the lesson to this centre and module. Return to the
          teaching review and check the source.
        </p>
      )}
      {lesson && (
        <>
          <h4 className="font-semibold">{lesson.title}</h4>
          <p>
            {lesson.retained} sections kept in staff review. The learner copy
            omits tutor keys, worked solutions and review notes.
          </p>
          {lesson.alternative && (
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={replace}
                onChange={(e) => choose(e.target.checked)}
              />
              Preview a module-specific exit question instead of the original
            </label>
          )}
          <div
            className="max-h-72 overflow-auto whitespace-pre-wrap rounded-xl bg-muted p-4"
            tabIndex={0}
          >
            {content}
          </div>
          {existing.includes(lesson.title) ? (
            <p>
              A material with this title already exists. Check the existing
              version before preparing another.
            </p>
          ) : (
            <Button
              type="button"
              onClick={() => load({ title: lesson.title, body: content! })}
            >
              Prepare unsaved draft
            </Button>
          )}
        </>
      )}
    </section>
  );
}
