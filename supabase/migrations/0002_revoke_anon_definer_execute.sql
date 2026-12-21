-- Vellum - Security Hardening Migration
-- Migration: 0002_revoke_anon_definer_execute.sql
--
-- Purpose:
-- Revokes default EXECUTE privileges granted by Supabase to `anon` (and `public`)
-- on all SECURITY DEFINER functions in `public`, and revokes `authenticated`
-- EXECUTE on trigger-only functions that should never be callable via PostgREST RPC.

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.prevent_audit_log_mutation() from public, anon, authenticated;
revoke all on function public.prevent_profile_role_change() from public, anon, authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;

revoke all on function public.is_admin_aal2() from public, anon;
grant execute on function public.is_admin_aal2() to authenticated;

revoke all on function public.is_project_client(uuid) from public, anon;
grant execute on function public.is_project_client(uuid) to authenticated;

revoke all on function public.storage_object_project_id(text) from public, anon;
grant execute on function public.storage_object_project_id(text) to authenticated;

revoke all on function public.respond_to_quote(uuid, text, text, text, text) from public, anon;
grant execute on function public.respond_to_quote(uuid, text, text, text, text) to authenticated;

revoke all on function public.respond_to_deliverable(uuid, text, text, text, text) from public, anon;
grant execute on function public.respond_to_deliverable(uuid, text, text, text, text) to authenticated;

revoke all on function public.request_gdpr_export(text, text) from public, anon;
grant execute on function public.request_gdpr_export(text, text) to authenticated;

do $$
begin
  if exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'rls_auto_enable'
  ) then
    execute 'revoke all on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end $$;
