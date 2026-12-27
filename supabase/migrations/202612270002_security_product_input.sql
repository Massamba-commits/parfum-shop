alter table public.produits
  add constraint produits_name_length_security_check
  check (length(trim(name)) between 1 and 120) not valid;

alter table public.produits
  add constraint produits_image_length_security_check
  check (length(image) <= 2048) not valid;

alter table public.produits
  add constraint produits_image_source_security_check
  check (
    image = ''
    or (
      left(image, 1) = '/'
      and left(image, 2) <> '//'
      and strpos(image, chr(92)) = 0
      and image !~ '[[:space:]]'
    )
    or image ~* '^https://[^@[:space:]/?#]+([/?#][^[:space:]]*)?$'
  ) not valid;

alter table public.produits
  add constraint produits_description_length_security_check
  check (length(description) <= 2000) not valid;

drop policy if exists messages_public_insert on public.messages;
revoke insert on public.messages from public, anon, authenticated;
grant insert on public.messages to service_role;
grant usage, select on sequence public.messages_id_seq to service_role;
