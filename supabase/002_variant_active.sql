-- Lets the owner remove a size/colour from the catalogue without losing its history.
-- Run once in: Supabase -> SQL Editor -> New query
alter table variants add column if not exists active boolean not null default true;
