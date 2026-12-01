-- RMS (RFP Socio Monitor). No toca auth.users, profiles, app_role ni tablas del SMS.
-- El acceso es por módulo. Admin (private.is_admin) escribe todo RMS.

CREATE TABLE public.app_modules (
  key text PRIMARY KEY,
  label text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.module_grants (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  module_key text NOT NULL REFERENCES public.app_modules(key),
  access text NOT NULL CHECK (access IN ('read', 'write')),
  granted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, module_key)
);

CREATE OR REPLACE FUNCTION private.module_access(p_module text)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  granted text;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NULL;
  END IF;
  IF private.is_admin() THEN
    RETURN 'write';
  END IF;
  SELECT g.access INTO granted
  FROM public.module_grants g
  WHERE g.user_id = auth.uid()
    AND g.module_key = p_module;
  RETURN granted;
END;
$$;

REVOKE ALL ON FUNCTION private.module_access(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.module_access(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.current_module_access(p_module text)
RETURNS text
LANGUAGE sql
STABLE
SET search_path = public, private
AS $$
  SELECT private.module_access(p_module);
$$;

REVOKE ALL ON FUNCTION public.current_module_access(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_module_access(text) TO authenticated;

-- Lista id y email para asignar responsables, sin abrir la policy de profiles.
CREATE OR REPLACE FUNCTION public.rms_members()
RETURNS TABLE (id uuid, email text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id, p.email
  FROM public.profiles p
  WHERE auth.uid() IS NOT NULL
    AND private.module_access('rms') IS NOT NULL
  ORDER BY p.email;
$$;

REVOKE ALL ON FUNCTION public.rms_members() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rms_members() TO authenticated;

ALTER TABLE public.app_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.module_grants ENABLE ROW LEVEL SECURITY;

CREATE POLICY app_modules_select ON public.app_modules
  FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL);
CREATE POLICY app_modules_insert ON public.app_modules
  FOR INSERT TO authenticated
  WITH CHECK (private.is_admin());
CREATE POLICY app_modules_update ON public.app_modules
  FOR UPDATE TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());
CREATE POLICY app_modules_delete ON public.app_modules
  FOR DELETE TO authenticated
  USING (private.is_admin());

CREATE POLICY module_grants_select ON public.module_grants
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR private.is_admin());
CREATE POLICY module_grants_insert ON public.module_grants
  FOR INSERT TO authenticated
  WITH CHECK (private.is_admin());
CREATE POLICY module_grants_update ON public.module_grants
  FOR UPDATE TO authenticated
  USING (private.is_admin())
  WITH CHECK (private.is_admin());
CREATE POLICY module_grants_delete ON public.module_grants
  FOR DELETE TO authenticated
  USING (private.is_admin());

GRANT SELECT ON public.app_modules TO authenticated, service_role;
GRANT INSERT, UPDATE, DELETE ON public.app_modules TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.module_grants TO authenticated, service_role;

CREATE TRIGGER module_grants_set_updated_at
  BEFORE UPDATE ON public.module_grants
  FOR EACH ROW EXECUTE FUNCTION private.set_updated_at();

INSERT INTO public.app_modules (key, label)
VALUES ('rms', 'RFP Socio Monitor')
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION private.rms_stamp_actor()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL THEN
      NEW.created_by := auth.uid();
      NEW.updated_by := auth.uid();
    END IF;
  ELSE
    NEW.created_by := OLD.created_by;
    NEW.created_at := OLD.created_at;
    IF auth.uid() IS NOT NULL THEN
      NEW.updated_by := auth.uid();
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.rms_stamp_actor() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.rms_stamp_actor() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.rms_stamp_created_by()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL THEN
      NEW.created_by := auth.uid();
    END IF;
  ELSE
    NEW.created_by := OLD.created_by;
    NEW.created_at := OLD.created_at;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.rms_stamp_created_by() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.rms_stamp_created_by() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION private.rms_stamp_linked_by()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL THEN
      NEW.linked_by := auth.uid();
    END IF;
  ELSE
    NEW.linked_by := OLD.linked_by;
    NEW.created_at := OLD.created_at;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.rms_stamp_linked_by() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.rms_stamp_linked_by() TO authenticated, service_role;

CREATE TABLE public.rms_institutions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  website text,
  country text,
  city text,
  institution_type text,
  sector text,
  description text,
  notes text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'archived')),
  owner_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_rms_institutions_name ON public.rms_institutions (lower(name));
CREATE INDEX idx_rms_institutions_country ON public.rms_institutions (country);
CREATE INDEX idx_rms_institutions_owner ON public.rms_institutions (owner_user_id);

CREATE TABLE public.rms_rfp_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.rms_institutions(id) ON DELETE CASCADE,
  url text NOT NULL,
  watch_status text NOT NULL DEFAULT 'si' CHECK (watch_status IN ('si', 'otro', 'no')),
  notes text,
  monitor_status text,
  keywords text[],
  appeared_between text,
  page_date date,
  last_checked_at timestamptz,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (institution_id, url)
);

CREATE INDEX idx_rms_rfp_sources_url ON public.rms_rfp_sources (url);

CREATE TABLE public.rms_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name text NOT NULL,
  last_name text,
  full_name text GENERATED ALWAYS AS (btrim(first_name || ' ' || coalesce(last_name, ''))) STORED,
  email text,
  secondary_email text,
  phone text,
  job_title text,
  linkedin_url text,
  country text,
  city text,
  institution_id uuid REFERENCES public.rms_institutions(id) ON DELETE SET NULL,
  relationship_status text,
  relationship_origin text,
  contact_owner_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  notes text,
  last_contact_at date,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_rms_contacts_name ON public.rms_contacts (lower(full_name));
CREATE INDEX idx_rms_contacts_email ON public.rms_contacts (lower(email));
CREATE INDEX idx_rms_contacts_institution ON public.rms_contacts (institution_id);
CREATE INDEX idx_rms_contacts_owner ON public.rms_contacts (contact_owner_user_id);
CREATE INDEX idx_rms_contacts_country ON public.rms_contacts (country);

CREATE TABLE public.rms_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.rms_taggings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tag_id uuid NOT NULL REFERENCES public.rms_tags(id) ON DELETE CASCADE,
  institution_id uuid REFERENCES public.rms_institutions(id) ON DELETE CASCADE,
  contact_id uuid REFERENCES public.rms_contacts(id) ON DELETE CASCADE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rms_taggings_one_target CHECK (
    (institution_id IS NOT NULL)::integer + (contact_id IS NOT NULL)::integer = 1
  )
);

CREATE UNIQUE INDEX idx_rms_taggings_institution
  ON public.rms_taggings (tag_id, institution_id)
  WHERE institution_id IS NOT NULL;
CREATE UNIQUE INDEX idx_rms_taggings_contact
  ON public.rms_taggings (tag_id, contact_id)
  WHERE contact_id IS NOT NULL;
CREATE INDEX idx_rms_taggings_institution_id ON public.rms_taggings (institution_id);
CREATE INDEX idx_rms_taggings_contact_id ON public.rms_taggings (contact_id);

CREATE TABLE public.rms_interactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  interaction_type text NOT NULL CHECK (interaction_type IN (
    'email_sent', 'email_received', 'meeting', 'call', 'linkedin', 'event', 'referral', 'informal', 'other'
  )),
  title text NOT NULL,
  description text,
  interaction_date date NOT NULL DEFAULT CURRENT_DATE,
  institution_id uuid REFERENCES public.rms_institutions(id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_rms_interactions_date ON public.rms_interactions (interaction_date DESC);
CREATE INDEX idx_rms_interactions_institution ON public.rms_interactions (institution_id);

CREATE TABLE public.rms_interaction_contacts (
  interaction_id uuid NOT NULL REFERENCES public.rms_interactions(id) ON DELETE CASCADE,
  contact_id uuid NOT NULL REFERENCES public.rms_contacts(id) ON DELETE CASCADE,
  PRIMARY KEY (interaction_id, contact_id)
);

CREATE INDEX idx_rms_interaction_contacts_contact ON public.rms_interaction_contacts (contact_id);

CREATE OR REPLACE FUNCTION private.rms_touch_last_contact()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  d date;
BEGIN
  SELECT i.interaction_date INTO d
  FROM public.rms_interactions i
  WHERE i.id = NEW.interaction_id;

  IF d IS NULL THEN
    RETURN NEW;
  END IF;

  UPDATE public.rms_contacts c
  SET last_contact_at = d
  WHERE c.id = NEW.contact_id
    AND (c.last_contact_at IS NULL OR c.last_contact_at < d);

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.rms_touch_last_contact() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.rms_touch_last_contact() TO authenticated, service_role;

CREATE TRIGGER rms_interaction_contacts_touch_contact
  AFTER INSERT ON public.rms_interaction_contacts
  FOR EACH ROW EXECUTE FUNCTION private.rms_touch_last_contact();

CREATE TABLE public.rms_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  institution_id uuid REFERENCES public.rms_institutions(id) ON DELETE RESTRICT,
  description text,
  proposal_date date,
  amount numeric(14, 2) CHECK (amount IS NULL OR amount >= 0),
  currency text,
  proposal_status text NOT NULL DEFAULT 'draft' CHECK (proposal_status IN (
    'draft', 'sent', 'in_discussion', 'under_review', 'won', 'lost', 'paused', 'cancelled'
  )),
  services text,
  notes text,
  owner_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  next_follow_up_at date,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_rms_proposals_institution ON public.rms_proposals (institution_id);
CREATE INDEX idx_rms_proposals_status ON public.rms_proposals (proposal_status);
CREATE INDEX idx_rms_proposals_owner ON public.rms_proposals (owner_user_id);
CREATE INDEX idx_rms_proposals_title ON public.rms_proposals (lower(title));
CREATE INDEX idx_rms_proposals_follow_up ON public.rms_proposals (next_follow_up_at);

CREATE TABLE public.rms_proposal_contacts (
  proposal_id uuid NOT NULL REFERENCES public.rms_proposals(id) ON DELETE CASCADE,
  contact_id uuid NOT NULL REFERENCES public.rms_contacts(id) ON DELETE CASCADE,
  PRIMARY KEY (proposal_id, contact_id)
);

CREATE INDEX idx_rms_proposal_contacts_contact ON public.rms_proposal_contacts (contact_id);

CREATE TABLE public.rms_rfp_findings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid REFERENCES public.rms_rfp_sources(id) ON DELETE CASCADE,
  institution_id uuid NOT NULL REFERENCES public.rms_institutions(id) ON DELETE CASCADE,
  title text NOT NULL,
  url text,
  appeared_between text,
  page_date date,
  finding_status text NOT NULL DEFAULT 'new' CHECK (finding_status IN ('new', 'reviewing', 'pursuing', 'dismissed')),
  notes text,
  proposal_id uuid REFERENCES public.rms_proposals(id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_rms_rfp_findings_institution ON public.rms_rfp_findings (institution_id);
CREATE INDEX idx_rms_rfp_findings_status ON public.rms_rfp_findings (finding_status);

CREATE TABLE public.rms_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name text NOT NULL,
  storage_provider text NOT NULL DEFAULT 'google_drive' CHECK (storage_provider = 'google_drive'),
  drive_file_id text,
  url text NOT NULL,
  mime_type text,
  document_type text NOT NULL DEFAULT 'otro',
  description text,
  institution_id uuid REFERENCES public.rms_institutions(id) ON DELETE CASCADE,
  contact_id uuid REFERENCES public.rms_contacts(id) ON DELETE CASCADE,
  proposal_id uuid REFERENCES public.rms_proposals(id) ON DELETE CASCADE,
  interaction_id uuid REFERENCES public.rms_interactions(id) ON DELETE CASCADE,
  linked_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rms_documents_drive_url CHECK (url ~ '^https://(drive|docs)\.google\.com/'),
  CONSTRAINT rms_documents_has_parent CHECK (
    institution_id IS NOT NULL
    OR contact_id IS NOT NULL
    OR proposal_id IS NOT NULL
    OR interaction_id IS NOT NULL
  )
);

CREATE INDEX idx_rms_documents_institution ON public.rms_documents (institution_id);
CREATE INDEX idx_rms_documents_contact ON public.rms_documents (contact_id);
CREATE INDEX idx_rms_documents_proposal ON public.rms_documents (proposal_id);
CREATE INDEX idx_rms_documents_interaction ON public.rms_documents (interaction_id);

CREATE TABLE public.rms_followups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  contact_id uuid REFERENCES public.rms_contacts(id) ON DELETE SET NULL,
  institution_id uuid REFERENCES public.rms_institutions(id) ON DELETE SET NULL,
  proposal_id uuid REFERENCES public.rms_proposals(id) ON DELETE SET NULL,
  task_type text NOT NULL DEFAULT 'follow_up' CHECK (task_type IN (
    'follow_up', 'send_proposal', 'prep_meeting', 'contact', 'review_document', 'other'
  )),
  due_at timestamptz,
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
  assigned_to uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  completed_at timestamptz,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_rms_followups_due ON public.rms_followups (due_at);
CREATE INDEX idx_rms_followups_status ON public.rms_followups (status);
CREATE INDEX idx_rms_followups_assigned ON public.rms_followups (assigned_to);
CREATE INDEX idx_rms_followups_contact ON public.rms_followups (contact_id);
CREATE INDEX idx_rms_followups_institution ON public.rms_followups (institution_id);
CREATE INDEX idx_rms_followups_proposal ON public.rms_followups (proposal_id);

INSERT INTO public.rms_tags (name) VALUES
  ('Client'),
  ('Former client'),
  ('Potential client'),
  ('Strategic partner'),
  ('Event'),
  ('Referral'),
  ('Education'),
  ('Climate'),
  ('AI'),
  ('Data visualization'),
  ('Journalism'),
  ('Democracy'),
  ('Communication'),
  ('Research')
ON CONFLICT (name) DO NOTHING;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'rms_institutions',
    'rms_rfp_sources',
    'rms_contacts',
    'rms_tags',
    'rms_interactions',
    'rms_proposals',
    'rms_rfp_findings',
    'rms_followups'
  ]
  LOOP
    EXECUTE format(
      'CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION private.set_updated_at()',
      t || '_set_updated_at', t
    );
    EXECUTE format(
      'CREATE TRIGGER %I BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION private.rms_stamp_actor()',
      t || '_stamp_actor', t
    );
  END LOOP;
END $$;

CREATE TRIGGER rms_taggings_stamp_created_by
  BEFORE INSERT OR UPDATE ON public.rms_taggings
  FOR EACH ROW EXECUTE FUNCTION private.rms_stamp_created_by();

CREATE TRIGGER rms_documents_stamp_linked_by
  BEFORE INSERT OR UPDATE ON public.rms_documents
  FOR EACH ROW EXECUTE FUNCTION private.rms_stamp_linked_by();

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'rms_institutions',
    'rms_rfp_sources',
    'rms_contacts',
    'rms_tags',
    'rms_taggings',
    'rms_interactions',
    'rms_interaction_contacts',
    'rms_proposals',
    'rms_proposal_contacts',
    'rms_rfp_findings',
    'rms_documents',
    'rms_followups'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (private.module_access(''rms'') IN (''read'', ''write''))',
      t || '_select', t
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK (private.module_access(''rms'') = ''write'')',
      t || '_insert', t
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING (private.module_access(''rms'') = ''write'') WITH CHECK (private.module_access(''rms'') = ''write'')',
      t || '_update', t
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING (private.module_access(''rms'') = ''write'')',
      t || '_delete', t
    );
    EXECUTE format(
      'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated, service_role',
      t
    );
  END LOOP;
END $$;
