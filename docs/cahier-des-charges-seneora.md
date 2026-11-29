# Cahier des charges — SENEORA Parfumerie

## Document de cadrage fonctionnel et technique

**Version :** 1.0  
**Date :** 26 novembre 2026  
**État :** inventaire du projet et recommandations  
**Périmètre examiné :** application React, services Supabase, schéma SQL et configuration disponible dans le dépôt.

> Ce document décrit le fonctionnement observé dans le code au 26 novembre 2026. Les règles commerciales non confirmées sont signalées comme des décisions à valider. Les recommandations sont des évolutions proposées, pas des fonctionnalités déjà livrées.

## Sommaire

1. Présentation du projet
2. Objectifs et périmètre
3. Utilisateurs et rôles
4. Fonctionnalités présentes
5. Règles métier actuellement codées
6. Architecture et données
7. Fonctionnalités à ajouter et priorités
8. Fonctionnalités non nécessaires à court terme
9. Exigences de qualité
10. Sécurité, données personnelles et conformité
11. Risques et décisions à prendre
12. Feuille de route recommandée
13. Critères de recette

## 1. Présentation du projet

SENEORA est une boutique en ligne de parfums. Le site permet de découvrir un catalogue, de filtrer les produits, de gérer un panier local, de demander l’enregistrement d’une commande et de contacter la boutique. Les comptes utilisateurs et les données métier sont gérés avec Supabase.

Le produit est actuellement un **site de catalogue et de prise de commande**. Le paiement en ligne, le suivi client des commandes, la livraison connectée à un transporteur et la gestion des produits dans l’interface d’administration ne sont pas présents dans le code examiné.

### 1.1 Informations générales

| Élément | État observé |
|---|---|
| Marque | SENEORA Parfumerie |
| Domaine | Vente de parfums en ligne |
| Devise affichée | FCFA |
| Langue actuelle | Français |
| Interface | Site web responsive React |
| Frontend | React, TypeScript, Vite, React Router |
| Backend et base | Supabase Auth, PostgreSQL, Data API, fonctions SQL et règles RLS |
| Paiement en ligne | Non intégré |
| Envoi des e-mails Auth | Dépend de la configuration SMTP Supabase/Brevo et reste à valider en conditions réelles |

## 2. Objectifs et périmètre

### 2.1 Objectifs

- Présenter clairement les parfums et les univers Femme, Homme et Mixte.
- Permettre aux visiteurs de rechercher et de comparer les produits.
- Permettre de composer un panier et d’envoyer une demande de commande.
- Permettre la création et la connexion d’un compte, avec confirmation d’adresse e-mail.
- Donner à l’administrateur une vue des commandes et des messages clients.
- Protéger les données grâce aux permissions de la base et aux politiques RLS.

### 2.2 Inclus dans le projet actuel

- Accueil, catalogue, panier, contact, connexion/inscription, réinitialisation de mot de passe et tableau de bord d’administration.
- Catalogue lu depuis Supabase, avec un jeu initial de 20 produits préparé dans le dépôt.
- Enregistrement d’une demande de commande côté Supabase après connexion.
- Mise à jour manuelle du statut d’une commande par l’administration.
- Stockage des messages du formulaire de contact dans Supabase.

### 2.3 Hors périmètre actuel

- Paiement par carte ou portefeuille mobile.
- Compte client avec historique et suivi de commande.
- Adresse de livraison, créneau, choix d’un transporteur ou calcul géographique des frais.
- Gestion complète des produits et du stock depuis l’interface Admin.
- Notifications e-mail transactionnelles propres à SENEORA, au-delà des flux gérés par Supabase Auth.
- Application mobile native.

## 3. Utilisateurs et rôles

| Rôle | Accès et responsabilités |
|---|---|
| Visiteur | Parcourt l’accueil et la boutique, recherche un produit, remplit le panier et envoie un message. Il doit se connecter pour enregistrer une commande. |
| Client connecté | Utilise les fonctions du visiteur et peut envoyer une demande de commande enregistrée à son identifiant Supabase. Un espace personnel de suivi n’est pas encore fourni. |
| Administrateur | Accède au tableau de bord, consulte les commandes et les messages, change le statut des commandes et marque les messages comme lus. |
| Équipe technique / propriétaire du projet | Configure Supabase, les redirections Auth, les comptes, le rôle administrateur, SMTP, le déploiement et les données produits. |

Le rôle `user` est attribué par défaut. La promotion en `admin` est actuellement faite via une requête SQL par une personne ayant accès au SQL Editor Supabase. Il n’existe pas d’écran pour gérer les rôles.

## 4. Fonctionnalités présentes

### 4.1 État général par page

| Page ou fonction | État | Description |
|---|---|---|
| Accueil `/` | Présente | Présentation de marque, mise en avant de produits, accès aux catégories et appels à l’action. |
| Boutique `/products` | Présente | Liste issue de Supabase, recherche textuelle, filtre par catégorie et tri par prix. |
| Panier `/panier` | Présente | Panier conservé dans le navigateur, quantités, retrait, résumé et demande de commande. |
| Contact `/contact` | Présente | Formulaire et insertion du message dans Supabase. |
| Connexion et inscription `/login` | Présente | Connexion e-mail/mot de passe, création de compte, confirmation e-mail et renvoi du lien. |
| Réinitialisation `/reset-password` | Présente dans le code | Demande de lien de réinitialisation et formulaire pour enregistrer un nouveau mot de passe. Le fonctionnement dépend de SMTP et des URLs de redirection Supabase. |
| Administration `/admin` | Présente | Vue générale, commandes, messages, changement de statut, marquage comme lu, rafraîchissement périodique et écoute des changements de messages. |
| Page 404 | Absente | Aucune route explicite ne présente une page « introuvable ». |
| Détail produit | Absent | Les cartes renvoient vers la boutique; il n’y a pas de fiche détaillée par produit. |

### 4.2 Accueil

- Affiche le positionnement de marque et un visuel principal.
- Présente trois univers : Femme, Homme et Mixte. Un clic ouvre la boutique avec le filtre correspondant.
- Affiche jusqu’à quatre produits en vedette depuis le catalogue Supabase.
- Permet d’ajouter un produit au panier.
- Fournit des liens vers la boutique et le formulaire de contact.
- Affiche un état de chargement, une erreur avec action de réessai, ou un état vide pour la sélection.

### 4.3 Boutique et catalogue

- Charge les produits depuis la table `produits`.
- Permet une recherche sur le nom et la description.
- Filtre le catalogue par Tous, Femme, Homme ou Mixte; la catégorie sélectionnée est portée dans l’URL.
- Trie par pertinence (ordre du catalogue), prix croissant ou prix décroissant.
- Affiche le nom, la catégorie, la description, le prix, l’image et un bouton d’ajout au panier.
- Affiche les états chargement, erreur avec réessai, catalogue vide et aucun résultat.
- Les produits sont gérés actuellement par la base/SQL; aucun écran d’administration produit n’est présent.

### 4.4 Panier et commande

- Le panier est stocké dans `localStorage` sous `seneora_panier`. Une migration depuis l’ancienne clé `amko_panier` est prévue dans le code.
- Le visiteur peut augmenter/diminuer les quantités, retirer un produit, vider le panier et revenir à la boutique.
- Le sous-total est calculé dans l’interface. Les frais affichés sont de 2 500 FCFA, offerts si le sous-total dépasse 50 000 FCFA.
- La commande nécessite une session utilisateur. Le visiteur est envoyé vers la connexion puis revient au panier.
- La fonction SQL relit les prix et les stocks côté serveur, verrouille les lignes de produit pendant le traitement, calcule le total, réduit les stocks et enregistre la commande de manière atomique.
- Le panier est vidé après succès; un écran remercie le client et précise que l’équipe le contactera pour confirmer les détails.
- Aucun paiement n’est collecté et aucun e-mail de confirmation de commande n’est envoyé par le code actuel.

### 4.5 Contact

- Champs : nom, adresse e-mail, sujet facultatif et message.
- Les champs obligatoires sont vérifiés côté interface; la base applique aussi des contraintes de longueur et de format d’e-mail.
- Le message est stocké dans `messages`, avec `lu = false`.
- Un accusé de succès est affiché dans la page.
- Aucun envoi automatique vers une boîte de réception ou notification d’administration n’est actuellement lié à cette insertion.

### 4.6 Comptes et authentification

- Création de compte avec nom, e-mail, mot de passe et confirmation du mot de passe.
- Vérification côté interface de la longueur minimale de six caractères et de la correspondance des deux mots de passe.
- Enregistrement du nom dans les métadonnées Auth; un déclencheur SQL crée le profil dans `utilisateurs` avec le rôle `user`.
- Connexion par e-mail et mot de passe; l’application lit ensuite le profil et son rôle.
- Demande de renvoi d’e-mail de confirmation après certaines erreurs d’inscription/connexion.
- Réinitialisation du mot de passe avec `resetPasswordForEmail` et `updateUser`.
- La confirmation et la réinitialisation dépendent des paramètres SMTP, des modèles d’e-mail Supabase et de la liste de redirections autorisées.
- Les liens générés depuis un serveur de développement local (`localhost`) ne sont pas accessibles depuis un téléphone. Une URL publique est requise pour les essais sur téléphone.

### 4.7 Tableau de bord Admin

- Accès affiché uniquement pour un utilisateur dont le profil possède le rôle `admin`; les données restent également protégées par RLS.
- Cartes de synthèse : nombre de commandes, commandes « en attente », somme des totaux enregistrés et nombre de messages non lus.
- Vue générale des cinq dernières commandes et des cinq derniers messages.
- Liste des commandes avec nombre d’articles, total, date et changement manuel du statut parmi en attente, confirmée, expédiée, livrée et annulée.
- Liste des messages avec nom, e-mail, sujet, contenu et action « marquer comme lu ».
- Chargement périodique des données toutes les 15 secondes; écoute Realtime sur la table `messages` et rafraîchissement lorsque l’onglet redevient visible.
- Les cartes de revenu additionnent actuellement les totaux des commandes, quel que soit leur statut. En l’absence de paiement, ce chiffre ne représente pas un revenu encaissé et devra être renommé ou recalculé.
- Il n’y a ni gestion des produits, ni détail client/livraison, ni export, ni recherche/filtre avancé dans l’administration.

## 5. Règles métier actuellement codées

Les valeurs suivantes sont présentes dans le code et doivent être validées par la propriétaire de la boutique avant la mise en production.

| Règle | Valeur codée |
|---|---|
| Catégories produit | `Femme`, `Homme`, `Mixte` |
| Devise | FCFA |
| Frais de livraison | 2 500 FCFA |
| Seuil de livraison offerte | Sous-total strictement supérieur à 50 000 FCFA |
| Statut initial d’une commande | `en attente` |
| Statuts sélectionnables par l’administration | en attente, confirmée, expédiée, livrée, annulée |
| Quantité par ligne acceptée par la fonction SQL | 1 à 100 par entrée; stock vérifié côté base |
| Limite de lignes d’articles envoyées à la fonction | 50 entrées maximum |
| Confirmation du compte | E-mail requis selon configuration Supabase actuelle |

### 5.1 Décisions commerciales à confirmer

- Le seuil de livraison gratuite doit-il être **strictement supérieur** à 50 000 FCFA ou supérieur/égal?
- La livraison est-elle un tarif unique pour tout le Sénégal? Qu’en est-il des zones éloignées, du retrait ou de l’international?
- Une commande est-elle une simple demande, une réservation de stock, une commande ferme ou un paiement immédiat?
- Quand le stock doit-il être décrémenté : à la demande, à la confirmation ou au paiement?
- Si une commande est annulée, le stock doit-il être automatiquement remis en vente?
- Comment traiter les commandes partiellement livrées, les retours, les échanges et les remboursements?

## 6. Architecture et données

### 6.1 Architecture technique observée

- Application monopage React avec TypeScript et Vite.
- Navigation côté client avec React Router.
- Styles dans `src/index.css`, combinant Tailwind et classes SENEORA dédiées.
- Supabase JS est initialisé dans `src/supabase.ts` avec l’URL et une clé publique (`publishable` ou ancienne clé `anon`) fournies par les variables `VITE_SUPABASE_URL` et `VITE_SUPABASE_KEY`.
- Aucune clé secrète/service-role ne doit être exposée dans le navigateur.
- Données métier stockées dans PostgreSQL Supabase; la logique critique de création de commande est une fonction SQL RPC.

### 6.2 Tables et relations principales

| Table | Rôle |
|---|---|
| `produits` | Catalogue, catégorie, prix, image, description, stock et date de création. |
| `utilisateurs` | Profil lié à `auth.users`, nom, e-mail et rôle `user` ou `admin`. |
| `commandes` | Utilisateur propriétaire, instantané des articles, total, frais, statut et date. |
| `messages` | Coordonnées fournies, sujet, message, date et indicateur de lecture. |
| `auth.users` | Identité et authentification gérées par Supabase Auth. |

### 6.3 Sécurité base de données observée

- RLS activé sur les quatre tables publiques métier.
- Lecture publique des produits; écriture des produits réservée à l’administrateur.
- Lecture du profil limitée à son propriétaire ou à l’administrateur.
- Lecture des commandes limitée au propriétaire et à l’administrateur; écriture métier via la fonction SQL de commande.
- Insertion publique des messages, lecture/modification réservées à l’administrateur.
- Fonction `seneora_is_admin()` utilisée pour les politiques d’administration.
- Les commandes recalculent prix et stock dans la base au lieu de faire confiance au navigateur.

### 6.4 Points techniques à noter

- Les photos sont des fichiers statiques présents dans `public/images_Parf`; l’espace Supabase Storage n’est pas utilisé.
- Le panier est local au navigateur et n’est pas synchronisé entre appareils.
- Aucune table séparée d’historique d’état, de paiements, de livraisons ou de notifications n’est présente.
- Le projet expose les commandes `npm run dev`, `npm run build`, `npm run lint` et `npm run preview`; aucun cadre de test automatisé n’est déclaré dans `package.json`.

## 7. Fonctionnalités à ajouter et priorités

Les priorités sont proposées selon leur impact sur une boutique réellement exploitable. Elles ne signifient pas que le code est déjà livré.

### P0 — Indispensable avant une ouverture publique

1. **Déploiement et liens Auth publics**
   - Déployer le site sur un domaine public HTTPS.
   - Configurer l’URL du site et les redirect URLs dans Supabase pour confirmation et réinitialisation.
   - Vérifier les liens depuis ordinateur et téléphone; ne pas utiliser `localhost` en production.

2. **Finaliser et valider l’envoi SMTP**
   - Utiliser des identifiants SMTP Brevo, une clé SMTP (et non une clé API), un login SMTP valable et une adresse d’expédition vérifiée.
   - Envoyer et recevoir des essais de confirmation et de réinitialisation.
   - Contrôler les journaux d’authentification Supabase et les journaux transactionnels Brevo.

3. **Recette de sécurité RLS et des comptes**
   - Vérifier qu’un utilisateur standard ne peut pas consulter ou modifier les commandes d’un autre.
   - Vérifier que seul l’admin gère les commandes/messages et que le rôle ne peut pas être changé depuis le navigateur.
   - Réserver les opérations de promotion admin au SQL Editor ou à un futur outil sécurisé.

4. **Information commerciale et légale minimale**
   - Publier les coordonnées de la boutique, zones et délais de livraison, modalités de paiement, retours/échanges, conditions générales, politique de confidentialité et mentions légales correspondant à l’activité réelle.

### P1 — Nécessaire pour gérer les opérations quotidiennes

1. **Gestion du catalogue dans Admin**
   - Créer, modifier, archiver et supprimer un produit.
   - Modifier prix, description, catégorie et stock.
   - Prévisualiser l’image, empêcher prix négatif et stock négatif, confirmer une suppression.
   - Gérer les états « actif », « brouillon » et « épuisé » si nécessaire.

2. **Données de commande complètes**
   - Recueillir le nom de livraison, téléphone, adresse, commune/zone et instructions utiles.
   - Afficher ces données dans Admin avec une vue détaillée et un identifiant de commande partageable.
   - Définir les durées de conservation et les accès à ces données personnelles.

3. **Cycle de commande et stock**
   - Définir les transitions autorisées et conserver un historique des changements.
   - Décider précisément du moment de réservation/décrémentation du stock et du traitement d’une annulation.
   - Ajouter une gestion explicite des commandes annulées, du stock insuffisant et des tentatives répétées.

4. **Notifications opérationnelles**
   - Envoyer un accusé de réception au client après commande.
   - Notifier l’équipe d’une nouvelle commande ou d’un nouveau message.
   - Fournir un état d’envoi, journal et action de renvoi.

5. **Paiement adapté au modèle commercial**
   - Si les paiements à distance sont voulus, intégrer un prestataire disponible au Sénégal et les moyens effectivement acceptés par la boutique.
   - Confirmer une commande uniquement après un retour de paiement vérifié côté serveur/webhook.
   - Ne pas stocker les numéros de carte dans l’application.

6. **Améliorer l’erreur et les outils de support**
   - Ajouter une page d’erreur 404 et des écrans clairs en cas de connexion, catalogue ou commande indisponibles.
   - Enregistrer des journaux techniques sans mots de passe, clés, jetons ou contenu excessif de messages.

### P2 — Améliorations importantes après lancement

- Espace client avec liste des commandes, détail, statut et réachat.
- Recherche/filtrage Admin par période, statut, référence, client et catégorie.
- Export CSV des commandes et des messages pour la comptabilité et le traitement opérationnel.
- Pages détail produit avec conseils, notes olfactives, contenance, disponibilité et recommandations éditoriales.
- Gestion centralisée des médias via Supabase Storage ou un service CDN, compression et variantes d’images.
- Favoris ou liste d’envies; panier synchronisé au compte après connexion.
- SEO par page, Open Graph, sitemap, robots, données structurées produit et canonical URLs.
- Mesures d’usage respectueuses de la vie privée, uniquement si elles servent à une décision concrète.
- Protection antispam du formulaire de contact (limitation de débit, honeypot ou CAPTCHA adapté).
- Vérification d’accessibilité clavier, contraste, focus, lecteurs d’écran et tailles tactiles.

### P3 — Options à envisager selon le développement commercial

- Programme fidélité ou parrainage.
- Codes promotionnels, cadeaux, coffrets et cartes cadeaux.
- Avis vérifiés après achat.
- Recommandations personnalisées basées sur les préférences explicitement déclarées.
- Multi-langue ou extension vers d’autres pays/devises.
- Synchronisation avec transporteur, facturation/comptabilité ou outil de gestion de stock.

## 8. Fonctionnalités non nécessaires à court terme

Pour le lancement d’une seule boutique et d’un catalogue de taille modérée, les éléments suivants ne sont pas prioritaires, sauf besoin métier confirmé :

- Application mobile native iOS/Android alors que le site responsive peut être utilisé sur téléphone.
- Architecture microservices, GraphQL ou migration vers un backend complexe : Supabase couvre les besoins actuels si les règles RLS et RPC sont vérifiées.
- Place de marché multi-vendeurs.
- Gestion multi-entrepôts et prévisions avancées de demande sans volume opérationnel qui le justifie.
- Chatbot IA avant d’avoir des réponses fiables sur livraison, paiement, retours et catalogue.
- Abonnement automatique de parfums avant validation de la demande et de la logistique.
- Programme de fidélité avant d’avoir des commandes répétées mesurables.
- Animations ou éléments graphiques lourds qui ralentissent les pages mobiles.

## 9. Exigences de qualité

### 9.1 Expérience et compatibilité

- Interface en français, utilisable sur mobile, tablette et ordinateur.
- Parcours principal visible sans ambiguïté : découvrir → choisir → panier → connexion si nécessaire → commande.
- Boutons et champs utilisables au clavier, libellés accessibles, erreurs annoncées, focus visible.
- Images adaptées au mobile, texte lisible, contrastes suffisants et états d’attente explicites.
- Éviter de présenter une commande comme payée ou confirmée lorsque le paiement n’a pas été effectué.

### 9.2 Performance et disponibilité

- Charger paresseusement les images non visibles immédiatement et optimiser poids/format.
- Limiter les données lues pour le tableau de bord à ce qui est utile; paginer quand le volume augmente.
- Afficher des états de chargement, erreur, réessai et résultat vide sur chaque lecture réseau.
- Prévoir sauvegardes de base, test de restauration et procédure de mise à jour du schéma.

### 9.3 Maintenabilité

- Garder les règles commerciales critiques dans les fonctions de base plutôt que dans le seul navigateur.
- Documenter les variables d’environnement, URLs de redirection, scripts SQL et étapes de déploiement.
- Séparer les environnements développement et production Supabase.
- Prévoir des tests manuels documentés, puis des tests automatisés pour authentification, RLS, commande et calcul de stock quand la portée le justifie.

## 10. Sécurité, données personnelles et conformité

- Ne jamais inclure `service_role`, `sb_secret_*`, SMTP secrets ou jetons d’accès dans une variable frontend `VITE_*`, un dépôt public ou une capture d’écran.
- Garder RLS activé; contrôler séparément privilèges SQL et politiques RLS.
- Imposer MFA à l’administration si disponible et utiliser des mots de passe uniques.
- Limiter les données personnelles collectées aux données nécessaires à la livraison et au support.
- Définir un délai de conservation et une procédure de suppression/export de compte/données selon les obligations applicables.
- Ajouter des protections anti-abus sur le formulaire public et surveiller les tentatives de connexion.
- Vérifier la configuration du domaine expéditeur (authentification du domaine, SPF/DKIM/DMARC selon le fournisseur) pour la délivrabilité.
- Utiliser HTTPS en production et ne pas transmettre de données personnelles dans les URL ou les journaux.

## 11. Risques et décisions à prendre

| Sujet | Risque ou question | Décision attendue |
|---|---|---|
| E-mails Auth | Les liens ne partent pas si SMTP, clé SMTP, login, expéditeur ou service transactionnel n’est pas actif. | Valider un envoi de confirmation et de réinitialisation depuis le domaine public. |
| Redirection téléphone | Un lien vers `localhost` ne fonctionne que sur l’appareil qui héberge le serveur local. | Déployer et inscrire les URL publiques dans Supabase. |
| Commande sans paiement | L’écran dit « commande », mais le fonctionnement est une demande transmise pour confirmation. | Choisir entre demande, réservation ferme et achat payé, puis aligner les libellés. |
| Mesure du revenu | Le tableau de bord additionne toutes les commandes, y compris non payées/annulées. | Afficher « total des commandes enregistrées » ou calculer le chiffre encaissé après paiement. |
| Stock annulé | Le stock est décrémenté à la création; aucune remise en stock automatique à l’annulation n’est codée. | Définir le processus d’annulation et de correction de stock. |
| Frais de livraison | Un tarif uniforme est appliqué sans adresse/zone. | Valider le prix, le seuil et les exceptions géographiques. |
| Images | Les références sont des fichiers du dépôt et les noms d’images actuels sont peu explicites. | Établir une convention de nommage et une procédure de remplacement/optimisation. |
| Accès admin | Rôle attribué manuellement en SQL; perte du compte administrateur peut compliquer la reprise. | Documenter un compte de secours et protéger la procédure de promotion. |

## 12. Feuille de route recommandée

### Étape 1 — Stabiliser et valider le lancement

- Déployer le site sur une URL publique HTTPS.
- Finaliser SMTP, expéditeur et redirections; vérifier confirmation/renvoi/récupération sur ordinateur et téléphone.
- Valider les règles RLS avec un compte anonyme, un client et un admin.
- Valider catégories, prix, livraison, statut de commande, stock et texte de confirmation.
- Ajouter les pages légales et une page 404.

### Étape 2 — Rendre la boutique administrable

- Créer la gestion CRUD des produits et des stocks.
- Ajouter recherche, filtres, détail et export aux commandes/messages Admin.
- Définir le modèle livraison et collecter les coordonnées nécessaires à la remise du colis.
- Mettre en place notifications client/équipe et états de commande précis.
- Corriger l’annulation et la remise en stock selon les règles choisies.

### Étape 3 — Ajouter le paiement et le suivi client si requis

- Sélectionner le prestataire de paiement adapté au pays et au modèle d’encaissement.
- Implémenter une confirmation serveur via webhook et une réconciliation des paiements.
- Ajouter l’espace client de suivi et l’historique.
- Réaliser une recette de sécurité, accessibilité, performance, sauvegarde et restauration.

### Étape 4 — Optimiser la croissance

- Améliorer SEO, images et performances.
- Mesurer les parcours importants avec une solution respectueuse de la vie privée.
- Ajouter promotions, fidélité, avis ou recommandations seulement si les données commerciales le justifient.

## 13. Critères de recette

### Parcours client

- Le catalogue s’affiche depuis le projet Supabase prévu et les catégories/recherches/tri donnent les résultats attendus.
- Le panier conserve ses articles après actualisation sur le même navigateur.
- Un client non connecté est redirigé vers la connexion avant l’enregistrement d’une commande.
- Le serveur refuse une commande avec produit inexistant ou stock insuffisant et ne se fie pas au prix transmis par le navigateur.
- Le message de contact est stocké une fois et apparaît comme non lu dans Admin.
- Les e-mails de confirmation et de réinitialisation arrivent, leurs liens mènent au domaine public et restent utilisables sur téléphone.

### Administration et sécurité

- Un utilisateur non admin ne peut pas ouvrir les données d’administration ni modifier commandes/messages.
- Un admin peut consulter commandes/messages, changer les statuts et marquer les messages comme lus.
- Les nombres affichés dans le dashboard ont une définition métier exacte et ne présentent pas des montants impayés comme des revenus encaissés.
- Les erreurs réseau, RLS, SMTP et stock sont présentées sans fuite de secret ni confusion sur l’état de la commande.

### Exploitation

- Le projet Supabase de production et le domaine public sont documentés.
- Les clés secrètes ne sont pas incluses dans le bundle frontend.
- Une sauvegarde peut être restaurée sur un environnement de test.
- Les règles de livraison, paiement, retours, données personnelles et support sont accessibles aux clients.

## Conclusion

SENEORA dispose déjà d’une base fonctionnelle de boutique : pages de présentation et de catalogue, panier, demandes de commande sécurisées par la base, comptes, contact et administration de commandes/messages. Le projet doit être considéré comme une **version initiale de prise de commande**, pas encore comme une plateforme de vente intégralement automatisée. Les prochaines priorités sont la validation SMTP et des redirections publiques, la recette des permissions, la gestion quotidienne du catalogue, les informations de livraison, puis le paiement en ligne uniquement si le modèle commercial le demande.
