import ProposalHandoff, {type Destination} from '@/components/learning/ProposalHandoff';
import CreatorInbox from "./CreatorInbox";
import { useState } from "react";
import { Link } from "react-router-dom";
import { db } from "@/lib/db";
type Module = { id: string; title: string; code: string };
type Item = {
  id: string;
  title: string;
  stage: string;
  revision: number;
  mine: boolean;
};
type Draft = Item & { body: string; feedback?: string };
type View = {
  manager: boolean;
  admin: boolean;
  members: { id: string; name: string; assigned: boolean }[];
  items: Item[];
};
const button =
  "min-h-11 rounded-lg border bg-background px-3 py-2 text-sm font-semibold enabled:hover:bg-accent disabled:opacity-50";
const input = "w-full min-w-0 rounded-lg border bg-background p-3";
const hub: Record<string, string> = {
  centre_director: "/director/course-content",
  superadmin: "/landlord/course-content",
  programme_leader: "/programme/course-content",
  lecturer: "/lecturer/course-content",
};
export const studioRoles = [
  "superadmin",
  "centre_director",
  "programme_leader",
  "lecturer",
  "assessor",
  "office_admin",
  "secretary",
  "iqa_officer",
  "marketing_officer",
];
export default function ContentStudio({ role,scope,scopeUnavailable,proposal }: { role: string;proposal?:Destination;scope?:{ids:ReadonlySet<string>;label:string};scopeUnavailable?:boolean }) {
  const [modules, setModules] = useState<Module[] | null>(null),
    [moduleId, choose] = useState(""),
    [view, setView] = useState<View | null>(null);
  const [draft, set] = useState<Draft | null>(null),
    [dirty, mark] = useState(false),
    [note, comment] = useState(""),
    [status, say] = useState(""),
    [busy, lock] = useState(false),
    [filter, search] = useState("");
  const edit = !!draft?.mine && ["Changes", "Draft"].includes(draft.stage);
  function discard() {
    return !dirty || window.confirm("Discard unsaved writing?");
  }
  function reset() {
    mark(false);
    comment("");
    set(null);
  }
  async function run(action: string, target = "", member = "") {
    if (scopeUnavailable || (action==='view' && !modules?.some(m=>m.id===target)) ||
      (scope && action!=='modules' && !scope.ids.has(action==='view'?target:moduleId))) return;
    if (
      busy ||
      (["modules", "view", "read", "grant", "revoke"].includes(action) &&
        !discard())
    )
      return;
    const id = action === "view" ? target : moduleId;
    if (
      ["grant", "revoke", "approve", "return", "submit"].includes(action) &&
      !window.confirm(
        (
          {
            grant: "Assign creator access",
            revoke: "Remove creator access",
            approve: "Approve for handover",
            return: "Return with feedback",
            submit: "Submit for independent review",
          } as Record<string, string>
        )[action] + "?",
      )
    )
      return;
    lock(true);
    say("Checking access…");
    async function call(op: string, params: Record<string, unknown> = {}) {
      const { data, error } = await db.rpc("uni_course_studio", {
        p_role: role,
        p_action: op,
        p_module: id || null,
        ...params,
      });
      if (error || !data) throw Error(error?.code || "unavailable");
      return data;
    }
    try {
      if (action === "modules") {
        reset();
        choose("");
        setView(null);
        setModules(null);
        const data = await call("modules");
        if(!Array.isArray(data.modules)||data.modules.some((m:Module)=>!m?.id||typeof m.title!=='string'))throw Error();
        const visible:Module[]=data.modules.filter((m:Module)=>!scope||scope.ids.has(m.id));
        setModules(visible);
        say(
          visible.length
            ? "Select a module."
            : scope ? "No accessible creator modules in this selection. Check the mapping and creator role." : "No assigned modules. Ask your centre director for creator access.",
        );
        return;
      }
      if (action === "read") {
        const row = await call("read", { p_id: target });
        reset();
        set(row);
        say("");
        return;
      }
      if (action === "view") {
        reset();
        choose(id);
        setView(null);
        search("");
      }
      if (action === "grant" || action === "revoke") {
        await call(action, { p_member: member });
        reset();
      }
      if (["save", "submit", "approve", "return"].includes(action)) {
        const result = await call(action, {
          p_id: draft?.id || null,
          p_title: draft?.title,
          p_body: draft?.body,
          p_revision: draft?.revision ?? null,
          p_note: note,
        });
        const updated = await call("read", { p_id: result.id });
        reset();
        set(updated);
      }
      setView(await call("view"));
      say(
        action === "view"
          ? ""
          : action === "approve"
            ? "Approved for handover. Publication is separate."
            : "Updated successfully.",
      );
    } catch (e) {
      say(
        e instanceof Error && e.message === "40001"
          ? "A newer version exists. Copy your writing before reopening."
          : "Could not confirm the action. Check your session and refresh before retrying.",
      );
    } finally {
      lock(false);
    }
  }
  return (
    <section
      aria-label="Course Content Creator"
      className="mt-4 min-w-0 space-y-3 border-t pt-3 [overflow-wrap:anywhere]"
    >
      {scope&&<p className="text-sm">Creator destination · {scope.label}. {scopeUnavailable?'Waiting for a verified module list.':'Only accessible modules in this selection are listed.'} <Link className="underline" to={hub[role]}>Show all destinations</Link></p>}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={button}
          disabled={busy||scopeUnavailable}
          onClick={() => void run("modules")}
        >
          {modules ? "Refresh creator dashboard" : "Course Content Creator"}
        </button>
        {modules && (
          <button
            type="button"
            className={button}
            disabled={busy}
            onClick={() => {
              if (discard()) {
                reset();
                setModules(null);
                setView(null);
                choose("");
                say("");
              }
            }}
          >
            Close studio
          </button>
        )}
      </div>
      <p role="status" className="text-sm">
        {status}
      </p>
      {modules && (
        <fieldset disabled={busy} className="min-w-0 space-y-4">
          <legend className="text-lg font-bold">Course Content Creator</legend>
          <p className="text-sm">
            Prepare a lesson, worksheet or assessment brief. A second person
            reviews it before handover.
          </p>
          {!!modules.length && (
            <select
              aria-label="Course module"
              className={input}
              value={moduleId}
              onChange={(e) => void run("view", e.target.value)}
            >
              <option disabled value="">
                Choose module
              </option>
              {modules.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.code} · {m.title}
                </option>
              ))}
            </select>
          )}
          {view && (
            <>
              {view.manager && proposal?.module===moduleId && scope?.ids.has(moduleId) && <ProposalHandoff key={moduleId} target={proposal} existing={view.items.map(i=>i.title)} load={lesson=>{
                if(!discard())return;
                reset();set({...lesson,id:'',mine:true,stage:'Draft',revision:0});mark(true);
                say('Prepared in the editor. Check the text before saving a private draft.');
              }}/>}
              {view.manager && ["centre_director","programme_leader"].includes(role) && <CreatorInbox key={moduleId} code={modules?.find(m=>m.id===moduleId)?.code} role={role} target={moduleId} label={modules?.find(m=>m.id===moduleId)?.title || moduleId} disabled={busy||dirty} changed={()=>{search("Draft");void run("refresh")}}/>}
              {view.admin && (
                <details>
                  <summary className="cursor-pointer py-2 font-semibold">
                    Assign or remove creators
                  </summary>
                  <p className="text-sm">
                    Access covers this module only. Check the staff ID before
                    confirming.
                  </p>
                  {view.members.map((m) => (
                    <div
                      key={m.id}
                      className="flex flex-wrap items-center justify-between gap-2 border-b py-2"
                    >
                      <span>
                        {m.name} · {m.id.slice(-8)}
                      </span>
                      <button
                        className={button}
                        type="button"
                        onClick={() =>
                          void run(m.assigned ? "revoke" : "grant", "", m.id)
                        }
                      >
                        {m.assigned ? "Remove creator" : "Assign creator"}
                      </button>
                    </div>
                  ))}
                  {!view.members.length && (
                    <p>No eligible staff in this centre.</p>
                  )}
                </details>
              )}
              <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                {["Draft", "Review", "Changes", "Approved"].map((stage) => (
                  <button
                    className={button + " aria-pressed:bg-accent"}
                    type="button"
                    key={stage}
                    aria-pressed={filter === stage}
                    onClick={() => search(filter === stage ? "" : stage)}
                  >
                    {stage} ·{" "}
                    {view.items.filter((i) => i.stage === stage).length}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className={button}
                onClick={() => {
                  if (discard()) {
                    reset();
                    set({
                      id: "",
                      title: "",
                      body: "",
                      revision: 0,
                      stage: "Draft",
                      mine: true,
                    });
                  }
                }}
              >
                New material
              </button>
              <div className="max-h-52 space-y-1 overflow-auto">
                {view.items
                  .filter((i) => !filter || i.stage === filter)
                  .map((i) => (
                    <button
                      className={button + " block w-full text-left"}
                      key={i.id}
                      type="button"
                      onClick={() => void run("read", i.id)}
                    >
                      {i.title} · {i.stage} · v{i.revision}{" "}
                      {i.mine ? "· Yours" : ""}
                    </button>
                  ))}
              </div>
              {draft && (
                <div className="space-y-3 rounded-xl bg-muted/40 p-3">
                  <strong>
                    {draft.stage} ·{" "}
                    {dirty
                      ? "Unsaved changes"
                      : draft.revision
                        ? "Version " + draft.revision
                        : "New material"}
                  </strong>
                  {draft.feedback && (
                    <p dir="auto" className="whitespace-pre-wrap">
                      Reviewer feedback · {draft.feedback}
                    </p>
                  )}
                  {edit && (<details className="my-3 rounded-lg border p-3">
<summary>Import one class from Course Studio</summary>
<p>Choose the learner JSON for this institution. Check reuse rights and review the imported text before saving. Slides and answer keys stay separate.</p>
<label>Class number<input type="number" min="1" defaultValue="1" data-studio-index className={input} /></label>
<label>Course file<input type="file" accept=".json" disabled={busy} className={input} onChange={async e=>{
const el=e.currentTarget, file=el.files?.[0], root=el.closest("details");
if(!file || !root)return;
el.value="";
const index=Number(root.querySelector<HTMLInputElement>("[data-studio-index]")?.value)-1;
try{
 if(file.size>12582912)throw Error();
 const text=await file.text();
 if(!el.isConnected || el.matches(":disabled"))return;
 root.querySelector<HTMLTextAreaElement>("[data-studio-data]")!.value=text;
 root.querySelector<HTMLElement>("[data-studio-name]")!.textContent=readStudioClass(text,index).title;
}catch{root.querySelector<HTMLTextAreaElement>("[data-studio-data]")!.value="";root.querySelector<HTMLElement>("[data-studio-name]")!.textContent="Check the file, class number, institution and lesson length."}
}}/></label>
<textarea hidden readOnly data-studio-data aria-label="Import buffer" />
<p data-studio-name role="status"/>
<button type="button" disabled={busy} className={button} onClick={e=>{
 const root=e.currentTarget.closest("details")!;
 try{
 const index=Number(root.querySelector<HTMLInputElement>("[data-studio-index]")?.value)-1;
 const item=readStudioClass(root.querySelector<HTMLTextAreaElement>("[data-studio-data]")!.value,index);
 
 if(!confirm("Import "+item.title+" into the current draft? This replaces its current title and body."))return;
 mark(true);set({...draft,title:item.title,body:item.body+"\n\n"+item.task});
 root.querySelector<HTMLTextAreaElement>("[data-studio-data]")!.value="";
 root.querySelector<HTMLElement>("[data-studio-name]")!.textContent="Imported into the unsaved draft.";
 }catch{root.querySelector<HTMLElement>("[data-studio-name]")!.textContent="Check the selected class and local limits."}
}}>Import into draft</button>
</details>)}
<input
                    aria-label="Material title"
                    placeholder="Material title"
                    dir="auto"
                    className={input}
                    maxLength={150}
                    readOnly={!edit}
                    value={draft.title}
                    onChange={(e) => {
                      mark(true);
                      set({ ...draft, title: e.target.value });
                    }}
                  />
                  <textarea
                    aria-label="Course material"
                    className={input}
                    dir="auto"
                    rows={12}
                    placeholder="Learning objective, explanation, worked example, practice and resources…"
                    readOnly={!edit}
                    maxLength={50000}
                    value={draft.body}
                    onChange={(e) => {
                      mark(true);
                      set({ ...draft, body: e.target.value });
                    }}
                  />
                  {edit && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={
                          !draft.title.trim() || !draft.body.trim() || !dirty
                        }
                        className={button}
                        onClick={() => void run("save")}
                      >
                        Save material
                      </button>
                      <button
                        type="button"
                        disabled={dirty || !draft.id}
                        className={button}
                        onClick={() => void run("submit")}
                      >
                        Submit for review
                      </button>
                    </div>
                  )}
                  {!draft.mine && view.manager && draft.stage === "Review" && (
                    <>
                      <textarea
                        className={input}
                        aria-label="Review feedback"
                        placeholder="Explain your review decision"
                        maxLength={4000}
                        value={note}
                        onChange={(e) => {
                          mark(true);
                          comment(e.target.value);
                        }}
                      />
                      <button
                        type="button"
                        className={button}
                        disabled={!note.trim()}
                        onClick={() => void run("return")}
                      >
                        Request changes
                      </button>{" "}
                      <button
                        type="button"
                        className={button}
                        disabled={!note.trim()}
                        onClick={() => void run("approve")}
                      >
                        Approve for handover
                      </button>
                    </>
                  )}
                  {draft.stage === "Approved" && (
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        className={button}
                        onClick={() => {
                          const url = URL.createObjectURL(
                            new Blob([draft.title + "\n\n" + draft.body], {
                              type: "text/plain;charset=utf-8",
                            }),
                          );
                          const link = document.createElement("a");
                          link.href = url;
                          link.download =
                            "course-material-v" + draft.revision + ".txt";
                          link.click();
                          setTimeout(() => URL.revokeObjectURL(url), 10000);
                        }}
                      >
                        Download approved text
                      </button>
                      {hub[role] && (
                        <Link className="underline" to={hub[role]}>
                          Course content hub
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </fieldset>
      )}
    </section>
  );
}

// Files are untrusted teaching material. Never import permissions or release state.
function readStudioClass(text: string, index: number) {
  const data = JSON.parse(text);
  if (data?.schema !== "course-studio/1" || data.org !== "unipathway" ||
      !Number.isInteger(data.revision) || !Array.isArray(data.classes) ||
      !Number.isInteger(index) || index < 0 || index >= data.classes.length) throw Error();
  const lesson = data.classes[index];
  const parts: unknown[] = [lesson.title, lesson.explanation, lesson.workedExample, lesson.activity, lesson.quiz, lesson.revision];
  if (!parts.every(x => typeof x === "string" && x.trim())) throw Error();
  const title = String(lesson.title);
  const body = [lesson.explanation, lesson.workedExample, lesson.revision].join("\n\n");
  const task = [lesson.activity,lesson.quiz].join("\n\n");
  if(title.length > 150 || body.length > 30000 || task.length > 10000) throw Error();
  return {title, body, task};
}
