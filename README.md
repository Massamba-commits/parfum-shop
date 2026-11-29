# Seneora Parfumerie

Boutique en ligne développée avec React, TypeScript, Vite et Supabase.

## Configurer le projet Supabase

1. Dans le nouveau projet Supabase Seneora, ouvre **SQL Editor**.
2. Copie et exécute le contenu de [`supabase/setup-seneora.sql`](supabase/setup-seneora.sql). Ce script crée les tables, les règles RLS, le profil utilisateur à l'inscription et la fonction sécurisée de création de commande.
3. Exécute [`supabase/seed-produits.sql`](supabase/seed-produits.sql) pour importer les 20 articles déjà présents dans l'ancien catalogue local.
4. Si tu as déjà créé ce projet, exécute [`supabase/migrations/202611260001_livraison_paiements.sql`](supabase/migrations/202611260001_livraison_paiements.sql) dans **SQL Editor** pour ajouter les livraisons, les paiements et la commande sécurisée. (Sur une installation neuve, exécute aussi cette migration après le script initial.)
5. Exécute ensuite [`supabase/migrations/202611280001_paytech.sql`](supabase/migrations/202611280001_paytech.sql) pour configurer PayTech.
6. Dans **Authentication > URL Configuration**, règle l'URL du site et autorise les redirections de confirmation, par exemple `http://localhost:5173/**` en développement et `https://ton-domaine/**` en production.
7. Crée un compte depuis le site. Le rôle par défaut est `user`. Les commandes nécessitent un compte connecté. Pour promouvoir le compte administrateur, exécute depuis SQL Editor, en remplaçant l'adresse :

   ```sql
   update public.utilisateurs
   set role = 'admin'
   where email = 'votre-email@example.com';
   ```

Le script de configuration est destiné à un projet neuf. Si tu as déjà créé les tables ou des règles RLS dans ce projet, vérifie-les avant d'exécuter ce script. Le seed ignore les identifiants déjà présents et peut être relancé sans créer de doublons.

## Variables locales

Configure `.env` avec l'URL du projet et sa clé publishable (ou anon) :

```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_KEY=<publishable-key>
```

N'ajoute jamais une clé `service_role` ou `sb_secret_*` à une variable `VITE_*`.

## Paiements PayTech et livraisons

Le paiement utilise PayTech en redirection. Le panier crée la commande sur le serveur, vérifie les prix et le stock, puis ouvre la page de paiement avec Orange Money et Wave. La notification IPN est authentifiée avant que la commande passe à « payée ». L'administration permet de changer l'état de livraison, le transporteur et le numéro de suivi. La livraison est gérée par la boutique; aucun transporteur externe n'est connecté pour le moment.

Après avoir exécuté la migration [`supabase/migrations/202611280001_paytech.sql`](supabase/migrations/202611280001_paytech.sql), ajoute ces secrets dans **Supabase > Edge Functions > Secrets** sans les ajouter au dépôt :

- `PAYTECH_API_KEY`
- `PAYTECH_API_SECRET`
- `PAYTECH_MODE` : `test` pour les essais, puis `prod` après activation de la production par PayTech
- `SITE_URL` : URL publique du site (ex. `https://ton-domaine.com`)

Déploie ensuite les fonctions `paytech-create-checkout` et `paytech-ipn` depuis `supabase/functions/`. La fonction IPN vérifie la signature PayTech et le montant côté serveur. Les clés Supabase de fonction sont fournies par Supabase.

## Démarrer l'application

```sh
npm install
npm run dev
```

Commandes disponibles : `npm run build`, `npm run lint`, `npm run preview`.
