-- Autorise le client à annuler sa commande avant sa prise en charge par le livreur.
create or replace function public.seneora_annuler_ma_commande(p_commande_id bigint)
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

  select * into v_commande
  from public.commandes
  where id = p_commande_id and user_id = v_user_id
  for update;
  if not found then
    raise exception 'order_not_found' using errcode = 'P0002';
  end if;
  if v_commande.statut = 'annulée' then
    return jsonb_build_object('cancelled', false, 'reason', 'already_cancelled');
  end if;
  if v_commande.statut not in ('en attente', 'confirmée') then
    raise exception 'cancellation_window_closed' using errcode = '22023';
  end if;

  select statut into v_statut_livraison
  from public.livraisons
  where commande_id = p_commande_id
  for update;
  if found and v_statut_livraison not in ('à préparer', 'prête') then
    raise exception 'cancellation_window_closed' using errcode = '22023';
  end if;

  v_remboursement_manuel :=
    v_commande.payment_status in ('paid', 'completed')
    and v_commande.payment_method = 'paytech';

  -- Le trigger existant restitue déjà le stock pour un paiement à la livraison.
  if v_commande.payment_status in ('pending', 'paid', 'completed') then
    for v_item in select value from jsonb_array_elements(v_commande.items)
    loop
      update public.produits
      set stock = stock + (v_item ->> 'quantite')::integer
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

revoke all on function public.seneora_annuler_ma_commande(bigint) from public, anon, authenticated;
grant execute on function public.seneora_annuler_ma_commande(bigint) to authenticated;

create or replace function public.seneora_proteger_commande_annulee()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.statut = 'annulée' and new.statut is distinct from old.statut then
    raise exception 'order_already_cancelled' using errcode = '22023';
  end if;
  return new;
end;
$$;

revoke all on function public.seneora_proteger_commande_annulee() from public, anon, authenticated;

drop trigger if exists seneora_proteger_commande_annulee on public.commandes;
create trigger seneora_proteger_commande_annulee
before update of statut on public.commandes
for each row execute function public.seneora_proteger_commande_annulee();

create or replace function public.seneora_proteger_livraison_commande_annulee()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_statut_commande text;
begin
  if new.statut is distinct from old.statut then
    select statut into v_statut_commande
    from public.commandes
    where id = old.commande_id;
    if v_statut_commande = 'annulée' then
      raise exception 'order_already_cancelled' using errcode = '22023';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.seneora_proteger_livraison_commande_annulee() from public, anon, authenticated;

drop trigger if exists seneora_proteger_livraison_commande_annulee on public.livraisons;
create trigger seneora_proteger_livraison_commande_annulee
before update of statut on public.livraisons
for each row execute function public.seneora_proteger_livraison_commande_annulee();
