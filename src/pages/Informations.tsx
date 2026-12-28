import { Link, useParams } from 'react-router-dom'
import type { ReactNode } from 'react'
import Footer from '../composants/Footer'
import { SENEORA_CONTACT_EMAIL, SENEORA_WHATSAPP_LABEL, SENEORA_WHATSAPP_URL } from '../config/contact'

const informations = {
  livraison: {
    titre: 'Livraison',
    intro: 'Les informations utiles avant de finaliser votre commande.',
  },
  retours: {
    titre: 'Retours et remboursements',
    intro: 'Comment demander un retour ou signaler un problème avec votre commande.',
  },
  conditions: {
    titre: 'Conditions de vente',
    intro: 'Les principales étapes et règles du parcours de commande SALMANE_UNIVERS.',
  },
  confidentialite: {
    titre: 'Confidentialité',
    intro: 'Quelles informations sont utilisées pour traiter votre compte et votre commande.',
  },
} as const

type Section = keyof typeof informations

export default function Informations() {
  const { section } = useParams<{ section: string }>()
  const valideSection = section && Object.hasOwn(informations, section) ? section as Section : null
  const page = valideSection ? informations[valideSection] : null

  return (
    <main className="seneora-page seneora-info-page">
      <header className="seneora-info-heading">
        <p className="seneora-eyebrow">SALMANE_UNIVERS</p>
        <h1>{page?.titre ?? 'Informations pratiques'}</h1>
        <p>{page?.intro ?? 'Livraison, retours, conditions de vente et confidentialité.'}</p>
      </header>
      <nav className="seneora-info-nav" aria-label="Informations boutique">
        {(Object.keys(informations) as Section[]).map((key) => <Link key={key} aria-current={valideSection === key ? 'page' : undefined} to={`/informations/${key}`}>{informations[key].titre}</Link>)}
      </nav>

      {!valideSection && <section className="seneora-info-content"><p>Choisissez un sujet pour consulter les informations de la boutique.</p></section>}

      {valideSection === 'livraison' && <section className="seneora-info-content">
        <h2>Délais estimatifs</h2>
        <p><strong>Dakar :</strong> généralement sous 24 heures après confirmation de la commande.</p>
        <p><strong>Hors Dakar :</strong> comptez environ 3 à 7 jours. Le délai exact dépend de la destination et sera confirmé par SALMANE_UNIVERS après traitement de la commande.</p>
        <p>Ces délais sont indicatifs. Les 14 régions du Sénégal sont proposées dans le formulaire; si l’adresse est difficile d’accès, contactez-nous avant de payer pour vérifier la desserte.</p>
        <h2>Frais de livraison</h2>
        <p>Les frais sont fixes : <strong>2 000 FCFA dans toute la région de Dakar</strong> (Dakar, Pikine, Guédiawaye et Rufisque) et <strong>3 000 FCFA dans les autres régions du Sénégal</strong>. Aucun seuil de livraison gratuite ne s’applique.</p>
        <h2>Modes de paiement</h2>
        <p>Vous pouvez payer en ligne par NabooPay (Wave ou Orange Money) au moment de la commande, ou choisir de régler le livreur après réception, en espèces ou par mobile money. Pour un paiement à la livraison, le règlement est confirmé par SALMANE_UNIVERS après vérification.</p>
        <h2>Suivre une commande</h2>
        <p>Connectez-vous à votre compte et ouvrez <Link to="/mes-commandes">Mes commandes</Link>. Vous y retrouverez l’avancement, le mode de paiement, le statut du règlement et les informations de livraison renseignées par SALMANE_UNIVERS. Vous pouvez annuler une commande depuis cette page tant qu’elle n’a pas été prise en charge par le livreur.</p>
        <WhatsAppLink>Nous contacter sur WhatsApp au {SENEORA_WHATSAPP_LABEL}</WhatsAppLink>
        <p>{SENEORA_CONTACT_EMAIL ? <>Vous pouvez aussi nous écrire à <a href={`mailto:${SENEORA_CONTACT_EMAIL}`}>{SENEORA_CONTACT_EMAIL}</a>.</> : <>Contactez-nous via le formulaire de contact.</>}</p>
      </section>}

      {valideSection === 'retours' && <section className="seneora-info-content">
        <h2>Faire une demande</h2>
        <p>Contactez SALMANE_UNIVERS dès que possible en indiquant votre numéro de commande et le motif. Pour un article endommagé ou incorrect, joignez des photos du colis et du produit.</p>
        <p>Pour les achats en ligne au Sénégal, le décret relatif au commerce électronique prévoit un délai de rétractation de sept jours ouvrables à compter de la réception du produit. Des exceptions peuvent s’appliquer selon la nature du bien.</p>
        <h2>Frais de retour et remboursement</h2>
        <p>Les frais directs de renvoi peuvent être à la charge du client, sauf si le produit livré n’est pas le bon. En cas de rétractation, les sommes versées doivent être remboursées au plus tard dans les quinze jours suivant la notification, dans les mêmes conditions de paiement, sous réserve des règles applicables.</p>
        <p>Nous confirmerons avec vous les modalités de retour avant tout envoi. Ne retournez pas un article sans avoir d’abord contacté SALMANE_UNIVERS.</p>
        <WhatsAppLink>Demander de l’aide sur WhatsApp au {SENEORA_WHATSAPP_LABEL}</WhatsAppLink>
        <p>{SENEORA_CONTACT_EMAIL ? <>Vous pouvez également soumettre votre demande à <a href={`mailto:${SENEORA_CONTACT_EMAIL}`}>{SENEORA_CONTACT_EMAIL}</a>.</> : <>Contactez-nous via le formulaire de contact.</>}</p>
        <p className="seneora-info-source">Référence : décret sénégalais n° 2008-718 relatif au commerce électronique, notamment ses articles 12, 14, 17 et 21.</p>
      </section>}

      {valideSection === 'conditions' && <section className="seneora-info-content">
        <h2>Commande et paiement</h2>
        <p>Les prix et totaux sont indiqués en FCFA. Les frais de livraison apparaissent dans le panier avant paiement. Les stocks et montants sont revérifiés par le serveur au moment de la création de la commande.</p>
        <p>Le client choisit entre le paiement en ligne via NabooPay et le paiement à la réception en espèces ou par mobile money. Une commande NabooPay n’est considérée comme payée qu’après confirmation vérifiée par webhook; le simple retour du navigateur ne suffit pas. Pour un paiement à la livraison, SALMANE_UNIVERS confirme le règlement après vérification auprès du livreur.</p>
        <p>Les frais sont de 2 000 FCFA dans la région de Dakar et de 3 000 FCFA dans les autres régions du Sénégal; aucun seuil de gratuité ne s’applique.</p>
        <h2>Livraison et service après-vente</h2>
        <p>Les délais, frais et modalités de suivi sont détaillés dans notre page <Link to="/informations/livraison">Livraison</Link>. Une commande peut être annulée depuis <Link to="/mes-commandes">Mes commandes</Link> avant sa prise en charge par le livreur. Si NabooPay a déjà confirmé le paiement, SALMANE_UNIVERS devra traiter le remboursement auprès du prestataire et vous en informera par e-mail.</p>
        <p>Les demandes de retour et de remboursement sont expliquées dans <Link to="/informations/retours">Retours et remboursements</Link>.</p>
        <WhatsAppLink>Contacter SALMANE_UNIVERS sur WhatsApp au {SENEORA_WHATSAPP_LABEL}</WhatsAppLink>
        <p>{SENEORA_CONTACT_EMAIL ? <>Adresse e-mail de contact : <a href={`mailto:${SENEORA_CONTACT_EMAIL}`}>{SENEORA_CONTACT_EMAIL}</a>.</> : <>Contactez-nous via le formulaire de contact.</>}</p>
      </section>}

      {valideSection === 'confidentialite' && <section className="seneora-info-content">
        <h2>Informations utilisées</h2>
        <p>Pour créer un compte et traiter une commande, SALMANE_UNIVERS utilise les informations de compte (nom et e-mail), les coordonnées du destinataire (téléphone et adresse) et les messages envoyés au service client. Vous pouvez aussi fournir un numéro de téléphone facultatif dans le formulaire de contact pour faciliter notre réponse.</p>
        <h2>Pourquoi elles sont utilisées</h2>
        <p>Ces informations servent à gérer l’accès au compte, préparer et livrer les commandes, afficher le suivi, répondre aux demandes et envoyer les notifications nécessaires à la commande.</p>
        <h2>Prestataires et paiement</h2>
        <p>Supabase héberge l’authentification et les données de la boutique; NabooPay traite le paiement sur sa page sécurisée; Brevo peut envoyer les notifications e-mail. SALMANE_UNIVERS ne demande ni ne stocke les numéros complets de carte bancaire dans le site.</p>
        <h2>Accès et demandes relatives aux données</h2>
        <p>Un client connecté consulte ses propres commandes. Pour demander l’accès, la correction ou la suppression de données, contactez SALMANE_UNIVERS. Certaines informations de commande peuvent devoir être conservées pour le suivi ou les obligations applicables.</p>
        <WhatsAppLink>Nous contacter sur WhatsApp au {SENEORA_WHATSAPP_LABEL}</WhatsAppLink>
        <p>{SENEORA_CONTACT_EMAIL ? <>Pour les demandes relatives aux données, vous pouvez aussi écrire à <a href={`mailto:${SENEORA_CONTACT_EMAIL}`}>{SENEORA_CONTACT_EMAIL}</a>.</> : <>Contactez-nous via le formulaire de contact.</>}</p>
      </section>}
      <Footer />
    </main>
  )
}

function WhatsAppLink({ children }: { children: ReactNode }) {
  return <a className="seneora-whatsapp-link" href={SENEORA_WHATSAPP_URL} target="_blank" rel="noreferrer">{children} ↗</a>
}
