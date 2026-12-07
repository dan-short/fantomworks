create table if not exists email_variables (
  id          bigint generated always as identity primary key,
  key         text        not null unique check (key ~ '^[a-z][a-z0-9_]{0,39}$'),
  label       text        not null default '',
  kind        text        not null default 'field' check (kind in ('field', 'combine', 'text')),
  fields      text[]      not null default '{}',
  separator   text        not null default ' ',
  fixed_text  text        not null default '',
  format      text        not null default 'typed' check (format in ('typed', 'money', 'title')),
  fallback    text        not null default '',
  builtin     boolean     not null default false,
  sort_order  int         not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  updated_by  text
);

create index if not exists email_variables_sort_idx on email_variables (sort_order);

alter table email_variables enable row level security;

drop policy if exists "staff read variables" on email_variables;
create policy "staff read variables" on email_variables
  for select to authenticated using (true);

drop policy if exists "staff write variables" on email_variables;
create policy "staff write variables" on email_variables
  for all to authenticated using (true) with check (true);
