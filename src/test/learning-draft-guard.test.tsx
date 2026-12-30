import {afterEach,expect,it,vi} from "vitest";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import {useRef,useState} from "react";
import TaskNotebook from "@/components/tuition/TaskNotebook";
import LearningThread from "@/components/tuition/LearningThread";
import {LearningDraftContext,type LearningDraftRegistry} from "@/contexts/LearningDraftContext";

const {rpc} = vi.hoisted(() => ({rpc:vi.fn()}));
vi.mock("@/lib/db", () => ({db:{rpc}}));
vi.mock("@/components/tuition/VoiceNotes", () => ({default:()=>null}));
afterEach(()=>{cleanup();vi.resetAllMocks();});

function Harness({thread=false}:{thread?:boolean}){
  const pending=useRef(new Set<symbol>());
  const register=useRef<LearningDraftRegistry>((id,value)=>{
    if(value) pending.current.add(id); else pending.current.delete(id);
  });
  const [plan,setPlan]=useState("original"),[status,setStatus]=useState("");
  function change(){
    if(pending.current.size){setStatus("Save the current entry first");return;}
    setPlan("another");
  }
  return <LearningDraftContext.Provider value={register.current}>
    <button onClick={change}>Switch plan</button><button onClick={change}>Refresh plan</button>
    <p>{status}</p><p>Plan: {plan}</p>
    {plan==="original"&&(thread?
      <LearningThread kind="practice" target="task-one" teacher={false}/>:
      <TaskNotebook task="task-one"/>)}
  </LearningDraftContext.Provider>;
}

it("keeps typed notebook work during switch and refresh; releases the guard only after confirmed server save", async()=>{
  rpc.mockImplementation(async (_name,args)=> args.p_action==="read"?
    {data:{revision:1,pages:[{paper:"Ruled",text:"",ink:[]}]}}:
    {data:{revision:2}});
  render(<Harness/>);
  fireEvent.click(screen.getByRole("button",{name:"Open my notebook"}));
  const entry=await screen.findByLabelText("Typed working");
  fireEvent.change(entry,{target:{value:"Original private working"}});
  fireEvent.click(screen.getByRole("button",{name:"Switch plan"}));
  fireEvent.click(screen.getByRole("button",{name:"Refresh plan"}));
  expect(screen.getByText("Save the current entry first")).toBeTruthy();
  expect((entry as HTMLTextAreaElement).value).toBe("Original private working");
  expect(screen.getByText("Plan: original")).toBeTruthy();
  const unload=new Event("beforeunload",{cancelable:true});
  window.dispatchEvent(unload);
  expect(unload.defaultPrevented).toBe(true);
  fireEvent.click(screen.getByRole("button",{name:"Save draft"}));
  await screen.findByText(/Saved in your learning plan • revision 2/);
  fireEvent.click(screen.getByRole("button",{name:"Switch plan"}));
  expect(screen.getByText("Plan: another")).toBeTruthy();
  expect(rpc).toHaveBeenCalledWith("uni_notebook",expect.objectContaining({
    p_task:"task-one",p_action:"save",p_revision:1,
    p_pages:[{paper:"Ruled",text:"Original private working",ink:[]}],
  }));
});

it("retains an unsent comment and guards plan switches until it is cleared",async()=>{
  rpc.mockResolvedValue({data:{items:[]}});
  const {container}=render(<Harness thread/>);
  fireEvent.click(container.querySelector("summary")!);
  fireEvent.click(screen.getByText("Load discussion"));
  const entry=await screen.findByLabelText("Comment for your tutor");
  fireEvent.change(entry,{target:{value:"Unsaved comment"}});
  fireEvent.click(screen.getByRole("button",{name:"Refresh plan"}));
  expect(screen.getByText("Plan: original")).toBeTruthy();
  expect((entry as HTMLTextAreaElement).value).toBe("Unsaved comment");
  fireEvent.change(entry,{target:{value:""}});
  fireEvent.click(screen.getByRole("button",{name:"Switch plan"}));
  await waitFor(()=>expect(screen.getByText("Plan: another")).toBeTruthy());
});

it("keeps notebook changes when a save is not confirmed",async()=>{
  rpc.mockImplementation(async (_name,args)=> args.p_action==="read"?
    {data:{revision:1,pages:[{paper:"Ruled",text:"",ink:[]}]}}:
    {error:{code:"40001"}});
  render(<Harness/>);
  fireEvent.click(screen.getByRole("button",{name:"Open my notebook"}));
  const entry=await screen.findByLabelText("Typed working");
  fireEvent.change(entry,{target:{value:"Not yet saved"}});
  fireEvent.click(screen.getByRole("button",{name:"Save draft"}));
  await screen.findByText(/Another session saved a newer copy/);
  fireEvent.click(screen.getByRole("button",{name:"Refresh plan"}));
  expect(screen.getByText("Plan: original")).toBeTruthy();
  expect((entry as HTMLTextAreaElement).value).toBe("Not yet saved");
});
