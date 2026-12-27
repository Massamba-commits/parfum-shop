import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ConfirmationDialog from '../composants/ConfirmationDialog'
import type { PanierItem } from '../context/panierContextValue'
import { useAuth } from '../context/useAuth'
import { supabase } from '../supabase'

// Ces types décrivent uniquement les champs affichés dans l'espace client.
interface CommandeClient {
  id: number
  items: PanierItem[]
  total: number
  frais_livraison: number
  statut: string
  payment_status?: string
  payment_method?: string
  date: string
}

interface LivraisonClient {
  id: number
  commande_id: number
  nom_destinataire: string
  telephone: string
  region: string
  commune: string
  adresse: string
  statut: string
  transporteur: string
  numero_suivi: string
  livreur_nom: string
  livreur_telephone: string
  date_livraison_estimee: string | null
  cree_le: string
  modifie_le: string
  livree_le: string | null
}

interface CommandeAvecLivraison extends CommandeClient {
  livraison: LivraisonClient | null
}

// L'ordre des étapes sert à dessiner la progression habituelle de la livraison.
const etapesLivraison = ['à préparer', 'prête', 'prise en charge', 'en cours', 'livrée']

const libellesPaiement: Record<string, string> = {
  pending: 'En attente', paid: 'Payé', completed: 'Payé', failed: 'Échec',
  due_on_delivery: 'À payer à la livraison', cancelled: 'Annulé',
  refunded: 'Remboursé', untracked: 'Non renseigné',
}

const libellesModePaiement: Record<string, string> = {
  paytech: 'En ligne avec PayTech',
  naboopay: 'En ligne avec NabooPay',
  cash_on_delivery: 'Espèces à la livraison',
  mobile_money_on_delivery: 'Mobile money à la livraison',
}

const formaterMontant = (montant: number) => `${Number(montant || 0).toLocaleString('fr-FR')} FCFA`
// Les données historiques peuvent contenir une date vide; ne jamais laisser
// une date invalide interrompre le rendu de toute la page.
const formaterDate = (date?: string | null) => {
  if (!date) return 'Date indisponible'
  const valeurDate = new Date(date)
  if (Number.isNaN(valeurDate.getTime())) return 'Date indisponible'
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' }).format(valeurDate)
}

// Les dates estimées sont des dates calendrier (sans heure), affichées dans le fuseau local sénégalais.
const formaterDateEstimee = (date?: string | null) => {
  if (!date) return ''
  const valeurDate = new Date(`${date}T12:00:00`)
  if (Number.isNaN(valeurDate.getTime())) return ''
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'Africa/Dakar' }).format(valeurDate)
}

export default function SuiviCommandes() {
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()
  const [commandes, setCommandes] = useState<CommandeAvecLivraison[]>([])
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState('')
  const [tentative, setTentative] = useState(0)
  const [annulationEnCours, setAnnulationEnCours] = useState<number | null>(null)
  const [commandeAnnulation, setCommandeAnnulation] = useState<CommandeAvecLivraison | null>(null)
  const [retoursAnnulation, setRetoursAnnulation] = useState<Record<number, { message: string; erreur: boolean }>>({})

  useEffect(() => {
    // Les commandes sont privées; renvoyer les visiteurs vers la connexion.
    if (!authLoading && !user) navigate('/login?next=%2Fmes-commandes', { replace: true })
  }, [authLoading, navigate, user])

  useEffect(() => {
    // Le chargement asynchrone évite un setState direct dans le corps de l'effet.
    if (!user) return
    let actif = true

    const chargerCommandes = async () => {
      setChargement(true)
      setErreur('')

      // Les politiques RLS Supabase restreignent ces résultats au client connecté.
      const [commandesResultat, livraisonsResultat] = await Promise.all([
        supabase.from('commandes').select('id,items,total,frais_livraison,statut,payment_status,payment_method,date').order('date', { ascending: false }),
        supabase.from('livraisons').select('id,commande_id,nom_destinataire,telephone,region,commune,adresse,statut,transporteur,numero_suivi,livreur_nom,livreur_telephone,date_livraison_estimee,cree_le,modifie_le,livree_le').order('cree_le', { ascending: false }),
      ])

      if (!actif) return
      if (commandesResultat.error || livraisonsResultat.error) {
        setErreur('Impossible de charger vos commandes pour le moment. Réessayez dans quelques instants.')
        setChargement(false)
        return
      }

      // Une commande peut ne pas encore avoir de ligne livraison si elle est ancienne.
      const livraisonsParCommande = new Map<number, LivraisonClient>(
        ((livraisonsResultat.data || []) as LivraisonClient[]).map((livraison) => [livraison.commande_id, livraison]),
      )
      setCommandes(((commandesResultat.data || []) as CommandeClient[]).map((commande) => ({
        ...commande,
        livraison: livraisonsParCommande.get(commande.id) ?? null,
      })))
      setChargement(false)
    }

    void chargerCommandes().catch(() => {
      if (actif) {
        setErreur('Une erreur est survenue pendant le chargement de vos commandes.')
        setChargement(false)
      }
    })

    return () => { actif = false }
  }, [tentative, user])

  const annulerCommande = async (commande: CommandeAvecLivraison) => {
    setAnnulationEnCours(commande.id)
    setRetoursAnnulation((valeurs) => {
      const reste = { ...valeurs }
      delete reste[commande.id]
      return reste
    })
    try {
      const { data, error: appelError } = await supabase.functions.invoke('seneora-annuler-commande', {
        body: { commandeId: commande.id },
      })
      if (appelError) {
        const response = (appelError as { context?: unknown }).context
        const payload = response instanceof Response
          ? await response.clone().json().catch(() => null) as { error?: unknown } | null
          : null
        if (payload?.error === 'cancellation_window_closed') {
          setRetoursAnnulation((valeurs) => ({
            ...valeurs,
            [commande.id]: { message: 'Cette commande ne peut plus être annulée car sa livraison a déjà commencé.', erreur: true },
          }))
          setTentative((valeur) => valeur + 1)
          return
        }
        throw appelError
      }

      if (data?.cancelled !== true) {
        setRetoursAnnulation((valeurs) => ({
          ...valeurs,
          [commande.id]: { message: 'Cette commande est déjà annulée. Actualisez le suivi pour voir son statut.', erreur: false },
        }))
        setTentative((valeur) => valeur + 1)
        return
      }

      setCommandes((valeurs) => valeurs.map((item) => item.id === commande.id
        ? { ...item, statut: 'annulée', payment_status: item.payment_status === 'pending' || item.payment_status === 'due_on_delivery' ? 'cancelled' : item.payment_status }
        : item))
      const clientEmailEnvoye = data.customerEmailSent === true
      const adminEmailEnvoye = data.adminEmailSent === true
      const messageEmail = clientEmailEnvoye && adminEmailEnvoye
        ? 'Un e-mail de confirmation vous a été envoyé et la boutique a été notifiée.'
        : clientEmailEnvoye
          ? 'Votre commande est annulée et vous avez reçu un e-mail, mais la boutique n’a pas pu être notifiée par e-mail. Contactez-nous pour confirmer.'
          : adminEmailEnvoye
            ? 'Votre commande est annulée et la boutique a été notifiée, mais l’e-mail de confirmation n’a pas pu vous être envoyé.'
            : 'Votre commande est annulée, mais les e-mails de notification n’ont pas pu être envoyés. Contactez la boutique pour confirmer.'
      const prestataire = commande.payment_method === 'naboopay' ? 'NabooPay' : 'PayTech'
      const messageRemboursement = data.paymentRequiresManualRefund === true
        ? ` Le remboursement ${prestataire} doit encore être traité manuellement par la boutique.`
        : commande.payment_status === 'pending'
          ? ` Si vous aviez déjà validé le paiement ${prestataire}, contactez la boutique pour vérifier la transaction.`
          : ''
      setRetoursAnnulation((valeurs) => ({
        ...valeurs,
        [commande.id]: { message: `${messageEmail}${messageRemboursement}`, erreur: !clientEmailEnvoye || !adminEmailEnvoye },
      }))
    } catch {
      setRetoursAnnulation((valeurs) => ({
        ...valeurs,
        [commande.id]: { message: 'Nous n’avons pas pu confirmer l’annulation. Actualisez le suivi avant de réessayer.', erreur: true },
      }))
      setTentative((valeur) => valeur + 1)
    } finally {
      setAnnulationEnCours(null)
    }
  }

  const confirmerAnnulation = async () => {
    if (!commandeAnnulation) return
    await annulerCommande(commandeAnnulation)
    setCommandeAnnulation(null)
  }

  if (authLoading || (!user && !erreur)) {
    return <main className="seneora-tracking-page"><p className="seneora-tracking-loading" role="status">Vérification de votre compte…</p></main>
  }

  return (
    <main className="seneora-tracking-page">
      <header className="seneora-tracking-heading">
        <p className="seneora-eyebrow">VOTRE ESPACE SALMANE_UNIVERS</p>
        <h1>Mes commandes</h1>
        <p>Retrouvez vos achats et suivez chaque étape de leur livraison.</p>
      </header>

      {erreur && <div className="seneora-tracking-alert" role="alert"><span>{erreur}</span><button onClick={() => setTentative((valeur) => valeur + 1)}>Réessayer</button></div>}

      {chargement ? <p className="seneora-tracking-loading" role="status">Chargement de vos commandes…</p> : !commandes.length ? (
        <section className="seneora-tracking-empty">
          <span aria-hidden="true">01</span>
          <h2>Votre première découverte vous attend.</h2>
          <p>Vos commandes apparaîtront ici après votre achat.</p>
          <Link className="seneora-button seneora-button-dark" to="/products">Découvrir la boutique <span aria-hidden="true">↗</span></Link>
        </section>
      ) : (
        <div className="seneora-tracking-list">
          {commandes.map((commande) => {
            const livraison = commande.livraison
            const etapeActuelle = livraison ? etapesLivraison.indexOf(livraison.statut) : -1
            const statutSpecial = livraison && ['échec', 'retournée'].includes(livraison.statut)
            const articles = Array.isArray(commande.items) ? commande.items : []
            const statutPaiement = commande.payment_status || 'untracked'
            const paiementEnAttente = statutPaiement === 'pending'
            const paiementAReception = statutPaiement === 'due_on_delivery'
            const paiementConfirme = statutPaiement === 'paid' || statutPaiement === 'completed'
            const paiementEchoue = statutPaiement === 'failed' || statutPaiement === 'cancelled'
            const peutAnnuler = ['en attente', 'confirmée'].includes(commande.statut)
              && (!livraison || ['à préparer', 'prête'].includes(livraison.statut))

            return (
              <article className="seneora-tracking-card" key={commande.id}>
                <div className="seneora-tracking-order-head">
                  <div><p className="seneora-eyebrow">COMMANDE N° {commande.id}</p><h2>{formaterDate(commande.date)}</h2></div>
                  <div className="seneora-tracking-total"><span>{paiementConfirme ? 'Total réglé' : 'Total de la commande'}</span><strong>{formaterMontant(commande.total)}</strong></div>
                </div>

                <div className="seneora-tracking-payment">
                  <span>Paiement</span><strong>{libellesPaiement[statutPaiement] || statutPaiement}</strong>
                  <span>Commande</span><strong>{commande.statut || 'En attente'}</strong>
                  {commande.payment_method && <><span>Mode</span><strong>{libellesModePaiement[commande.payment_method] || commande.payment_method}</strong></>}
                </div>

                {/* Les webhooks du prestataire confirment les paiements en ligne. */}
                {paiementEnAttente && <div className="seneora-tracking-payment-notice is-pending" role="status"><strong>Paiement en attente de confirmation</strong><p>Nous attendons la confirmation du prestataire. Votre commande sera préparée dès que le paiement sera validé. Si vous venez de payer, patientez quelques instants puis actualisez cette page.</p></div>}
                {paiementAReception && <div className="seneora-tracking-payment-notice is-pending" role="status"><strong>Règlement à la réception</strong><p>Le total de {formaterMontant(commande.total)} sera à régler au livreur {commande.payment_method === 'cash_on_delivery' ? 'en espèces' : 'par mobile money'} après réception de la commande.</p></div>}
                {commande.statut === 'annulée' && <div className="seneora-tracking-payment-notice is-failed" role="status"><strong>Commande annulée</strong><p>{paiementConfirme ? 'Le paiement en ligne est toujours enregistré comme payé. La boutique doit traiter le remboursement manuellement.' : 'Cette commande ne sera pas préparée.'}</p></div>}
                {commande.statut !== 'annulée' && paiementConfirme && <div className="seneora-tracking-payment-notice is-paid" role="status"><strong>Paiement confirmé</strong><p>{['paytech', 'naboopay'].includes(commande.payment_method || '') ? `Votre paiement en ligne est validé par ${commande.payment_method === 'naboopay' ? 'NabooPay' : 'PayTech'}.` : 'SALMANE_UNIVERS a confirmé la réception de votre paiement à la livraison.'} La boutique peut maintenant préparer votre commande.</p></div>}
                {commande.statut !== 'annulée' && paiementEchoue && <div className="seneora-tracking-payment-notice is-failed" role="status"><strong>Paiement non confirmé</strong><p>Cette commande n’a pas été validée. Contactez SALMANE_UNIVERS avant de repasser commande afin d’éviter un doublon.</p></div>}

                <section className="seneora-tracking-delivery" aria-label={`Suivi de livraison de la commande ${commande.id}`}>
                  <div className="seneora-tracking-section-title"><div><p className="seneora-eyebrow">LIVRAISON</p><h3>{commande.statut === 'annulée' ? 'Commande annulée' : livraison?.statut || 'En attente de préparation'}</h3></div>
                    {livraison?.livree_le && commande.statut !== 'annulée' && <time dateTime={livraison.livree_le}>Livrée le {formaterDate(livraison.livree_le)}</time>}
                  </div>
                  {livraison?.date_livraison_estimee && commande.statut !== 'annulée' && <p className="seneora-tracking-estimate">Livraison estimée le <strong>{formaterDateEstimee(livraison.date_livraison_estimee)}</strong></p>}

                  {commande.statut === 'annulée' ? <p className="seneora-tracking-special-status">Le suivi de livraison est terminé pour cette commande.</p> : livraison ? <>
                    {/* La progression met en évidence les étapes déjà franchies et l'étape en cours. */}
                    {statutSpecial ? <p className="seneora-tracking-special-status">{livraison.statut === 'échec' ? 'La livraison a rencontré un problème. Contactez-nous pour obtenir de l’aide.' : 'Le colis est en retour vers la boutique. Contactez-nous pour connaître la suite.'}</p> : (
                      <ol className="seneora-tracking-steps">
                        {etapesLivraison.map((etape, index) => <li className={index < etapeActuelle ? 'is-done' : index === etapeActuelle ? 'is-current' : ''} key={etape}>
                          <span aria-hidden="true">{index < etapeActuelle ? '✓' : index + 1}</span><small>{etape}</small>
                        </li>)}
                      </ol>
                    )}

                    <div className="seneora-tracking-details">
                      <div><span>Adresse de livraison</span><strong>{livraison.nom_destinataire} · {livraison.adresse}, {livraison.commune}, {livraison.region}</strong><small>{livraison.telephone}</small></div>
                      <div><span>Transporteur</span><strong>{livraison.transporteur || 'À attribuer'}</strong></div>
                      {livraison.numero_suivi && <div><span>Numéro de suivi</span><strong>{livraison.numero_suivi}</strong></div>}
                      {/* Les coordonnées du livreur ne sont montrées au client qu'après leur saisie par l'admin. */}
                      {livraison.livreur_nom && <div><span>Livreur</span><strong>{livraison.livreur_nom}</strong></div>}
                      {livraison.livreur_telephone && <div><span>Téléphone du livreur</span><strong><a href={`tel:${livraison.livreur_telephone}`}>{livraison.livreur_telephone}</a></strong></div>}
                    </div>
                  </> : <p className="seneora-tracking-pending">Les informations de livraison seront affichées dès leur enregistrement par la boutique.</p>}
                </section>

                <details className="seneora-tracking-items">
                  <summary>Voir les articles ({articles.length})</summary>
                  <ul>{articles.map((article, index) => <li key={`${article.id}-${index}`}><span>{article.name || 'Article'} × {article.quantite || 0}</span><strong>{formaterMontant(Number(article.price) * Number(article.quantite))}</strong></li>)}</ul>
                </details>

                {/* Le lien prépare le formulaire de contact avec la référence de cette commande. */}
                <div className="seneora-tracking-card-actions">
                  {retoursAnnulation[commande.id] && <p className={retoursAnnulation[commande.id].erreur ? 'seneora-cancel-feedback is-error' : 'seneora-cancel-feedback'} role={retoursAnnulation[commande.id].erreur ? 'alert' : 'status'}>{retoursAnnulation[commande.id].message}</p>}
                  {peutAnnuler && <button className="seneora-cancel-order-button" type="button" disabled={annulationEnCours !== null} onClick={() => setCommandeAnnulation(commande)}>Annuler cette commande</button>}
                  <Link className="seneora-tracking-contact-link" to={`/contact?commande=${commande.id}`}>
                    Une question sur cette commande ? Contacter SALMANE_UNIVERS <span aria-hidden="true">↗</span>
                  </Link>
                </div>
              </article>
            )
          })}
        </div>
      )}
      {commandeAnnulation && (
        <ConfirmationDialog
          title={`Annuler la commande n° ${commandeAnnulation.id} ?`}
          description={(
            <>
              <p>Cette annulation est définitive. La boutique sera avertie et un e-mail de confirmation vous sera envoyé.</p>
              {['paid', 'completed'].includes(commandeAnnulation.payment_status || '') && (
                <p className="is-warning">Le paiement en ligne est déjà confirmé. L’annulation ne déclenche pas automatiquement le remboursement ; la boutique devra le traiter manuellement auprès du prestataire.</p>
              )}
              {commandeAnnulation.payment_status === 'pending' && (
                <p className="is-warning">Si vous avez déjà validé le paiement en ligne, la boutique devra vérifier la transaction avant tout remboursement.</p>
              )}
            </>
          )}
          confirmLabel="Confirmer l’annulation"
          busy={annulationEnCours === commandeAnnulation.id}
          onCancel={() => setCommandeAnnulation(null)}
          onConfirm={() => void confirmerAnnulation()}
        />
      )}
    </main>
  )
}
