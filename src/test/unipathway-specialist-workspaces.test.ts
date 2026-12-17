import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
const src=(path:string)=>readFileSync(path,'utf8');

describe('UniPathway director and office workflow separation',()=>{
 it('gives programme leaders their own management modules, not the lecturer-only screen',()=>{
  const app=src('src/App.tsx');
  expect(app).toContain('<Route path="/programme/modules" element={<Programme><ProgrammeManagement /></Programme>} />');
  expect(app).not.toContain('<Programme><LecturerTeaching /></Programme>');
  const programme=src('src/pages/director/ProgrammeManagement.tsx');
  expect(programme).toContain("user.role==='programme_leader'");
 });
 it('does not allow old management memberships to bypass CCTV centre isolation',()=>{
  const camera=src('src/pages/security/SecurityWorkspace.tsx');
  expect(camera).toContain('user.roles?.includes(user.role)');
  expect(camera).toContain("db.rpc('get_unipathway_security_camera_inventory',{p_tenant:tenant,p_role:role})");
  expect(camera).toContain("row.tenant_id!==tenant");
  expect(camera).toContain("db.rpc('campus_camera',{p_tenant:user!.tenantId,p_camera:c.id");
  expect(camera).not.toContain(".from('unipathway_cctv_cameras')");
  const edge=src('supabase/functions/cctv-access/index.ts');
  expect(edge).toContain("scoped.rpc('campus_view_allowed',{p_tenant:tenant,p_camera:camera.id,p_role:role,p_mode:body.mode})");
  expect(edge.match(/if\(!await permitted\(\)\)/g)).toHaveLength(2);
  expect(camera).toContain("to-from>86_400_000");
  expect(camera).toContain("stream.protocol!=='https:'");
  expect(camera).not.toContain("user?.roles.some(r=>['superadmin'");
 });
 it('never opens the personal agent dashboard as a Centre Director',()=>{
  const app=src('src/App.tsx');
  expect(app).toContain('<Route path="/director/agents" element={<Director><DirectorAgentAllocationOverview /></Director>} />');
  expect(app).not.toContain('<Director><AgentDashboard /></Director>');
  const director=src('src/pages/director/DirectorAgentAllocationOverview.tsx');
  expect(director).toContain("select:'id,tenant_id,agent_id,stage'");
  expect(director).toContain("filters:[{column:'tenant_id',operator:'eq'");
  expect(director).not.toMatch(/select:'[^']*(?:email|phone|student_name|invoice)/);
  expect(director).not.toContain("useSupabaseQuery('invoices'");
  expect(director).toContain("user.roles?.includes(user.role)");
  expect(director).toContain("Review applicant pipeline");
 });
 it('keeps marketing analytics separate from private admissions CRM actions',()=>{
  const app=src('src/App.tsx');
  expect(app).toContain('<Route path="/marketing/leads" element={<Marketing><MarketingLeadInsights /></Marketing>} />');
  expect(app).not.toContain('<Marketing><AdmissionsCRM /></Marketing>');
  const insights=src('src/pages/marketing/MarketingLeadInsights.tsx');
  expect(insights).toContain("select:'id,tenant_id,stage,source,created_at,programme_name'");
  expect(insights).toContain("filters:[{column:'tenant_id',operator:'eq'");
  expect(insights).toContain('enabled:permitted');
  expect(insights).not.toMatch(/student_name|email:|phone:|kyc_documents|invoices|\.insert\(/);
 });
 it('checks personal office compliance permission with a real backend response',()=>{
  const app=src('src/App.tsx');
  expect(app).toContain('<Route path="/office/compliance-preparation" element={<Office><OfficeCompliancePreparation /></Office>} />');
  const prep=src('src/pages/office/OfficeCompliancePreparation.tsx');
  expect(prep).toContain('VITE_UNIPATHWAY_OFFICE_ACCESS_ENABLED');
  expect(prep).toContain("get_my_unipathway_office_workspace");
  expect(prep).toContain("p_role:role");
  expect(prep).toContain("record.centreId!==tenant");
  expect(prep).toContain("record.role!==role");
  expect(prep).toContain("record.capabilities.includes('prepare_compliance')");
  expect(prep).not.toMatch(/\.insert\(|\.update\(|\.upsert\(/);
  expect(prep).toContain('No records have been loaded or changed.');
 });
});
