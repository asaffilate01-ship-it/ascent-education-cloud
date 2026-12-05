import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
const m=vi.hoisted(()=>({read:vi.fn(),signed:vi.fn(),rpc:vi.fn(),active:true,packs:[] as any[],files:[] as any[],reconcile:vi.fn(),latest:vi.fn(),persist:vi.fn(),ack:vi.fn(),remove:vi.fn(),save:vi.fn()}));
vi.mock('@/lib/db',()=>({db:{from:()=>{const q:any={select:()=>q,eq:()=>q,order:()=>q,range:()=>m.read(),maybeSingle:()=>m.read()};return q;}}}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc:m.rpc,storage:{from:()=>({createSignedUrl:m.signed})}}}));
vi.mock('@/lib/learning/offlineLessons',()=>({isLearningAccount:()=>m.active,listLessonPacks:async()=>m.packs,reconcileLessonPack:m.reconcile,getLessonPack:m.latest,acknowledgeProgress:m.ack}));
vi.mock('@/lib/learning/offlineMaterials',()=>({MATERIAL_BYTES:25*1024*1024,OFFLINE_MIME_TYPES:['application/pdf'],listOfflineMaterials:async()=>m.files,removeOfflineMaterial:m.remove,saveOfflineMaterial:m.save}));
vi.mock('@/lib/learning/lessonProgress',()=>({persistLessonProgress:m.persist}));
import {downloadPrivateMaterial,readBoundedPrivateFile,syncSavedLearning} from '@/lib/learning/offlineSync';
const account={id:'learner',tenantId:'centre'},url='https://test.invalid/storage/v1/object/sign/unipathway-module-materials/centre/file.pdf?token=synthetic';
const material={id:'file',tenant_id:'centre',module_id:'module',title:'Notes',object_path:'centre/module/file.pdf',publication_status:'published',available_at:null};
beforeEach(()=>{vi.clearAllMocks();m.active=true;m.packs=[];m.files=[];m.reconcile.mockResolvedValue(0);m.ack.mockResolvedValue(undefined);m.persist.mockResolvedValue(undefined);vi.stubEnv('VITE_UNIPATHWAY_CLASS_RELEASE_ENABLED','false');vi.stubEnv('VITE_SUPABASE_URL','https://test.invalid');vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('%PDF-test',{headers:{'content-type':'application/pdf'}})));vi.spyOn(navigator,'onLine','get').mockReturnValue(true);});
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();vi.unstubAllEnvs();});
describe('bounded private download',()=>{
 it('preserves exact bytes from streamed subarray chunks',async()=>{const bytes=new Uint8Array([99,37,80,68,70,45,1,2,88]);vi.mocked(fetch).mockResolvedValue(new Response(new ReadableStream({start(c){c.enqueue(bytes.subarray(1,6));c.enqueue(bytes.subarray(6,8));c.close();}}),{headers:{'content-type':'application/pdf'}}));const blob=await readBoundedPrivateFile(url,()=>true);const buffer=await new Promise<ArrayBuffer>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>reader.result instanceof ArrayBuffer?resolve(reader.result):reject(Error('Expected bytes'));reader.onerror=()=>reject(reader.error);reader.readAsArrayBuffer(blob);});expect(Array.from(new Uint8Array(buffer))).toEqual([37,80,68,70,45,1,2]);});
 it('reads an allowed signed response without caching credentials',async()=>{const blob=await readBoundedPrivateFile(url,()=>true);expect(blob.type).toBe('application/pdf');expect(blob.size).toBe(9);expect(fetch).toHaveBeenCalledWith(expect.any(URL),expect.objectContaining({cache:'no-store',credentials:'omit',redirect:'error'}));});
 it('rejects foreign URLs before sending a request',async()=>{await expect(readBoundedPrivateFile(url.replace('test.invalid','attacker.invalid'),()=>true)).rejects.toThrow('Unrecognised');expect(fetch).not.toHaveBeenCalled();});
 it('rejects oversized streamed responses without a content length',async()=>{vi.mocked(fetch).mockResolvedValue(new Response(new ReadableStream({start(c){c.enqueue(new Uint8Array(26*1024*1024));c.close();}}),{headers:{'content-type':'application/pdf'}}));await expect(readBoundedPrivateFile(url,()=>true)).rejects.toThrow('25 MB');});
 it('rejects active content types',async()=>{vi.mocked(fetch).mockResolvedValue(new Response('<script>',{headers:{'content-type':'text/html'}}));await expect(readBoundedPrivateFile(url,()=>true)).rejects.toThrow('supported');});
 it('stops when the account changes',async()=>{await expect(readBoundedPrivateFile(url,()=>false)).rejects.toThrow('account changed');});
 it('denies offline material downloads while the verified post-class backend is disabled',async()=>{m.read.mockResolvedValue({data:material});m.signed.mockResolvedValue({data:{signedUrl:url}});await expect(downloadPrivateMaterial(account,'file')).rejects.toThrow('not yet activated');expect(m.read).not.toHaveBeenCalled();expect(m.signed).not.toHaveBeenCalled();expect(m.save).not.toHaveBeenCalled();});
 it('never opens a signed URL or caches a resource without the release flag and server check',async()=>{await expect(downloadPrivateMaterial(account,'file')).rejects.toThrow('not yet activated');expect(m.signed).not.toHaveBeenCalled();expect(m.save).not.toHaveBeenCalled();});
});
describe('all-module synchronisation',()=>{
 it('reconciles every pack before writing and acknowledges exact mutations',async()=>{m.packs=[{module:'m1',lessons:[{title:'One'}]},{module:'m2',lessons:[{title:'Two'}]}];m.read.mockResolvedValue({data:[]});m.latest.mockResolvedValue({pending:[{mutation:'latest',lesson_id:'a',revision:1}]});const r=await syncSavedLearning(account);expect(r.synced).toBe(2);expect(m.reconcile).toHaveBeenCalledTimes(2);expect(m.ack).toHaveBeenCalledWith(account,'m2','latest');expect(m.reconcile.mock.invocationCallOrder[0]).toBeLessThan(m.persist.mock.invocationCallOrder[0]);});
 it('preserves pending progress on a failed access read',async()=>{m.packs=[{module:'m1',lessons:[]}];m.read.mockResolvedValue({data:null,error:{message:'offline'}});const r=await syncSavedLearning(account);expect(r.failures).toHaveLength(1);expect(m.reconcile).not.toHaveBeenCalled();expect(m.persist).not.toHaveBeenCalled();expect(m.ack).not.toHaveBeenCalled();});
 it('does not acknowledge failed server writes',async()=>{m.packs=[{module:'m1',lessons:[]}];m.read.mockResolvedValue({data:[]});m.latest.mockResolvedValue({pending:[{mutation:'keep'}]});m.persist.mockRejectedValue(Error('permission denied'));const r=await syncSavedLearning(account);expect(r.failures).toHaveLength(1);expect(m.ack).not.toHaveBeenCalled();});
 it('removes withdrawn files only after a successful empty read',async()=>{m.files=[{id:'a',title:'A'},{id:'b',title:'B'}];m.read.mockResolvedValueOnce({data:null,error:null}).mockResolvedValueOnce({data:null,error:{message:'offline'}});const r=await syncSavedLearning(account);expect(r.removedFiles).toBe(1);expect(m.remove).toHaveBeenCalledExactlyOnceWith(account,'a');expect(r.failures).toHaveLength(1);});
 it('rejects a stale account before reading data',async()=>{m.active=false;await expect(syncSavedLearning(account)).rejects.toThrow('Sign in');expect(m.read).not.toHaveBeenCalled();});
});

it('keeps an existing bounded file on an unavailable permission RPC but removes a confirmed denial',async()=>{
 vi.stubEnv('VITE_UNIPATHWAY_CLASS_RELEASE_ENABLED','true');
 m.files=[{id:'a',title:'A',object_path:'centre/a.pdf'},{id:'b',title:'B',object_path:'centre/b.pdf'}];
 m.read.mockResolvedValueOnce({data:{...material,object_path:'centre/a.pdf'},error:null}).mockResolvedValueOnce({data:{...material,object_path:'centre/b.pdf'},error:null});
 m.rpc.mockResolvedValueOnce({data:null,error:{message:'temporary outage'}}).mockResolvedValueOnce({data:false,error:null});
 const report=await syncSavedLearning(account);
 expect(report.removedFiles).toBe(1);
 expect(report.failures).toHaveLength(1);
 expect(m.remove).toHaveBeenCalledExactlyOnceWith(account,'b');
});
it('does not acknowledge a progress write when the account changes during the request',async()=>{
 m.packs=[{module:'m1',lessons:[]}];m.read.mockResolvedValue({data:[],error:null});m.latest.mockResolvedValue({pending:[{mutation:'keep'}]});
 m.persist.mockImplementationOnce(async()=>{m.active=false;});
 const report=await syncSavedLearning(account);expect(report.synced).toBe(0);expect(m.ack).not.toHaveBeenCalled();
});
