-- Enregistre une date de livraison estimée, définie par l'équipe SENEORA.
-- Elle reste vide tant qu'aucune estimation fiable n'a été communiquée au client.

alter table public.livraisons
  add column if not exists date_livraison_estimee date;
