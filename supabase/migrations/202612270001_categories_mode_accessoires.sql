alter table public.produits
  drop constraint if exists produits_categorie_check;

alter table public.produits
  add constraint produits_categorie_check
  check (categorie in ('Homme', 'Femme', 'Mixte', 'Vêtements homme', 'Vêtements femme', 'Montres', 'Chaussures'));
