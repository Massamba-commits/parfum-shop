-- Bascule le fournisseur de paiement de SENEORA vers PayTech.
-- Exécuter après 202611260001_livraison_paiements.sql dans Supabase SQL Editor.

alter table public.paiements alter column fournisseur set default 'paytech';
alter table public.paiements drop constraint if exists paiements_fournisseur_check;
alter table public.paiements
  add constraint paiements_fournisseur_check check (fournisseur in ('paydunya', 'paytech'));

-- Renomme la fonction de traitement existante; elle applique déjà les contrôles
-- de montant, l'idempotence et la libération du stock pour les paiements échoués.
do $$
begin
  if to_regprocedure('public.seneora_traiter_paiement_paytech(text,text,numeric,text)') is null
     and to_regprocedure('public.seneora_traiter_paiement_paydunya(text,text,numeric,text)') is not null then
    alter function public.seneora_traiter_paiement_paydunya(text, text, numeric, text)
      rename to seneora_traiter_paiement_paytech;
  elsif to_regprocedure('public.seneora_traiter_paiement_paytech(text,text,numeric,text)') is null then
    raise exception 'La fonction de traitement des paiements est absente. Exécute d’abord la migration livraison_paiements.';
  end if;
end;
$$;

revoke all on function public.seneora_traiter_paiement_paytech(text, text, numeric, text)
  from public, anon, authenticated;
grant execute on function public.seneora_traiter_paiement_paytech(text, text, numeric, text)
  to service_role;

do $$
begin
  if to_regprocedure('public.seneora_traiter_paiement_paydunya(text,text,numeric,text)') is not null then
    execute 'revoke all on function public.seneora_traiter_paiement_paydunya(text, text, numeric, text) from public, anon, authenticated, service_role';
  end if;
end;
$$;
