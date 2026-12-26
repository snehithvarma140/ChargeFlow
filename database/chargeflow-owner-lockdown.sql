-- Run after the intended owner has completed email verification.
do $$
begin
  if (select count(*) from auth.users) <> 1
     or (select count(*) from cf_private.admin_allowlist) <> 1
     or (select count(*) from auth.users u join cf_private.admin_allowlist a on lower(u.email)=a.email where u.email_confirmed_at is not null) <> 1
  then raise exception 'Lockdown requires one verified owner and no other accounts'; end if;
end $$;

alter table cf_private.admin_allowlist add column user_id uuid;
update cf_private.admin_allowlist a set user_id=u.id
from auth.users u where lower(u.email)=a.email and u.email_confirmed_at is not null;
alter table cf_private.admin_allowlist alter column user_id set not null;
alter table cf_private.admin_allowlist add constraint cf_admin_fixed_user unique(user_id);

create or replace function cf_private.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$select exists (select 1 from auth.users u join cf_private.admin_allowlist a on u.id=a.user_id and lower(u.email)=a.email where u.id=(select auth.uid()) and u.email_confirmed_at is not null)$$;
revoke all on function cf_private.is_admin() from public, anon, authenticated;
grant execute on function cf_private.is_admin() to authenticated;

-- A dedicated, single-owner project: reject all future Auth user creations.
-- Existing owner sign-in and password changes do not INSERT an auth.users row.
create function cf_private.reject_new_auth_users() returns trigger
language plpgsql security invoker set search_path = ''
as $$begin raise exception 'ChargeFlow Admin registration is closed' using errcode='42501'; end$$;
revoke all on function cf_private.reject_new_auth_users() from public, anon, authenticated;
grant usage on schema cf_private to supabase_auth_admin;
grant execute on function cf_private.reject_new_auth_users() to supabase_auth_admin;
create trigger cf_single_owner_registration_closed before insert on auth.users
for each row execute function cf_private.reject_new_auth_users();
