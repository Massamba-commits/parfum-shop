-- Apply after the existing Supabase migrations; updates fees, order payment modes, and delivery reconciliation.

alter table public.commandes
  add column if not exists payment_method text not null default 'paytech';

alter table public.commandes
  drop constraint if exists commandes_payment_status_check;

alter table public.commandes
  add constraint commandes_payment_status_check
  check (payment_status in ('untracked', 'pending', 'due_on_delivery', 'paid', 'failed', 'cancelled', 'refunded'));

alter table public.commandes
  drop constraint if exists commandes_payment_method_check;

alter table public.commandes
  add constraint commandes_payment_method_check
  check (payment_method in ('paytech', 'cash_on_delivery', 'mobile_money_on_delivery'));

create or replace function public.seneora_annuler_commande_reception()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item jsonb;
begin
  if new.statut = 'annulée'
     and old.statut is distinct from new.statut
     and old.payment_status = 'due_on_delivery' then
    for v_item in select value from jsonb_array_elements(old.items)
    loop
      update public.produits
        set stock = stock + (v_item ->> 'quantite')::integer
        where id = (v_item ->> 'id')::bigint;
    end loop;
    new.payment_status := 'cancelled';
  end if;

  return new;
end;
$$;

revoke all on function public.seneora_annuler_commande_reception() from public, anon, authenticated;

drop trigger if exists seneora_annuler_commande_reception on public.commandes;
create trigger seneora_annuler_commande_reception
  before update of statut on public.commandes
  for each row execute function public.seneora_annuler_commande_reception();

create or replace function public.seneora_confirmer_paiement_reception(p_commande_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_commande public.commandes%rowtype;
begin
  if auth.uid() is null or not public.seneora_is_admin() then
    raise exception 'admin_required' using errcode = '42501';
  end if;

  select * into v_commande
  from public.commandes
  where id = p_commande_id
  for update;
  if not found then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;
  if v_commande.payment_status <> 'due_on_delivery' then
    raise exception 'payment_not_due_on_delivery' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.livraisons
    where commande_id = p_commande_id and statut = 'livrée'
  ) then
    raise exception 'delivery_not_completed' using errcode = '22023';
  end if;

  update public.commandes
  set payment_status = 'paid'
  where id = p_commande_id and payment_status = 'due_on_delivery';
end;
$$;

revoke all on function public.seneora_confirmer_paiement_reception(bigint) from public, anon, authenticated;
grant execute on function public.seneora_confirmer_paiement_reception(bigint) to authenticated;

create or replace function public.seneora_creer_commande_paiement(p_items jsonb, p_livraison jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := auth.jwt() ->> 'email';
  v_raw jsonb;
  v_line record;
  v_product public.produits%rowtype;
  v_subtotal numeric(12, 2) := 0;
  v_frais numeric(12, 2);
  v_total numeric(12, 2);
  v_snapshot jsonb := '[]'::jsonb;
  v_commande_id bigint;
  v_nom text := trim(coalesce(p_livraison ->> 'nom', ''));
  v_telephone text := trim(coalesce(p_livraison ->> 'telephone', ''));
  v_region text := trim(coalesce(p_livraison ->> 'region', ''));
  v_commune text := trim(coalesce(p_livraison ->> 'commune', ''));
  v_adresse text := trim(coalesce(p_livraison ->> 'adresse', ''));
  v_instructions text := trim(coalesce(p_livraison ->> 'instructions', ''));
  v_payment_method text := coalesce(nullif(trim(p_livraison ->> 'mode_paiement'), ''), 'paytech');
begin
  if v_user_id is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then
    raise exception 'invalid_order_items' using errcode = '22023';
  end if;
  if length(v_nom) not between 2 and 120
     or length(v_telephone) not between 7 and 24
     or length(v_region) not between 2 and 100
     or length(v_commune) not between 2 and 120
     or length(v_adresse) not between 5 and 500
     or length(v_instructions) > 500 then
    raise exception 'invalid_delivery_details' using errcode = '22023';
  end if;
  if lower(v_region) not in (
    'dakar', 'diourbel', 'fatick', 'kaffrine', 'kaolack', 'kédougou', 'kolda',
    'louga', 'matam', 'saint-louis', 'sédhiou', 'tambacounda', 'thiès', 'ziguinchor'
  ) then
    raise exception 'invalid_delivery_region' using errcode = '22023';
  end if;
  if v_payment_method not in ('paytech', 'cash_on_delivery', 'mobile_money_on_delivery') then
    raise exception 'invalid_payment_method' using errcode = '22023';
  end if;

  for v_raw in select value from jsonb_array_elements(p_items)
  loop
    if jsonb_typeof(v_raw) <> 'object'
       or length(coalesce(v_raw ->> 'id', '')) > 18
       or coalesce(v_raw ->> 'id', '') !~ '^[1-9][0-9]*$'
       or length(coalesce(v_raw ->> 'quantite', '')) > 3
       or coalesce(v_raw ->> 'quantite', '') !~ '^[1-9][0-9]*$'
       or (v_raw ->> 'quantite')::integer > 100 then
      raise exception 'invalid_order_item' using errcode = '22023';
    end if;
  end loop;

  for v_line in
    select (value ->> 'id')::bigint as product_id,
           sum((value ->> 'quantite')::integer)::integer as quantity
    from jsonb_array_elements(p_items)
    group by (value ->> 'id')::bigint
    order by (value ->> 'id')::bigint
  loop
    select * into v_product from public.produits p
    where p.id = v_line.product_id for update;
    if not found then
      raise exception 'product_not_found:%', v_line.product_id using errcode = '22023';
    end if;
    if v_product.stock < v_line.quantity then
      raise exception 'insufficient_stock:%', v_product.name using errcode = '22023';
    end if;

    v_subtotal := v_subtotal + v_product.price * v_line.quantity;
    v_snapshot := v_snapshot || jsonb_build_array(jsonb_build_object(
      'id', v_product.id, 'name', v_product.name, 'price', v_product.price,
      'image', v_product.image, 'description', v_product.description,
      'quantite', v_line.quantity
    ));
    update public.produits set stock = stock - v_line.quantity where id = v_product.id;
  end loop;

  v_frais := case when lower(v_region) = 'dakar' then 2000 else 3000 end;
  v_total := v_subtotal + v_frais;
  insert into public.commandes (user_id, items, total, frais_livraison, statut, payment_status, payment_method)
  values (
    v_user_id,
    v_snapshot,
    v_total,
    v_frais,
    'en attente',
    case when v_payment_method = 'paytech' then 'pending' else 'due_on_delivery' end,
    v_payment_method
  )
  returning id into v_commande_id;

  insert into public.livraisons
    (commande_id, nom_destinataire, telephone, region, commune, adresse, instructions, frais)
  values
    (v_commande_id, v_nom, v_telephone, v_region, v_commune, v_adresse, v_instructions, v_frais);

  return jsonb_build_object(
    'commande_id', v_commande_id,
    'montant', v_total,
    'frais_livraison', v_frais,
    'email', coalesce(v_email, ''),
    'nom', v_nom,
    'telephone', v_telephone,
    'payment_method', v_payment_method,
    'items', v_snapshot
  );
end;
$$;

revoke all on function public.seneora_creer_commande_paiement(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.seneora_creer_commande_paiement(jsonb, jsonb) to authenticated;
