import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import TaskNotebook from "./TaskNotebook";
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db", () => ({ db: { rpc } }));
afterEach(() => {
  cleanup();
  rpc.mockReset();
});
it("saves page text against the task revision and blocks sending on a conflict", async () => {
  rpc
    .mockResolvedValueOnce({ data: { pages: null, revision: 0 } })
    .mockResolvedValueOnce({ error: { code: "40001" } });
  render(<TaskNotebook task="lesson" canSubmit />);
  fireEvent.click(screen.getByText("Open my notebook"));
  fireEvent.change(await screen.findByRole("textbox"), {
    target: { value: "My explanation" },
  });
  fireEvent.click(screen.getByText("Save draft"));
  await screen.findByText(/Another session/);
  expect(rpc).toHaveBeenLastCalledWith(
    "uni_notebook",
    expect.objectContaining({
      p_task: "lesson",
      p_action: "save",
      p_revision: 0,
      p_pages: [{ text: "My explanation", ink: [], paper: "Ruled" }],
    }),
  );
  expect(
    (screen.getByText("Send saved notebook") as HTMLButtonElement).disabled,
  ).toBe(true);
});
it("loads a submitted copy without editing or requesting the draft", async () => {
  rpc.mockResolvedValueOnce({
    data: {
      revision: 3,
      pages: [{ text: "Evidence", paper: "Grid", ink: [] }],
    },
  });
  render(<TaskNotebook task="lesson" attempt="attempt" />);
  fireEvent.click(screen.getByText("View submitted pages"));
  await waitFor(() =>
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).readOnly).toBe(
      true,
    ),
  );
  expect(rpc).toHaveBeenCalledWith(
    "uni_notebook",
    expect.objectContaining({
      p_action: "snapshot",
      p_attempt: "attempt",
      p_task: "lesson",
    }),
  );
  expect(screen.queryByText("Save draft")).toBeNull();
});

it("duplicates an editable page and keeps the source separate", async () => {
  rpc.mockResolvedValueOnce({
    data: { revision: 1, pages: [{ paper: "Grid", text: "Initial", ink: [] }] },
  });
  render(<TaskNotebook task="one" />);
  fireEvent.click(screen.getByText("Open my notebook"));
  fireEvent.click(await screen.findByText("Duplicate page"));
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: "Updated" },
  });
  fireEvent.click(screen.getByText("Previous"));
  expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe(
    "Initial",
  );
  fireEvent.click(screen.getByText("Next"));
  expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe(
    "Updated",
  );
});

it.each(["student", "lecturer"] as const)(
  "saves private %s ink independently of tuition",
  async (role) => {
    rpc.mockResolvedValueOnce({ data: { revision: 2 } });
    render(
      <TaskNotebook
        task=""
        personal={{ title: "Maths", role, pages: null, revision: 1 }}
      />,
    );
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Algebra" },
    });
    fireEvent.click(screen.getByText("Save draft"));
    await screen.findByText(/Saved privately/);
    expect(rpc).toHaveBeenCalledWith("uni_personal_book", {
      p_action: "save",
      p_role: role,
      p_title: "Maths",
      p_revision: 1,
      p_pages: [{ paper: "Ruled", ink: [], text: "Algebra" }],
    });
    expect(screen.queryByText("Send saved notebook")).toBeNull();
  },
);

it.each(["Ruled", "Grid", "Plain"])("restores %s paper under saved eraser marks", async (paper) => {
  const ink = ["navy", "eraser", "red"].map(color => ({ color, points: "10,20 60,70" }));
  rpc.mockResolvedValueOnce({ data: { revision: 2, pages: [{ paper, ink, text: "" }] } });
  render(<TaskNotebook task="lesson" />);
  fireEvent.click(screen.getByText("Open my notebook"));
  const sheet = (await screen.findByLabelText("Notebook paper")).querySelector("svg")!;
  const pattern = sheet.querySelector("pattern")!;
  expect(pattern.getAttribute("patternUnits")).toBe("userSpaceOnUse");
  const paint = "url(#" + pattern.id + ")";
  expect(sheet.querySelector("svg > rect")?.getAttribute("fill")).toBe(paint);
  expect(Array.from(sheet.querySelectorAll("polyline"), line => line.getAttribute("stroke")))
    .toEqual(["#133358", paint, "#ae2346"]);
});

it('captures the final pen point and ignores secondary contacts', async()=>{
 rpc.mockResolvedValueOnce({data:{pages:null,revision:0}});
 render(<TaskNotebook task="lesson" canSubmit/>);
 fireEvent.click(screen.getByText('Open my notebook'));
 const pad=(await screen.findByRole('region',{name:'Notebook paper'})).firstElementChild as HTMLElement;
 pad.setPointerCapture=vi.fn();
 pad.getBoundingClientRect=()=>({left:0,top:0,width:800,height:600} as DOMRect);
 function pointer(type:string,x:number,id=1){
   const event=new MouseEvent(type,{bubbles:true,clientX:x,clientY:42,button:0});
   Object.assign(event,{pointerId:id,pointerType:'pen',isPrimary:id===1});
   fireEvent(pad,event);
 }
 pointer('pointerdown',10);
 pointer('pointerdown',90,2);
 pointer('pointerup',55);
 pointer('pointerdown',100,2);
 expect(pad.querySelectorAll('polyline')).toHaveLength(1);
 expect(pad.querySelector('polyline')?.getAttribute('points')).toMatch(/55,42$/);
});
it('keeps typed working when switching between split and stacked notes',async()=>{
 rpc.mockResolvedValueOnce({data:{pages:null,revision:0}});
 render(<TaskNotebook task="lesson" canSubmit/>);
 fireEvent.click(screen.getByText('Open my notebook'));
 const notes=await screen.findByLabelText('Typed working');
 fireEvent.change(notes,{target:{value:'Keep this explanation'}});
 fireEvent.click(screen.getByText('Show notes beside paper'));
 expect(notes).toHaveValue('Keep this explanation');
 expect(notes).toHaveAttribute('rows','12');
 fireEvent.click(screen.getByText('Stack notes'));
 expect(notes).toHaveAttribute('rows','4');
});
