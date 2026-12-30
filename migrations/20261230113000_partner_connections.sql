create table public.partner_connections (
  id text primary key default gen_random_uuid()::text,
  sender_id text not null references auth."user"(id) on delete cascade,
  recipient_id text not null references auth."user"(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);

alter table public.partner_connections enable row level security;
create policy "connections_select_participant" on public.partner_connections for select to authenticated
  using ((select private.is_enabled()) and (sender_id = (select auth.uid()) or recipient_id = (select auth.uid())));
grant select on public.partner_connections to authenticated;
revoke insert, update, delete on public.partner_connections from authenticated;

create function private.can_read_partner(owner text) returns boolean
  language sql stable security definer set search_path = ''
  as $$
    select exists (
      select 1 from public.partner_connections c
      join public.profiles sender on sender.id = c.sender_id and sender.enabled
      join public.profiles recipient on recipient.id = c.recipient_id and recipient.enabled
      where c.status = 'accepted'
        and ((c.sender_id = auth.uid() and c.recipient_id = owner)
          or (c.recipient_id = auth.uid() and c.sender_id = owner))
    )
  $$;
revoke all on function private.can_read_partner(text) from public;
grant execute on function private.can_read_partner(text) to authenticated;

create policy "docs_select_partner" on public.docs for select to authenticated
  using ((select private.can_read_partner(owner_id)));
create policy "files_select_partner" on public.files for select to authenticated
  using ((select private.can_read_partner(owner_id)));

create function public.partner_invite(partner_email text) returns text
  language plpgsql security definer set search_path = ''
  as $$
declare
  target text;
  result text;
begin
  if not private.is_enabled() then raise exception 'An enabled account is required.'; end if;
  select u.id into target from auth."user" u
    join public.profiles p on p.id = u.id and p.enabled
    where lower(u.email) = lower(trim(partner_email));
  if target is null then raise exception 'Use the email of an existing enabled account.'; end if;
  if target = auth.uid() then raise exception 'You cannot invite your own account.'; end if;
  -- Serialize relationship changes so each account has at most one invitation or partner.
  lock table public.partner_connections in share row exclusive mode;
  if exists (
    select 1 from public.partner_connections
    where sender_id in (auth.uid(), target) or recipient_id in (auth.uid(), target)
  ) then raise exception 'One of these accounts already has an invitation or partner. Cancel or unlink first.'; end if;
  insert into public.partner_connections (sender_id, recipient_id)
    values (auth.uid(), target) returning id into result;
  return result;
end
$$;

create function public.partner_accept(connection_id text) returns void
  language plpgsql security definer set search_path = ''
  as $$
begin
  if not private.is_enabled() then raise exception 'An enabled account is required.'; end if;
  lock table public.partner_connections in share row exclusive mode;
  update public.partner_connections c set status = 'accepted'
    where c.id = connection_id and c.recipient_id = auth.uid() and c.status = 'pending'
      and exists (select 1 from public.profiles p where p.id = c.sender_id and p.enabled);
  if not found then raise exception 'This invitation cannot be accepted.'; end if;
end
$$;

create function public.partner_unlink(connection_id text) returns void
  language plpgsql security definer set search_path = ''
  as $$
begin
  if not private.is_enabled() then raise exception 'An enabled account is required.'; end if;
  lock table public.partner_connections in share row exclusive mode;
  delete from public.partner_connections
    where id = connection_id and (sender_id = auth.uid() or recipient_id = auth.uid());
  if not found then raise exception 'This connection cannot be removed.'; end if;
end
$$;

create function public.get_partner_connection()
  returns table (
    id text, status text, is_sender boolean, partner_id text,
    partner_name text, partner_email text, partner_enabled boolean
  )
  language sql stable security definer set search_path = ''
  as $$
    select c.id, c.status, c.sender_id = auth.uid(), u.id,
      coalesce(nullif(u.name, ''), u.email), u.email, p.enabled
    from public.partner_connections c
    join auth."user" u on u.id = case when c.sender_id = auth.uid() then c.recipient_id else c.sender_id end
    join public.profiles p on p.id = u.id
    where private.is_enabled() and (c.sender_id = auth.uid() or c.recipient_id = auth.uid())
  $$;

revoke all on function public.partner_invite(text) from public;
revoke all on function public.partner_accept(text) from public;
revoke all on function public.partner_unlink(text) from public;
revoke all on function public.get_partner_connection() from public;
grant execute on function public.partner_invite(text), public.partner_accept(text),
  public.partner_unlink(text), public.get_partner_connection() to authenticated;

create function public.sync_account_profile() returns void
  language sql security definer set search_path = ''
  as $$
    update public.profiles p set email = u.email, username = coalesce(nullif(u.name, ''), p.username)
      from auth."user" u where p.id = auth.uid() and u.id = p.id
$$;
revoke all on function public.sync_account_profile() from public;
grant execute on function public.sync_account_profile() to authenticated;
update public.profiles p set email = u.email, username = coalesce(nullif(u.name, ''), p.username)
  from auth."user" u where p.id = u.id;
