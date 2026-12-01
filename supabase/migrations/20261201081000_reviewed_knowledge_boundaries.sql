-- Centre-scoped reviewed knowledge: independent revision approval and strict read boundaries.
CREATE OR REPLACE FUNCTION public.can_manage_education_knowledge(p_tenant uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND p_tenant=public.get_user_tenant_id(auth.uid()) AND EXISTS(
 SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND ((r.role::text='superadmin' AND r.tenant_id IS NULL) OR (r.tenant_id=p_tenant AND r.role::text IN ('centre_director','programme_leader'))))
$$;
CREATE FUNCTION unipathway_acl.can_read_reviewed_knowledge(p_tenant uuid,p_visibility text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND p_tenant=public.get_user_tenant_id(auth.uid()) AND (
 public.can_manage_education_knowledge(p_tenant) OR EXISTS(SELECT 1 FROM public.user_roles r WHERE r.user_id=auth.uid() AND r.tenant_id=p_tenant AND
 (r.role::text='lecturer' AND p_visibility IN ('student','staff') OR r.role::text='student' AND p_visibility='student')))
$$;
REVOKE ALL ON FUNCTION public.can_manage_education_knowledge(uuid),unipathway_acl.can_read_reviewed_knowledge(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.can_manage_education_knowledge(uuid),unipathway_acl.can_read_reviewed_knowledge(uuid,text) TO authenticated;
-- Keep existing approved material available only after independent review of the current revision.
ALTER TABLE public.omniqora_knowledge_documents ADD COLUMN last_edited_by uuid;
-- Historical editor identities cannot be inferred from the original author.
-- Leave legacy revisions unverified until explicitly edited and independently reviewed.
CREATE FUNCTION unipathway_acl.reviewed_knowledge_current(d public.omniqora_knowledge_documents) RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT d.source_type='reviewed_text' AND d.approval_status='approved' AND d.content_revision>0
 AND d.created_by IS NOT NULL AND d.last_edited_by IS NOT NULL AND d.reviewed_by IS NOT NULL
 AND d.reviewed_by<>d.created_by AND d.reviewed_by<>d.last_edited_by AND d.reviewed_at IS NOT NULL AND d.indexed_at IS NOT NULL
$$;
REVOKE ALL ON FUNCTION unipathway_acl.reviewed_knowledge_current(public.omniqora_knowledge_documents) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION unipathway_acl.reviewed_knowledge_current(public.omniqora_knowledge_documents) TO authenticated;
CREATE POLICY reviewed_knowledge_document_boundary ON public.omniqora_knowledge_documents AS RESTRICTIVE FOR SELECT TO authenticated
 USING(source_type<>'reviewed_text' OR (tenant_id=public.get_user_tenant_id(auth.uid()) AND (public.can_manage_education_knowledge(tenant_id) OR (unipathway_acl.reviewed_knowledge_current(omniqora_knowledge_documents) AND unipathway_acl.can_read_reviewed_knowledge(tenant_id,visibility)))));
CREATE POLICY reviewed_knowledge_chunk_boundary ON public.omniqora_knowledge_chunks AS RESTRICTIVE FOR SELECT TO authenticated USING(
 tenant_id=public.get_user_tenant_id(auth.uid()) AND EXISTS(SELECT 1 FROM public.omniqora_knowledge_documents d WHERE d.id=document_id AND d.tenant_id=omniqora_knowledge_chunks.tenant_id AND d.content_revision=revision AND unipathway_acl.reviewed_knowledge_current(d) AND unipathway_acl.can_read_reviewed_knowledge(d.tenant_id,d.visibility)));
REVOKE INSERT,UPDATE,DELETE ON public.omniqora_knowledge_documents,public.omniqora_knowledge_chunks,public.omniqora_knowledge_reviews FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.omniqora_knowledge_documents,public.omniqora_knowledge_chunks,public.omniqora_knowledge_reviews TO authenticated;
CREATE OR REPLACE FUNCTION public.save_education_knowledge(p_tenant uuid,p_title text,p_text text,p_visibility text,p_reference text,
 p_document uuid DEFAULT NULL,p_expected_revision integer DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.omniqora_knowledge_documents; result uuid;
BEGIN
 IF NOT public.can_manage_education_knowledge(p_tenant) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF p_title IS NULL OR length(btrim(p_title)) NOT BETWEEN 3 AND 200 OR p_text IS NULL OR length(btrim(p_text)) NOT BETWEEN 20 AND 200000
 OR p_visibility IS NULL OR p_visibility NOT IN ('student','staff') OR p_reference IS NULL OR length(btrim(p_reference)) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Invalid document fields'; END IF;
 IF p_document IS NULL THEN
 INSERT INTO public.omniqora_knowledge_documents(tenant_id,source_type,title,visibility,content_reference,source_text,content_revision,version,approval_status,created_by,last_edited_by)
 VALUES(p_tenant,'reviewed_text',btrim(p_title),p_visibility,btrim(p_reference),btrim(p_text),1,'1','draft',auth.uid(),auth.uid()) RETURNING id INTO result;
 ELSE
 SELECT * INTO d FROM public.omniqora_knowledge_documents WHERE id=p_document AND tenant_id=p_tenant FOR UPDATE;
 IF d.id IS NULL OR d.source_type<>'reviewed_text' THEN RAISE EXCEPTION 'Document unavailable'; END IF;
 IF p_expected_revision IS DISTINCT FROM d.content_revision THEN RAISE EXCEPTION 'Document changed; reload before saving' USING ERRCODE='40001'; END IF;
 UPDATE public.omniqora_knowledge_documents SET title=btrim(p_title),visibility=p_visibility,content_reference=btrim(p_reference),source_text=btrim(p_text),
 last_edited_by=auth.uid(),content_revision=content_revision+1,version=(content_revision+1)::text,approval_status='draft',reviewed_by=NULL,reviewed_at=NULL,indexed_at=NULL,updated_at=now()
 WHERE id=d.id;
 DELETE FROM public.omniqora_knowledge_chunks WHERE document_id=d.id;
 result:=d.id;
 END IF;
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.review_education_knowledge(p_document uuid,p_expected_revision integer,p_decision text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE d public.omniqora_knowledge_documents; count_chunks integer:=0;
BEGIN
 SELECT * INTO d FROM public.omniqora_knowledge_documents WHERE id=p_document FOR UPDATE;
 IF d.id IS NULL OR NOT public.can_manage_education_knowledge(d.tenant_id) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF p_expected_revision IS DISTINCT FROM d.content_revision THEN RAISE EXCEPTION 'Document changed; reload before review' USING ERRCODE='40001'; END IF;
 IF p_decision IS NULL OR p_decision NOT IN ('approved','withdrawn') OR d.source_type<>'reviewed_text' THEN RAISE EXCEPTION 'Invalid review decision'; END IF;
 IF p_decision='approved' AND (d.created_by IS NULL OR d.last_edited_by IS NULL OR auth.uid()=d.created_by OR auth.uid()=d.last_edited_by) THEN RAISE EXCEPTION 'Independent academic reviewer required'; END IF;
 DELETE FROM public.omniqora_knowledge_chunks WHERE document_id=d.id;
 IF p_decision='approved' THEN
 IF coalesce(length(btrim(d.source_text)),0)<20 THEN RAISE EXCEPTION 'Document text is required'; END IF;
 -- Fixed bounded overlapping chunks preserve exact source text and stable paragraph references.
 INSERT INTO public.omniqora_knowledge_chunks(tenant_id,document_id,revision,chunk_index,body)
 SELECT d.tenant_id,d.id,d.content_revision,n,substring(d.source_text FROM n*1600+1 FOR 1800)
 FROM generate_series(0,(length(d.source_text)-1)/1600) n;
 GET DIAGNOSTICS count_chunks=ROW_COUNT;
 END IF;
 UPDATE public.omniqora_knowledge_documents SET approval_status=p_decision,reviewed_by=auth.uid(),reviewed_at=now(),
 indexed_at=CASE WHEN p_decision='approved' THEN now() ELSE NULL END,updated_at=now() WHERE id=d.id;
 RETURN count_chunks;
END $$;
CREATE OR REPLACE FUNCTION public.search_education_chunks(p_query text,p_limit integer DEFAULT 10)
RETURNS TABLE(document_id uuid,chunk_index integer,revision integer,title text,excerpt text,source_reference text,rank real)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT c.document_id,c.chunk_index,c.revision,d.title,c.body,d.content_reference,
 ts_rank(to_tsvector('english',c.body),websearch_to_tsquery('english',left(p_query,1000)))
 FROM public.omniqora_knowledge_chunks c JOIN public.omniqora_knowledge_documents d ON d.id=c.document_id AND d.tenant_id=c.tenant_id
 WHERE auth.uid() IS NOT NULL AND d.tenant_id=public.get_user_tenant_id(auth.uid()) AND length(btrim(p_query)) BETWEEN 1 AND 1000
 AND unipathway_acl.reviewed_knowledge_current(d) AND unipathway_acl.can_read_reviewed_knowledge(d.tenant_id,d.visibility) AND d.content_revision=c.revision
 AND to_tsvector('english',c.body) @@ websearch_to_tsquery('english',left(p_query,1000))
 ORDER BY 7 DESC,c.document_id,c.chunk_index LIMIT greatest(1,least(coalesce(p_limit,10),20))
$$;
REVOKE ALL ON FUNCTION public.save_education_knowledge(uuid,text,text,text,text,uuid,integer),public.review_education_knowledge(uuid,integer,text),public.search_education_chunks(text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_education_knowledge(uuid,text,text,text,text,uuid,integer),public.review_education_knowledge(uuid,integer,text),public.search_education_chunks(text,integer) TO authenticated;
