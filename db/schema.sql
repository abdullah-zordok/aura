-- Run once as migration owner. Set the application role password separately.
begin;
create role labs_aura_app login noinherit nosuperuser nocreatedb nocreaterole nobypassrls;
create schema labs_aura;
revoke all on schema labs_aura from public;
grant usage on schema labs_aura to labs_aura_app;
create table labs_aura.workspaces (
 workspace text primary key check(length(workspace)=64),
 version uuid not null,
 state jsonb not null,
 saved_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '30 days'
);
create index on labs_aura.workspaces(expires_at);

alter table labs_aura.workspaces enable row level security;
create policy isolate_workspace on labs_aura.workspaces for all to labs_aura_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_aura.workspaces to labs_aura_app;
create table labs_aura.rate_limits (
 bucket text primary key, hits integer not null default 1, created_at timestamptz not null default now()
);
alter table labs_aura.rate_limits enable row level security;
create policy throttle on labs_aura.rate_limits for all to labs_aura_app using(true) with check(true);
grant select,insert,update on labs_aura.rate_limits to labs_aura_app;

create table labs_aura.perfumes (
 workspace text not null references labs_aura.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_aura.perfumes enable row level security;
create policy isolate_workspace on labs_aura.perfumes for all to labs_aura_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_aura.perfumes to labs_aura_app;

create table labs_aura.ingredients (
 workspace text not null references labs_aura.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_aura.ingredients enable row level security;
create policy isolate_workspace on labs_aura.ingredients for all to labs_aura_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_aura.ingredients to labs_aura_app;

create table labs_aura.variants (
 workspace text not null references labs_aura.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_aura.variants enable row level security;
create policy isolate_workspace on labs_aura.variants for all to labs_aura_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_aura.variants to labs_aura_app;

create table labs_aura.preferences (
 workspace text not null references labs_aura.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_aura.preferences enable row level security;
create policy isolate_workspace on labs_aura.preferences for all to labs_aura_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_aura.preferences to labs_aura_app;

create table labs_aura.sample_sets (
 workspace text not null references labs_aura.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_aura.sample_sets enable row level security;
create policy isolate_workspace on labs_aura.sample_sets for all to labs_aura_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_aura.sample_sets to labs_aura_app;

create table labs_aura.ratings (
 workspace text not null references labs_aura.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_aura.ratings enable row level security;
create policy isolate_workspace on labs_aura.ratings for all to labs_aura_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_aura.ratings to labs_aura_app;

create table labs_aura.carts (
 workspace text not null references labs_aura.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_aura.carts enable row level security;
create policy isolate_workspace on labs_aura.carts for all to labs_aura_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_aura.carts to labs_aura_app;

create table labs_aura.orders (
 workspace text not null references labs_aura.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_aura.orders enable row level security;
create policy isolate_workspace on labs_aura.orders for all to labs_aura_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_aura.orders to labs_aura_app;

create table labs_aura.favorites (
 workspace text not null references labs_aura.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_aura.favorites enable row level security;
create policy isolate_workspace on labs_aura.favorites for all to labs_aura_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_aura.favorites to labs_aura_app;
commit;
