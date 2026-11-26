import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePanier } from '../context/usePanier'
import { sauvegarderCommande } from '../Services/commandesService'
import Footer from '../composants/Footer'
import { useAuth } from '../context/useAuth'

const prix = (montant: number) => `${montant.toLocaleString('fr-FR')} FCFA`

export default function Panier() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { items, retirerDuPanier, modifierQuantite, viderPanier, totalArticles, totalPrix } = usePanier()
  const [loading, setLoading] = useState(false)
  const [commande, setCommande] = useState(false)

  const fraisLivraison = totalPrix > 50000 ? 0 : 2500
  const totalFinal = totalPrix + fraisLivraison

  const commander = async () => {
    if (!user) {
      navigate('/login?next=%2Fpanier')
      return
    }
    setLoading(true)
    try {
      await sauvegarderCommande({ items })
      viderPanier()
      setCommande(true)
    } catch {
      window.alert("Erreur lors de l'enregistrement de la commande. Réessayez.")
    } finally {
      setLoading(false)
    }
  }

  if (commande) {
    return (
      <main className="seneora-page seneora-cart-page">
        <section className="seneora-cart-state">
          <span className="seneora-cart-success-icon" aria-hidden="true">✓</span>
          <p className="seneora-eyebrow">DEMANDE ENREGISTRÉE</p>
          <h1>Merci pour votre commande.</h1>
          <p>Votre demande a bien été transmise. Notre équipe vous contactera pour confirmer les détails.</p>
          <div className="seneora-cart-state-actions"><button className="seneora-button seneora-button-dark" onClick={() => navigate('/products')}>Continuer mes achats <span aria-hidden="true">↗</span></button><button className="seneora-text-link" onClick={() => navigate('/')}>Retour à l’accueil</button></div>
        </section>
        <Footer />
      </main>
    )
  }

  if (items.length === 0) {
    return (
      <main className="seneora-page seneora-cart-page">
        <section className="seneora-cart-heading"><p className="seneora-eyebrow">VOTRE SÉLECTION</p><h1>Le panier</h1><p>Les parfums que vous aimez, réunis au même endroit.</p></section>
        <section className="seneora-cart-state seneora-cart-empty"><span className="seneora-cart-empty-icon" aria-hidden="true">○</span><h2>Votre panier est encore vide.</h2><p>Explorez la collection et ajoutez vos fragrances préférées.</p><button className="seneora-button seneora-button-dark" onClick={() => navigate('/products')}>Découvrir la boutique <span aria-hidden="true">↗</span></button></section>
        <Footer />
      </main>
    )
  }

  return (
    <main className="seneora-page seneora-cart-page">
      <section className="seneora-cart-heading"><p className="seneora-eyebrow">VOTRE SÉLECTION</p><h1>Le panier</h1><p>{totalArticles} article{totalArticles > 1 ? 's' : ''} dans votre sélection</p></section>
      <div className="seneora-cart-layout">
        <section className="seneora-cart-items" aria-label="Articles dans votre panier">
          <div className="seneora-cart-list-heading"><h2>Vos articles <span>({totalArticles})</span></h2><button onClick={viderPanier}>Vider le panier</button></div>
          {items.map((item) => (
            <article className="seneora-cart-item" key={item.id}>
              <img src={item.image} alt={item.name} />
              <div className="seneora-cart-item-copy"><p className="seneora-cart-item-label">SENEORA</p><h3>{item.name}</h3><p className="seneora-cart-item-description">{item.description}</p><strong>{prix(item.price)}</strong></div>
              <div className="seneora-cart-item-controls">
                <div className="seneora-quantity-control" aria-label={`Quantité de ${item.name}`}><button onClick={() => modifierQuantite(item.id, item.quantite - 1)} aria-label={`Réduire la quantité de ${item.name}`}>−</button><span aria-live="polite">{item.quantite}</span><button onClick={() => modifierQuantite(item.id, item.quantite + 1)} aria-label={`Augmenter la quantité de ${item.name}`}>+</button></div>
                <strong className="seneora-cart-line-total">{prix(item.price * item.quantite)}</strong>
                <button className="seneora-cart-remove" onClick={() => retirerDuPanier(item.id)}>Retirer</button>
              </div>
            </article>
          ))}
          <button className="seneora-cart-continue" onClick={() => navigate('/products')}>← Continuer mes achats</button>
        </section>

        <aside className="seneora-cart-summary">
          <p className="seneora-eyebrow">RÉCAPITULATIF</p><h2>Total de la commande</h2>
          <div className="seneora-summary-lines"><div><span>Sous-total</span><strong>{prix(totalPrix)}</strong></div><div><span>Livraison</span><strong>{fraisLivraison === 0 ? 'Offerte' : prix(fraisLivraison)}</strong></div></div>
          {fraisLivraison > 0 && <p className="seneora-shipping-note">Livraison offerte dès 50 000 FCFA d’achat.</p>}
          <div className="seneora-summary-total"><span>Total à régler</span><strong>{prix(totalFinal)}</strong></div>
          <button className="seneora-order-button" onClick={commander} disabled={loading}>{loading ? 'Enregistrement en cours…' : user ? 'Envoyer ma demande' : 'Se connecter pour commander'}<span aria-hidden="true">↗</span></button>
          <p className="seneora-order-note">{user ? 'Le prix, les frais et le stock sont vérifiés au moment de la commande.' : 'La connexion est nécessaire pour enregistrer et suivre votre commande.'}</p>
        </aside>
      </div>
      <Footer />
    </main>
  )
}
