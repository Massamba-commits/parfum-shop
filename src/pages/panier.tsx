import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePanier } from '../context/usePanier'
import { creerCheckoutPaytech } from '../Services/commandesService'
import type { DetailsLivraison } from '../Services/commandesService'
import Footer from '../composants/Footer'
import { useAuth } from '../context/useAuth'
import { SENEORA_WHATSAPP_URL } from '../config/contact'

const prix = (montant: number) => `${montant.toLocaleString('fr-FR')} FCFA`

export default function Panier() {
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const { items, retirerDuPanier, modifierQuantite, viderPanier, totalArticles, totalPrix } = usePanier()
  const [loading, setLoading] = useState(false)
  const [erreurCommande, setErreurCommande] = useState('')
  const [erreursLivraison, setErreursLivraison] = useState<Partial<Record<keyof DetailsLivraison, string>>>({})
  const [livraison, setLivraison] = useState<DetailsLivraison>({ nom: '', telephone: '', region: '', commune: '', adresse: '', instructions: '' })

  const fraisLivraison = totalPrix > 50000 ? 0 : 2500
  const totalFinal = totalPrix + fraisLivraison

  const modifierLivraison = (champ: keyof DetailsLivraison, valeur: string) => {
    setLivraison((current) => ({ ...current, [champ]: valeur }))
    setErreursLivraison((current) => ({ ...current, [champ]: '' }))
  }

  const commander = async () => {
    if (!user) {
      navigate('/login?next=%2Fpanier')
      return
    }
    setErreurCommande('')
    const livraisonFinale = { ...livraison, nom: livraison.nom.trim() || profile?.nom?.trim() || '' }
    const erreurs: typeof erreursLivraison = {}
    if (!livraisonFinale.nom) erreurs.nom = 'Indiquez le nom de la personne qui recevra le colis.'
    if (!livraisonFinale.telephone.trim()) erreurs.telephone = 'Indiquez un numéro où le livreur peut vous joindre.'
    if (!livraisonFinale.region) erreurs.region = 'Choisissez la région de livraison.'
    if (!livraisonFinale.commune.trim()) erreurs.commune = 'Indiquez la commune ou la ville.'
    if (!livraisonFinale.adresse.trim()) erreurs.adresse = 'Indiquez une adresse ou un repère de livraison.'
    setErreursLivraison(erreurs)
    if (Object.values(erreurs).some(Boolean)) {
      const premierChamp = Object.keys(erreurs)[0]
      document.querySelector<HTMLElement>(`[name="${premierChamp}"]`)?.focus()
      return
    }
    setLoading(true)
    try {
      const checkout = await creerCheckoutPaytech({ items }, livraisonFinale)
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
      <nav className="seneora-checkout-steps" aria-label="Étapes de commande">
        <span className="is-current"><b>1</b> Panier</span><span aria-hidden="true">›</span><span><b>2</b> Livraison</span><span aria-hidden="true">›</span><span><b>3</b> Paiement sécurisé</span>
      </nav>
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
          <div className="seneora-summary-products" aria-label="Détail des articles">
            {items.map((item) => <div key={item.id}><span>{item.quantite} × {item.name}</span><strong>{prix(item.price * item.quantite)}</strong></div>)}
          </div>
          <div className="seneora-summary-lines"><div><span>Sous-total</span><strong>{prix(totalPrix)}</strong></div><div><span>Livraison</span><strong>{fraisLivraison === 0 ? 'Offerte' : prix(fraisLivraison)}</strong></div></div>
          {fraisLivraison > 0 && <p className="seneora-shipping-note">La livraison est offerte au-delà de 50 000 FCFA d’achat. Plus que {prix(50001 - totalPrix)} pour en bénéficier.</p>}
          {fraisLivraison === 0 && <p className="seneora-shipping-note is-free">La livraison est offerte pour cette commande.</p>}
          <div className="seneora-summary-total"><span>Total à régler</span><strong>{prix(totalFinal)}</strong></div>
          {user && <form id="seneora-delivery-checkout" className="seneora-delivery-form" onSubmit={(event) => { event.preventDefault(); void commander() }}>
            <p className="seneora-eyebrow">COORDONNÉES DE LIVRAISON</p>
            <p className="seneora-delivery-hint">Ces coordonnées sont celles de la personne qui recevra le colis.</p>
            <label>Nom du destinataire *<input name="nom" aria-invalid={Boolean(erreursLivraison.nom)} aria-describedby={erreursLivraison.nom ? 'erreur-livraison-nom' : undefined} value={livraison.nom || profile?.nom || ''} placeholder="Nom complet" onChange={(event) => modifierLivraison('nom', event.target.value)} autoComplete="name" />{erreursLivraison.nom && <span id="erreur-livraison-nom" className="seneora-field-error" role="alert">{erreursLivraison.nom}</span>}</label>
            <label>Téléphone *<input name="telephone" aria-invalid={Boolean(erreursLivraison.telephone)} aria-describedby={erreursLivraison.telephone ? 'erreur-livraison-telephone' : undefined} type="tel" value={livraison.telephone} onChange={(event) => modifierLivraison('telephone', event.target.value)} placeholder="Ex. +221 77 000 00 00" autoComplete="tel" inputMode="tel" />{erreursLivraison.telephone && <span id="erreur-livraison-telephone" className="seneora-field-error" role="alert">{erreursLivraison.telephone}</span>}</label>
            <label>Région *<select name="region" aria-invalid={Boolean(erreursLivraison.region)} aria-describedby={erreursLivraison.region ? 'erreur-livraison-region' : undefined} value={livraison.region} onChange={(event) => modifierLivraison('region', event.target.value)}><option value="">Choisir une région</option>{['Dakar', 'Diourbel', 'Fatick', 'Kaffrine', 'Kaolack', 'Kédougou', 'Kolda', 'Louga', 'Matam', 'Saint-Louis', 'Sédhiou', 'Tambacounda', 'Thiès', 'Ziguinchor'].map((region) => <option key={region}>{region}</option>)}</select>{erreursLivraison.region && <span id="erreur-livraison-region" className="seneora-field-error" role="alert">{erreursLivraison.region}</span>}</label>
            <p className="seneora-delivery-estimate" role="status">{livraison.region ? livraison.region === 'Dakar' ? 'Délai indicatif à Dakar : généralement sous 24 h après confirmation.' : 'Délai indicatif hors Dakar : environ 3 à 7 jours après confirmation.' : 'Délais indicatifs : Dakar généralement sous 24 h; autres régions environ 3 à 7 jours.'}</p>
            <label>Commune / ville *<input name="commune" aria-invalid={Boolean(erreursLivraison.commune)} aria-describedby={erreursLivraison.commune ? 'erreur-livraison-commune' : undefined} value={livraison.commune} onChange={(event) => modifierLivraison('commune', event.target.value)} autoComplete="address-level2" />{erreursLivraison.commune && <span id="erreur-livraison-commune" className="seneora-field-error" role="alert">{erreursLivraison.commune}</span>}</label>
            <label>Adresse détaillée *<textarea name="adresse" aria-invalid={Boolean(erreursLivraison.adresse)} aria-describedby={erreursLivraison.adresse ? 'erreur-livraison-adresse' : undefined} value={livraison.adresse} onChange={(event) => modifierLivraison('adresse', event.target.value)} rows={3} autoComplete="street-address" />{erreursLivraison.adresse && <span id="erreur-livraison-adresse" className="seneora-field-error" role="alert">{erreursLivraison.adresse}</span>}</label>
            <label>Instructions au livreur<input name="instructions" value={livraison.instructions} onChange={(event) => modifierLivraison('instructions', event.target.value)} placeholder="Repère, étage, heure souhaitée…" /></label>
            {erreurCommande && <p className="seneora-form-error" role="alert">{erreurCommande}</p>}
          </form>}
          <p className="seneora-order-note">{user ? 'Vous serez redirigé vers PayTech pour choisir votre moyen de paiement. Le paiement est confirmé par PayTech avant validation de la commande.' : 'Connectez-vous ou créez un compte pour enregistrer vos coordonnées et suivre votre commande.'}</p>
          <a className="seneora-cart-help" href={SENEORA_WHATSAPP_URL} target="_blank" rel="noreferrer">Une question sur la livraison ? Écrivez-nous sur WhatsApp.</a>
          {user
            ? <button className="seneora-order-button" type="submit" form="seneora-delivery-checkout" disabled={loading}>{loading ? 'Préparation du paiement…' : 'Continuer vers le paiement sécurisé'}<span aria-hidden="true">↗</span></button>
            : <button className="seneora-order-button" type="button" onClick={commander} disabled={loading}>Se connecter pour continuer<span aria-hidden="true">↗</span></button>}
        </aside>
      </div>
      <Footer />
    </main>
  )
}
