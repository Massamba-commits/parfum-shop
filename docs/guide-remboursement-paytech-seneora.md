# Guide détaillé des remboursements PayTech
## Procédure opérateur pour SENEORA

Version : 1.0 — 1 décembre 2026  
Destiné à : l’administrateur SENEORA  
Périmètre : remboursement d’un paiement PayTech et mise à jour de la commande dans SENEORA.

> **À retenir :** PayTech traite effectivement le remboursement. SENEORA enregistre ensuite le statut « Remboursé ». Le bouton d’administration ne transfère pas d’argent et ne remplace pas la demande PayTech.

## Sommaire

1. [Résumé du parcours](#1-résumé-du-parcours)
2. [Les références à ne pas confondre](#2-les-références-à-ne-pas-confondre)
3. [Avant de demander un remboursement](#3-avant-de-demander-un-remboursement)
4. [Retrouver le paiement dans PayTech](#4-retrouver-le-paiement-dans-paytech)
5. [Envoyer la demande dans Postman](#5-envoyer-la-demande-dans-postman)
6. [Lire la réponse et suivre le remboursement](#6-lire-la-réponse-et-suivre-le-remboursement)
7. [Enregistrer le remboursement dans SENEORA](#7-enregistrer-le-remboursement-dans-seneora)
8. [Erreurs courantes et solutions](#8-erreurs-courantes-et-solutions)
9. [Sécurité et précautions](#9-sécurité-et-précautions)
10. [Fonctionnement actuel et améliorations possibles](#10-fonctionnement-actuel-et-améliorations-possibles)
11. [Liste de contrôle](#11-liste-de-contrôle)
12. [Sources officielles](#12-sources-officielles)

## 1. Résumé du parcours

Le remboursement se déroule en deux opérations distinctes :

1. L’administrateur demande le remboursement à PayTech avec la référence de commande PayTech.
2. L’administrateur attend que PayTech confirme que le remboursement est terminé.
3. Dans SENEORA, l’administrateur marque alors le paiement comme remboursé.

La réponse reçue dans Postman, **« Remboursement en cours »**, signifie que la demande a été prise en compte et est en traitement. Elle ne prouve pas encore que le client a reçu les fonds. Ne renvoyez pas la demande tant que son résultat n’est pas clarifié : une répétition peut entraîner un traitement en double ou une demande rejetée.

## 2. Les références à ne pas confondre

SENEORA conserve plusieurs identifiants pour une transaction. Il faut utiliser le bon :

| Champ | À quoi il sert | Pour la demande de remboursement ? |
|---|---|---|
| `commandes.id` | Identifiant interne numérique de la commande SENEORA, affiché comme `#123` dans l’administration. | Non |
| `paiements.reference` | Référence unique SENEORA transmise à PayTech dans `ref_command`. | **Oui** |
| `paiements.provider_reference` | Jeton/référence technique retourné par PayTech pour le paiement hébergé. | Non, sauf instruction explicite de PayTech |
| `paiements.id` | Identifiant interne de la ligne de paiement dans la base. | Non |

Dans le formulaire Postman, `ref_command` doit donc contenir la valeur de `paiements.reference`. Ne mettez ni le numéro `#commande`, ni `provider_reference`, ni l’identifiant de ligne `paiements.id`.

Si vous avez accès au SQL Editor Supabase, cette requête **en lecture seule** permet de retrouver la correspondance. Remplacez `123` par le numéro visible dans l’administration :

```sql
select
  c.id as commande_id,
  c.payment_status,
  p.reference as ref_command,
  p.provider_reference,
  p.montant,
  p.devise,
  p.statut as statut_paiement,
  p.cree_le
from public.commandes c
join public.paiements p on p.commande_id = c.id
where c.id = 123
  and p.fournisseur = 'paytech'
order by p.cree_le desc;
```

Si plusieurs lignes de paiement existent pour la commande, vérifiez la ligne correspondant au paiement effectivement réussi : statut de paiement `completed`, même montant que la transaction PayTech et bonne date. N’effectuez aucune modification SQL pour lancer le remboursement.

## 3. Avant de demander un remboursement

Vérifiez les points suivants avant l’appel API :

- La commande et le client concernés sont identifiés sans ambiguïté.
- Le paiement est réellement terminé et encaissé dans PayTech. Un paiement `pending`, échoué ou annulé ne doit pas être remboursé comme un paiement encaissé.
- La référence `ref_command` correspond à la transaction PayTech concernée.
- Le montant et la date correspondent à la commande.
- La demande n’a pas déjà été envoyée. Si une première requête a été lancée et que Postman a perdu la connexion, vérifiez d’abord l’historique PayTech.
- La politique commerciale de SENEORA justifie le remboursement et la décision est enregistrée dans votre suivi interne.

L’API PayTech documente une demande avec `ref_command`. La disponibilité du remboursement, son délai et son éventuelle annulation dépendent du compte et du traitement PayTech. Si la situation est incertaine, demandez confirmation au support PayTech avant de répéter l’appel.

## 4. Retrouver le paiement dans PayTech

1. Connectez-vous à votre espace marchand PayTech, dans le bon environnement (test ou production).
2. Ouvrez la **Liste des transactions** ou l’historique des paiements.
3. Recherchez la référence PayTech `ref_command`, le montant ou la date de la transaction.
4. Ouvrez le détail de la transaction et confirmez que le paiement est réussi.
5. Après l’envoi de la demande, consultez la section ou le filtre **« Voir Remboursements »** si cette option est disponible dans votre interface PayTech.
6. Vérifiez le statut de la demande jusqu’à sa confirmation finale.

Les intitulés de menus peuvent varier selon la version de l’espace marchand. La présentation officielle PayTech montre une liste de transactions, un accès « Voir Remboursements » et l’ouverture du détail d’une transaction. Si ces options n’apparaissent pas, transmettez au support PayTech la référence `ref_command`, le montant et l’heure de la demande; ne transmettez jamais votre secret API.

## 5. Envoyer la demande dans Postman

### 5.1 Préparer Postman

Postman doit pouvoir envoyer une requête depuis un agent actif. Si vous utilisez Postman dans un navigateur et recevez **« Could not send request »** sans code HTTP ni réponse du serveur, sélectionnez l’agent **Desktop Agent** dans Postman et installez/démarrez-le si nécessaire, ou utilisez l’application Postman Desktop. Un problème d’agent est différent d’un refus de remboursement par PayTech.

### 5.2 Créer la requête

1. Créez une nouvelle requête dans Postman.
2. Choisissez la méthode **POST**.
3. Saisissez l’URL :

```text
https://paytech.sn/api/payment/refund-payment
```

4. Ouvrez l’onglet **Headers** et ajoutez les deux en-têtes ci-dessous. Utilisez les clés API correspondant au compte/environnement qui a reçu le paiement :

| Key | Value |
|---|---|
| `API_KEY` | Votre clé API PayTech |
| `API_SECRET` | Votre clé secrète API PayTech |

Postman peut ajouter automatiquement `Content-Type` à partir du type de corps sélectionné. Si vous l’ajoutez vous-même, choisissez `application/x-www-form-urlencoded`.

5. Ouvrez l’onglet **Body**.
6. Sélectionnez **x-www-form-urlencoded**.
7. Ajoutez une seule ligne :

| Key | Value |
|---|---|
| `ref_command` | La valeur exacte de `paiements.reference` dans Supabase |

8. Vérifiez l’URL, l’orthographe des deux en-têtes et la référence. Ne mettez pas la clé API dans le corps.
9. Cliquez sur **Send** une seule fois.
10. Conservez la réponse, le code HTTP, la date et la référence dans votre suivi sécurisé. Masquez les clés si vous partagez une capture d’écran.

### 5.3 Forme équivalente de la requête

```http
POST /api/payment/refund-payment HTTP/1.1
Host: paytech.sn
API_KEY: <votre-cle-api>
API_SECRET: <votre-cle-secrete>
Content-Type: application/x-www-form-urlencoded

ref_command=<reference-de-paiement-seneora>
```

Ne collez pas littéralement les marqueurs `<...>` : remplacez-les dans Postman par vos valeurs réelles. Ne publiez jamais cette requête avec les vraies clés dans un dépôt Git, un ticket public ou une capture.

## 6. Lire la réponse et suivre le remboursement

### Réponse en cours

Exemple reçu :

```json
{
  "success": true,
  "message": "Remboursement en cours"
}
```

Interprétation : PayTech a accepté ou démarré le traitement de la demande. Le statut n’est pas encore une preuve de remboursement final. Revenez dans l’espace PayTech et contrôlez **Voir Remboursements** ou l’historique. N’envoyez pas une seconde demande pendant ce délai.

### Remboursement terminé

Attendez un statut explicite de remboursement terminé/réussi dans l’espace PayTech ou une confirmation directe du support PayTech. Notez la date et la référence. Vous pouvez alors mettre à jour la commande dans SENEORA en suivant la section 7.

### Réponse d’erreur ou absence de réponse

- **Code HTTP et JSON d’erreur** : lisez le message; contrôlez les clés, leur environnement, le format du corps et `ref_command`.
- **« Could not send request », sans code HTTP** : Postman n’a probablement pas réussi à transporter la requête. Vérifiez l’agent, la connexion, le proxy/pare-feu et la console Postman. Cela ne prouve pas que PayTech n’a pas reçu la requête : vérifiez l’espace PayTech avant tout nouvel envoi.
- **Délai dépassé** : traitez comme une réponse incertaine. Recherchez d’abord le remboursement dans PayTech au lieu de renvoyer immédiatement.
- **Succès mais aucun remboursement visible** : attendez le délai communiqué par PayTech ou contactez leur support avec la référence, le montant, la date/heure et la réponse API. Ne communiquez aucune clé secrète.

## 7. Enregistrer le remboursement dans SENEORA

Cette étape se fait uniquement quand PayTech confirme que le remboursement est terminé.

1. Connectez-vous au compte administrateur SENEORA.
2. Ouvrez **Administration → Commandes**.
3. Repérez la commande par son numéro `#ID` et contrôlez le total.
4. Sur la ligne du paiement indiqué **Payé**, cliquez sur **Marquer remboursée**.
5. Dans la confirmation, validez uniquement si le remboursement est bien terminé dans PayTech.
6. La colonne **Paiement** doit alors afficher **Remboursé**.
7. Pour afficher uniquement ces commandes, utilisez le filtre **Paiement → Remboursé**.

Le contrôle de confirmation évite un clic accidentel. Le bouton modifie `commandes.payment_status` à `refunded`; il ne lance pas d’appel à PayTech. La commande peut conserver son statut opérationnel de livraison (par exemple `annulée` ou `livrée`) : le statut de commande et le statut de paiement sont deux informations différentes.

Le paiement d’origine dans `paiements` est conservé comme trace de la transaction encaissée. Dans l’état actuel du projet, il peut rester `completed`; l’administration indique le remboursement dans le champ dédié de la commande. Ne supprimez pas la commande ou le paiement pour masquer la transaction.

### Si le bouton n’apparaît pas

- Le bouton s’affiche uniquement lorsque le paiement de la commande a `payment_status = paid`.
- Vérifiez que vous êtes dans le compte administrateur et que vous êtes dans l’onglet **Commandes**.
- Actualisez la page après déploiement.
- Si la modification est dans Git mais pas sur le site public, déployez la branche qui contient la mise à jour frontend sur Vercel.
- Si la commande n’est pas affichée **Payé**, vérifiez son paiement dans PayTech et dans la table `commandes`; ne modifiez pas son statut au hasard.

## 8. Erreurs courantes et solutions

| Symptôme | Cause possible | Vérification / action |
|---|---|---|
| `Could not send request` | Agent Postman absent/inactif, réseau, proxy ou pare-feu. | Essayer Desktop Agent ou Postman Desktop; vérifier si un code HTTP est présent; consulter PayTech avant de répéter. |
| `401` / identifiants refusés | Clé erronée, espaces copiés, mauvaise paire clé/secret ou environnement incompatible. | Reprendre la paire depuis l’espace PayTech et ne pas mélanger des clés de comptes/environnements différents. |
| Référence introuvable | `ref_command` n’est pas la référence transmise au paiement. | Utiliser `paiements.reference`; ne pas utiliser le numéro de commande ni `provider_reference`. |
| Corps invalide | Mauvais type de Body ou faute dans la clé du champ. | Choisir **x-www-form-urlencoded** et envoyer `ref_command`. |
| « Remboursement en cours » | Traitement démarré mais résultat final non confirmé. | Ne pas renvoyer; suivre **Voir Remboursements** ou contacter PayTech. |
| Bouton absent dans SENEORA | Le paiement n’est pas marqué `paid`, ou le frontend n’est pas déployé. | Contrôler le paiement et la version Vercel. |
| Erreur lors du clic | Échec de mise à jour Supabase ou droits/politiques. | Lire l’erreur affichée, vérifier l’accès administrateur et les journaux; le statut n’est pas garanti d’avoir été enregistré. |

Les codes HTTP et les messages exacts peuvent varier selon PayTech et Postman. Le tableau donne des pistes de diagnostic, pas une garantie sur une réponse donnée.

## 9. Sécurité et précautions

- Gardez `API_SECRET` confidentiel. Ne le mettez jamais dans une capture, un document envoyé au client, le code frontend, une variable `VITE_*` ou Git.
- Ne demandez jamais le numéro complet de carte ou le code secret Mobile Money au client.
- Vérifiez le bénéficiaire et le montant avant de lancer une opération irréversible.
- En cas de timeout ou d’erreur réseau, vérifiez l’historique PayTech avant un nouvel appel.
- Conservez une trace de l’autorisation commerciale, de la réponse PayTech et du changement de statut SENEORA.
- Ne marquez pas comme remboursé sur la seule base du message **« Remboursement en cours »**.
- N’effectuez aucune requête SQL `DELETE` pour traiter un remboursement. Le remboursement et l’audit doivent garder leurs lignes de commande et de paiement.

## 10. Fonctionnement actuel et améliorations possibles

### Déjà en place

- PayTech documente le point d’accès `POST /payment/refund-payment` avec le champ `ref_command`.
- SENEORA enregistre `payment_status` sur la commande, avec la valeur autorisée `refunded`.
- L’administration permet à un administrateur de marquer un paiement payé comme remboursé, avec une boîte de confirmation.
- Le filtre de paiement et le libellé **Remboursé** sont disponibles dans l’administration.

### À automatiser plus tard

La fonction SENEORA `paytech-ipn` actuelle gère les événements de vente (`sale_complete` et `sale_canceled`) et ignore les autres événements. La création de paiement actuelle ne fournit pas de `refund_notif_url`. La mise à jour du remboursement dans SENEORA est donc manuelle après vérification PayTech.

Amélioration recommandée :

1. Ajouter une URL serveur `refund_notif_url` à la demande PayTech.
2. Faire vérifier la signature de la notification comme pour les IPN de paiement.
3. Accepter uniquement l’événement de remboursement documenté par PayTech (`refund_complete`) et faire correspondre référence, montant et transaction.
4. Mettre à jour le statut de remboursement de manière idempotente, sans jamais traiter une notification non authentifiée.
5. Garder un historique d’audit : demande initiée, réponse, remboursement terminé, administrateur et dates.
6. Ajouter des tests dans l’environnement PayTech prévu, avant déploiement en production.

Ne désactivez pas la validation de signature pour simplifier l’IPN. Une notification serveur non vérifiée pourrait permettre de falsifier un remboursement.

## 11. Liste de contrôle

### Avant l’appel Postman

- [ ] Bonne commande et bon client.
- [ ] Paiement encaissé confirmé dans PayTech.
- [ ] `ref_command` copié depuis `paiements.reference`.
- [ ] Montant/date comparés avec la transaction PayTech.
- [ ] URL, méthode `POST`, en-têtes `API_KEY` et `API_SECRET` corrects.
- [ ] Body en `x-www-form-urlencoded`, champ `ref_command` seul.
- [ ] Une seule requête envoyée.

### Après l’appel

- [ ] Réponse et code HTTP conservés sans divulguer les clés.
- [ ] Remboursement suivi dans l’espace PayTech.
- [ ] Pas de deuxième demande pendant un état en cours ou incertain.
- [ ] Statut PayTech final confirmé.
- [ ] Bouton **Marquer remboursée** utilisé ensuite dans SENEORA.
- [ ] Colonne **Paiement** vérifiée et commande conservée dans l’historique.

## 12. Sources officielles

- [Documentation API PayTech](https://doc.paytech.sn/doc_paytech.php) — demande de remboursement, événements IPN et `refund_notif_url`.
- [Présentation de l’espace PayTech Business](https://paytech.sn/assets/Paytech_Business_presentation.pdf#page=11) — liste/détail des transactions et aperçu « Voir Remboursements ».
- [Documentation Postman sur les agents](https://learning.postman.com/docs/getting-started/basics/about-postman-agent) — agent Desktop et requêtes depuis Postman Web.
- [Espace client PayTech](https://paytech.sn/app).

---

Document d’exploitation interne SENEORA. Les menus et délais côté PayTech peuvent évoluer; en cas de doute sur l’état ou l’éligibilité d’un remboursement, la confirmation de PayTech fait foi.
