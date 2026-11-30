import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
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
  cancelled: 'Annulé', refunded: 'Remboursé', untracked: 'Non renseigné',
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
        supabase.from('commandes').select('id,items,total,frais_livraison,statut,payment_status,date').order('date', { ascending: false }),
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

  if (authLoading || (!user && !erreur)) {
    return <main className="seneora-tracking-page"><p className="seneora-tracking-loading" role="status">Vérification de votre compte…</p></main>
  }

  return (
    <main className="seneora-tracking-page">
      <header className="seneora-tracking-heading">
        <p className="seneora-eyebrow">VOTRE ESPACE SENEORA</p>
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
            const paiementConfirme = statutPaiement === 'paid' || statutPaiement === 'completed'
            const paiementEchoue = statutPaiement === 'failed' || statutPaiement === 'cancelled'

            return (
              <article className="seneora-tracking-card" key={commande.id}>
                <div className="seneora-tracking-order-head">
                  <div><p className="seneora-eyebrow">COMMANDE N° {commande.id}</p><h2>{formaterDate(commande.date)}</h2></div>
                  <div className="seneora-tracking-total"><span>{paiementConfirme ? 'Total réglé' : 'Total de la commande'}</span><strong>{formaterMontant(commande.total)}</strong></div>
                </div>

                <div className="seneora-tracking-payment">
                  <span>Paiement</span><strong>{libellesPaiement[statutPaiement] || statutPaiement}</strong>
                  <span>Commande</span><strong>{commande.statut || 'En attente'}</strong>
                </div>

                {/* Le statut pending signifie que PayTech n'a pas encore confirmé le paiement. */}
                {paiementEnAttente && <div className="seneora-tracking-payment-notice is-pending" role="status"><strong>Paiement en attente de confirmation</strong><p>Nous attendons la confirmation de PayTech. Votre commande sera préparée dès que le paiement sera validé. Si vous venez de payer, patientez quelques instants puis actualisez cette page.</p></div>}
                {paiementConfirme && <div className="seneora-tracking-payment-notice is-paid" role="status"><strong>Paiement confirmé</strong><p>Votre paiement est validé. La boutique peut maintenant préparer votre commande.</p></div>}
                {paiementEchoue && <div className="seneora-tracking-payment-notice is-failed" role="status"><strong>Paiement non confirmé</strong><p>Cette commande n’a pas été validée. Contactez SENEORA avant de repasser commande afin d’éviter un doublon.</p></div>}

                <section className="seneora-tracking-delivery" aria-label={`Suivi de livraison de la commande ${commande.id}`}>
                  <div className="seneora-tracking-section-title"><div><p className="seneora-eyebrow">LIVRAISON</p><h3>{livraison?.statut || 'En attente de préparation'}</h3></div>
                    {livraison?.livree_le && <time dateTime={livraison.livree_le}>Livrée le {formaterDate(livraison.livree_le)}</time>}
                  </div>
                  {livraison?.date_livraison_estimee && <p className="seneora-tracking-estimate">Livraison estimée le <strong>{formaterDateEstimee(livraison.date_livraison_estimee)}</strong></p>}

                  {livraison ? <>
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
                  <Link className="seneora-tracking-contact-link" to={`/contact?commande=${commande.id}`}>
                    Une question sur cette commande ? Contacter SENEORA <span aria-hidden="true">↗</span>
                  </Link>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </main>
  )
}
