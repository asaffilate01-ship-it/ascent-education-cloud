-- Private school planning outlines for the unipathway centre: 41 draft programmes and 221 draft modules.
-- They carry the non-award marker UNIPATHWAY_DRAFT, stay hidden from everyone except the centre's
-- director and programme leaders, and cannot be activated, converted, released, enrolled on or assigned
-- through ordinary editing. Existing courses, modules, policies and guards are left as they are.
create schema unipathway_school_drafts;
revoke all on schema unipathway_school_drafts from public;
grant usage on schema unipathway_school_drafts to authenticated;

create function unipathway_school_drafts.is_draft_programme(p uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.programmes x where x.id=p and x.awarding_body::text='UNIPATHWAY_DRAFT')
$$;
create function unipathway_school_drafts.can_read(t uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and t is not null and t=public.get_user_tenant_id(auth.uid())
 and exists(select 1 from public.user_roles r where r.user_id=auth.uid() and r.tenant_id=t and r.role::text in ('centre_director','programme_leader'))
$$;
revoke all on function unipathway_school_drafts.is_draft_programme(uuid),unipathway_school_drafts.can_read(uuid) from public,anon;
grant execute on function unipathway_school_drafts.is_draft_programme(uuid),unipathway_school_drafts.can_read(uuid) to authenticated;

do $$
declare t uuid;
begin
 if (select count(*) from public.tenants where slug='unipathway')<>1 then raise exception 'Expected exactly one unipathway centre'; end if;
 select id into t from public.tenants where slug='unipathway';
 if exists(select 1 from public.programmes where awarding_body::text='UNIPATHWAY_DRAFT' or upper(course_number) like 'UP-SCH-%')
 or exists(select 1 from public.modules where upper(code) like 'UP-SCH-%') then raise exception 'School draft codes already exist; reconcile first'; end if;
end $$;

create temp table school_draft_source(course_number text primary key,title text not null,topics text[] not null) on commit drop;
insert into school_draft_source(course_number,title,topics) values
 ('UP-SCH-TECHNOLOGY','Digital skills',array['Programming','Cloud and networks','AI and data','Certification preparation']),
 ('UP-SCH-BUSINESS','Business and management',array['Enterprise','Operations','Marketing']),
 ('UP-SCH-FINANCE','Accounting and finance',array['Bookkeeping','ACCA preparation','AAT preparation','Quantminster financial markets']),
 ('UP-SCH-HEALTH','Health and social care',array['Safeguarding','Communication','Service administration']),
 ('UP-SCH-TRAVEL','Travel and tourism',array['Itinerary planning','Ticketing','Reservations and GDS']),
 ('UP-SCH-HOSPITALITY','Hospitality',array['Hotel operations','Guest services','Food and beverage service','Food hygiene']),
 ('UP-SCH-AVIATION','Aviation',array['Ground handling','Cabin services','Flight dispatch','IATA exam preparation and PCAA guidance']),
 ('UP-SCH-CREATIVE','Creative arts',array['Design','Crafts','Sewing']),
 ('UP-SCH-LANGUAGES','Language preparation',array['English','IELTS orientation','German']),
 ('UP-SCH-CONSTRUCTION','Construction and quantity surveying',array['Measurement','Bills of quantities','Estimating']),
 ('UP-SCH-BEAUTY','Beauty and wellness',array['Salon hygiene','Client care','Beauty techniques']),
 ('UP-SCH-TUITION','STEM and academic tuition',array['Class 9 STEM','Class 10 STEM','Class 11 STEM','Class 12 STEM']),
 ('UP-SCH-AVIATION-AV-001','AV-001 · Aviation Operations on the Ground (Knowledge)',array['Turnaround','Stand allocation','Bag reconciliation','Shift handover']),
 ('UP-SCH-AVIATION-AV-002','AV-002 · Introduction to Cabin Crew',array['Cabin service roles','Briefing','Service recovery','Reporting']),
 ('UP-SCH-AVIATION-AV-003','AV-003 · Travel and Tourism, Aviation certificate',array['Journey mapping','Fare comparison','Protected connections','Evidence portfolio']),
 ('UP-SCH-AVIATION-AV-004','AV-004 · Travel and Tourism, Aviation diploma',array['Passenger segmentation','Service performance','Cause analysis','Improvement trial']),
 ('UP-SCH-AVIATION-AV-005','AV-005 · Airline, Airport and Aviation Management',array['Airline economics','Airport capacity','Cargo operations','Market positioning']),
 ('UP-SCH-AVIATION-AV-006','AV-006 · Airline, Airport and Aviation Management',array['Network resilience','Commercial evaluation','Supplier assurance','Governance review']),
 ('UP-SCH-AVIATION-AV-007','AV-007 · Logistics and Supply Chain Management',array['Multimodal costing','Inventory exposure','Supplier scoring','Sensitivity analysis']),
 ('UP-SCH-AVIATION-AV-008','AV-008 · Logistics and Supply Chain Management',array['Strategic options','Risk concentration','Research design','Board defence']),
 ('UP-SCH-AVIATION-AV-009','AV-009 · Passenger Ground Services',array['Reservation','Ticketing','Identity check','Check-in','Baggage allowance','Bag tagging','Transfer','Assistance','Seat allocation','Gate change','Boarding control','Delay communication','Cancellation','Overbooking','Lost baggage','Privacy','Complaint handling','Unaccompanied travel','Queue planning','Shift transfer']),
 ('UP-SCH-AVIATION-AV-010','AV-010 · Airport Ramp Services with IGOM',array['Work area awareness','Foreign object debris','Personal protection','Equipment authorisation','Stand allocation','Turnaround milestone','Critical dependency','Ground service provider','Baggage custody','Special baggage','Load information','Unit load device','Damage report','Weather interruption','Human factors','Noise exposure','Access control','Spill awareness','Delay logging','Post-turn review']),
 ('UP-SCH-AVIATION-AV-011','AV-011 · Foundation in Travel and Tourism with Amadeus',array['Journey brief','Airport identification','Global distribution system','Availability','Booking class','Fare basis','Passenger name record','Ticket issuance','Ancillary service','Connection risk','Schedule change','Exchange','Refund','Currency comparison','Travel documentation','Service request','Supplier confirmation','Agency records','Sales ethics','Training environment']),
 ('UP-SCH-AVIATION-AV-012','AV-012 · Cargo Introductory Diploma',array['Shipper','Consignee','Freight forwarder','Air waybill','Consolidation','Piece count','Gross weight','Volume weight','Chargeable weight','Rate comparison','Routing','Booking capacity','Special handling','Dangerous goods awareness','Security status','Customs','Packing integrity','Warehouse location','Proof of delivery','Service performance']),
 ('UP-SCH-AVIATION-AV-013','AV-013 · Airport services and accessibility',array['Accessible communication','Service continuity','Baggage tracing','Complaint closure']),
 ('UP-SCH-AVIATION-AV-014','AV-014 · Cabin hospitality and aviation English',array['Plain language','Listening','Privacy','Announcement review']),
 ('UP-SCH-AVIATION-AV-015','AV-015 · Flight planning and dispatch',array['UTC timeline','Information currency','Scenario comparison','Dispatch briefing']),
 ('UP-SCH-AVIATION-AV-016','AV-016 · Airline operations control',array['Control desk','Rotation','Crew coordination','Recovery log']),
 ('UP-SCH-AVIATION-AV-017','AV-017 · Private jet handling and VIP concierge',array['FBO reception','Discretion','VIP coordination','Service review']),
 ('UP-SCH-AVIATION-AV-018','AV-018 · Charter brokerage and scheduling',array['Charter roles','Quote comparison','Availability','Client handover']),
 ('UP-SCH-AVIATION-AV-019','AV-019 · Air cargo and freight forwarding',array['Freight forwarding','Document control','Chargeable mass','Special handling']),
 ('UP-SCH-AVIATION-AV-020','AV-020 · Airline systems and reservations',array['Inventory','Reservation record','Departure control','Settlement']),
 ('UP-SCH-AVIATION-AV-021','AV-021 · Airport IT, data and AI',array['Airport data','Forecast accuracy','Model bias','Human oversight']),
 ('UP-SCH-AVIATION-AV-022','AV-022 · Defensive IT and software testing',array['Least privilege','Synthetic testing','Continuity','Incident reporting']),
 ('UP-SCH-AVIATION-AV-023','AV-023 · Rail, transfers and airline retail',array['Journey search','Transfer margin','Ticket protection','Ground pickup']),
 ('UP-SCH-AVIATION-AV-024','AV-024 · Aviation German and workplace communication',array['Ankunft','Verspätung','Umsteigen','Übergabe']),
 ('UP-SCH-AVIATION-AV-025','AV-025 · Human factors and safety awareness',array['Workload','Confirmation bias','Closed-loop communication','Learning culture']),
 ('UP-SCH-AVIATION-AV-026','AV-026 · Amadeus, Sabre and Travelport reservations',array['Distribution systems','Fare rules','Booking lifecycle','Training rights']),
 ('UP-SCH-AVIATION-AV-027','AV-027 · Microsoft Power BI data analysis',array['Data grain','Relationships','Measures','Report design']),
 ('UP-SCH-AVIATION-AV-028','AV-028 · AWS cloud foundations',array['Shared responsibility','Storage selection','Resilience','Cost management']),
 ('UP-SCH-AVIATION-AV-029','AV-029 · CompTIA IT support',array['Support intake','Triage','Change control','Resolution']);

insert into public.programmes(tenant_id,title,level,awarding_body,credits,duration,modules_count,status,enrolled,course_number,launch_phase)
select t.id,s.title,'Planning','UNIPATHWAY_DRAFT',0,null,cardinality(s.topics),'draft',0,s.course_number,null
from school_draft_source s cross join (select id from public.tenants where slug='unipathway') t order by s.course_number;

insert into public.modules(programme_id,tenant_id,title,code,module_number,credits,lecturer_id,status)
select p.id,p.tenant_id,u.topic,s.course_number||'-'||lpad(u.n::text,2,'0'),u.n::text,0,null,'draft'
from school_draft_source s join public.programmes p on p.course_number=s.course_number and p.awarding_body::text='UNIPATHWAY_DRAFT'
cross join lateral unnest(s.topics) with ordinality u(topic,n) order by s.course_number,u.n;

create policy "private school drafts are not public" on public.programmes as restrictive for select to anon
using (awarding_body::text<>'UNIPATHWAY_DRAFT');
create policy "private school drafts stay with centre managers" on public.programmes as restrictive for select to authenticated
using (awarding_body::text<>'UNIPATHWAY_DRAFT' or (select unipathway_school_drafts.can_read(tenant_id)));
create policy "private school draft modules stay with centre managers" on public.modules as restrictive for select to authenticated
using (not unipathway_school_drafts.is_draft_programme(programme_id) or unipathway_school_drafts.can_read(tenant_id));

create function unipathway_school_drafts.guard_programme() returns trigger language plpgsql security definer set search_path='' as $$
declare n boolean:=false; o boolean:=false;
begin
 if tg_op<>'DELETE' then n:=new.awarding_body::text='UNIPATHWAY_DRAFT'; end if;
 if tg_op<>'INSERT' then o:=old.awarding_body::text='UNIPATHWAY_DRAFT'; end if;
 if not n and not o then if tg_op='DELETE' then return old; else return new; end if; end if;
 if tg_op='INSERT' then raise exception 'Private school draft: new outlines are added only through a reviewed change' using errcode='42501'; end if;
 if tg_op='DELETE' or n is distinct from o then raise exception 'Private school draft: outlines cannot be deleted or converted through ordinary programme editing' using errcode='42501'; end if;
 if (to_jsonb(new)-'updated_at') is distinct from (to_jsonb(old)-'updated_at') then raise exception 'Private school draft: activation, release and edits need a reviewed change' using errcode='42501'; end if;
 return new;
end $$;
create function unipathway_school_drafts.guard_module() returns trigger language plpgsql security definer set search_path='' as $$
declare n boolean:=false; o boolean:=false;
begin
 if tg_op<>'DELETE' then n:=unipathway_school_drafts.is_draft_programme(new.programme_id); end if;
 if tg_op<>'INSERT' then o:=unipathway_school_drafts.is_draft_programme(old.programme_id); end if;
 if not n and not o then if tg_op='DELETE' then return old; else return new; end if; end if;
 if tg_op='INSERT' then raise exception 'Private school draft: new modules are added only through a reviewed change' using errcode='42501'; end if;
 if tg_op='DELETE' or n is distinct from o then raise exception 'Private school draft: modules cannot be deleted or moved through ordinary module editing' using errcode='42501'; end if;
 if (to_jsonb(new)-'updated_at') is distinct from (to_jsonb(old)-'updated_at') then raise exception 'Private school draft: activation, lecturer assignment and edits need a reviewed change' using errcode='42501'; end if;
 return new;
end $$;
create function unipathway_school_drafts.block_programme_reference() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.programme_id is not null and unipathway_school_drafts.is_draft_programme(new.programme_id) then
  raise exception 'Private school draft: outlines cannot be enrolled on, applied for or offered before a reviewed release' using errcode='42501'; end if;
 return new;
end $$;
create function unipathway_school_drafts.block_module_reference() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.module_id is not null and exists(select 1 from public.modules m where m.id=new.module_id and unipathway_school_drafts.is_draft_programme(m.programme_id)) then
  raise exception 'Private school draft: modules cannot be registered, scheduled or assigned before a reviewed release' using errcode='42501'; end if;
 return new;
end $$;
revoke all on function unipathway_school_drafts.guard_programme(),unipathway_school_drafts.guard_module(),unipathway_school_drafts.block_programme_reference(),unipathway_school_drafts.block_module_reference() from public,anon,authenticated;

create trigger aa_school_draft_guard before insert or update or delete on public.programmes for each row execute function unipathway_school_drafts.guard_programme();
create trigger aa_school_draft_guard before insert or update or delete on public.modules for each row execute function unipathway_school_drafts.guard_module();
create trigger aa_school_draft_guard before insert or update of programme_id on public.student_enrolments for each row execute function unipathway_school_drafts.block_programme_reference();
create trigger aa_school_draft_guard before insert or update of programme_id on public.applications for each row execute function unipathway_school_drafts.block_programme_reference();
create trigger aa_school_draft_guard before insert or update of programme_id on public.unipathway_placements for each row execute function unipathway_school_drafts.block_programme_reference();
create trigger aa_school_draft_guard before insert or update of programme_id on public.uni_franchise_service_requests for each row execute function unipathway_school_drafts.block_programme_reference();
create trigger aa_school_draft_guard before insert or update of module_id on public.onboarding_module_registrations for each row execute function unipathway_school_drafts.block_module_reference();
create trigger aa_school_draft_guard before insert or update of module_id on public.unipathway_student_lab_entitlements for each row execute function unipathway_school_drafts.block_module_reference();
create trigger aa_school_draft_guard before insert or update of module_id on public.uni_course_creators for each row execute function unipathway_school_drafts.block_module_reference();
create trigger aa_school_draft_guard before insert or update of module_id on public.scheduled_lectures for each row execute function unipathway_school_drafts.block_module_reference();
create trigger aa_school_draft_guard before insert or update of module_id on public.live_class_sessions for each row execute function unipathway_school_drafts.block_module_reference();
create trigger aa_school_draft_guard before insert or update of module_id on public.classroom_sessions for each row execute function unipathway_school_drafts.block_module_reference();
create trigger aa_school_draft_guard before insert or update of module_id on public.residential_sessions for each row execute function unipathway_school_drafts.block_module_reference();
create trigger aa_school_draft_guard before insert or update of module_id on public.lms_lab_offerings for each row execute function unipathway_school_drafts.block_module_reference();

-- Self-check: the whole change is abandoned unless the counts are exact and every guard refuses.
do $$
declare t uuid; p uuid; m uuid; live uuid; probe text; hit boolean;
begin
 select id into t from public.tenants where slug='unipathway';
 if (select count(*) from public.programmes where awarding_body::text='UNIPATHWAY_DRAFT')<>41
 or (select count(*) from public.programmes where awarding_body::text='UNIPATHWAY_DRAFT' and tenant_id=t and status::text='draft' and credits=0 and enrolled=0 and level='Planning' and launch_phase is null and course_number like 'UP-SCH-%'
     and modules_count=(select count(*) from public.modules x where x.programme_id=programmes.id))<>41
 or (select count(*) from public.modules x where unipathway_school_drafts.is_draft_programme(x.programme_id))<>221
 or (select count(*) from public.modules x where unipathway_school_drafts.is_draft_programme(x.programme_id) and x.tenant_id=t and x.status::text='draft' and x.lecturer_id is null and x.credits=0 and x.code like 'UP-SCH-%')<>221
 or exists(select 1 from public.modules where code is not null group by tenant_id,lower(code) having count(*)>1 and bool_or(upper(code) like 'UP-SCH-%'))
 then raise exception 'School draft self-check: counts or draft state differ'; end if;
 select id into p from public.programmes where course_number='UP-SCH-TECHNOLOGY';
 select id into m from public.modules where code='UP-SCH-TECHNOLOGY-01';
 foreach probe in array array[
  format('update public.programmes set status=''active'' where id=%L',p),
  format('update public.programmes set launch_phase=1 where id=%L',p),
  format('update public.programmes set awarding_body=''OTHM'' where id=%L',p),
  format('update public.programmes set enrolled=1 where id=%L',p),
  format('delete from public.programmes where id=%L',p),
  format('insert into public.programmes(tenant_id,title,level,awarding_body) values(%L,''x'',''Planning'',''UNIPATHWAY_DRAFT'')',t),
  format('update public.modules set status=''active'' where id=%L',m),
  format('update public.modules set lecturer_id=gen_random_uuid() where id=%L',m),
  format('delete from public.modules where id=%L',m),
  format('insert into public.modules(programme_id,tenant_id,title) values(%L,%L,''x'')',p,t),
  format('insert into public.student_enrolments(programme_id) values(%L)',p),
  format('insert into public.applications(programme_id) values(%L)',p),
  format('insert into public.scheduled_lectures(module_id) values(%L)',m),
  format('insert into public.live_class_sessions(module_id) values(%L)',m),
  format('insert into public.uni_course_creators(module_id) values(%L)',m),
  format('insert into public.onboarding_module_registrations(module_id) values(%L)',m)] loop
  hit:=false;
  begin execute probe; exception when others then hit:=sqlerrm like 'Private school draft:%'; if not hit then raise exception 'School draft self-check: unexpected refusal for % (%)',probe,sqlerrm; end if; end;
  if not hit then raise exception 'School draft self-check: not refused: %',probe; end if;
 end loop;
 select id into live from public.programmes where awarding_body::text<>'UNIPATHWAY_DRAFT' order by id limit 1;
 if live is not null and (select x.programme_id from public.modules x where x.programme_id=live limit 1) is not null then
  update public.modules set programme_id=p where id=(select x.id from public.modules x where x.programme_id=live order by x.id limit 1);
  raise exception 'School draft self-check: an existing module could be moved into a draft';
 end if;
exception when others then
 if sqlerrm like 'Private school draft:%' then null; else raise; end if;
end $$;

-- Existing courses and modules still accept ordinary edits; this trial is undone straight away.
do $$
begin
 begin
  update public.programmes set title=title where awarding_body::text<>'UNIPATHWAY_DRAFT';
  update public.modules set credits=credits where not unipathway_school_drafts.is_draft_programme(programme_id);
  raise exception 'school_draft_probe_undo';
 exception when others then
  if sqlerrm<>'school_draft_probe_undo' then raise exception 'School draft self-check: existing records refused an ordinary edit (%)',sqlerrm; end if;
 end;
end $$;
