create table users (
    id uuid primary key default gen_random_uuid(),
    email text not null unique,
    username text not null,
    password_hash text not null,
    name text not null,
    surname text,
    gender text not null check (gender in ('male', 'female')),
    country text not null,
    phone_number text not null,
    created_at timestamptz not null default now()
);

create table sessions (
    token_hash text primary key,
    user_id uuid not null references users (id) on delete cascade,
    expires_at timestamptz not null
);
create index sessions_user_id_idx on sessions (user_id);

create table password_resets (
    user_id uuid primary key references users (id) on delete cascade,
    code_hash text not null,
    attempts integer not null default 0,
    expires_at timestamptz not null
);

create table rate_limits (
    bucket text primary key,
    hits integer not null,
    resets_at timestamptz not null
);
