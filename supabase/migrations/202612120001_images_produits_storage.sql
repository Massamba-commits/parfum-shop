-- Stockage public des photos de produits, avec écriture réservée aux admins.
-- Les URL publiques permettent aux visiteurs de charger les photos du catalogue.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'produits-images',
  'produits-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- La lecture est publique car les images apparaissent sur la boutique.
drop policy if exists produits_images_public_read on storage.objects;
create policy produits_images_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'produits-images');

-- Seul un compte dont le rôle admin est validé en base peut ajouter une photo.
drop policy if exists produits_images_admin_insert on storage.objects;
create policy produits_images_admin_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'produits-images'
    and (select public.seneora_is_admin())
  );

-- Modification et suppression suivent la même règle d'accès administrateur.
drop policy if exists produits_images_admin_update on storage.objects;
create policy produits_images_admin_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'produits-images'
    and (select public.seneora_is_admin())
  )
  with check (
    bucket_id = 'produits-images'
    and (select public.seneora_is_admin())
  );

drop policy if exists produits_images_admin_delete on storage.objects;
create policy produits_images_admin_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'produits-images'
    and (select public.seneora_is_admin())
  );
