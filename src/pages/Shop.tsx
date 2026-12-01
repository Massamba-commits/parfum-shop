import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Footer from '../composants/Footer'
import { useProduits } from '../hooks/useProduits'
import type { Produit } from '../Services/ProduitsService'
import { usePanier } from '../context/usePanier'

const categories = ['Tous', 'Femme', 'Homme', 'Mixte'] as const
type Categorie = typeof categories[number]
type Tri = 'Pertinence' | 'Prix croissant' | 'Prix décroissant'
const prix = (montant: number) => `${montant.toLocaleString('fr-FR')} FCFA`

export default function Shop() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { ajouterAuPanier } = usePanier()
  const { produits, loading: chargementProduits, erreur: erreurProduits, recharger } = useProduits()
  const categorie = categories.find((item) => item === searchParams.get('categorie')) ?? 'Tous'
  const [tri, setTri] = useState<Tri>('Pertinence')
  const [recherche, setRecherche] = useState('')
  const [ajoutId, setAjoutId] = useState<number | null>(null)

  const choisirCategorie = (value: Categorie) => {
    if (value === 'Tous') setSearchParams({})
    else setSearchParams({ categorie: value })
  }

  const produitsFiltres = useMemo(() => produits
    .filter((product) => {
      const matchCat = categorie === 'Tous' || product.categorie === categorie
      const terme = recherche.trim().toLocaleLowerCase('fr')
      const matchRecherche = `${product.name} ${product.description}`.toLocaleLowerCase('fr').includes(terme)
      return matchCat && matchRecherche
    })
    .sort((a, b) => {
      if (tri === 'Prix croissant') return a.price - b.price
      if (tri === 'Prix décroissant') return b.price - a.price
      return 0
    }), [categorie, recherche, tri, produits])

  const handleAjouter = (product: Produit) => {
    ajouterAuPanier({ id: product.id, name: product.name, price: product.price, image: product.image, description: product.description })
    setAjoutId(product.id)
    window.setTimeout(() => setAjoutId((current) => current === product.id ? null : current), 1800)
  }

  return (
    <main className="seneora-page seneora-shop-page">
      <section className="seneora-shop-intro">
        <p className="seneora-eyebrow">LA SÉLECTION SENEORA</p>
        <h1>La boutique <em>des fragrances.</em></h1>
        <p>Parcourez notre collection et trouvez le parfum qui accompagnera votre signature.</p>
      </section>

      <section className="seneora-shop-content" aria-label="Catalogue de parfums">
        <div className="seneora-shop-toolbar">
          <label className="seneora-search-field">
            <span className="sr-only">Rechercher un parfum</span>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.5"/><path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
            <input type="search" placeholder="Rechercher un parfum ou une note…" value={recherche} onChange={(event) => setRecherche(event.target.value)} />
          </label>
          <label className="seneora-sort-field"><span>Trier par</span><select value={tri} onChange={(event) => setTri(event.target.value as Tri)}><option>Pertinence</option><option>Prix croissant</option><option>Prix décroissant</option></select></label>
        </div>

        <div className="seneora-shop-categories" aria-label="Filtrer par univers">
          {categories.map((item) => <button key={item} onClick={() => choisirCategorie(item)} aria-pressed={categorie === item} className={categorie === item ? 'is-active' : ''}>{item}</button>)}
        </div>

        <div className="seneora-shop-results"><span>{produitsFiltres.length} fragrance{produitsFiltres.length > 1 ? 's' : ''}</span>{(categorie !== 'Tous' || recherche) && <button onClick={() => { setRecherche(''); choisirCategorie('Tous') }}>Effacer les filtres ×</button>}</div>

        {chargementProduits ? <div className="seneora-shop-state" role="status">Chargement du catalogue…</div> : erreurProduits ? <div className="seneora-shop-state" role="alert"><p>{erreurProduits}</p><button className="seneora-button seneora-button-dark" onClick={() => void recharger()}>Réessayer</button></div> : produitsFiltres.length === 0 ? <div className="seneora-shop-empty"><span>⌕</span><h2>{produits.length === 0 ? 'Le catalogue est vide' : 'Aucune fragrance trouvée'}</h2><p>{produits.length === 0 ? 'Les produits disponibles apparaîtront ici.' : 'Essayez un autre nom ou explorez un autre univers.'}</p>{produits.length > 0 && <button className="seneora-button seneora-button-dark" onClick={() => { setRecherche(''); choisirCategorie('Tous') }}>Voir toute la collection</button>}</div> : (
          <div className="seneora-shop-grid">
            {produitsFiltres.map((product) => (
              <article key={product.id} className="seneora-shop-card">
                <button className="seneora-shop-image" onClick={() => navigate(`/products/${product.id}`)} aria-label={`Découvrir ${product.name}`}>
                  <img src={product.image} alt={product.name} loading="lazy" />
                  <span className="seneora-shop-category">{product.categorie}</span>
                  {product.stock <= 0 && <span className="seneora-shop-stock">Rupture de stock</span>}
                </button>
                <div className="seneora-shop-card-info"><div><h2>{product.name}</h2><p>{product.description}</p></div><strong>{prix(product.price)}</strong></div>
                <button className="seneora-shop-detail-link" onClick={() => navigate(`/products/${product.id}`)}>Voir la fragrance <span aria-hidden="true">↗</span></button>
                <button className="seneora-add-button" onClick={() => handleAjouter(product)} disabled={product.stock <= 0}>{product.stock <= 0 ? 'Indisponible' : ajoutId === product.id ? 'Ajouté au panier ✓' : 'Ajouter au panier'}</button>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="seneora-shop-contact"><p className="seneora-eyebrow">BESOIN D’UN CONSEIL ?</p><h2>Choisir un parfum, c’est personnel.</h2><p>Écrivez-nous : nous serons heureux de vous orienter dans votre choix.</p><button className="seneora-button seneora-button-dark" onClick={() => navigate('/contact')}>Nous contacter <span aria-hidden="true">↗</span></button></section>
      <Footer />
    </main>
  )
}
