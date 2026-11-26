# Seneora Parfumerie

Boutique en ligne développée avec React, TypeScript, Vite et Supabase.

## Configurer le projet Supabase

1. Dans le nouveau projet Supabase Seneora, ouvre **SQL Editor**.
2. Copie et exécute le contenu de [`supabase/setup-seneora.sql`](supabase/setup-seneora.sql). Ce script crée les tables, les règles RLS, le profil utilisateur à l'inscription et la fonction sécurisée de création de commande.
3. Exécute [`supabase/seed-produits.sql`](supabase/seed-produits.sql) pour importer les 20 articles déjà présents dans l'ancien catalogue local.
4. Dans **Authentication > URL Configuration**, règle l'URL du site et autorise les redirections de confirmation, par exemple `http://localhost:5173/**` en développement et `https://ton-domaine/**` en production.
5. Crée un compte depuis le site. Le rôle par défaut est `user`. Les commandes nécessitent un compte connecté. Pour promouvoir le compte administrateur, exécute depuis SQL Editor, en remplaçant l'adresse :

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

## Démarrer l'application

```sh
npm install
npm run dev
```

Commandes disponibles : `npm run build`, `npm run lint`, `npm run preview`.
