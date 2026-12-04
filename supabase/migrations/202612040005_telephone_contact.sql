alter table public.messages
  add column if not exists telephone text;

alter table public.messages
  drop constraint if exists messages_telephone_format_senegal;

alter table public.messages
  add constraint messages_telephone_format_senegal
  check (telephone is null or telephone ~ '^\+221[37][0-9]{8}$');
