import {it,expect} from 'vitest';
import {searchNavigation} from '@/lib/searchNavigation';
import {KNOWN_UNIPATHWAY_ROLES} from '@/lib/roleMembership';
import {workspaceCatalog} from '@/lib/workspaceCatalog';
it('finds every curated service exactly once for its assigned role',()=>{
 for(const role of KNOWN_UNIPATHWAY_ROLES){
  const pages=searchNavigation(role);
  const paths=new Set(pages.map(p=>p.path));
  expect(paths.size).toBe(pages.length);
  for(const group of workspaceCatalog[role]||[])for(const item of group.items)expect(paths.has(item.to)).toBe(true);
 }
 expect(searchNavigation('student').some(p=>p.path==='/office/recruitment')).toBe(false);
 expect(searchNavigation('hr_officer').some(p=>p.path==='/office/recruitment'&&p.keywords.includes('CVs'))).toBe(true);
});
