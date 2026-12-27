import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { usePanier } from '../context/usePanier'
import { creerCommande } from '../Services/commandesService'
import type { DetailsLivraison, ModePaiement } from '../Services/commandesService'
import Footer from '../composants/Footer'
import { useAuth } from '../context/useAuth'
import { SENEORA_WHATSAPP_URL } from '../config/contact'
import { normaliserTelephoneSenegal } from '../../supabase/functions/_shared/telephone'

const prix = (montant: number) => `${montant.toLocaleString('fr-FR')} FCFA`

export default function Panier() {
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const { items, retirerDuPanier, modifierQuantite, viderPanier, totalArticles, totalPrix } = usePanier()
  const [loading, setLoading] = useState(false)
  const [erreurCommande, setErreurCommande] = useState('')
  const [commandeEnregistree, setCommandeEnregistree] = useState<number | null>(null)
  const [erreursLivraison, setErreursLivraison] = useState<Partial<Record<keyof DetailsLivraison, string>>>({})
  const [livraison, setLivraison] = useState<DetailsLivraison>({ nom: '', telephone: '', region: '', commune: '', adresse: '', instructions: '' })
  const [modePaiement, setModePaiement] = useState<ModePaiement>('naboopay')

  const fraisLivraison = livraison.region ? livraison.region === 'Dakar' ? 2000 : 3000 : null
  const totalFinal = totalPrix + (fraisLivraison ?? 0)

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
    const telephone = normaliserTelephoneSenegal(livraisonFinale.telephone)
    if (!telephone) erreurs.telephone = 'Saisissez un numéro sénégalais valide : 9 chiffres, avec ou sans +221.'
    else livraisonFinale.telephone = telephone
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
      const checkout = await creerCommande({ items }, livraisonFinale, modePaiement)
      if (checkout.paiementAReception) {
        setCommandeEnregistree(checkout.commandeId)
        viderPanier()
        return
      }
      if (!checkout.checkoutUrl) throw new Error('payment_checkout_url_missing')
      sessionStorage.setItem('seneora_commande_en_cours', String(checkout.commandeId))
      window.location.assign(checkout.checkoutUrl)
    } catch (error) {
      const message = error instanceof Error ? error.message.toLowerCase() : ''
      setErreurCommande(message.includes('invalid_delivery_phone')
        ? 'Le numéro de téléphone doit être un numéro sénégalais valide, avec 9 chiffres et éventuellement le préfixe +221.'
        : message.includes('payment_service_not_configured')
          ? 'La clé NabooPay ou l’adresse du site ne sont pas encore enregistrées dans Supabase.'
          : message.includes('function not found') || message.includes('naboopay-create-checkout') || message.includes('failed to send a request')
            ? 'La fonction de paiement NabooPay n’est pas encore déployée dans Supabase.'
            : message.includes('payment_provider_rejected_request')
              ? 'NabooPay a refusé la demande. Vérifie la clé API dans Supabase et consulte les journaux de la fonction.'
              : message.includes('payment_provider_unavailable')
                ? 'NabooPay ne répond pas ou la demande n’a pas pu être confirmée. Consulte Mes commandes avant de réessayer afin d’éviter un paiement en double.'
                : message.includes('payment_provider_invalid_response') || message.includes('checkout_created_but_not_saved')
                  ? 'NabooPay a peut-être créé le paiement, mais le site n’a pas pu le confirmer. Consulte Mes commandes et contacte la boutique avant de réessayer.'
                : message.includes('order_could_not_be_created')
                  ? 'La migration NabooPay ou livraison manque dans Supabase, ou les informations de commande sont invalides.'
                  : message.includes('stock') || message.includes('insufficient_stock')
                    ? 'Le stock a changé. Modifie les quantités du panier puis réessaie.'
                    : 'Le paiement n’a pas pu être préparé. Dans Supabase, ouvre Edge Functions → naboopay-create-checkout → Logs pour voir la cause exacte.')
    } finally {
      setLoading(false)
    }
  }

  if (items.length === 0) {
    return (
      <main className="seneora-page seneora-cart-page">
        <section className="seneora-cart-heading"><p className="seneora-eyebrow">VOTRE SÉLECTION</p><h1>Le panier</h1><p>Les parfums que vous aimez, réunis au même endroit.</p></section>
        {commandeEnregistree
          ? <section className="seneora-cart-state" role="status"><p className="seneora-eyebrow">COMMANDE ENREGISTRÉE · N° {commandeEnregistree}</p><h2>Merci pour votre commande.</h2><p>Le règlement est à effectuer à la réception, en espèces ou par mobile money. La boutique confirmera le paiement après vérification.</p><Link className="seneora-button seneora-button-dark" to="/mes-commandes">Suivre ma commande <span aria-hidden="true">↗</span></Link></section>
          : <section className="seneora-cart-state seneora-cart-empty"><span className="seneora-cart-empty-icon" aria-hidden="true">○</span><h2>Votre panier est encore vide.</h2><p>Explorez la collection et ajoutez vos fragrances préférées.</p><button className="seneora-button seneora-button-dark" onClick={() => navigate('/products')}>Découvrir la boutique <span aria-hidden="true">↗</span></button></section>}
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
              <div className="seneora-cart-item-copy"><p className="seneora-cart-item-label">SALMANE_UNIVERS</p><h3>{item.name}</h3><p className="seneora-cart-item-description">{item.description}</p><strong>{prix(item.price)}</strong></div>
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
          <div className="seneora-summary-lines"><div><span>Sous-total</span><strong>{prix(totalPrix)}</strong></div><div><span>Livraison</span><strong>{fraisLivraison === null ? 'À calculer' : prix(fraisLivraison)}</strong></div></div>
          <p className="seneora-shipping-note">{fraisLivraison === null ? 'Choisissez une région pour calculer les frais : 2 000 FCFA à Dakar, 3 000 FCFA ailleurs au Sénégal.' : livraison.region === 'Dakar' ? 'Livraison dans la région de Dakar : 2 000 FCFA.' : 'Livraison hors de la région de Dakar : 3 000 FCFA.'}</p>
          <div className="seneora-summary-total"><span>{modePaiement === 'naboopay' ? 'Total à payer en ligne' : 'Total à régler à la réception'}</span><strong>{prix(totalFinal)}</strong></div>
          {user && <form id="seneora-delivery-checkout" className="seneora-delivery-form" onSubmit={(event) => { event.preventDefault(); void commander() }}>
            <p className="seneora-eyebrow">COORDONNÉES DE LIVRAISON</p>
            <p className="seneora-delivery-hint">Ces coordonnées sont celles de la personne qui recevra le colis.</p>
            <label>Nom du destinataire *<input name="nom" aria-invalid={Boolean(erreursLivraison.nom)} aria-describedby={erreursLivraison.nom ? 'erreur-livraison-nom' : undefined} value={livraison.nom || profile?.nom || ''} placeholder="Nom complet" onChange={(event) => modifierLivraison('nom', event.target.value)} autoComplete="name" />{erreursLivraison.nom && <span id="erreur-livraison-nom" className="seneora-field-error" role="alert">{erreursLivraison.nom}</span>}</label>
            <label>Téléphone *<input name="telephone" aria-invalid={Boolean(erreursLivraison.telephone)} aria-describedby={erreursLivraison.telephone ? 'erreur-livraison-telephone' : undefined} type="tel" value={livraison.telephone} onChange={(event) => modifierLivraison('telephone', event.target.value)} placeholder="Ex. 77 000 00 00 ou +221 77 000 00 00" autoComplete="tel" inputMode="tel" />{erreursLivraison.telephone && <span id="erreur-livraison-telephone" className="seneora-field-error" role="alert">{erreursLivraison.telephone}</span>}</label>
            <label>Région *<select name="region" aria-invalid={Boolean(erreursLivraison.region)} aria-describedby={erreursLivraison.region ? 'erreur-livraison-region' : undefined} value={livraison.region} onChange={(event) => modifierLivraison('region', event.target.value)}><option value="">Choisir une région</option>{['Dakar', 'Diourbel', 'Fatick', 'Kaffrine', 'Kaolack', 'Kédougou', 'Kolda', 'Louga', 'Matam', 'Saint-Louis', 'Sédhiou', 'Tambacounda', 'Thiès', 'Ziguinchor'].map((region) => <option key={region}>{region}</option>)}</select>{erreursLivraison.region && <span id="erreur-livraison-region" className="seneora-field-error" role="alert">{erreursLivraison.region}</span>}</label>
            <p className="seneora-delivery-estimate" role="status">{livraison.region ? livraison.region === 'Dakar' ? 'Délai indicatif à Dakar : généralement sous 24 h après confirmation.' : 'Délai indicatif hors Dakar : environ 3 à 7 jours après confirmation.' : 'Délais indicatifs : Dakar généralement sous 24 h; autres régions environ 3 à 7 jours.'}</p>
            <label>Commune / ville *<input name="commune" aria-invalid={Boolean(erreursLivraison.commune)} aria-describedby={erreursLivraison.commune ? 'erreur-livraison-commune' : undefined} value={livraison.commune} onChange={(event) => modifierLivraison('commune', event.target.value)} autoComplete="address-level2" />{erreursLivraison.commune && <span id="erreur-livraison-commune" className="seneora-field-error" role="alert">{erreursLivraison.commune}</span>}</label>
            <label>Adresse détaillée *<textarea name="adresse" aria-invalid={Boolean(erreursLivraison.adresse)} aria-describedby={erreursLivraison.adresse ? 'erreur-livraison-adresse' : undefined} value={livraison.adresse} onChange={(event) => modifierLivraison('adresse', event.target.value)} rows={3} autoComplete="street-address" />{erreursLivraison.adresse && <span id="erreur-livraison-adresse" className="seneora-field-error" role="alert">{erreursLivraison.adresse}</span>}</label>
            <label>Instructions au livreur<input name="instructions" value={livraison.instructions} onChange={(event) => modifierLivraison('instructions', event.target.value)} placeholder="Repère, étage, heure souhaitée…" /></label>
            <fieldset className="seneora-payment-choice">
              <legend>Mode de paiement *</legend>
              <label><input type="radio" name="modePaiement" value="naboopay" checked={modePaiement === 'naboopay'} onChange={() => setModePaiement('naboopay')} /> Payer en ligne (Wave ou Orange Money via NabooPay)</label>
              <label><input type="radio" name="modePaiement" value="cash_on_delivery" checked={modePaiement === 'cash_on_delivery'} onChange={() => setModePaiement('cash_on_delivery')} /> Payer en espèces à la réception</label>
              <label><input type="radio" name="modePaiement" value="mobile_money_on_delivery" checked={modePaiement === 'mobile_money_on_delivery'} onChange={() => setModePaiement('mobile_money_on_delivery')} /> Payer par mobile money à la réception</label>
            </fieldset>
            {erreurCommande && <p className="seneora-form-error" role="alert">{erreurCommande}</p>}
          </form>}
          <p className="seneora-order-note">{user ? modePaiement === 'naboopay' ? 'Le paiement NabooPay sera confirmé avant la préparation de la commande.' : 'Le règlement sera effectué au livreur après réception de la commande. Le paiement sera confirmé manuellement par la boutique.' : 'Connectez-vous ou créez un compte pour enregistrer vos coordonnées et suivre votre commande.'}</p>
          <a className="seneora-cart-help" href={SENEORA_WHATSAPP_URL} target="_blank" rel="noreferrer">Une question sur la livraison ? Écrivez-nous sur WhatsApp.</a>
          {user
            ? <button className="seneora-order-button" type="submit" form="seneora-delivery-checkout" disabled={loading}>{loading ? 'Enregistrement en cours…' : modePaiement === 'naboopay' ? 'Continuer vers le paiement sécurisé' : 'Confirmer la commande'}<span aria-hidden="true">↗</span></button>
            : <button className="seneora-order-button" type="button" onClick={commander} disabled={loading}>Se connecter pour continuer<span aria-hidden="true">↗</span></button>}
        </aside>
      </div>
      <Footer />
    </main>
  )
}
