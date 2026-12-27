import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { usePanier } from '../context/usePanier'
import { supabase } from '../supabase'
import { SENEORA_WHATSAPP_URL } from '../config/contact'

type Paiement = { statut: 'pending' | 'completed' | 'failed' | 'cancelled'; url_recu: string | null; commande_id: number }

export default function PaymentResult() {
  const [params] = useSearchParams()
  const reference = params.get('reference')
  const { viderPanier } = usePanier()
  const [paiement, setPaiement] = useState<Paiement | null>(null)
  const [erreur, setErreur] = useState('')
  const [delaiAtteint, setDelaiAtteint] = useState(false)

  useEffect(() => {
    if (!reference) return
    let actif = true
    let essais = 0
    const verifier = async () => {
      essais += 1
      const { data, error } = await supabase.from('paiements').select('statut,url_recu,commande_id').eq('reference', reference).maybeSingle()
      if (!actif) return
      if (error) {
        setErreur('La confirmation du paiement est toujours en cours. Consultez vos commandes dans quelques instants.')
        if (essais >= 20) {
          setDelaiAtteint(true)
          if (intervalle) window.clearInterval(intervalle)
        }
        return
      }
      if (data) {
        const resultat = data as Paiement
        setPaiement(resultat)
        setErreur('')
        if (resultat.statut === 'completed') {
          viderPanier()
          window.sessionStorage.removeItem('seneora_commande_en_cours')
          if (intervalle) window.clearInterval(intervalle)
        } else if (resultat.statut === 'failed' || resultat.statut === 'cancelled') {
          if (intervalle) window.clearInterval(intervalle)
        }
      }
      if (essais >= 20) {
        setDelaiAtteint(true)
        if (intervalle) window.clearInterval(intervalle)
      }
    }
    const intervalle = window.setInterval(() => { void verifier() }, 3000)
    void verifier()
    return () => { actif = false; window.clearInterval(intervalle) }
  }, [reference, viderPanier])

  const paye = paiement?.statut === 'completed'
  const echoue = paiement?.statut === 'failed' || paiement?.statut === 'cancelled'
  return <main className="seneora-payment-result">
    <div className="seneora-payment-card">
      <p className="seneora-eyebrow">SALMANE_UNIVERS · COMMANDE</p>
      <span className={`seneora-payment-icon ${paye ? 'is-success' : echoue ? 'is-error' : ''}`} aria-hidden="true">{paye ? '✓' : echoue ? '!' : '…'}</span>
      <h1>{paye ? 'Paiement confirmé' : echoue ? 'Paiement non abouti' : 'Vérification du paiement'}</h1>
      <p>{paye ? `Merci pour votre commande${paiement ? ` n° ${paiement.commande_id}` : ''}. La boutique prépare votre livraison.` : echoue ? 'La transaction a été annulée ou refusée. Vous pouvez réessayer depuis votre panier.' : !reference ? 'Aucune référence de transaction n’a été reçue. Vérifiez votre commande ou contactez la boutique.' : delaiAtteint ? 'NabooPay n’a pas encore confirmé le résultat. Vérifiez Mes commandes et contactez la boutique avant de relancer un paiement.' : erreur || 'Nous attendons la confirmation sécurisée de NabooPay. Cette page se met à jour automatiquement.'}</p>
      {paiement?.url_recu && paye && <a className="seneora-payment-receipt" href={paiement.url_recu} target="_blank" rel="noreferrer">Voir le reçu de paiement ↗</a>}
      {paye
        ? <Link className="seneora-button seneora-button-dark" to="/mes-commandes">Suivre ma commande</Link>
        : !echoue && reference
          ? <Link className="seneora-button seneora-button-dark" to="/mes-commandes">Consulter mes commandes</Link>
          : <Link className="seneora-button seneora-button-dark" to="/panier">Retour au panier</Link>}
      {paiement?.commande_id && <Link className="seneora-payment-help" to={`/contact?commande=${paiement.commande_id}`}>Besoin d’aide ? Contacter SALMANE_UNIVERS au sujet de cette commande</Link>}
      <a className="seneora-payment-help" href={SENEORA_WHATSAPP_URL} target="_blank" rel="noreferrer">Contacter SALMANE_UNIVERS sur WhatsApp</a>
    </div>
  </main>
}
