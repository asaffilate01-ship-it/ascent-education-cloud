import {expect,it} from 'vitest';
import {signedBody,documentPayload,templates} from '@/lib/caseMailTools';

it('uses the verified address, never duplicates a signature and keeps quoted text below it',()=>{
 const address='jobs@unipathway.pk';
 const draft=signedBody('Hello',address);
 expect(draft).toContain('Recruitment team');
 expect(signedBody(draft,address)).toBe(draft);
 expect(signedBody('Hello',null)).toBe('Hello');
 expect(signedBody('Hello\n\nForwarded message from Sam',address)).toContain('pk\n\nForwarded');
 expect(templates.length).toBeGreaterThan(4);
});
it('rejects oversized documents, path names and disguised formats',async()=>{
 const doc=(name:string,size=9)=>({name,size,arrayBuffer:async()=>new TextEncoder().encode('%PDF-test').buffer}) as File;
 expect((await documentPayload(doc('Test.PDF'))).name).toBe('Test.pdf');
 for(const f of [doc('Test.pdf',1048577),doc('../Test.pdf'),doc('Test.jpg')])await expect(documentPayload(f)).rejects.toThrow();
});
