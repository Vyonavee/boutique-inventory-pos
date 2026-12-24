-- Storage for product photos.
-- Run once in: Supabase -> SQL Editor -> New query

-- A public bucket: anyone with a photo's link can see that photo
-- (needed later for the shareable catalogue). Only the owner can add, change or delete photos.
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

create policy "owner uploads product images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_owner());

create policy "owner updates product images" on storage.objects
  for update to authenticated
  using (bucket_id = 'product-images' and public.is_owner());

create policy "owner deletes product images" on storage.objects
  for delete to authenticated
  using (bucket_id = 'product-images' and public.is_owner());
