import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import type {LessonPack} from '@/lib/learning/offlineLessons';
import type {OfflineMaterial} from '@/lib/learning/offlineMaterials';
import SavedLearning from '@/components/learning/SavedLearning';
import {savedLearningView,removeExpiredSavedCopy} from '@/lib/learning/savedLearningView';
const m=vi.hoisted(()=>({packs:[] as any[],files:[] as any[],deleted:vi.fn(),sync:vi.fn(),readError:false,row:null as any}));
vi.mock('@/lib/learning/offlineLessons',()=>({accountKey:()=> 't:u',isLearningAccount:()=>true,listLessonPacks:async()=>{if(m.readError)throw Error('storage unavailable');return m.packs;},getLessonPack:vi.fn(),queueLessonProgress:vi.fn(),removeLessonPack:vi.fn(),setLearningAccount:vi.fn(),offlineTransaction:async(_:any,work:any)=>{let result;const store={get:()=>{const r:any={result:m.row};queueMicrotask(()=>r.onsuccess());return r;},delete:m.deleted};work(store,(v:any)=>{result=v;});await Promise.resolve();return result;}}));
vi.mock('@/lib/learning/offlineMaterials',()=>({TOTAL_MATERIAL_BYTES:100*1024*1024,listOfflineMaterials:async()=>m.files,materialCurrent:(f:any,n=Date.now())=>f.savedAt<=n&&f.expiresAt>n,removeOfflineMaterial:vi.fn(),saveMaterialPosition:vi.fn()}));
vi.mock('@/lib/learning/offlineSync',()=>({syncSavedLearning:m.sync}));
const a={id:'u',tenantId:'t'};
const pack=(id:string,pending:any[]=[]):LessonPack=>({key:`t:u:${id}`,owner:'t:u',module:id,savedAt:1,expiresAt:2,bytes:100,pending,progress:[],lessons:[{id,module_id:id,tenant_id:'t',video_url:null,resource_url:null,transcript:null,status:'published',title:`Lesson ${id}`,body:'Photosynthesis and sunlight',position:1,revision:1}]});
const file=(i:number):OfflineMaterial=>({key:`t:u:${i}`,owner:'t:u',id:String(i),module_id:'m',object_path:'worksheet.pdf',blob:new Blob(['worksheet'],{type:'application/pdf'}),title:`Worksheet ${i}`,savedAt:1,expiresAt:Date.now()+100000,bytes:100});
beforeEach(()=>{vi.clearAllMocks();m.packs=[];m.files=[];m.row=null;m.readError=false;m.sync.mockReset();});afterEach(()=>{cleanup();vi.restoreAllMocks();});
it('searches lesson bodies and titles, with availability totals independent of filters',()=>{const p=pack('biology');const f=file(1);const v=savedLearningView([p],[f],'SUNLIGHT','expired',Date.now());expect(v.packs).toEqual([p]);expect(v.files).toEqual([]);expect(v.available).toBe(1);expect(v.expired).toBe(1);expect(v.bytes).toBe(200);});
it('protects expired lesson packs with unsynced progress from bulk removal',()=>{const p=pack('biology',[{}]);const v=savedLearningView([p],[],'','all',Date.now());expect(v.removablePacks).toEqual([]);expect(v.protectedPacks).toEqual([p]);});
it('rechecks refreshed copies and new unsynced progress inside the write transaction',async()=>{for(const row of [{...pack('a'),expiresAt:Date.now()+10000},pack('a',[{}]),{...pack('a'),owner:'other'},null]){m.row=row;expect(await removeExpiredSavedCopy(a,'a','packs')).toBe(false);}expect(m.deleted).not.toHaveBeenCalled();m.row=pack('a');expect(await removeExpiredSavedCopy(a,'a','packs')).toBe(true);expect(m.deleted).toHaveBeenCalledWith('t:u:a');});
it('paginates saved files and resets search to the first page',async()=>{m.files=Array.from({length:20},(_,i)=>file(i));render(<SavedLearning account={a}/>);await screen.findByText('Page 1 of 2');fireEvent.click(screen.getByText('Next files'));expect(screen.getByText('Worksheet 19')).toBeInTheDocument();fireEvent.change(screen.getByLabelText('Search saved learning'),{target:{value:'Worksheet 0'}});expect(screen.getByText('Worksheet 0')).toBeInTheDocument();expect(screen.queryByText('Worksheet 19')).toBeNull();fireEvent.change(screen.getByLabelText('Availability'),{target:{value:'expired'}});expect(screen.getByText(/No saved learning matches/)).toBeInTheDocument();fireEvent.click(screen.getByText('Clear filters'));expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();});
it('requires confirmation and keeps unsynced expired packs visible',async()=>{m.packs=[pack('draft',[{}]),pack('old')];m.row=pack('old');const confirm=vi.spyOn(window,'confirm').mockReturnValue(false);render(<SavedLearning account={a}/>);await screen.findByText('Remove expired copies');fireEvent.click(screen.getByText('Remove expired copies'));expect(m.deleted).not.toHaveBeenCalled();confirm.mockReturnValue(true);fireEvent.click(screen.getByText('Remove expired copies'));await waitFor(()=>expect(m.deleted).toHaveBeenCalledTimes(1));expect(screen.getByText(/1 expired packs contain unsynced progress/)).toBeInTheDocument();confirm.mockRestore();});

it('retries the actual online sync rather than merely rereading local storage',async()=>{
 vi.spyOn(navigator,'onLine','get').mockReturnValue(true);
 m.sync.mockResolvedValueOnce({synced:0,discarded:0,removedFiles:0,failures:['Access check unavailable']}).mockResolvedValueOnce({synced:1,discarded:0,removedFiles:0,failures:[]});
 render(<SavedLearning account={a} authenticated/>);
 const retry=await screen.findByRole('button',{name:'Retry sync and access check'});
 await waitFor(()=>expect(retry).toBeEnabled());fireEvent.click(retry);
 await screen.findByText(/Last completed sync and access check/);
 expect(m.sync).toHaveBeenCalledTimes(2);
 expect(screen.queryByText('Access check unavailable')).toBeNull();
});
it('does not present empty local storage as verified when reading fails',async()=>{
 m.readError=true;render(<SavedLearning account={a}/>);
 await screen.findByText(/Saved learning totals could not be verified/);
 expect(screen.queryByText(/No saved learning yet/)).toBeNull();
 m.readError=false;fireEvent.click(screen.getByRole('button',{name:'Retry reading saved learning'}));
 await screen.findByText(/No saved learning yet/);
});
it('shows remaining file space and the next unexpired copy after verified storage reads', async()=>{
 m.files=[{...file(1),bytes:1048576,expiresAt:Date.now()+60000}];
 render(<SavedLearning account={a}/>);
 expect(await screen.findByText(/99.0 MiB remaining/)).toBeInTheDocument();
 expect(screen.getByText(/Next copy expires/)).toBeInTheDocument();
});
