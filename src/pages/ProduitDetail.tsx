import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Footer from '../composants/Footer'
import { useProduits } from '../hooks/useProduits'
import { useWishlist } from '../hooks/useWishlist'
import { usePanier } from '../context/usePanier'

const prix = (montant: number) => `${montant.toLocaleString('fr-FR')} FCFA`

export default function ProduitDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { produits, loading, erreur, recharger } = useProduits()
  const { ajouterAuPanier } = usePanier()
  const { ajouter: ajouterWishlist, retirer: retirerWishlist, estDansWishlist } = useWishlist()
  const [ajoute, setAjoute] = useState(false)
  const produitId = Number(id)
  const produit = produits.find((item) => item.id === produitId)

  useEffect(() => {
    if (produit) document.title = `${produit.name} · SALMANE_UNIVERS`
    else document.title = 'Article introuvable · SALMANE_UNIVERS'
  }, [produit])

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
    return <main className="seneora-product-state"><p className="seneora-eyebrow">SALMANE_UNIVERS · BOUTIQUE</p><h1>Cet article est introuvable.</h1><Link className="seneora-button seneora-button-dark" to="/products">Retour à la boutique</Link></main>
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
        <div className="seneora-product-detail-image"><img src={produit.image} alt={produit.name} /></div>
        <div className="seneora-product-detail-copy">
          <p className="seneora-eyebrow">{produit.categorie.toUpperCase()}</p>
          <h1>{produit.name}</h1>
          <p className="seneora-product-detail-price">{prix(produit.price)}</p>
          <div className="seneora-product-detail-rule" />
          <h2>À propos de cet article</h2>
          <p className="seneora-product-description">{produit.description || 'Un article sélectionné par SALMANE_UNIVERS.'}</p>
          <p className={`seneora-product-availability ${produit.stock > 0 ? 'is-available' : 'is-unavailable'}`}>
            <span aria-hidden="true">●</span>{produit.stock > 0 ? 'Disponible à la commande' : 'Actuellement indisponible'}
          </p>
          <button className="seneora-button seneora-button-dark seneora-product-add" onClick={ajouter} disabled={produit.stock <= 0}>
            {libelleBoutonAjout}
          </button>
          <button className="seneora-button seneora-button-light" onClick={() => {
            if (estDansWishlist(produit.id)) retirerWishlist(produit.id)
            else ajouterWishlist({ id: produit.id, name: produit.name, price: produit.price, image: produit.image })
          }} style={{ marginTop: '8px' }}>
            {estDansWishlist(produit.id) ? 'Retirer des favoris ♥' : 'Ajouter aux favoris ♡'}
          </button>
          {ajoute && <p className="seneora-product-added" role="status">L’article a été ajouté à votre panier.</p>}
          <button className="seneora-product-back" onClick={() => navigate('/panier')}>Voir mon panier <span aria-hidden="true">↗</span></button>
          <div className="seneora-product-detail-note"><strong>Livraison au Sénégal</strong><span>Dakar : généralement sous 24 h. Hors Dakar : environ 3 à 7 jours. Les frais sont affichés dans le panier avant le paiement.</span><Link to="/informations/livraison">Voir les détails de livraison</Link></div>
        </div>
      </section>

      {produit && (
        <section className="seneora-section" aria-label="Produits associés">
          <div className="seneora-section-heading">
            <div>
              <p className="seneora-eyebrow">VOUS AIMEREZ AUSSI</p>
              <h2>D’autres trouvailles de la même catégorie.</h2>
            </div>
          </div>
          <div className="seneora-product-grid">
            {produits
              .filter((p) => p.id !== produit.id && p.categorie === produit.categorie)
              .slice(0, 4)
              .map((p) => (
                <article key={p.id} className="seneora-product-card">
                  <button className="seneora-product-image" onClick={() => navigate(`/products/${p.id}`)} aria-label={`Découvrir ${p.name}`}>
                    <img src={p.image} alt={p.name} loading="lazy" />
                    <span className="seneora-product-arrow" aria-hidden="true">↗</span>
                  </button>
                  <div className="seneora-product-details"><div><h3>{p.name}</h3><p>{p.categorie}</p></div><span className="seneora-product-price">{prix(p.price)}</span></div>
                  <button className="seneora-add-button" onClick={() => {
                    ajouterAuPanier({ id: p.id, name: p.name, price: p.price, image: p.image, description: p.description })
                  }} disabled={p.stock <= 0}>{p.stock <= 0 ? 'Indisponible' : 'Ajouter au panier'}</button>
                </article>
              ))}
          </div>
        </section>
      )}

      <Footer />
    </main>
  )
}
