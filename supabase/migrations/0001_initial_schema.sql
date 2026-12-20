-- Vellum - Open-Source Self-Hosted Client Portal for Portugal
-- Migration: 0001_initial_schema.sql
--
-- Security Architecture Summary:
-- 1. Row Level Security (RLS) is ENABLED on every public table.
-- 2. Strict tenant isolation: clients only access their own profile and projects.
-- 3. Admin access requires BOTH profiles.role = 'admin' AND JWT aal = 'aal2' (2FA/TOTP).
-- 4. Anti-privilege escalation trigger blocks any role mutation by authenticated/anon callers.
-- 5. audit_logs is strictly append-only (REVOKE + BEFORE UPDATE/DELETE trigger).
-- 6. Client quote/deliverable approvals execute through atomic SECURITY DEFINER RPCs
--    with row-level FOR UPDATE locks to prevent race conditions and client tampering.
-- 7. Storage buckets are strictly private with MIME whitelists and extension blocks
--    against .svg/.html/.htm/.xhtml/.js (Stored XSS prevention).

-- ============================================================================
-- 1. EXTENSIONS & ENUMS
-- ============================================================================

create extension if not exists pgcrypto;

do $$ begin
  create type public.user_role as enum ('admin', 'client');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.project_status as enum ('planning', 'in_progress', 'review', 'completed', 'archived');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.milestone_status as enum ('planning', 'in_progress', 'review', 'completed');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.vat_regime as enum ('normal_23', 'intermediate_13', 'reduced_6', 'exempt_art53');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.quote_status as enum ('draft', 'sent', 'approved', 'changes_requested', 'expired');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.deliverable_status as enum ('pending_review', 'approved', 'changes_requested');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.invoice_status as enum ('unpaid', 'paid', 'overdue');
exception
  when duplicate_object then null;
end $$;

-- ============================================================================
-- 2. TABLES
-- ============================================================================

-- 2.1 User & Client Fiscal Profiles (PT)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'client',
  full_name text not null default '',
  company_name text,
  email text not null,
  nif text,
  postal_code text,
  fiscal_address text,
  city text,
  phone text,
  last_gdpr_export_at timestamptz,
  deletion_requested_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_nif_format check (nif is null or nif ~ '^\d{9}$'),
  constraint profiles_postal_code_format check (postal_code is null or postal_code ~ '^\d{4}-\d{3}$'),
  constraint profiles_email_non_empty check (char_length(trim(email)) > 0)
);

-- 2.2 Client Projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete restrict,
  name text not null,
  description text,
  status public.project_status not null default 'planning',
  progress_percent smallint not null default 0,
  start_date date,
  target_end_date date,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projects_name_non_empty check (char_length(trim(name)) > 0),
  constraint projects_progress_range check (progress_percent >= 0 and progress_percent <= 100),
  constraint projects_dates_valid check (
    target_end_date is null or start_date is null or target_end_date >= start_date
  )
);

-- 2.3 Project Milestones (Timeline)
create table if not exists public.milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null,
  description text,
  status public.milestone_status not null default 'planning',
  sort_order integer not null default 0,
  due_date date,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint milestones_title_non_empty check (char_length(trim(title)) > 0)
);

-- 2.4 Quotes with Portuguese VAT Calculation
create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  quote_number text not null unique,
  title text not null,
  description text,
  version integer not null default 1,
  status public.quote_status not null default 'draft',
  valid_until date not null,
  line_items jsonb not null default '[]'::jsonb,
  subtotal_cents integer not null default 0,
  vat_regime public.vat_regime not null default 'normal_23',
  vat_cents integer not null default 0,
  total_cents integer not null default 0,
  currency char(3) not null default 'EUR',
  document_path text,
  approved_at timestamptz,
  approved_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint quotes_title_non_empty check (char_length(trim(title)) > 0),
  constraint quotes_version_positive check (version >= 1),
  constraint quotes_line_items_array check (jsonb_typeof(line_items) = 'array'),
  constraint quotes_subtotal_non_negative check (subtotal_cents >= 0),
  constraint quotes_vat_non_negative check (vat_cents >= 0),
  constraint quotes_total_matches check (total_cents = subtotal_cents + vat_cents),
  constraint quotes_exempt_zero_vat check (vat_regime <> 'exempt_art53' or vat_cents = 0),
  constraint quotes_currency_eur check (currency = 'EUR')
);

-- 2.5 Deliverables for Client Review & Approval
create table if not exists public.deliverables (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  milestone_id uuid references public.milestones (id) on delete set null,
  title text not null,
  description text,
  version integer not null default 1,
  status public.deliverable_status not null default 'pending_review',
  file_path text,
  file_name text,
  file_mime_type text,
  file_size_bytes bigint,
  approved_at timestamptz,
  approved_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint deliverables_title_non_empty check (char_length(trim(title)) > 0),
  constraint deliverables_version_positive check (version >= 1),
  constraint deliverables_file_size_non_negative check (file_size_bytes is null or file_size_bytes >= 0)
);

-- 2.6 Comments (linked to exactly one deliverable or quote)
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  deliverable_id uuid references public.deliverables (id) on delete cascade,
  quote_id uuid references public.quotes (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  constraint comments_single_target check (num_nonnulls(deliverable_id, quote_id) = 1),
  constraint comments_body_length check (char_length(trim(body)) >= 1 and char_length(body) <= 4000)
);

-- 2.7 AT-Compatible Invoice Vault (PDF storage only; Vellum never issues invoices)
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  invoice_number text not null unique,
  description text,
  issue_date date not null,
  due_date date not null,
  amount_cents integer not null,
  vat_regime public.vat_regime not null default 'normal_23',
  currency char(3) not null default 'EUR',
  status public.invoice_status not null default 'unpaid',
  pdf_storage_path text not null,
  pdf_file_name text not null,
  payment_iban text,
  payment_mbway text,
  payment_entity text,
  payment_reference text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint invoices_amount_non_negative check (amount_cents >= 0),
  constraint invoices_dates_valid check (due_date >= issue_date),
  constraint invoices_currency_eur check (currency = 'EUR'),
  constraint invoices_pdf_extension check (lower(pdf_file_name) ~ '\.pdf$')
);

-- 2.8 Immutable Append-Only Audit Logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects (id) on delete set null,
  actor_id uuid references public.profiles (id) on delete set null,
  actor_email text not null,
  actor_nif text,
  entity_type text not null,
  entity_id uuid not null,
  entity_version integer,
  action text not null,
  metadata jsonb not null default '{}'::jsonb,
  ip_address text,
  user_agent text,
  created_at timestamptz not null default now(),
  constraint audit_logs_entity_type_valid check (
    entity_type in ('quote', 'deliverable', 'invoice', 'project', 'profile', 'gdpr')
  ),
  constraint audit_logs_action_non_empty check (char_length(trim(action)) > 0),
  constraint audit_logs_metadata_object check (jsonb_typeof(metadata) = 'object')
);

-- ============================================================================
-- 3. INDEXES
-- ============================================================================

create index if not exists idx_projects_client_id on public.projects (client_id);
create index if not exists idx_milestones_project_id on public.milestones (project_id, sort_order);
create index if not exists idx_quotes_project_id on public.quotes (project_id);
create index if not exists idx_deliverables_project_id on public.deliverables (project_id);
create index if not exists idx_deliverables_milestone_id on public.deliverables (milestone_id);
create index if not exists idx_comments_project_id on public.comments (project_id);
create index if not exists idx_comments_deliverable_id on public.comments (deliverable_id) where deliverable_id is not null;
create index if not exists idx_comments_quote_id on public.comments (quote_id) where quote_id is not null;
create index if not exists idx_invoices_project_id on public.invoices (project_id);
create index if not exists idx_audit_logs_project_id on public.audit_logs (project_id);
create index if not exists idx_audit_logs_actor_id on public.audit_logs (actor_id);
create index if not exists idx_audit_logs_created_at on public.audit_logs (created_at desc);

-- ============================================================================
-- 4. SECURITY DEFINER HELPERS & HARDENING TRIGGERS
-- ============================================================================

-- 4.1 Automatic updated_at maintenance
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_projects_updated_at on public.projects;
create trigger trg_projects_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

drop trigger if exists trg_milestones_updated_at on public.milestones;
create trigger trg_milestones_updated_at
  before update on public.milestones
  for each row execute function public.set_updated_at();

drop trigger if exists trg_quotes_updated_at on public.quotes;
create trigger trg_quotes_updated_at
  before update on public.quotes
  for each row execute function public.set_updated_at();

drop trigger if exists trg_deliverables_updated_at on public.deliverables;
create trigger trg_deliverables_updated_at
  before update on public.deliverables
  for each row execute function public.set_updated_at();

drop trigger if exists trg_invoices_updated_at on public.invoices;
create trigger trg_invoices_updated_at
  before update on public.invoices
  for each row execute function public.set_updated_at();

-- 4.2 Auto-create client profile on auth.users signup (always defaults to 'client')
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, role, full_name, email)
  values (
    new.id,
    'client',
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.email, '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4.3 ANTI-PRIVILEGE ESCALATION & GDPR COOLDOWN PROTECTION:
-- Block UPDATE on profiles.role and direct tampering with profiles.last_gdpr_export_at
-- for authenticated/anon callers. (Uses auth.role() instead of current_user because
-- this trigger function is SECURITY DEFINER.)
create or replace function public.prevent_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    if auth.role() in ('authenticated', 'anon') or auth.uid() is not null then
      raise exception 'Forbidden: changing profile role is not permitted.'
        using errcode = '42501';
    end if;
  end if;

  if new.last_gdpr_export_at is distinct from old.last_gdpr_export_at then
    if (auth.role() in ('authenticated', 'anon') or auth.uid() is not null)
      and coalesce(current_setting('vellum.allow_gdpr_export_update', true), '') <> 'true' then
      raise exception 'Forbidden: changing last_gdpr_export_at directly is not permitted.'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_prevent_profile_role_change on public.profiles;
create trigger trg_prevent_profile_role_change
  before update on public.profiles
  for each row execute function public.prevent_profile_role_change();

-- 4.4 APPEND-ONLY AUDIT LOGS: Unconditionally block UPDATE and DELETE
create or replace function public.prevent_audit_log_mutation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  raise exception 'Forbidden: audit_logs is strictly append-only.'
    using errcode = '42501';
end;
$$;

drop trigger if exists trg_prevent_audit_log_mutation on public.audit_logs;
create trigger trg_prevent_audit_log_mutation
  before update or delete on public.audit_logs
  for each row execute function public.prevent_audit_log_mutation();

revoke update, delete, truncate on public.audit_logs from anon, authenticated;

-- 4.5 RLS Helper: Verify caller is an Admin WITH mandatory 2FA (aal2)
create or replace function public.is_admin_aal2()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    (coalesce(auth.jwt() ->> 'aal', '') = 'aal2')
    and exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role = 'admin'
    );
$$;

-- 4.6 RLS Helper: Verify caller is the assigned client of a given project
create or replace function public.is_project_client(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.projects pr
    where pr.id = p_project_id
      and pr.client_id = auth.uid()
  );
$$;

-- 4.7 Storage Helper: Safely extract project UUID from first path segment (<project_id>/file.pdf)
create or replace function public.storage_object_project_id(p_name text)
returns uuid
language plpgsql
immutable
set search_path = public
as $$
declare
  v_first_segment text;
begin
  v_first_segment := split_part(p_name, '/', 1);
  if v_first_segment ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return v_first_segment::uuid;
  end if;
  return null;
end;
$$;

revoke all on function public.is_admin_aal2() from public;
grant execute on function public.is_admin_aal2() to authenticated;

revoke all on function public.is_project_client(uuid) from public;
grant execute on function public.is_project_client(uuid) to authenticated;

revoke all on function public.storage_object_project_id(text) from public;
grant execute on function public.storage_object_project_id(text) to authenticated;

-- ============================================================================
-- 5. ATOMIC CLIENT APPROVAL RPCs (RACE-CONDITION SAFE)
-- ============================================================================

-- 5.1 Atomic Quote Approval / Change Request
create or replace function public.respond_to_quote(
  p_quote_id uuid,
  p_decision text,
  p_comment text default null,
  p_ip_address text default null,
  p_user_agent text default null
)
returns public.quotes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_quote public.quotes%rowtype;
  v_profile public.profiles%rowtype;
  v_trimmed_comment text := nullif(trim(coalesce(p_comment, '')), '');
  v_new_status public.quote_status;
begin
  if v_uid is null then
    raise exception 'Autenticação obrigatória.' using errcode = '42501';
  end if;

  if p_decision not in ('approved', 'changes_requested') then
    raise exception 'Decisão inválida. Utilize approved ou changes_requested.' using errcode = '22023';
  end if;

  if v_trimmed_comment is not null and char_length(v_trimmed_comment) > 4000 then
    raise exception 'O comentário não pode exceder 4000 caracteres.' using errcode = '22001';
  end if;

  -- Lock quote row to eliminate concurrent race conditions
  select *
  into v_quote
  from public.quotes
  where id = p_quote_id
  for update;

  if not found then
    raise exception 'Orçamento não encontrado.' using errcode = 'P0002';
  end if;

  if not public.is_project_client(v_quote.project_id) then
    raise exception 'Sem permissão para responder a este orçamento.' using errcode = '42501';
  end if;

  if v_quote.status <> 'sent' then
    raise exception 'Este orçamento já não aceita resposta no estado atual (%).', v_quote.status
      using errcode = 'P0001';
  end if;

  if v_quote.valid_until < current_date then
    raise exception 'Este orçamento encontra-se expirado.' using errcode = 'P0001';
  end if;

  select *
  into v_profile
  from public.profiles
  where id = v_uid;

  v_new_status := p_decision::public.quote_status;

  update public.quotes
  set
    status = v_new_status,
    approved_at = case when v_new_status = 'approved' then now() else approved_at end,
    approved_by = case when v_new_status = 'approved' then v_uid else approved_by end
  where id = v_quote.id
  returning * into v_quote;

  if v_trimmed_comment is not null then
    insert into public.comments (project_id, quote_id, author_id, body)
    values (v_quote.project_id, v_quote.id, v_uid, v_trimmed_comment);
  end if;

  insert into public.audit_logs (
    project_id,
    actor_id,
    actor_email,
    actor_nif,
    entity_type,
    entity_id,
    entity_version,
    action,
    metadata,
    ip_address,
    user_agent
  ) values (
    v_quote.project_id,
    v_uid,
    coalesce(v_profile.email, ''),
    v_profile.nif,
    'quote',
    v_quote.id,
    v_quote.version,
    case when v_new_status = 'approved' then 'quote.approved' else 'quote.changes_requested' end,
    jsonb_build_object(
      'quote_number', v_quote.quote_number,
      'title', v_quote.title,
      'subtotal_cents', v_quote.subtotal_cents,
      'vat_regime', v_quote.vat_regime,
      'vat_cents', v_quote.vat_cents,
      'total_cents', v_quote.total_cents,
      'currency', v_quote.currency,
      'comment_included', (v_trimmed_comment is not null)
    ),
    p_ip_address,
    p_user_agent
  );

  return v_quote;
end;
$$;

-- 5.2 Atomic Deliverable Approval / Change Request
create or replace function public.respond_to_deliverable(
  p_deliverable_id uuid,
  p_decision text,
  p_comment text default null,
  p_ip_address text default null,
  p_user_agent text default null
)
returns public.deliverables
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_deliverable public.deliverables%rowtype;
  v_profile public.profiles%rowtype;
  v_trimmed_comment text := nullif(trim(coalesce(p_comment, '')), '');
  v_new_status public.deliverable_status;
begin
  if v_uid is null then
    raise exception 'Autenticação obrigatória.' using errcode = '42501';
  end if;

  if p_decision not in ('approved', 'changes_requested') then
    raise exception 'Decisão inválida. Utilize approved ou changes_requested.' using errcode = '22023';
  end if;

  if v_trimmed_comment is not null and char_length(v_trimmed_comment) > 4000 then
    raise exception 'O comentário não pode exceder 4000 caracteres.' using errcode = '22001';
  end if;

  -- Lock deliverable row to eliminate concurrent race conditions
  select *
  into v_deliverable
  from public.deliverables
  where id = p_deliverable_id
  for update;

  if not found then
    raise exception 'Entregável não encontrado.' using errcode = 'P0002';
  end if;

  if not public.is_project_client(v_deliverable.project_id) then
    raise exception 'Sem permissão para responder a este entregável.' using errcode = '42501';
  end if;

  if v_deliverable.status <> 'pending_review' then
    raise exception 'Este entregável já não aceita resposta no estado atual (%).', v_deliverable.status
      using errcode = 'P0001';
  end if;

  select *
  into v_profile
  from public.profiles
  where id = v_uid;

  v_new_status := p_decision::public.deliverable_status;

  update public.deliverables
  set
    status = v_new_status,
    approved_at = case when v_new_status = 'approved' then now() else approved_at end,
    approved_by = case when v_new_status = 'approved' then v_uid else approved_by end
  where id = v_deliverable.id
  returning * into v_deliverable;

  if v_trimmed_comment is not null then
    insert into public.comments (project_id, deliverable_id, author_id, body)
    values (v_deliverable.project_id, v_deliverable.id, v_uid, v_trimmed_comment);
  end if;

  insert into public.audit_logs (
    project_id,
    actor_id,
    actor_email,
    actor_nif,
    entity_type,
    entity_id,
    entity_version,
    action,
    metadata,
    ip_address,
    user_agent
  ) values (
    v_deliverable.project_id,
    v_uid,
    coalesce(v_profile.email, ''),
    v_profile.nif,
    'deliverable',
    v_deliverable.id,
    v_deliverable.version,
    case when v_new_status = 'approved' then 'deliverable.approved' else 'deliverable.changes_requested' end,
    jsonb_build_object(
      'title', v_deliverable.title,
      'file_name', v_deliverable.file_name,
      'file_mime_type', v_deliverable.file_mime_type,
      'file_size_bytes', v_deliverable.file_size_bytes,
      'comment_included', (v_trimmed_comment is not null)
    ),
    p_ip_address,
    p_user_agent
  );

  return v_deliverable;
end;
$$;

revoke all on function public.respond_to_quote(uuid, text, text, text, text) from public;
grant execute on function public.respond_to_quote(uuid, text, text, text, text) to authenticated;

revoke all on function public.respond_to_deliverable(uuid, text, text, text, text) from public;
grant execute on function public.respond_to_deliverable(uuid, text, text, text, text) to authenticated;

-- 5.3 Atomic GDPR Data Export Timestamp & 1-Hour Cooldown Enforcement
create or replace function public.request_gdpr_export(
  p_ip_address text default null,
  p_user_agent text default null
)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_exported_at timestamptz := now();
begin
  if v_uid is null then
    raise exception 'Autenticação obrigatória.' using errcode = '42501';
  end if;

  select *
  into v_profile
  from public.profiles
  where id = v_uid
  for update;

  if not found then
    raise exception 'Perfil não encontrado.' using errcode = 'P0002';
  end if;

  if v_profile.last_gdpr_export_at is not null
    and v_profile.last_gdpr_export_at > v_exported_at - interval '1 hour' then
    raise exception 'A exportação de dados RGPD está limitada a uma vez por hora. Tente novamente mais tarde.'
      using errcode = 'P0001';
  end if;

  perform set_config('vellum.allow_gdpr_export_update', 'true', true);

  update public.profiles
  set last_gdpr_export_at = v_exported_at
  where id = v_uid;

  insert into public.audit_logs (
    project_id,
    actor_id,
    actor_email,
    actor_nif,
    entity_type,
    entity_id,
    entity_version,
    action,
    metadata,
    ip_address,
    user_agent
  ) values (
    null,
    v_uid,
    coalesce(v_profile.email, ''),
    v_profile.nif,
    'gdpr',
    v_uid,
    null,
    'gdpr.data_exported',
    jsonb_build_object('exported_at', v_exported_at),
    p_ip_address,
    p_user_agent
  );

  return v_exported_at;
end;
$$;

revoke all on function public.request_gdpr_export(text, text) from public;
grant execute on function public.request_gdpr_export(text, text) to authenticated;

-- ============================================================================
-- 6. ENABLE ROW LEVEL SECURITY & POLICIES (ALL 8 TABLES)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.milestones enable row level security;
alter table public.quotes enable row level security;
alter table public.deliverables enable row level security;
alter table public.comments enable row level security;
alter table public.invoices enable row level security;
alter table public.audit_logs enable row level security;

-- 6.1 profiles
drop policy if exists "profiles_select_own_or_admin_aal2" on public.profiles;
create policy "profiles_select_own_or_admin_aal2"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or public.is_admin_aal2());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists "profiles_admin_aal2_all" on public.profiles;
create policy "profiles_admin_aal2_all"
  on public.profiles for all
  to authenticated
  using (public.is_admin_aal2())
  with check (public.is_admin_aal2());

-- 6.2 projects
drop policy if exists "projects_select_client_or_admin_aal2" on public.projects;
create policy "projects_select_client_or_admin_aal2"
  on public.projects for select
  to authenticated
  using (client_id = auth.uid() or public.is_admin_aal2());

drop policy if exists "projects_admin_aal2_insert" on public.projects;
create policy "projects_admin_aal2_insert"
  on public.projects for insert
  to authenticated
  with check (public.is_admin_aal2());

drop policy if exists "projects_admin_aal2_update" on public.projects;
create policy "projects_admin_aal2_update"
  on public.projects for update
  to authenticated
  using (public.is_admin_aal2())
  with check (public.is_admin_aal2());

drop policy if exists "projects_admin_aal2_delete" on public.projects;
create policy "projects_admin_aal2_delete"
  on public.projects for delete
  to authenticated
  using (public.is_admin_aal2());

-- 6.3 milestones
drop policy if exists "milestones_select_client_or_admin_aal2" on public.milestones;
create policy "milestones_select_client_or_admin_aal2"
  on public.milestones for select
  to authenticated
  using (public.is_project_client(project_id) or public.is_admin_aal2());

drop policy if exists "milestones_admin_aal2_insert" on public.milestones;
create policy "milestones_admin_aal2_insert"
  on public.milestones for insert
  to authenticated
  with check (public.is_admin_aal2());

drop policy if exists "milestones_admin_aal2_update" on public.milestones;
create policy "milestones_admin_aal2_update"
  on public.milestones for update
  to authenticated
  using (public.is_admin_aal2())
  with check (public.is_admin_aal2());

drop policy if exists "milestones_admin_aal2_delete" on public.milestones;
create policy "milestones_admin_aal2_delete"
  on public.milestones for delete
  to authenticated
  using (public.is_admin_aal2());

-- 6.4 quotes (clients never see drafts and cannot directly UPDATE; must use RPC)
drop policy if exists "quotes_select_client_non_draft" on public.quotes;
create policy "quotes_select_client_non_draft"
  on public.quotes for select
  to authenticated
  using (
    public.is_admin_aal2()
    or (public.is_project_client(project_id) and status <> 'draft')
  );

drop policy if exists "quotes_admin_aal2_insert" on public.quotes;
create policy "quotes_admin_aal2_insert"
  on public.quotes for insert
  to authenticated
  with check (public.is_admin_aal2());

drop policy if exists "quotes_admin_aal2_update" on public.quotes;
create policy "quotes_admin_aal2_update"
  on public.quotes for update
  to authenticated
  using (public.is_admin_aal2())
  with check (public.is_admin_aal2());

drop policy if exists "quotes_admin_aal2_delete" on public.quotes;
create policy "quotes_admin_aal2_delete"
  on public.quotes for delete
  to authenticated
  using (public.is_admin_aal2());

-- 6.5 deliverables (clients cannot directly UPDATE; must use RPC)
drop policy if exists "deliverables_select_client_or_admin_aal2" on public.deliverables;
create policy "deliverables_select_client_or_admin_aal2"
  on public.deliverables for select
  to authenticated
  using (public.is_project_client(project_id) or public.is_admin_aal2());

drop policy if exists "deliverables_admin_aal2_insert" on public.deliverables;
create policy "deliverables_admin_aal2_insert"
  on public.deliverables for insert
  to authenticated
  with check (public.is_admin_aal2());

drop policy if exists "deliverables_admin_aal2_update" on public.deliverables;
create policy "deliverables_admin_aal2_update"
  on public.deliverables for update
  to authenticated
  using (public.is_admin_aal2())
  with check (public.is_admin_aal2());

drop policy if exists "deliverables_admin_aal2_delete" on public.deliverables;
create policy "deliverables_admin_aal2_delete"
  on public.deliverables for delete
  to authenticated
  using (public.is_admin_aal2());

-- 6.6 comments
drop policy if exists "comments_select_client_or_admin_aal2" on public.comments;
create policy "comments_select_client_or_admin_aal2"
  on public.comments for select
  to authenticated
  using (public.is_project_client(project_id) or public.is_admin_aal2());

drop policy if exists "comments_insert_author" on public.comments;
create policy "comments_insert_author"
  on public.comments for insert
  to authenticated
  with check (
    author_id = auth.uid()
    and (public.is_project_client(project_id) or public.is_admin_aal2())
  );

drop policy if exists "comments_admin_aal2_delete" on public.comments;
create policy "comments_admin_aal2_delete"
  on public.comments for delete
  to authenticated
  using (public.is_admin_aal2());

-- 6.7 invoices
drop policy if exists "invoices_select_client_or_admin_aal2" on public.invoices;
create policy "invoices_select_client_or_admin_aal2"
  on public.invoices for select
  to authenticated
  using (public.is_project_client(project_id) or public.is_admin_aal2());

drop policy if exists "invoices_admin_aal2_insert" on public.invoices;
create policy "invoices_admin_aal2_insert"
  on public.invoices for insert
  to authenticated
  with check (public.is_admin_aal2());

drop policy if exists "invoices_admin_aal2_update" on public.invoices;
create policy "invoices_admin_aal2_update"
  on public.invoices for update
  to authenticated
  using (public.is_admin_aal2())
  with check (public.is_admin_aal2());

drop policy if exists "invoices_admin_aal2_delete" on public.invoices;
create policy "invoices_admin_aal2_delete"
  on public.invoices for delete
  to authenticated
  using (public.is_admin_aal2());

-- 6.8 audit_logs (strictly append-only: NO UPDATE / NO DELETE policies)
drop policy if exists "audit_logs_select_client_or_admin_aal2" on public.audit_logs;
create policy "audit_logs_select_client_or_admin_aal2"
  on public.audit_logs for select
  to authenticated
  using (
    public.is_admin_aal2()
    or actor_id = auth.uid()
    or (project_id is not null and public.is_project_client(project_id))
  );

drop policy if exists "audit_logs_insert_authenticated" on public.audit_logs;
create policy "audit_logs_insert_authenticated"
  on public.audit_logs for insert
  to authenticated
  with check (
    public.is_admin_aal2()
    or (
      actor_id = auth.uid()
      and entity_type in ('gdpr', 'profile')
    )
  );

-- ============================================================================
-- 7. PRIVATE STORAGE BUCKETS & ANTI-XSS POLICIES
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'invoices',
    'invoices',
    false,
    10485760, -- 10 MB
    array['application/pdf']
  ),
  (
    'quotes',
    'quotes',
    false,
    10485760, -- 10 MB
    array['application/pdf']
  ),
  (
    'deliverables',
    'deliverables',
    false,
    52428800, -- 50 MB
    array['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'application/zip']
  )
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage SELECT: admin (aal2) or owning client of <project_id>/...
drop policy if exists "vellum_storage_select" on storage.objects;
create policy "vellum_storage_select"
  on storage.objects for select
  to authenticated
  using (
    bucket_id in ('invoices', 'quotes', 'deliverables')
    and (
      public.is_admin_aal2()
      or (
        public.storage_object_project_id(name) is not null
        and public.is_project_client(public.storage_object_project_id(name))
      )
    )
  );

-- Storage INSERT: admin (aal2) only + defense-in-depth block on dangerous extensions
drop policy if exists "vellum_storage_insert_admin_aal2" on storage.objects;
create policy "vellum_storage_insert_admin_aal2"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id in ('invoices', 'quotes', 'deliverables')
    and public.is_admin_aal2()
    and public.storage_object_project_id(name) is not null
    and lower(name) !~ '\.(svg|svgz|html|htm|xhtml|js|mjs|cjs)$'
  );

-- Storage UPDATE: admin (aal2) only + extension block
drop policy if exists "vellum_storage_update_admin_aal2" on storage.objects;
create policy "vellum_storage_update_admin_aal2"
  on storage.objects for update
  to authenticated
  using (
    bucket_id in ('invoices', 'quotes', 'deliverables')
    and public.is_admin_aal2()
  )
  with check (
    bucket_id in ('invoices', 'quotes', 'deliverables')
    and public.is_admin_aal2()
    and public.storage_object_project_id(name) is not null
    and lower(name) !~ '\.(svg|svgz|html|htm|xhtml|js|mjs|cjs)$'
  );

-- Storage DELETE: admin (aal2) only
drop policy if exists "vellum_storage_delete_admin_aal2" on storage.objects;
create policy "vellum_storage_delete_admin_aal2"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id in ('invoices', 'quotes', 'deliverables')
    and public.is_admin_aal2()
  );
