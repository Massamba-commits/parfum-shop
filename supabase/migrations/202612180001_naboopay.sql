-- Add NabooPay while preserving historical PayTech/PayDunya orders and payments.

alter table public.paiements alter column fournisseur set default 'naboopay';
alter table public.paiements drop constraint if exists paiements_fournisseur_check;
alter table public.paiements
  add constraint paiements_fournisseur_check check (fournisseur in ('paydunya', 'paytech', 'naboopay'));

alter table public.commandes alter column payment_method set default 'naboopay';
alter table public.commandes drop constraint if exists commandes_payment_method_check;
alter table public.commandes
  add constraint commandes_payment_method_check
  check (payment_method in ('paytech', 'naboopay', 'cash_on_delivery', 'mobile_money_on_delivery'));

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
  v_payment_method text := coalesce(nullif(trim(p_livraison ->> 'mode_paiement'), ''), 'naboopay');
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
  if v_payment_method not in ('paytech', 'naboopay', 'cash_on_delivery', 'mobile_money_on_delivery') then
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
    case when v_payment_method in ('paytech', 'naboopay') then 'pending' else 'due_on_delivery' end,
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

create or replace function public.seneora_traiter_paiement_naboopay(
  p_reference text, p_statut text, p_montant numeric, p_url_recu text default ''
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_paiement public.paiements%rowtype;
  v_commande public.commandes%rowtype;
  v_item jsonb;
begin
  if p_statut not in ('pending', 'completed', 'failed', 'cancelled') then
    raise exception 'invalid_payment_status' using errcode = '22023';
  end if;
  select * into v_paiement from public.paiements
  where provider_reference = p_reference and fournisseur = 'naboopay' for update;
  if not found then raise exception 'payment_not_found' using errcode = 'P0002'; end if;
  select * into v_commande from public.commandes where id = v_paiement.commande_id for update;
  if p_montant <> v_paiement.montant then
    raise exception 'payment_amount_mismatch' using errcode = '22023';
  end if;
  if v_paiement.statut = 'completed' then return; end if;
  if v_commande.payment_status in ('failed', 'cancelled') and p_statut = 'completed' then
    raise exception 'payment_completed_after_order_cancellation' using errcode = '22023';
  end if;

  update public.paiements
    set statut = p_statut, url_recu = coalesce(nullif(p_url_recu, ''), url_recu), modifie_le = now()
    where id = v_paiement.id;

  if p_statut = 'completed' then
    update public.commandes set payment_status = 'paid', statut = 'confirmée'
      where id = v_commande.id and payment_status = 'pending';
  elsif p_statut in ('failed', 'cancelled') and v_commande.payment_status = 'pending' then
    for v_item in select value from jsonb_array_elements(v_commande.items)
    loop
      update public.produits
        set stock = stock + (v_item ->> 'quantite')::integer
        where id = (v_item ->> 'id')::bigint;
    end loop;
    update public.commandes
      set payment_status = p_statut, statut = 'annulée'
      where id = v_commande.id;
  end if;
end;
$$;

revoke all on function public.seneora_traiter_paiement_naboopay(text, text, numeric, text) from public, anon, authenticated;
grant execute on function public.seneora_traiter_paiement_naboopay(text, text, numeric, text) to service_role;

create or replace function public.seneora_annuler_commande(p_commande_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_commande public.commandes%rowtype;
  v_statut_livraison text;
  v_item jsonb;
  v_remboursement_manuel boolean;
  v_stock_restitue boolean := false;
begin
  if v_user_id is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;
  select * into v_commande from public.commandes where id = p_commande_id for update;
  if not found then raise exception 'order_not_found' using errcode = 'P0002'; end if;
  if v_commande.user_id <> v_user_id and not public.seneora_is_admin() then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;
  if v_commande.statut = 'annulée' then
    return jsonb_build_object('cancelled', false, 'reason', 'already_cancelled');
  end if;
  if v_commande.statut not in ('en attente', 'confirmée') then
    raise exception 'cancellation_window_closed' using errcode = '22023';
  end if;
  select statut into v_statut_livraison from public.livraisons where commande_id = p_commande_id for update;
  if found and v_statut_livraison not in ('à préparer', 'prête') then
    raise exception 'cancellation_window_closed' using errcode = '22023';
  end if;

  v_remboursement_manuel :=
    v_commande.payment_status in ('paid', 'completed')
    and v_commande.payment_method in ('paytech', 'naboopay');

  if v_commande.payment_status in ('pending', 'paid', 'completed') then
    for v_item in select value from jsonb_array_elements(v_commande.items)
    loop
      update public.produits set stock = stock + (v_item ->> 'quantite')::integer
      where id = (v_item ->> 'id')::bigint;
    end loop;
    v_stock_restitue := true;
  elsif v_commande.payment_status = 'due_on_delivery' then
    v_stock_restitue := true;
  end if;

  update public.commandes
  set statut = 'annulée',
      payment_status = case when payment_status = 'pending' then 'cancelled' else payment_status end
  where id = p_commande_id;

  return jsonb_build_object(
    'cancelled', true,
    'payment_requires_manual_refund', v_remboursement_manuel,
    'stock_restored', v_stock_restitue
  );
end;
$$;

revoke all on function public.seneora_annuler_commande(bigint) from public, anon, authenticated;
grant execute on function public.seneora_annuler_commande(bigint) to authenticated;

create or replace function public.seneora_creer_alerte_annulation_client()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_message text := 'Le client a annulé la commande #' || new.id || '.';
begin
  if new.statut = 'annulée'
     and old.statut is distinct from new.statut
     and auth.uid() = new.user_id then
    if old.payment_status = 'paid' and old.payment_method in ('paytech', 'naboopay') then
      v_message := v_message || ' Remboursement du paiement en ligne à traiter manuellement.';
    elsif old.payment_status = 'pending' then
      v_message := v_message || ' Vérifier auprès du prestataire qu’aucun paiement n’a été capturé après l’annulation.';
    end if;

    insert into public.seneora_notifications (recipient_id, commande_id, type, titre, message)
    select u.id, new.id, 'annulation_client', 'Annulation de la commande #' || new.id, v_message
    from public.utilisateurs u
    where u.role = 'admin'
    on conflict (recipient_id, commande_id, type) do nothing;
  end if;
  return new;
end;
$$;

revoke all on function public.seneora_creer_alerte_annulation_client() from public, anon, authenticated;
