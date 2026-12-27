# Cahier des charges — SALMANE_UNIVERS (boutique en ligne)

## 1. Présentation du projet

SALMANE_UNIVERS est une boutique en ligne de vente de parfums, vêtements, montres et chaussures, en français et en FCFA. L'application permet aux clients de parcourir un catalogue catégorisé, d'ajouter des articles au panier, de passer commande, de suivre leurs livraisons et de gérer leur compte. Un espace d'administration permet de gérer les produits, les commandes et les livraisons.

## 2. Fonctionnalités détaillées

### 2.1 Accueil (page `/`)
- Hero section avec image de présentation et appel à l'action vers la boutique.
- Section "Trouvez votre univers" avec cartes cliquables pour chaque catégorie : Parfums femme, Parfums homme, Parfums mixtes, Montres, Chaussures.
- Chaque carte dirige vers la page catalogue filtrée par catégorie correspondante (`/products?categorie=<categorie>`).
- Section "À découvrir" présentant une sélection de produits vedettes avec ajout au panier.
- Section narrative et dernier appel à l'action vers la boutique.
- Pied de page avec liens de contact et informations.

### 2.2 Catalogue / Boutique (page `/products`)
- Page "Tous" affichant l'intégralité des produits regroupés par familles avec sous-catégories :
  - **Parfums** : Femme, Homme, Mixte
  - **Montres** : Homme, Femme
  - **Chaussures** : Homme, Femme
  - **Vêtements** : Homme, Femme
- Chaque section affiche un compteur en haut à droite : `X / Y` (produits affichés / total de la famille).
- Barre d'outils avec :
  - Champ de recherche avec débounce (300 ms) pour éviter les re-renders inutiles.
  - Tri par pertinence, prix croissant, prix décroissant.
- Filtres rapides par catégorie en haut de page (boutons Tous, Parfums femme, Parfums homme, Parfums mixtes, Vêtements femme, Vêtements homme, Montres, Chaussures).
- États de chargement : squelettes animés pendant le chargement du catalogue.
- Gestion d'erreur avec bouton "Réessayer".
- Chaque produit affiche : image, nom, description, catégorie, prix en FCFA, statut de stock, bouton "Voir l'article", bouton "Ajouter au panier", bouton favori (♡/♥).
- Lien "Nous contacter" en bas de page.

### 2.3 Fiche produit (page `/products/:id`)
- Breadcrumb : Accueil > Boutique > Nom du produit.
- Image du produit, nom, catégorie, prix, description.
- Disponibilité : disponible ou indisponible.
- Bouton "Ajouter au panier" (désactivé si rupture de stock).
- Bouton favori "Ajouter aux favoris ♡" / "Retirer des favoris ♥".
- Bouton "Voir mon panier".
- Note sur la livraison au Sénégal (Dakar sous 24h, hors Dakar 3-7 jours).
- Section "Vous aimerez aussi" : jusqu'à 4 produits associés de la même catégorie.

### 2.4 Panier (page `/panier`)
- Liste des articles avec image, nom, description, prix unitaire, quantité, total par ligne.
- Contrôle de quantité (+ / -).
- Suppression d'un article.
- Résumé avec frais de livraison et total à payer.
- Bouton de commande.

### 2.5 Authentification
- Inscription, connexion, confirmation d'e-mail, réinitialisation de mot de passe via Supabase Auth.
- Rôle administrateur attribuable manuellement en base de données.

### 2.6 Commandes (page `/mes-commandes`)
- Historique des commandes du client connecté.
- Statut de paiement et d'avancement de livraison.
- Estimation de livraison et coordonnées du livreur.
- Possibilité d'annulation avant prise en charge par le livreur.

### 2.7 Contact (page `/contact`)
- Formulaire de contact avec enregistrement du message.
- Liens WhatsApp et e-mail.

### 2.8 Administration (page `/admin`)
- Gestion complète des produits (ajout, modification, suppression, envoi de photo).
- Gestion des commandes et livraisons.
- Alertes d'annulation persistantes.
- Filtres par recherche et statut.
- Confirmation manuelle de paiement à la réception.

### 2.9 Wishlist / Favoris
- Stockage dans `localStorage` (clé `seneora_wishlist`).
- Bouton cœur sur chaque carte produit et sur la fiche produit.
- Persistance entre les sessions.

### 2.10 SEO
- Balise `<title>` dynamique sur chaque page :
  - Accueil : `SALMANE_UNIVERS · Mode, Accessoires & Parfums`
  - Boutique : `La boutique · SALMANE_UNIVERS` ou `{catégorie} · SALMANE_UNIVERS`
  - Détail produit : `{nom du produit} · SALMANE_UNIVERS`

## 3. Technologies

- React 19, TypeScript, Vite, React Router
- Tailwind CSS (styles personnalisés dans `src/index.css`)
- Supabase (Auth, PostgreSQL, RLS, Edge Functions, Storage)
- NabooPay (paiement en ligne : Wave, Orange Money)
- Brevo (e-mails transactionnels)
- Déploiement sur Vercel

## 4. Structure des fichiers modifiés

| Fichier | Rôle |
|---------|------|
| `src/pages/Home.tsx` | Page d'accueil avec univers (parfums, montres, chaussures) et SEO title |
| `src/pages/Shop.tsx` | Catalogue avec familles, sous-catégories, compteurs, recherche débounce, skeletons, wishlist |
| `src/pages/ProduitDetail.tsx` | Fiche produit avec produits associés, wishlist, SEO title |
| `src/hooks/useWishlist.ts` | Hook de gestion des favoris (localStorage) |
| `src/hooks/useProduits.ts` | Hook de chargement du catalogue depuis Supabase |
| `src/context/PanierContext.tsx` | Gestion du panier avec persistance localStorage |
| `src/index.css` | Styles : sections, sous-catégories, menu hamburger, skeletons, bouton wishlist |
| `README.md` | Documentation mise à jour |
| `CAHIER_DES_CHARGES.md` | Ce document |

## 5. Prérequis et installation

Voir `README.md` sections "Prérequis", "Installation locale" et "Préparer Supabase".

## 6. Commandes disponibles

- `npm run dev` : serveur de développement
- `npm run build` : vérification TypeScript et build de production
- `npm run lint` : analyse statique du code
- `npm run preview` : aperçu du build de production
