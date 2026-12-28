# Cahier des charges — SENEORA

## Boutique en ligne de parfums

**Version :** 2.7
**Date :** 18 décembre 2026
**Statut :** état du projet et feuille de route
**Périmètre :** application présente dans le dépôt, schéma SQL, migrations et fonctions Supabase.

> Ce document sépare les fonctions repérées dans le code des propositions à réaliser. Une fonction intégrée n’est pas nécessairement validée en production : NabooPay nécessite l’activation du compte marchand, la configuration du webhook et une recette complète avant les encaissements.

## Sommaire

1. Résumé du projet
2. Utilisateurs et rôles
3. Fonctionnalités présentes dans le dépôt
4. Architecture et données
5. Règles métier à confirmer
6. Améliorations et ajouts recommandés
7. Éléments non prioritaires à court terme
8. Sécurité, confidentialité et continuité
9. Feuille de route étape par étape
10. Critères de validation proposés
11. Installation, configuration et exploitation
12. Conclusion

## 1. Résumé du projet

SENEORA est une boutique web de parfums en français, avec prix en FCFA. Le parcours actuel va de la découverte du catalogue à la création d’une commande, avec paiement en ligne NabooPay (Wave ou Orange Money) ou règlement en espèces/mobile money à la réception, puis suivi de la livraison par le client connecté. L’équipe gère les commandes, les livraisons et les messages depuis un écran d’administration.

Le frontend est une application React/TypeScript. Supabase fournit l’authentification, PostgreSQL, les règles d’accès aux données et les fonctions Edge. NabooPay prend en charge le paiement en ligne; un webhook signé confirme les paiements côté serveur. Les paiements à la livraison sont rapprochés manuellement par SENEORA. Brevo envoie les notifications e-mail de livraison.

### Objectifs

- Présenter les produits et faciliter leur découverte sur ordinateur et mobile.
- Permettre au client de constituer un panier, de payer et de suivre sa commande.
- Donner à l’équipe un espace pour traiter les commandes et renseigner la livraison.
- Protéger les informations de compte, commandes et messages par authentification et RLS.
- Préparer une mise en production documentée, maintenable et contrôlable.

## 2. Utilisateurs et rôles

| Acteur | Fonctions |
|---|---|
| Visiteur | Consulter l’accueil et le catalogue, rechercher/filtrer les produits, remplir le panier et contacter SENEORA. |
| Client connecté | Gérer son authentification, créer une commande, payer en ligne via NabooPay ou choisir un règlement en espèces/mobile money à la réception, et consulter le statut, le suivi et les renseignements de livraison de ses propres commandes. |
| Administrateur | Consulter le tableau de bord, traiter les commandes, confirmer les règlements à la réception, mettre à jour les informations et statuts de livraison, consulter les messages et les marquer comme lus. |
| Propriétaire / équipe technique | Administrer Supabase, les secrets, les rôles, les produits, le domaine, les fonctions Edge et les déploiements. |

Le rôle utilisateur par défaut est `user`; l’accès admin est réservé au rôle `admin`. La création ou promotion des administrateurs est une opération technique, pas un parcours public.

## 3. Fonctionnalités présentes dans le dépôt

### 3.1 Pages et navigation

| URL | Description actuelle |
|---|---|
| `/` | Accueil de marque, appels à l’action, catégories et produits mis en avant. |
| `/products` | Catalogue, recherche, filtre de catégorie, tri et ajout au panier. |
| `/products/:id` | Fiche produit avec image, description, catégorie, prix, disponibilité et ajout au panier. |
| `/panier` | Articles, quantités, sous-total, frais de livraison et démarrage du parcours commande/paiement. |
| `/informations/livraison` | Frais, délais indicatifs, suivi client et contacts. |
| `/informations/retours` | Procédure de demande de retour et informations de remboursement. |
| `/informations/conditions` | Résumé des règles de commande, paiement et service après-vente. |
| `/informations/confidentialite` | Données utilisées, finalités, prestataires et moyens de contact. |
| `/contact` | Formulaire de contact enregistré dans Supabase; peut préremplir la référence d’une commande. |
| `/login` | Inscription/connexion e-mail et mot de passe, confirmation et renvoi de confirmation selon configuration Auth. |
| `/reset-password` | Demande de récupération et enregistrement d’un nouveau mot de passe via Supabase Auth. |
| `/mes-commandes` | Espace client authentifié, commandes personnelles, statuts de paiement/livraison, historique d’avancement et détails de livraison; annulation possible avant prise en charge par le livreur avec e-mails au client et à SENEORA. Un paiement en ligne confirmé nécessite un remboursement chez le prestataire avant sa mise à jour dans SENEORA. |
| `/paiement/retour` | Retour navigateur après l’étape NabooPay. Le statut final est validé par webhook serveur. |
| `/admin` | Tableau de bord et gestion opérationnelle des commandes, livraisons et messages. |

Une page 404 explicite n’est pas identifiée dans le routage actuel. Les fiches produit sont présentes sur `/products/:id`.

### 3.2 Accueil et catalogue

- Mise en avant de la marque, des univers/catégories et des produits sélectionnés.
- Chargement du catalogue depuis Supabase, avec états de chargement, erreur/réessai et absence de résultats.
- Recherche textuelle sur les informations de produit et catégories Femme, Homme, Mixte (plus « Tous »).
- Le filtre de catégorie peut être conservé dans l’URL; le client peut trier les produits par prix.
- Chaque produit possède une fiche avec les informations réellement présentes en base : image, nom, catégorie, description, prix et disponibilité. Aucune note olfactive ou contenance n’est inventée si ces données ne sont pas renseignées.
- Les cartes et les produits mis en avant ouvrent leur fiche. L’ajout au panier est désactivé si le produit est indiqué en rupture.
- Les produits sont alimentés par la base et/ou le script de données initiales. Une interface complète de gestion de catalogue n’est pas prévue dans le dashboard actuel.

### 3.3 Panier, commande et règles de prix

- Le panier est conservé dans le stockage local du navigateur sous la clé SENEORA.
- Le client peut modifier les quantités, supprimer des articles et voir le résumé.
- Le panier présente les étapes panier → livraison → paiement, précise que les coordonnées saisies sont celles du destinataire et permet de choisir NabooPay (Wave ou Orange Money), les espèces à la réception ou le mobile money à la réception.
- Le nom du profil connecté est proposé par défaut comme destinataire; il reste modifiable.
- Les champs obligatoires de livraison sont contrôlés avant de préparer le paiement. Le formulaire indique téléphone, région, commune/ville et adresse détaillée; les instructions au livreur restent facultatives.
- Les frais affichés sont fixes : 2 000 FCFA dans toute la région de Dakar (Dakar, Pikine, Guédiawaye et Rufisque) et 3 000 FCFA hors de la région de Dakar; aucun seuil de livraison gratuite ne s’applique.
- Une estimation est affichée avant paiement : Dakar généralement sous 24 h; hors Dakar environ 3 à 7 jours après confirmation. Cette fourchette reste indicative et l’estimation exacte est confirmée par SENEORA.
- Le récapitulatif reprend les produits, quantités, sous-total, frais et total. Les erreurs des champs de livraison s’affichent près du champ à corriger.
- Le panier comporte un accès direct à l’assistance WhatsApp.
- Les frais sont recalculés par la base selon la région de destination; le navigateur n’est pas la source de vérité.
- Une session client est nécessaire pour finaliser le parcours.
- La base revalide les produits, prix et stocks côté serveur; le navigateur n’est pas la source de vérité des montants.
- La création de commande est effectuée par une fonction SQL transactionnelle. Le traitement du stock et de la commande est centralisé dans la base.
- Le paiement NabooPay reste en attente jusqu’à confirmation d’un webhook dont la signature HMAC, l’identifiant de transaction, le montant et la devise sont vérifiés. Une commande payée à la réception porte un statut distinct « à payer à la livraison »; elle n’est pas présentée comme encaissée. L’administration confirme le règlement après la livraison et la vérification auprès du livreur.

### 3.4 Paiement NabooPay

- La fonction Edge `naboopay-create-checkout` prépare le paiement pour une commande authentifiée et retourne un parcours hébergé par NabooPay.
- Le checkout propose Wave et Orange Money. Les frais sont configurés à la charge de SENEORA (`fees_customer_side: false`); valider ce choix et le tarif effectif avec NabooPay.
- Le retour navigateur arrive sur `/paiement/retour`; il informe l’expérience client mais ne prouve pas à lui seul le règlement.
- Si NabooPay n’a pas encore confirmé, la page indique que la commande peut être en attente et invite le client à consulter ses commandes avant de relancer un paiement.
- Après confirmation, le bouton principal ouvre le suivi de commande. Un lien de contact commande et WhatsApp est proposé en cas de difficulté.
- La fonction `naboopay-webhook` reçoit le webhook public, vérifie `X-Signature` sur le corps brut et vérifie le montant et la devise avant de mettre à jour le paiement/la commande.
- Les états et opérations de paiement sont stockés dans les tables prévues par les migrations SQL.
- Les secrets requis incluent `NABOOPAY_API_KEY`, `NABOOPAY_WEBHOOK_SECRET` et `SITE_URL`.

**Limite de lancement :** l’intégration du code ne signifie pas que le compte est activé pour les encaissements réels. Le compte marchand, le webhook, les URLs de redirection, les montants, le rapprochement financier, les annulations et remboursements doivent être validés avec NabooPay avant les paiements en production. Pour les règlements à la livraison, le livreur remet le paiement (espèces ou mobile money) à SENEORA, qui le rapproche manuellement.

### 3.5 Paiement à la réception

- Au checkout, le client peut choisir les espèces ou le mobile money à la réception au lieu d’un paiement NabooPay immédiat.
- La commande enregistre le mode de paiement et un statut distinct « à payer à la livraison »; elle n’est pas comptabilisée comme encaissée.
- Le stock est réservé comme pour une commande en ligne. Si l’administration annule une commande non payée à la réception, le stock réservé est restitué.
- Après que la commande est marquée livrée et que le livreur a remis les fonds (ou confirmé le transfert mobile), l’administrateur confirme manuellement le paiement dans SENEORA.

#### Remboursement PayTech historique (anciennes commandes uniquement)

Cette procédure ne concerne que les anciennes commandes payées par PayTech. Pour les commandes NabooPay actuelles, demander le remboursement dans l’espace marchand NabooPay et reporter son résultat final dans SENEORA. Le bouton SENEORA ne rembourse pas le client.

1. Dans l’administration SENEORA, repérer la commande payée et noter son numéro `#ID`.
2. Retrouver la référence PayTech liée à cette commande. La valeur à envoyer est `paiements.reference`, qui correspond à `ref_command` transmis lors de la création du paiement. Ce n’est pas `commandes.id`, `paiements.id` ni `paiements.provider_reference` (jeton PayTech).
3. Dans l’espace marchand PayTech, vérifier le paiement concerné (montant, date et référence) et son statut réussi.
4. Dans Postman, préparer une requête `POST` vers `https://paytech.sn/api/payment/refund-payment`.
5. Dans **Headers**, ajouter `API_KEY` et `API_SECRET` avec la paire de clés PayTech autorisée pour ce compte.
6. Dans **Body**, choisir **x-www-form-urlencoded**, puis ajouter `ref_command` avec la valeur exacte de `paiements.reference`.
7. Envoyer une seule fois et conserver la réponse, le code HTTP, la date et la référence. Ne pas inclure les clés dans une capture ou un dépôt.
8. Si Postman affiche **Could not send request** sans code HTTP, vérifier l’agent Desktop/Postman Desktop et l’historique PayTech avant toute répétition : la requête peut avoir atteint le fournisseur malgré une réponse réseau perdue.
9. Si PayTech répond **Remboursement en cours**, la demande est en traitement, pas encore confirmée comme terminée. Ne pas la renvoyer; suivre la section **Voir Remboursements** de l’espace PayTech ou demander le statut au support PayTech.
10. Une fois le remboursement indiqué comme terminé par PayTech, retourner dans `/admin` → **Commandes** et cliquer **Marquer remboursée** sur la ligne payée. Confirmer la boîte de dialogue. La colonne Paiement doit afficher **Remboursé**; le filtre Paiement permet ensuite de retrouver ces commandes.

Exemple de configuration Postman :

| Paramètre | Valeur |
|---|---|
| Method | `POST` |
| URL | `https://paytech.sn/api/payment/refund-payment` |
| Header | `API_KEY: <clé API PayTech>` |
| Header | `API_SECRET: <clé secrète PayTech>` |
| Body type | `x-www-form-urlencoded` |
| Body field | `ref_command: <valeur de paiements.reference>` |

Exemple de réponse rencontrée : `{"success":true,"message":"Remboursement en cours"}`. Cette réponse n’atteste pas que le client a déjà reçu l’argent. Aucun SQL `DELETE` n’est nécessaire ou approprié pour rembourser une commande.

**État de l’ancienne intégration PayTech :** le bouton admin met à jour `commandes.payment_status` à `refunded` après confirmation humaine; il ne fait pas d’appel API de remboursement. La ligne de `paiements` correspondant à l’encaissement reste conservée avec son statut `completed` pour garder la trace du paiement d’origine. `paytech-ipn` traite les anciens événements `sale_complete` et `sale_canceled`, ignore les autres, et `paytech-create-checkout` n’envoie pas de `refund_notif_url`. Le statut de remboursement est donc rapproché manuellement.

**Références officielles :** [Documentation PayTech (remboursement et `refund_notif_url`)](https://doc.paytech.sn/doc_paytech.php), [présentation de la liste des transactions PayTech](https://paytech.sn/assets/Paytech_Business_presentation.pdf#page=11), [agents Postman](https://learning.postman.com/docs/getting-started/basics/about-postman-agent).

### 3.5 Suivi et livraison

- `/mes-commandes` est réservé aux clients connectés; les politiques de base doivent limiter chaque client à ses commandes.
- Le client voit la référence, le paiement, le statut de livraison, l’historique/statut disponible, l’estimation si elle a été renseignée, le transporteur, le numéro de suivi et les coordonnées du livreur saisies par l’admin.
- Depuis le contexte de commande, le client peut contacter SENEORA à propos de cette commande; la référence est préremplie.
- Le dashboard admin permet de renseigner le transporteur, le numéro de suivi, le nom et le téléphone du livreur, ainsi qu’une date estimée. Le bouton **Confirmer les informations** enregistre explicitement ces champs; si des modifications ne sont pas confirmées, le changement de statut est bloqué pour éviter qu’un e-mail parte sans le numéro du livreur actualisé.
- Une Edge Function `seneora-notifier-livraison` vérifie la session et les droits d’administration, puis envoie une notification Brevo au client lorsque le statut de livraison change. L’e-mail affiche la date estimée, le transporteur, le numéro de suivi, le nom du livreur et son téléphone lorsque ces champs ont été renseignés.
- La mise à jour de l’estimation seule n’est pas garantie d’envoyer un e-mail; cela doit être décidé et implémenté si nécessaire.
- Aucun transporteur n’est identifié comme intégré par API. La gestion observée est opérée par l’équipe SENEORA.

### 3.6 Contact et administration

- Le formulaire Contact enregistre les messages dans Supabase. Depuis une commande, il peut être prérempli avec une référence. Pour un client connecté, la fonction `seneora-notifier-message` envoie une alerte Brevo à l’adresse SENEORA configurée et permet de répondre directement au client.
- La page Contact, le panier, le pied de page et les pages d’information proposent un accès WhatsApp et un e-mail de contact.
- Les pages `/informations/livraison`, `/informations/retours`, `/informations/conditions` et `/informations/confidentialite` décrivent les informations pratiques. L’identité légale complète et l’adresse postale du vendeur restent à compléter avant le lancement public.
- L’admin comprend les vues de synthèse, commandes/livraisons et messages; l’administrateur peut traiter les statuts et marquer les messages comme lus. Après confirmation du remboursement auprès du prestataire, l’admin peut marquer un paiement payé comme remboursé; le filtre Paiement permet ensuite de retrouver ces commandes.
- Les commandes se filtrent par recherche (ID/produit), statut, état du paiement et période. Les livraisons se filtrent par recherche (commande, client, adresse, livreur ou numéro de suivi) et statut. Les messages se filtrent par recherche et état lu/non lu.
- Le rafraîchissement du dashboard et les mises à jour de messages sont pris en charge dans l’interface.
- L’interface n’est pas encore un outil complet de gestion du catalogue, des promotions ou des rôles. Le marquage administratif du remboursement est manuel; SENEORA n’appelle pas l’API de remboursement NabooPay.

### 3.7 Authentification et e-mails

- Authentification Supabase par e-mail et mot de passe, création de compte, confirmation, renvoi de confirmation et récupération de mot de passe selon les réglages Auth.
- Les messages d’erreur de connexion sont présentés dans la langue de l’interface.
- Les mails Auth (confirmation/récupération) dépendent de la configuration SMTP et des URLs Auth Supabase.
- Les notifications de livraison utilisent séparément l’API transactionnelle Brevo et `BREVO_API_KEY`; ce n’est pas la même configuration que le SMTP de Supabase Auth.

## 4. Architecture et données

### 4.1 Composants

| Couche | Rôle |
|---|---|
| React, TypeScript, Vite | Interface client et routes SPA. |
| Contextes Auth et Panier | État d’authentification et panier partagé. |
| Supabase Auth | Inscription, session, confirmation et récupération de compte. |
| PostgreSQL, Data API, RLS | Produits, profils, commandes, paiements, livraisons et messages; contrôle d’accès aux données. |
| Fonctions SQL | Application des règles sensibles et création transactionnelle de commande. |
| Edge Functions | Création du checkout, réception du webhook et notification e-mail de livraison. |
| NabooPay / Brevo | Prestataires de paiement et d’envoi transactionnel. |

### 4.2 Objets de données identifiés

Le dépôt définit les objets autour des produits, utilisateurs/profils, commandes, lignes de commande ou contenu de commande, paiements, livraisons et messages. Les noms exacts et contraintes doivent être vérifiés dans le schéma SQL avant toute évolution. Les migrations suivent les évolutions livraison/paiement, PayTech historique, NabooPay, coordonnées du livreur et estimation de livraison.

Les règles RLS sont une frontière de sécurité essentielle : le client ne doit consulter que son profil et ses commandes; l’admin doit être contrôlé par le rôle; les IPN et actions privilégiées doivent être validées dans les fonctions serveur. Ne jamais placer la clé `service_role` dans le navigateur.

### 4.3 Environnements et déploiement

- Développement local : Vite, `.env` contenant uniquement les valeurs publiques Supabase nécessaires au navigateur.
- Base et fonctions : projet Supabase, migrations SQL ordonnées, secrets Edge Functions.
- Hébergement web : Vercel, build `npm run build`, sortie `dist`, réécriture SPA configurée.
- Production : domaine HTTPS, URLs Auth autorisées, `SITE_URL` alignée sur le domaine, secrets de production distincts du test.

## 5. Règles métier à confirmer

| Règle | Valeur actuellement codée ou comportement | Confirmation attendue |
|---|---|---|
| Devise | FCFA | Valider si la boutique vise d’autres pays/devises. |
| Frais livraison | 2 000 FCFA dans toute la région de Dakar; 3 000 FCFA dans les autres régions du Sénégal | Règle confirmée par le propriétaire le 4 décembre 2026; aucun seuil de livraison gratuite. |
| Paiement client | NabooPay en ligne (Wave ou Orange Money) ou espèces/mobile money à la réception | Confirmer l’activation du compte marchand, les frais et les délais de versement; l’administration rapproche manuellement les paiements à la livraison. |
| Stock | Réservé au serveur à la commande et restitué lors d’une annulation autorisée avant prise en charge par le livreur | Définir la durée de réservation et traiter les éventuelles confirmations NabooPay tardives après annulation. |
| Annulation | Le client peut annuler dans `/mes-commandes` et l’admin dans `/admin` jusqu’à la prise en charge; une demande client crée une alerte persistante Supabase pour l’admin et envoie un e-mail au client et à SENEORA. Pour un paiement en ligne confirmé, le remboursement reste traité auprès du prestataire. | Automatiser le remboursement et conserver un historique d’audit des annulations et remboursements. |
| Paiement | NabooPay en ligne (confirmation webhook signée) ou règlement à la réception (confirmation manuelle); le remboursement est marqué manuellement après confirmation auprès du prestataire | Définir paiement échoué et délai d’expiration; documenter le rapprochement des paiements mobiles encaissés à la livraison. |
| Livraison | Statut, opérateur, suivi, coordonnées du livreur et estimation saisis en admin | Fixer les délais par zone, la méthode de calcul et la personne responsable des changements. |
| Notification | E-mail lorsque le statut de livraison change et lorsque le client annule; confirmation d’annulation envoyée au client et alerte envoyée à SENEORA | Décider si ETA, coordonnées, paiement et nouvelle commande déclenchent aussi une notification. |

## 6. Améliorations et ajouts recommandés

Les priorités ci-dessous sont des propositions. Elles ne sont pas présentées comme déjà livrées.

### P0 — Avant d’ouvrir les ventes publiques

1. **Recette NabooPay production** : confirmer l’activation du compte, l’API key et le secret webhook, l’URL webhook, les retours, signatures et montants; effectuer des scénarios payés, abandonnés, délai dépassé et notification répétée.
2. **Rapprochement paiement/commande** : vérifier l’idempotence du webhook, empêcher les doubles confirmations, journaliser une référence fournisseur et documenter la conciliation avec les versements réels.
3. **Annulations, remboursements et stock** : l’annulation client avant prise en charge et la remise en stock sont en place; l’admin peut marquer une commande remboursée après traitement auprès du prestataire. Conserver un historique d’audit et gérer les confirmations NabooPay tardives après annulation.
4. **Sécurité RLS** : tester les accès avec un visiteur, deux clients différents et un admin; vérifier qu’un client ne peut jamais lire ou changer les données d’un autre.
5. **E-mails et domaine** : confirmer/récupérer le compte depuis ordinateur et téléphone; utiliser un expéditeur sur un domaine professionnel contrôlé par SENEORA, l’authentifier avec les enregistrements DNS fournis par Brevo (DKIM/DMARC et SPF lorsque requis par la configuration), vérifier les liens, l’URL publique et l’absence de secret dans le frontend. L’expéditeur ne peut pas imposer la boîte principale du destinataire.
6. **Finalisation des informations légales** : compléter le nom légal et l’adresse postale professionnelle du vendeur, puis faire vérifier les conditions de vente, retours/remboursements et mentions de confidentialité. Les pages d’information sont en place, mais ces éléments doivent être confirmés avant les ventes publiques.
7. **Sauvegarde** : activer et documenter les sauvegardes de base, accès propriétaire de secours et procédure de restauration.

### P1 — Faciliter l’exploitation quotidienne

- CRUD produits dans l’admin : créer/modifier/désactiver, prix, images, catégorie, stock et disponibilité, avec validations.
- Fiche produit détaillée : contenance, notes olfactives, marque, conseils, disponibilité, photos et variantes.
- Recherche, filtres, pagination et vue détaillée dans Admin; filtres par statut/date/référence/client.
- Accusé de réception de commande et notification interne de nouvelle commande/message; journal d’envoi avec résultat et renvoi contrôlé.
- Historique d’audit des changements de statut, d’estimation, d’informations de livreur et de paiement, avec acteur et horodatage.
- Automatiser le rapprochement des remboursements avec `refund_notif_url` et un traitement vérifié/idempotent de `refund_complete`; conserver le statut du paiement initial et ajouter une trace distincte du remboursement.
- Clarifier le sens des métriques Admin : distinguer montant commandé, payé, échoué et remboursé; ne pas présenter des montants non encaissés comme revenu.
- Ajouter page 404, états d’erreur cohérents, confirmation avant actions irréversibles et messages de réessai utiles.
- Formaliser les transitions de livraison et de paiement pour empêcher des changements incohérents.

### P2 — Améliorer l’expérience et la visibilité

- SEO par page, titre/description, Open Graph, sitemap, robots et données structurées produit.
- Optimisation d’images (poids, formats, tailles adaptées), chargement différé et stockage média centralisé.
- Accessibilité : navigation clavier, focus, labels, contraste, lecteurs d’écran et tests sur mobile.
- Panier récupérable après connexion ou sur un autre appareil, si besoin métier confirmé.
- Favoris/liste d’envies, codes promotionnels et recommandations éditoriales après priorisation commerciale.
- Protection anti-spam/contact et limitation de débit des actions sensibles.
- Mesures d’usage respectueuses de la vie privée si elles servent à piloter le catalogue ou le parcours d’achat.

### P3 — À envisager avec la croissance

- Intégration API d’un transporteur ou agrégateur, impression d’étiquettes et suivi automatique.
- Programme de fidélité, avis vérifiés, parrainage et offres saisonnières.
- Multi-langue/devise, ventes multi-pays, multi-entrepôts ou synchronisation comptable selon volume.
- Tests automatisés du parcours Auth, RLS, commande, stock, IPN et affichage mobile; procédure de recette à chaque version.

## 7. Éléments non prioritaires à court terme

- Application native iOS/Android avant d’avoir validé l’usage mobile du site responsive.
- Microservices, GraphQL ou remplacement de Supabase sans contrainte mesurée qui le justifie.
- Place de marché multi-vendeurs ou multi-entrepôts pour une seule boutique.
- Chatbot IA avant que les politiques et réponses de livraison/retour soient stables.
- Abonnement automatique ou fidélité complexe avant d’avoir des commandes récurrentes mesurées.
- Animations lourdes qui ralentissent l’accès au catalogue ou au panier.

## 8. Sécurité, confidentialité et continuité

- Activer RLS et contrôler les privilèges SQL ainsi que les politiques; masquer l’interface admin ne remplace pas ces contrôles.
- Ne jamais exposer clé `service_role`, clés NabooPay/PayTech/Brevo, SMTP ou jetons dans le code public, `.env` commité ou bundle navigateur.
- Séparer les projets/environnements de développement et de production lorsque possible; séparer aussi leurs clés prestataires.
- Réserver le rôle admin à un petit nombre de comptes; utiliser des mots de passe uniques et MFA si disponible.
- Ne collecter pour la livraison que les données nécessaires. Définir durée de conservation, correction/suppression et procédure de support conformément aux obligations applicables.
- Éviter les données personnelles dans les URLs/logs; masquer les secrets et limiter l’accès aux journaux.
- Surveiller les fonctions Edge, erreurs Auth, IPN et envois e-mail; prévoir une procédure de reprise.

## 9. Feuille de route étape par étape

### Étape 1 — Recette fonctionnelle et sécurité immédiate

Après la correction de l’envoi des messages, vérifier en production que deux messages de test rapprochés sont enregistrés et que les notifications attendues arrivent. Parcourir ensuite les principaux parcours (inscription, connexion, commande, suivi, contact et administration) sur ordinateur et téléphone. Tester les permissions RLS avec un visiteur, deux comptes clients distincts et un admin; activer les sauvegardes et vérifier qu’une procédure de restauration est documentée.

### Étape 2 — Confirmer les règles commerciales et les informations légales

Les tarifs et modes de paiement sont codés : 2 000 FCFA dans la région de Dakar, 3 000 FCFA ailleurs au Sénégal, sans livraison gratuite; NabooPay en ligne ou espèces/mobile money à la réception. Confirmer les frais NabooPay, la réservation et la remise en stock, les délais annoncés, puis compléter le nom légal et l’adresse du vendeur et faire vérifier les conditions de vente, retours/remboursements et confidentialité avant l’ouverture publique.

### Étape 3 — Valider les paiements réels

Garder le paiement en ligne indisponible tant que le compte marchand NabooPay et son webhook ne sont pas activés. Avant d’ouvrir le checkout, vérifier les URLs de retour, la signature HMAC, les montants, Wave et Orange Money, les notifications répétées et le rapprochement des versements. Tester séparément le choix espèces/mobile money à la réception, l’annulation avant livraison et la confirmation manuelle du règlement. Documenter les remboursements et leur traitement.

### Étape 4 — Faciliter l’exploitation quotidienne

Ajouter la gestion des produits et du stock dans l’administration, avec validations. Prioriser aussi l’historique d’audit, les transitions contrôlées, des indicateurs financiers exacts, les notifications utiles et les outils de recherche.

### Étape 5 — Améliorer acquisition et expérience

Enrichir les fiches produits (contenance, marque, notes olfactives, disponibilité et photos), puis optimiser les images, le SEO, l’accessibilité, l’affichage mobile et la performance. Décider ensuite des favoris, promotions, avis ou programme fidélité selon les retours et les ventes. Ne pas prioriser pour l’instant une application mobile native ou des fonctionnalités marketing complexes.

## 10. Critères de validation proposés

### Client et paiement

- Un utilisateur peut s’inscrire, confirmer son adresse, se connecter et réinitialiser son mot de passe depuis un appareil mobile.
- Le catalogue, filtres et tri fonctionnent; le panier résiste à une actualisation du même navigateur.
- Le serveur refuse les prix falsifiés, produits absents et stocks insuffisants.
- Un paiement en attente, refusé ou annulé n’est jamais montré comme payé; seule la notification fournisseur vérifiée confirme l’encaissement.
- Un client connecté ne voit que ses propres commandes et informations de livraison.
- L’estimation absente est présentée clairement, sans date fictive; la référence de commande est préremplie au contact depuis son suivi.

### Administration et notifications

- Un non-admin ne peut pas lire ni modifier les données admin en appelant directement l’API.
- L’admin peut traiter commande/livraison et consulter les messages; le changement de statut envoie un e-mail au bon client.
- Si Brevo échoue, l’échec est visible dans les journaux et n’annule pas silencieusement la mise à jour du statut.
- Les métriques séparent montants payés et impayés.

### Production et sécurité

- Aucun secret serveur n’est présent dans les fichiers publics ou les variables `VITE_*`.
- Les URLs Auth, paiement et notification utilisent le domaine HTTPS de production.
- Les migrations sont appliquées dans l’ordre et peuvent être retracées; une sauvegarde peut être restaurée.
- Les politiques de livraison, retours, paiement, confidentialité et contact sont accessibles au client.

## 11. Installation, configuration et exploitation

### 11.1 Ouvrir le projet en local

Prérequis : Node.js et npm. À la racine du dépôt :

```bash
npm install
npm run dev
```

Le navigateur utilise un fichier `.env` local avec les deux paramètres publics Supabase :

```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_KEY=<publishable-ou-anon-key>
```

Cette clé navigateur est publique et doit être protégée par RLS. Ne jamais mettre `service_role`, une clé `sb_secret_*`, une clé NabooPay ou PayTech, une clé Brevo ou un secret SMTP dans une variable `VITE_*`; ne pas commiter `.env`.

Commandes du projet : `npm run dev` démarre Vite, `npm run build` lance TypeScript puis le build Vite, `npm run lint` lance ESLint et `npm run preview` sert le build localement.

### 11.2 Préparer ou mettre à jour Supabase

Pour un projet Supabase neuf, appliquer dans **SQL Editor** dans cet ordre :

1. `supabase/setup-seneora.sql` — schéma de base et politiques initiales.
2. `supabase/migrations/202611260001_livraison_paiements.sql`.
3. `supabase/migrations/202611280001_paytech.sql`.
4. `supabase/migrations/202611300001_coordonnees_livreur.sql`.
5. `supabase/migrations/202611300002_estimation_livraison.sql`.
6. `supabase/migrations/202612020001_contact_email_rate_limit.sql`.
7. `supabase/migrations/202612040001_modes_paiement_livraison.sql` — nouveaux modes de paiement, statuts et tarifs par région.
8. `supabase/migrations/202612040002_annulation_client.sql`.
9. `supabase/migrations/202612040003_annulation_admin.sql`.
10. `supabase/migrations/202612040004_alertes_annulation_persistantes.sql`.
11. `supabase/migrations/202612040005_telephone_contact.sql`.
12. `supabase/migrations/202612180001_naboopay.sql`.
13. Facultatif : `supabase/seed-produits.sql` pour les données de démonstration.

Sur une base existante, vérifier quelles migrations sont déjà appliquées et n’exécuter que celles qui manquent. Ne pas relancer aveuglément le schéma initial ou une migration; faire une sauvegarde avant les changements de production. Une base existante peut avoir des tables référencées par des clés étrangères : ne pas supprimer un utilisateur ou une commande avant d’avoir compris ces relations.

Dans **Authentication → URL Configuration**, définir l’URL du site et les URL de redirection autorisées (production HTTPS et URL locale de développement si nécessaire). Vérifier les modèles de confirmation et de récupération de mot de passe. Le SMTP défini dans Supabase Auth est distinct de la clé API Brevo utilisée par les notifications de livraison.

Créer le premier utilisateur admin par l’application, puis attribuer le rôle `admin` depuis l’environnement propriétaire Supabase si le profil le permet :

```sql
update public.utilisateurs
set role = 'admin'
where email = 'votre-email@example.com';
```

Remplacer l’adresse par celle du compte de confiance. Ne pas ouvrir ce rôle à tous les utilisateurs.

### 11.3 Secrets des fonctions Supabase

Configurer les secrets dans **Supabase → Edge Functions → Secrets** (ou avec la CLI). Les valeurs ne doivent pas apparaître dans Git, le frontend ou les captures partagées.

| Secret | Rôle |
|---|---|
| `NABOOPAY_API_KEY` | Clé NabooPay avec la portée checkout requise. |
| `NABOOPAY_WEBHOOK_SECRET` | Secret pour valider la signature HMAC `X-Signature` du corps brut des webhooks. |
| `PAYTECH_API_KEY`, `PAYTECH_API_SECRET` | Secrets historiques à conserver uniquement si des commandes PayTech en attente doivent encore recevoir leur IPN. |
| `SITE_URL` | URL HTTPS publique utilisée pour les redirections du paiement. |
| `BREVO_API_KEY` | Clé API Brevo autorisée à envoyer des e-mails transactionnels. |
| `SENEORA_FROM_EMAIL` | Adresse expéditeur vérifiée dans Brevo. |
| `SENEORA_FROM_NAME` | Nom visible de l’expéditeur; valeur par défaut `SENEORA`. |
| `SENEORA_CONTACT_EMAIL` | Destinataire des alertes de nouveaux messages et des notifications d’annulation; facultatif. Sans cette variable, le message est enregistré mais les e-mails internes ne sont pas envoyés. |

Les e-mails d’inscription/confirmation/mot de passe utilisent le SMTP de Supabase Auth. Les e-mails de changement d’état de livraison utilisent la fonction Edge et l’API Brevo; une clé SMTP Brevo n’est pas interchangeable avec `BREVO_API_KEY`. Pour limiter les spams, `SENEORA_FROM_EMAIL` doit utiliser le domaine que SENEORA contrôle et qui est authentifié dans Brevo. Copier les enregistrements DKIM/DMARC demandés dans le DNS chez le fournisseur du domaine; ne pas créer un deuxième enregistrement SPF si le domaine en possède déjà un. Brevo indique que l’authentification améliore les chances d’arrivée en boîte de réception, sans la garantir.

### 11.4 Déployer les fonctions et le site

Associer la CLI au projet Supabase et déployer les fonctions :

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

La fonction de création de paiement requiert la session du client. Dans NabooPay, enregistrer l’URL `https://<project-ref>.supabase.co/functions/v1/naboopay-webhook` pour l’événement de statut de paiement. Le webhook est public, mais vérifie cryptographiquement chaque notification côté fonction. Après modification d’une fonction, redéployer cette fonction. Ne pas désactiver les contrôles de sécurité pour contourner une erreur JWT.

Sur Vercel, importer le dépôt, garder le répertoire racine `./`, utiliser `npm run build` comme commande de build et `dist` comme répertoire de sortie. La commande d’installation peut être `npm install` ou la détection automatique. Configurer `VITE_SUPABASE_URL` et `VITE_SUPABASE_KEY` pour Preview/Production. Configurer les secrets NabooPay et Brevo uniquement dans Supabase, pas dans Vercel frontend. Après déploiement, aligner `SITE_URL` et les redirections Auth sur le domaine HTTPS réellement utilisé.

Après une modification de l’interface, redéployer la branche Git qui contient le changement. Après une modification d’une Edge Function, déployer la fonction Supabase concernée. Un commit sur une branche qui n’est pas reliée à la production ne met pas automatiquement le site public à jour.

### 11.5 Procédure de vérification avant ouverture au public

- Confirmer que les produits, prix, photos, disponibilité, tarifs régionaux de livraison et zones desservies correspondent aux informations réelles.
- Tester inscription, confirmation e-mail, connexion et récupération de mot de passe depuis ordinateur et téléphone.
- Tester un client qui ne doit voir que ses commandes, un second client et le compte admin; examiner les politiques RLS.
- Tester panier, frais (2 000 FCFA à Dakar, 3 000 FCFA ailleurs), stock, création de commande, checkout NabooPay et règlements espèces/mobile money à la livraison, annulation et rapprochement.
- Confirmer auprès de NabooPay l’activation du compte marchand, l’API key, le webhook signé et les frais avant tout paiement réel; vérifier les encaissements et versements dans l’espace marchand.
- Tester l’e-mail de livraison et les journaux Brevo/Supabase; vérifier le domaine, les pages légales et les moyens de contact.
- Garder une procédure d’assistance pour une commande payée mais non confirmée, un remboursement en cours et une livraison retardée.

### 11.6 Dépannage rapide

| Problème | Vérifications initiales |
|---|---|
| Confirmation ou réinitialisation e-mail absente | Réglage SMTP Supabase Auth, adresse expéditeur, limite d’envoi, modèle, URL de redirection et journaux Auth. |
| Erreur JWT / permissions | Session navigateur, horloge, URL/clé du projet Supabase, rôle et politiques RLS; renouveler la session et consulter les journaux. |
| E-mail de livraison absent ou dans les spams | Pour un refus, vérifier `BREVO_API_KEY`, la permission transactionnelle et les journaux. Pour les spams, authentifier dans Brevo le domaine correspondant à `SENEORA_FROM_EMAIL`, puis contrôler DKIM/DMARC dans les en-têtes Gmail (**Afficher l’original**). Le fournisseur de messagerie du client décide du dossier et de l’onglet; aucun réglage de code ne peut garantir « Principale ». Le client peut marquer le message « Non spam » et ajouter l’expéditeur à ses contacts. |
| Paiement impossible | `NABOOPAY_API_KEY`, `SITE_URL`, compte marchand et journaux `naboopay-create-checkout`. |
| Paiement en attente après retour navigateur | Ne pas conclure à un échec ni relancer immédiatement; consulter `/mes-commandes`, les webhooks et l’historique NabooPay. |
| Postman `Could not send request` | Vérifier Desktop Agent/Postman Desktop et la connectivité; l’absence de réponse ne prouve pas que PayTech n’a pas reçu la requête. Consulter l’historique avant nouvel envoi. |
| Remboursement « en cours » | Attendre un état final PayTech; ne pas refaire la demande. Marquer remboursé dans SENEORA seulement après confirmation de fin. |
| Changement non visible sur le site | Vérifier le commit, la branche Vercel, la réussite du build et, pour une fonction, son déploiement Supabase. |

## 12. Conclusion

Le dépôt contient déjà un parcours e-commerce plus avancé qu’un simple catalogue : authentification, commande sécurisée côté base, intégration NabooPay, suivi client, gestion de livraison, administration et e-mail de statut. La priorité est maintenant la fiabilité opérationnelle et la validation production (paiement réel, sécurité, stock, remboursements et procédures), puis la gestion complète du catalogue et l’amélioration de la visibilité et de l’expérience d’achat.
