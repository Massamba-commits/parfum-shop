# SALMANE_UNIVERS — mode, accessoires et parfumerie

Application web de vente de vêtements homme et femme, de montres, de chaussures et de parfums, en français et en FCFA. Le projet comprend un catalogue catégorisé, un panier, la création de commandes, le paiement en ligne NabooPay, le suivi client des livraisons, un espace d’administration et des notifications e-mail de livraison.

> Avant d’encaisser de vrais clients, activez le compte marchand NabooPay, configurez les secrets Supabase et testez le checkout et le webhook de bout en bout.

## Fonctionnalités

- Accueil de marque, page Mode & accessoires, catalogue avec recherche, catégories et tri. Les fiches produit présentent les données disponibles (photo, description, catégorie, prix et disponibilité); le panier est sauvegardé dans le navigateur.
- Catalogue regroupé par familles avec sous-catégories (Parfums : Femme/Homme/Mixte, Montres : Homme/Femme, Chaussures : Homme/Femme, Vêtements : Homme/Femme), chaque section avec compteur X / Y en haut à droite.
- Recherche avec débounce (300 ms), tri par prix, filtres par catégorie, états de chargement en skeletons animés.
- Bouton favori (♡/♥) sur chaque carte produit et fiche produit, persistant dans le navigateur (localStorage).
- Produits associés ("Vous aimerez aussi") sur chaque fiche produit.
- Balise `<title>` dynamique sur toutes les pages pour le SEO.
- Inscription, connexion, confirmation d’adresse e-mail et réinitialisation du mot de passe via Supabase Auth.
- Commande réservée aux clients connectés. Les prix, frais et stocks sont recalculés côté base avant l’enregistrement.
- Panier guidé en trois étapes (panier, livraison, paiement), avec frais calculés selon la région, coordonnées du destinataire et nom du profil prérempli.
- Estimation indicative avant paiement : Dakar généralement sous 24 h; hors Dakar environ 3 à 7 jours. Contact direct disponible par WhatsApp et e-mail.
- Choix du paiement en ligne hébergé par NabooPay (Wave ou Orange Money) ou du règlement à la réception en espèces ou par mobile money; la confirmation en ligne repose sur un webhook NabooPay signé et vérifié côté serveur.
- Si la confirmation NabooPay tarde, la page de retour conseille de consulter ses commandes avant de tenter un nouveau paiement.
- Espace `/mes-commandes` : le client connecté voit ses propres commandes, leur paiement, l’avancement de la livraison, l’estimation et les coordonnées du livreur renseignées; il peut annuler avant la prise en charge par le livreur, avec e-mails au client et à SALMANE_UNIVERS.
- Contact avec enregistrement du message; depuis une commande, le formulaire peut inclure sa référence. La notification e-mail vers la boutique exige une session utilisateur valide; pour les clients connectés, une Edge Function Brevo envoie aussi une notification à l’adresse de contact de la boutique, avec réponse directe au client.
- Pages d’informations accessibles depuis le pied de page : livraison, retours/remboursements, conditions de vente et confidentialité.
- Administration `/admin` : aperçu, gestion complète des produits (ajout, modification, suppression et envoi de photo), commandes, livraisons, alertes persistantes d’annulation et messages; les nouvelles alertes client sont enregistrées dans Supabase avec compteur non lu et action de lecture; filtres par recherche et statut, paiement et dates pour les commandes, recherche/statut pour les livraisons; annulation sécurisée avant prise en charge, mise à jour de statut, transporteur, suivi, livreur et estimation; confirmation manuelle du paiement à la réception après livraison et marquage manuel d’un remboursement après confirmation auprès du prestataire.
- Dans l’administration des livraisons, les informations sont enregistrées avec le bouton « Confirmer les informations »; le changement de statut est bloqué tant que les champs modifiés n’ont pas été confirmés. L’e-mail de statut affiche le nom et le téléphone du livreur s’ils sont renseignés.
- Notification e-mail au client quand le statut de livraison change, envoyée par une fonction Supabase et l’API transactionnelle Brevo.

## Technologies

React 19, TypeScript, Vite, React Router, Tailwind CSS, Supabase (Auth, PostgreSQL, RLS et Edge Functions), NabooPay et Brevo. Le déploiement web est prévu pour Vercel; `vercel.json` redirige les routes de l’application vers son point d’entrée SPA.

## Prérequis

- Node.js compatible avec la version courante de Vite et npm.
- Un projet Supabase.
- Un compte marchand NabooPay configuré pour accepter Wave et Orange Money; le paiement à la réception est aussi proposé.
- Un compte Brevo avec expéditeur vérifié si vous voulez envoyer les notifications de livraison.
- Supabase CLI pour déployer les Edge Functions.

## Installation locale

```bash
npm install
```

Créez un fichier `.env` à la racine :

```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_KEY=<publishable-ou-anon-key>
VITE_SENEORA_CONTACT_EMAIL=adresse-metier@example.com
```

`VITE_SENEORA_CONTACT_EMAIL` est l’adresse affichée publiquement dans le pied de page, la page contact et les pages d’informations. Elle est exposée au navigateur par Vite : utilisez une adresse d’entreprise, jamais un secret. Si elle est absente, les liens e-mail sont masqués et les pages renvoient vers le formulaire ou WhatsApp.

La clé du navigateur doit être la clé publishable/anon. Ne mettez jamais `service_role`, `sb_secret_*`, une clé NabooPay, une clé PayTech historique, une clé Brevo ou une clé SMTP dans une variable `VITE_*`. Ne commitez pas `.env`.

Puis démarrez le serveur :

```bash
npm run dev
```

Commandes disponibles : `npm run build` (vérification TypeScript et build Vite), `npm run lint` et `npm run preview`.

## Préparer Supabase

### Base de données

Pour un projet neuf, ouvrez **SQL Editor** dans Supabase et exécutez dans cet ordre :

1. `supabase/setup-seneora.sql` — schéma de base, utilisateurs, produits, commandes, messages et politiques de sécurité initiales.
2. `supabase/migrations/202611260001_livraison_paiements.sql`.
3. `supabase/migrations/202611280001_paytech.sql`.
4. `supabase/migrations/202611300001_coordonnees_livreur.sql`.
5. `supabase/migrations/202611300002_estimation_livraison.sql`.
6. `supabase/migrations/202612020001_contact_email_rate_limit.sql`.
7. `supabase/migrations/202612040001_modes_paiement_livraison.sql`.
8. `supabase/migrations/202612040002_annulation_client.sql`.
9. `supabase/migrations/202612040003_annulation_admin.sql`.
10. `supabase/migrations/202612040004_alertes_annulation_persistantes.sql`.
11. `supabase/migrations/202612040005_telephone_contact.sql`.
12. `supabase/migrations/202612120001_images_produits_storage.sql` pour activer l'envoi des photos depuis le tableau de bord.
13. `supabase/migrations/202612180001_naboopay.sql`.
14. Facultatif : `supabase/seed-produits.sql` pour charger le catalogue de démonstration fourni.

Si le projet contient déjà des tables ou des migrations appliquées, ne relancez pas aveuglément le script d’installation. Vérifiez l’état du schéma et appliquez uniquement les migrations manquantes, une fois chacune. Faites une sauvegarde avant toute modification de la base de production.

### Authentification et rôle administrateur

Dans **Authentication → URL Configuration**, définissez l’URL publique du site et autorisez les redirections nécessaires, notamment le site de production et `http://localhost:5173/**` pour le développement. Vérifiez que les URL de confirmation et de récupération de mot de passe pointent vers le domaine public une fois le site déployé.

Créez d’abord votre compte depuis l’application. Pour accorder le rôle admin, un propriétaire du projet peut mettre à jour le profil dans SQL Editor en remplaçant l’adresse :

```sql
update public.utilisateurs
set role = 'admin'
where email = 'votre-email@example.com';
```

N’accordez ce rôle qu’à des comptes de confiance. Les données client doivent rester protégées par les politiques RLS; l’interface seule ne constitue pas une protection.

### Gérer les produits depuis le tableau de bord

Une fois connecté avec un compte qui possède le rôle `admin`, ouvrez `/admin`, puis l’onglet **Produits**. Le formulaire permet d’ajouter ou de modifier le nom, le prix en FCFA, la catégorie, le stock, la description et la photo. Une photo peut être envoyée directement (JPEG, PNG ou WebP, 5 Mo maximum) ou référencée par une URL; les photos envoyées sont stockées dans le bucket public `produits-images`, tandis que leur URL est enregistrée avec le produit. Le bouton **Supprimer** demande une confirmation avant de retirer la fiche. Ces changements apparaissent dans le catalogue public après enregistrement.

L’envoi et la suppression de photos nécessitent la migration `202612120001_images_produits_storage.sql`, qui crée le bucket et limite les écritures/suppressions aux admins en base. Les règles RLS existantes protègent aussi les opérations sur les lignes de produits. Si le projet Supabase est déjà utilisé, appliquez cette migration une seule fois après avoir vérifié l’état des migrations; n’exécutez pas de nouveau le script d’installation initial. L’application Web utilise toujours la clé publique Supabase et la session de l’administrateur : aucune clé `service_role` n’est exposée au navigateur.

## Secrets Supabase et Edge Functions

Ajoutez les secrets dans **Supabase → Edge Functions → Secrets** (ou avec la CLI). Ne les stockez pas dans Git ni dans les variables publiques Vercel.

| Secret | Usage |
|---|---|
| `NABOOPAY_API_KEY` | Clé API NabooPay avec la portée checkout requise. |
| `NABOOPAY_WEBHOOK_SECRET` | Secret utilisé pour vérifier la signature HMAC `X-Signature` des webhooks. |
| `SITE_URL` | URL HTTPS publique du site, utilisée pour les retours du paiement. |
| `PAYTECH_API_KEY`, `PAYTECH_API_SECRET` | Secrets historiques, à conserver uniquement si des commandes PayTech en attente doivent encore recevoir leur IPN. |
| `BREVO_API_KEY` | Clé API Brevo autorisée pour l’envoi d’e-mails transactionnels. |
| `SENEORA_FROM_EMAIL` | Adresse expéditeur vérifiée dans Brevo. |
| `SENEORA_FROM_NAME` | Nom affiché comme expéditeur; facultatif, valeur par défaut `SALMANE_UNIVERS`. |
| `SENEORA_CONTACT_EMAIL` | Destinataire des alertes de nouveaux messages et des notifications d’annulation; facultatif. Sans cette variable, le message est enregistré mais les e-mails internes ne sont pas envoyés. |

La fonction de notification utilise l’API Brevo et `BREVO_API_KEY`, pas une clé SMTP. Le SMTP configuré dans Supabase Auth est un réglage distinct : il sert aux e-mails d’inscription et de réinitialisation de mot de passe.

Connectez la CLI au projet, puis déployez les fonctions :

```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase functions deploy naboopay-create-checkout --project-ref <project-ref>
npx supabase functions deploy naboopay-webhook --project-ref <project-ref>
npx supabase functions deploy paytech-create-checkout --project-ref <project-ref>
npx supabase functions deploy paytech-ipn --project-ref <project-ref>
npx supabase functions deploy seneora-notifier-message --project-ref <project-ref>
npx supabase functions deploy seneora-notifier-livraison --project-ref <project-ref>
```

Ne désactivez pas la vérification JWT pour les fonctions qui requièrent une session utilisateur. La fonction NabooPay de création de checkout exige une session; son webhook public vérifie la signature HMAC sur le corps brut de la requête.

Dans le tableau de bord NabooPay, enregistrez le webhook `https://<project-ref>.supabase.co/functions/v1/naboopay-webhook` pour l’événement de statut de paiement. La configuration du checkout fait supporter les frais de transaction par SALMANE_UNIVERS; confirmez ce choix et les frais applicables avec NabooPay.

## Paiement et livraison

Le panier indique les étapes **Panier → Livraison → Paiement**. Le client connecté renseigne le destinataire, son adresse et choisit NabooPay en ligne ou un règlement à la réception (espèces/mobile money). Les frais sont fixes : 2 000 FCFA dans toute la région de Dakar (Dakar, Pikine, Guédiawaye et Rufisque) et 3 000 FCFA hors région de Dakar, sans livraison gratuite selon le montant d’achat. Les montants, frais et stocks sont recalculés côté base. Pour NabooPay, le navigateur demande un checkout à `naboopay-create-checkout`; NabooPay héberge le paiement et `naboopay-webhook` confirme les transactions après validation de la signature et du montant. Le retour navigateur seul ne prouve pas le paiement. Pour un règlement à la réception, la commande est marquée à payer à la livraison; l’administration confirme le paiement après livraison et vérification de l’encaissement auprès du livreur.

L’administration met à jour la livraison, confirme les règlements reçus et marque un remboursement comme terminé seulement après confirmation dans le tableau de bord du prestataire. Le client consulte uniquement ses propres commandes après connexion.

## Déploiement sur Vercel

1. Importez le dépôt dans Vercel et laissez le **Root Directory** à la racine du dépôt (`./`).
2. Configurez les variables `VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY` et `VITE_SENEORA_CONTACT_EMAIL` pour les environnements voulus (Preview/Production).
3. Build command : `npm run build`; output directory : `dist`; install command : `npm install` (ou la détection automatique équivalente).
4. Déployez, puis ajoutez le domaine Vercel dans les URLs autorisées de Supabase Auth et mettez `SITE_URL` à jour dans les secrets Supabase.
5. Vérifiez les retours NabooPay et les liens Auth depuis le domaine HTTPS, y compris sur téléphone.

Les secrets NabooPay et Brevo sont des secrets Edge Functions Supabase, pas des variables frontend Vercel. Après toute modification d’une fonction Edge, redéployez la fonction concernée; après une modification du frontend, relancez un déploiement Vercel.

## Dépannage rapide

- **Connexion / confirmation e-mail** : contrôlez SMTP dans Supabase Auth, l’expéditeur, les URLs de redirection et les journaux Auth. Une URL `localhost` ne fonctionne pas depuis un autre appareil.
- **E-mail livraison absent** : contrôlez les secrets de la fonction, l’adresse vérifiée et les journaux de `seneora-notifier-livraison`. Une erreur Brevo `403` indique généralement une clé sans permission d’envoi transactionnel.
- **Paiement impossible** : vérifiez `NABOOPAY_API_KEY`, `SITE_URL`, le compte marchand et les journaux de `naboopay-create-checkout`; le statut final provient du webhook signé.
- **Page blanche ou accès refusé** : vérifiez les erreurs de navigateur, les journaux Supabase et les politiques RLS; le compte client ne doit lire que ses données.
- **Changement de code invisible en ligne** : vérifiez la branche déployée, le succès du build et le commit réellement publié.

## Arborescence utile

```text
src/pages/                 Pages du site et de l’administration
src/context/               États partagés authentification et panier
src/composants/            Composants d’interface
src/supabase.ts            Initialisation du client Supabase
supabase/setup-seneora.sql Schéma initial
supabase/migrations/       Évolutions SQL ordonnées
supabase/functions/        Fonctions paiement et e-mail livraison
docs/                      Documentation du projet
```

## Documentation complète

Le [cahier des charges SENEORA](docs/cahier-des-charges-seneora.md) décrit le périmètre actuel, l’architecture, les règles métier, les priorités et les risques de mise en production. Le [guide de remboursement PayTech](docs/guide-remboursement-paytech-seneora.md) concerne uniquement les paiements historiques PayTech. Une version Word du cahier des charges est disponible dans [`docs/Cahier_des_charges_SENEORA.docx`](docs/Cahier_des_charges_SENEORA.docx).

Pour générer ou mettre à jour l’export Word depuis un fichier Markdown :

```bash
python scripts/generate_cahier_docx.py
```

Le script accepte aussi un chemin Markdown et un chemin DOCX de destination en arguments.
