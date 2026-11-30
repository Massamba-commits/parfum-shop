-- Ajoute les coordonnées du livreur affecté à chaque livraison SENEORA.
-- Le nom et le téléphone sont facultatifs jusqu'à l'affectation d'un livreur.
-- L'accès reste protégé par les politiques RLS déjà définies sur public.livraisons.

alter table public.livraisons
  add column if not exists livreur_nom text not null default ''
    check (length(livreur_nom) <= 120),
  add column if not exists livreur_telephone text not null default ''
    check (length(livreur_telephone) <= 24);
