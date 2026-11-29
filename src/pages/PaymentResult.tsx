import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { usePanier } from '../context/usePanier'
import { supabase } from '../supabase'

type Paiement = { statut: 'pending' | 'completed' | 'failed' | 'cancelled'; url_recu: string | null; commande_id: number }

export default function PaymentResult() {
  const [params] = useSearchParams()
  const reference = params.get('reference')
  const { viderPanier } = usePanier()
  const [paiement, setPaiement] = useState<Paiement | null>(null)
  const [erreur, setErreur] = useState('')

  useEffect(() => {
    if (!reference) return
    let actif = true
    let essais = 0
    let intervalle: number | undefined
    const verifier = async () => {
      const { data, error } = await supabase.from('paiements').select('statut,url_recu,commande_id').eq('reference', reference).maybeSingle()
      if (!actif) return
      if (error) { setErreur('La confirmation du paiement est en cours. Actualisez cette page dans quelques instants.'); return }
      if (data) {
        const resultat = data as Paiement
        setPaiement(resultat)
        if (resultat.statut === 'completed') {
          viderPanier()
          window.sessionStorage.removeItem('seneora_commande_en_cours')
          if (intervalle) window.clearInterval(intervalle)
        } else if (resultat.statut === 'failed' || resultat.statut === 'cancelled') {
          if (intervalle) window.clearInterval(intervalle)
        }
      }
      essais += 1
      if (essais >= 20 && intervalle) window.clearInterval(intervalle)
    }
    void verifier()
    intervalle = window.setInterval(() => { void verifier() }, 3000)
    return () => { actif = false; if (intervalle) window.clearInterval(intervalle) }
  }, [reference, viderPanier])

  const paye = paiement?.statut === 'completed'
  const echoue = paiement?.statut === 'failed' || paiement?.statut === 'cancelled'
  return <main className="seneora-payment-result">
    <div className="seneora-payment-card">
      <p className="seneora-eyebrow">SENEORA · COMMANDE</p>
      <span className={`seneora-payment-icon ${paye ? 'is-success' : echoue ? 'is-error' : ''}`} aria-hidden="true">{paye ? '✓' : echoue ? '!' : '…'}</span>
      <h1>{paye ? 'Paiement confirmé' : echoue ? 'Paiement non abouti' : 'Vérification du paiement'}</h1>
      <p>{paye ? `Merci pour votre commande${paiement ? ` n° ${paiement.commande_id}` : ''}. La boutique prépare votre livraison.` : echoue ? 'La transaction a été annulée ou refusée. Vous pouvez réessayer depuis votre panier.' : !reference ? 'Aucune référence de transaction n’a été reçue. Vérifiez votre commande ou contactez la boutique.' : erreur || 'Nous attendons la confirmation sécurisée de PayTech. Cette page se met à jour automatiquement.'}</p>
      {paiement?.url_recu && paye && <a className="seneora-payment-receipt" href={paiement.url_recu} target="_blank" rel="noreferrer">Voir le reçu de paiement ↗</a>}
      <Link className="seneora-button seneora-button-dark" to={paye ? '/' : '/panier'}>{paye ? 'Retour à la boutique' : 'Retour au panier'}</Link>
    </div>
  </main>
}
