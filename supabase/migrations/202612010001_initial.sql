-- FDE Chain MVP. Apply with Supabase migrations. All writes go through authenticated server routes.
create table public.users (wallet text primary key check(wallet ~ '^0x[0-9a-f]{40}$'), created_at timestamptz not null default now());
create table public.auth_nonces(token_hash text primary key, nonce text not null unique, expires_at timestamptz not null);
create table public.sessions(token_hash text primary key,wallet text not null references public.users(wallet),expires_at timestamptz not null);
create index sessions_expiry on public.sessions(expires_at);
create table public.issuers(wallet text primary key check(wallet ~ '^0x[0-9a-f]{40}$'),name text not null,active boolean not null default true,updated_by text not null references public.users(wallet),created_at timestamptz not null default now());
create table public.evidence(id uuid primary key default gen_random_uuid(),owner text not null references public.users(wallet),path text not null unique,filename text not null,hash text not null check(hash ~ '^0x[0-9a-f]{64}$'),size integer not null check(size between 1 and 4194304),created_at timestamptz not null default now());
create table public.audit_logs(id bigint generated always as identity primary key,actor text,action text not null,entity text not null,entity_id text,metadata jsonb not null default '{}',created_at timestamptz not null default now());
-- JSONB keeps domain metadata evolvable; identity, ownership and lifecycle are constrained columns.
do $$ declare t text; begin foreach t in array array['profiles','organizations','providers','cases','agents','projects','verifications','contributions','endorsements','applications'] loop
 execute format('create table public.%I (id uuid primary key default gen_random_uuid(),owner text not null references public.users(wallet),title text not null check(length(title) between 2 and 200),data jsonb not null default ''{}'' check(jsonb_typeof(data)=''object''),visibility text not null default ''private'' check(visibility in (''public'',''private'')),status text not null default ''draft'' check(status in (''draft'',''submitted'',''approved'',''rejected'',''attested'',''active'',''open'',''completed'')),updated_by text not null references public.users(wallet),created_at timestamptz not null default now(),updated_at timestamptz not null default now())',t);
 execute format('create index on public.%I(owner)',t); execute format('create index on public.%I(visibility,status)',t);
 end loop; end $$;
alter table public.profiles add column username text not null unique check(username ~ '^[a-z0-9][a-z0-9_-]{2,31}$');
alter table public.profiles add constraint profiles_owner_unique unique(owner);
-- Generated references enforce relationships inside flexible domain metadata.
alter table public.providers add column organization_id uuid generated always as ((data->>'organizationId')::uuid) stored references public.organizations(id);
alter table public.verifications add column profile_id uuid generated always as ((data->>'profileId')::uuid) stored references public.profiles(id);
alter table public.contributions add column project_id uuid generated always as ((data->>'projectId')::uuid) stored references public.projects(id);
alter table public.applications add column project_id uuid generated always as ((data->>'projectId')::uuid) stored references public.projects(id);
alter table public.applications add constraint applications_once unique(owner,project_id);
alter table public.endorsements add column case_id uuid generated always as ((data->>'caseId')::uuid) stored references public.cases(id);
alter table public.endorsements add constraint endorsements_once unique(owner,case_id);
alter table public.cases add column project_id uuid generated always as ((data->>'projectId')::uuid) stored references public.projects(id);
create table public.case_members(case_id uuid references public.cases(id),wallet text references public.users(wallet),role text not null,contribution text,primary key(case_id,wallet));
create table public.attestation_requests(id uuid primary key default gen_random_uuid(),owner text not null references public.users(wallet),kind text not null check(kind in ('profile','case','agent','contribution','endorsement')),entity_table text not null,entity_id uuid not null,chain_id integer not null check(chain_id in(8453,84532)),schema_uid text not null,recipient text not null,content_hash text not null,evidence_hash text not null,encoded_data text not null,level integer not null default 0 check(level between 0 and 4),expires_at timestamptz not null default now()+interval '1 day',created_at timestamptz not null default now());
create table public.attestations(uid text not null check(uid ~ '^0x[0-9a-fA-F]{64}$'),request_id uuid not null unique references public.attestation_requests(id),kind text not null,entity_table text not null,entity_id uuid not null,schema_uid text not null,issuer text not null,recipient text not null,content_hash text not null,evidence_hash text not null,tx_hash text not null,chain_id integer not null check(chain_id in(8453,84532)),level integer not null default 0,revoked boolean not null default false,primary key(chain_id,uid),created_at timestamptz not null default now());
create index attestations_entity on public.attestations(entity_table,entity_id);
create index attestations_recipient on public.attestations(recipient);
create function public.audit_record() returns trigger language plpgsql set search_path=public as $$ begin
 insert into public.audit_logs(actor,action,entity,entity_id,metadata) values(to_jsonb(new)->>'updated_by',TG_OP,TG_TABLE_NAME,coalesce(to_jsonb(new)->>'id',to_jsonb(new)->>'uid',to_jsonb(new)->>'wallet'),jsonb_build_object('status',to_jsonb(new)->>'status','review',to_jsonb(new)->'data'->'review'));
 return new; end $$;
do $$ declare t text; begin foreach t in array array['profiles','organizations','providers','cases','agents','projects','verifications','contributions','endorsements','applications','issuers','attestations'] loop execute format('create trigger audit_change after insert or update on public.%I for each row execute function public.audit_record()',t); end loop; end $$;
-- Fail-closed RLS: private rows, evidence, sessions and mutation endpoints are never exposed to browser roles.
do $$ declare t text; begin for t in select tablename from pg_tables where schemaname='public' loop
 execute format('alter table public.%I enable row level security',t); execute format('revoke all on public.%I from anon, authenticated',t); execute format('grant all on public.%I to service_role',t);
 end loop; end $$;
-- Public reads still flow through routes so relation metadata and privacy can be consistently filtered.
grant usage,select on all sequences in schema public to service_role;
create function public.complete_login(p_nonce_hash text,p_wallet text,p_session_hash text) returns void language plpgsql security definer set search_path=public as $$
 begin delete from public.auth_nonces where token_hash=p_nonce_hash and expires_at>now(); if not found then raise exception 'Nonce already used or expired'; end if;
 insert into public.users(wallet) values(p_wallet) on conflict do nothing;
 insert into public.sessions(token_hash,wallet,expires_at) values(p_session_hash,p_wallet,now()+interval '1 day');
 delete from public.auth_nonces where expires_at<now(); delete from public.sessions where expires_at<now();
 insert into public.audit_logs(actor,action,entity) values(p_wallet,'login','users'); end $$;
create function public.finalize_attestation(p_request uuid,p_uid text,p_tx text,p_chain integer) returns void language plpgsql security definer set search_path=public as $$
 declare r public.attestation_requests; begin select * into r from public.attestation_requests where id=p_request for update; if not found then raise exception 'Request not found'; end if;
 insert into public.attestations(uid,request_id,kind,entity_table,entity_id,schema_uid,issuer,recipient,content_hash,evidence_hash,tx_hash,chain_id,level) values(p_uid,r.id,r.kind,r.entity_table,r.entity_id,r.schema_uid,r.owner,r.recipient,r.content_hash,r.evidence_hash,p_tx,p_chain,r.level) on conflict(request_id) do nothing;
 -- Off-chain completion records historical acceptance, not current credential validity.
 if r.kind='endorsement' then update public.projects set status='completed',updated_by=r.owner,updated_at=now() where id in (select c.project_id from public.cases c join public.endorsements e on e.case_id=c.id where e.id=r.entity_id) and data->>'clientWallet'=r.owner; end if;
 -- Approved is an off-chain review result; live credential validity is always read from EAS.
 end $$;
revoke all on function public.complete_login(text,text,text) from public,anon,authenticated;
revoke all on function public.finalize_attestation(uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.complete_login(text,text,text), public.finalize_attestation(uuid,text,text,integer) to service_role;
-- No Storage read policy: evidence is private and served via short-lived URLs after authorization.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('evidence','evidence',false,4194304,array['application/pdf','text/plain','application/json','image/png','image/jpeg']) on conflict(id) do nothing;
