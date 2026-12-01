import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Footer from '../composants/Footer'
import { useProduits } from '../hooks/useProduits'
import { usePanier } from '../context/usePanier'

const prix = (montant: number) => `${montant.toLocaleString('fr-FR')} FCFA`

export default function ProduitDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { produits, loading, erreur, recharger } = useProduits()
  const { ajouterAuPanier } = usePanier()
  const [ajoute, setAjoute] = useState(false)
  const produitId = Number(id)
  const produit = produits.find((item) => item.id === produitId)

  const ajouter = () => {
    if (!produit || produit.stock <= 0) return
    ajouterAuPanier({
      id: produit.id,
      name: produit.name,
      price: produit.price,
      image: produit.image,
      description: produit.description,
    })
    setAjoute(true)
    window.setTimeout(() => setAjoute(false), 1800)
  }

  if (loading) {
    return <main className="seneora-product-state" role="status">Chargement de la fiche produit…</main>
  }

  if (erreur) {
    return <main className="seneora-product-state"><p>{erreur}</p><button className="seneora-button seneora-button-dark" onClick={() => void recharger()}>Réessayer</button><Link to="/products">Retour à la boutique</Link></main>
  }

  if (!produit || !Number.isInteger(produitId)) {
    return <main className="seneora-product-state"><p className="seneora-eyebrow">SÉLECTION SENEORA</p><h1>Cette fragrance est introuvable.</h1><Link className="seneora-button seneora-button-dark" to="/products">Retour à la boutique</Link></main>
  }

  let libelleBoutonAjout = 'Ajouter au panier'
  if (produit.stock <= 0) libelleBoutonAjout = 'Indisponible'
  else if (ajoute) libelleBoutonAjout = 'Ajouté au panier ✓'

  return (
    <main className="seneora-page seneora-product-page">
      <nav className="seneora-product-breadcrumb" aria-label="Fil d’Ariane">
        <Link to="/">Accueil</Link><span aria-hidden="true">/</span><Link to="/products">Boutique</Link><span aria-hidden="true">/</span><span aria-current="page">{produit.name}</span>
      </nav>
      <section className="seneora-product-detail">
        <div className="seneora-product-detail-image"><img src={produit.image} alt={`Flacon du parfum ${produit.name}`} /></div>
        <div className="seneora-product-detail-copy">
          <p className="seneora-eyebrow">FRAGRANCE · {produit.categorie.toUpperCase()}</p>
          <h1>{produit.name}</h1>
          <p className="seneora-product-detail-price">{prix(produit.price)}</p>
          <div className="seneora-product-detail-rule" />
          <h2>À propos de cette fragrance</h2>
          <p className="seneora-product-description">{produit.description || 'Une fragrance sélectionnée par SENEORA.'}</p>
          <p className={`seneora-product-availability ${produit.stock > 0 ? 'is-available' : 'is-unavailable'}`}>
            <span aria-hidden="true">●</span>{produit.stock > 0 ? 'Disponible à la commande' : 'Actuellement indisponible'}
          </p>
          <button className="seneora-button seneora-button-dark seneora-product-add" onClick={ajouter} disabled={produit.stock <= 0}>
            {libelleBoutonAjout}
          </button>
          {ajoute && <p className="seneora-product-added" role="status">La fragrance a été ajoutée à votre panier.</p>}
          <button className="seneora-product-back" onClick={() => navigate('/panier')}>Voir mon panier <span aria-hidden="true">↗</span></button>
          <div className="seneora-product-detail-note"><strong>Livraison au Sénégal</strong><span>Dakar : généralement sous 24 h. Hors Dakar : environ 3 à 7 jours. Les frais sont affichés dans le panier avant le paiement.</span><Link to="/informations/livraison">Voir les détails de livraison</Link></div>
        </div>
      </section>
      <Footer />
    </main>
  )
}
