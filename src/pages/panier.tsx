import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePanier } from '../context/usePanier'
import { creerCheckoutPaytech } from '../Services/commandesService'
import type { DetailsLivraison } from '../Services/commandesService'
import Footer from '../composants/Footer'
import { useAuth } from '../context/useAuth'

const prix = (montant: number) => `${montant.toLocaleString('fr-FR')} FCFA`

export default function Panier() {
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const { items, retirerDuPanier, modifierQuantite, viderPanier, totalArticles, totalPrix } = usePanier()
  const [loading, setLoading] = useState(false)
  const [erreurCommande, setErreurCommande] = useState('')
  const [livraison, setLivraison] = useState<DetailsLivraison>({ nom: '', telephone: '', region: '', commune: '', adresse: '', instructions: '' })

  const fraisLivraison = totalPrix > 50000 ? 0 : 2500
  const totalFinal = totalPrix + fraisLivraison

  const commander = async () => {
    if (!user) {
      navigate('/login?next=%2Fpanier')
      return
    }
    setErreurCommande('')
    if (!livraison.nom.trim() || !livraison.telephone.trim() || !livraison.region || !livraison.commune.trim() || !livraison.adresse.trim()) {
      setErreurCommande('Complète les informations de livraison pour continuer.')
      return
    }
    setLoading(true)
    try {
      const checkout = await creerCheckoutPaytech({ items }, livraison)
      sessionStorage.setItem('seneora_commande_en_cours', String(checkout.commandeId))
      window.location.assign(checkout.checkoutUrl)
    } catch (error) {
      const message = error instanceof Error ? error.message.toLowerCase() : ''
      setErreurCommande(message.includes('payment_service_not_configured')
        ? 'Les clés PayTech ou l’adresse du site ne sont pas encore enregistrées dans Supabase.'
        : message.includes('function not found') || message.includes('paytech-create-checkout') || message.includes('failed to send a request')
          ? 'La fonction de paiement PayTech n’est pas encore déployée dans Supabase.'
          : message.includes('payment_provider_rejected_request')
            ? 'PayTech a refusé la demande. Vérifie les clés API et le mode test dans Supabase, puis consulte les journaux de la fonction.'
            : message.includes('payment_provider_unavailable')
              ? 'PayTech ne répond pas pour le moment. Réessaie plus tard.'
              : message.includes('order_could_not_be_created')
                ? 'La migration PayTech ou livraison manque dans Supabase, ou les informations de commande sont invalides.'
        : message.includes('stock') || message.includes('insufficient_stock')
          ? 'Le stock a changé. Modifie les quantités du panier puis réessaie.'
          : 'Le paiement n’a pas pu être préparé. Dans Supabase, ouvre Edge Functions → paytech-create-checkout → Logs pour voir la cause exacte.')
    } finally {
      setLoading(false)
    }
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
          {user && <div className="seneora-delivery-form">
            <p className="seneora-eyebrow">COORDONNÉES DE LIVRAISON</p>
            <label>Nom du destinataire *<input value={livraison.nom} placeholder={profile?.nom || 'Nom complet'} onChange={(event) => setLivraison((current) => ({ ...current, nom: event.target.value }))} autoComplete="name" /></label>
            <label>Téléphone *<input type="tel" value={livraison.telephone} onChange={(event) => setLivraison((current) => ({ ...current, telephone: event.target.value }))} placeholder="Ex. +221 77 000 00 00" autoComplete="tel" /></label>
            <label>Région *<select value={livraison.region} onChange={(event) => setLivraison((current) => ({ ...current, region: event.target.value }))}><option value="">Choisir une région</option>{['Dakar', 'Diourbel', 'Fatick', 'Kaffrine', 'Kaolack', 'Kédougou', 'Kolda', 'Louga', 'Matam', 'Saint-Louis', 'Sédhiou', 'Tambacounda', 'Thiès', 'Ziguinchor'].map((region) => <option key={region}>{region}</option>)}</select></label>
            <label>Commune / ville *<input value={livraison.commune} onChange={(event) => setLivraison((current) => ({ ...current, commune: event.target.value }))} autoComplete="address-level2" /></label>
            <label>Adresse détaillée *<textarea value={livraison.adresse} onChange={(event) => setLivraison((current) => ({ ...current, adresse: event.target.value }))} rows={3} autoComplete="street-address" /></label>
            <label>Instructions au livreur<input value={livraison.instructions} onChange={(event) => setLivraison((current) => ({ ...current, instructions: event.target.value }))} placeholder="Repère, étage, heure souhaitée…" /></label>
            {erreurCommande && <p className="seneora-form-error" role="alert">{erreurCommande}</p>}
          </div>}
          <p className="seneora-order-note">{user ? 'Le prix, les frais et le stock sont recalculés et vérifiés par le serveur avant le paiement.' : 'La connexion est nécessaire pour enregistrer et payer votre commande.'}</p>
          <button className="seneora-order-button" onClick={commander} disabled={loading}>{loading ? 'Préparation du paiement…' : user ? 'Continuer vers le paiement' : 'Se connecter pour commander'}<span aria-hidden="true">↗</span></button>
        </aside>
      </div>
      <Footer />
    </main>
  )
}
