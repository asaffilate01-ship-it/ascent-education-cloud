-- READ ONLY: relation-level inventory; no credentials, learner data, DDL, or activation.
-- Run on the confirmed UniPathway Lovable project, never on another project.
-- Present is not proof of correct columns, policies, permissions or deployment.
WITH expected(feature,relation_name) AS (VALUES
 ('foundation','public.tenants'),
 ('foundation','public.profiles'),
 ('foundation','public.user_roles'),
 ('foundation','public.payments'),
 ('foundation','public.applications'),
 ('centre fee commission','public.centre_fee_referrers'),
 ('centre fee commission','public.centre_fee_attributions'),
 ('centre fee commission','public.centre_fee_settlements'),
 ('centre fee commission','public.centre_fee_commission_lines'),
 ('centre fee commission','public.centre_fee_accrual_receipts'),
 ('physical security base','public.centre_visitors'),
 ('physical security base','public.centre_access_events'),
 ('physical security base','public.centre_occupancy'),
 ('physical security base','public.centre_access_credentials'),
 ('physical security base','public.cctv_cameras'),
 ('physical security base','public.security_devices'),
 ('physical security base','public.emergency_muster_events'),
 ('physical security base','public.emergency_muster_status'),
 ('physical security base','public.unipathway_cctv_cameras'),
 ('physical security controls','unipathway_security.activation_gate'),
 ('physical security controls','unipathway_security.visitor_command_receipts'),
 ('facilities','unipathway_security.facilities_activation'),
 ('facilities','public.unipathway_facilities_assets'),
 ('facilities','public.unipathway_facilities_inspections'),
 ('facilities','unipathway_security.facilities_write_activation'),
 ('facilities','unipathway_security.facilities_command_receipts'),
 ('site operations extension (PR 267)','unipathway_site_ops.gate'),
 ('site operations extension (PR 267)','unipathway_site_ops.receipts'),
 ('site operations extension (PR 267)','unipathway_site_ops.visitor_signatures'),
 ('site operations extension (PR 267)','unipathway_site_ops.card_changes'),
 ('site operations extension (PR 267)','unipathway_site_ops.facility_checks'),
 ('witnessed muster (PR 268)','unipathway_muster.gate'),
 ('witnessed muster (PR 268)','unipathway_muster.incidents'),
 ('witnessed muster (PR 268)','unipathway_muster.people'),
 ('witnessed muster (PR 268)','unipathway_muster.audit'),
 ('public enquiries','public.unipathway_enquiry_quotas'),
 ('public enquiries','unipathway_messages.intake'),
 ('WhatsApp (draft PR 245)','public.uni_whatsapp_conversations'),
 ('WhatsApp (draft PR 245)','public.uni_whatsapp_messages')
)
SELECT e.feature,e.relation_name,
 CASE WHEN c.oid IS NULL THEN 'missing' WHEN c.relkind NOT IN ('r','p') THEN 'wrong relation kind' WHEN NOT c.relrowsecurity THEN 'RLS missing' ELSE 'present; verify contracts' END AS status
FROM expected e LEFT JOIN pg_class c ON c.oid=to_regclass(e.relation_name)
ORDER BY e.feature,e.relation_name;
