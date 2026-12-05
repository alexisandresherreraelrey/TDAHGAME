begin;

-- np_admins is a server-only allowlist. Its callers are SECURITY DEFINER
-- functions and the service-role Edge Function, so no client policy is needed.
alter table public.np_admins enable row level security;
revoke all privileges on table public.np_admins from anon, authenticated;

-- Keep the signup trigger and timestamp trigger out of the public RPC surface.
revoke execute on function public.np_track_new_user_signup() from public, anon, authenticated;
revoke execute on function public.np_touch_updated_at() from public, anon, authenticated;

-- Administration RPCs must never inherit PUBLIC execution. The application
-- needs these four functions only for signed-in users; each still performs its
-- own np_admins authorization check.
revoke execute on function public.np_admin_analytics() from public;
revoke execute on function public.np_admin_mark_alerts_read() from public;
revoke execute on function public.np_admin_product_alerts() from public;
revoke execute on function public.np_admin_refresh_alert_inbox() from public;
grant execute on function public.np_admin_analytics() to authenticated;
grant execute on function public.np_admin_mark_alerts_read() to authenticated;
grant execute on function public.np_admin_product_alerts() to authenticated;
grant execute on function public.np_admin_refresh_alert_inbox() to authenticated;

-- This function is called only by the database scheduler.
revoke execute on function public.np_admin_scheduled_alert_check() from public, anon, authenticated;

commit;
