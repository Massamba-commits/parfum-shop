import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Footer from '../composants/Footer'
import { useProduits } from '../hooks/useProduits'
import { useWishlist } from '../hooks/useWishlist'
import type { Produit } from '../Services/ProduitsService'
import { usePanier } from '../context/usePanier'

const categories = [
  { value: 'Tous', label: 'Tous' },
  { value: 'Femme', label: 'Parfums femme' },
  { value: 'Homme', label: 'Parfums homme' },
  { value: 'Mixte', label: 'Parfums mixtes' },
  { value: 'Vêtements femme', label: 'Vêtements femme' },
  { value: 'Vêtements homme', label: 'Vêtements homme' },
  { value: 'Montres', label: 'Montres' },
  { value: 'Chaussures', label: 'Chaussures' },
] as const
type Categorie = typeof categories[number]['value']
type Tri = 'Pertinence' | 'Prix croissant' | 'Prix décroissant'
const prix = (montant: number) => `${montant.toLocaleString('fr-FR')} FCFA`

const FAMILLES = [
  {
    titre: 'Parfums',
    sousCategories: [
      { valeur: 'Femme', label: 'Femme' },
      { valeur: 'Homme', label: 'Homme' },
      { valeur: 'Mixte', label: 'Mixte' },
    ],
  },
  {
    titre: 'Montres',
    sousCategories: [
      { valeur: 'Montres', label: 'Homme' },
      { valeur: 'Montres', label: 'Femme' },
    ],
  },
  {
    titre: 'Chaussures',
    sousCategories: [
      { valeur: 'Chaussures', label: 'Homme' },
      { valeur: 'Chaussures', label: 'Femme' },
    ],
  },
  {
    titre: 'Vêtements',
    sousCategories: [
      { valeur: 'Vêtements homme', label: 'Homme' },
      { valeur: 'Vêtements femme', label: 'Femme' },
    ],
  },
] as const

export default function Shop() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { ajouterAuPanier } = usePanier()
  const { ajouter: ajouterWishlist, retirer: retirerWishlist, estDansWishlist } = useWishlist()
  const { produits, loading: chargementProduits, erreur: erreurProduits, recharger } = useProduits()
  const categorie = categories.find((item) => item.value === searchParams.get('categorie'))?.value ?? 'Tous'
  const [tri, setTri] = useState<Tri>('Pertinence')
  const [recherche, setRecherche] = useState('')
  const [rechercheDebounce, setRechercheDebounce] = useState('')
  const debounceRef = useRef<number | null>(null)
  const [ajoutId, setAjoutId] = useState<number | null>(null)

  const choisirCategorie = (value: Categorie) => {
    if (value === 'Tous') setSearchParams({})
    else setSearchParams({ categorie: value })
  }

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = window.setTimeout(() => setRechercheDebounce(recherche), 300)
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current) }
  }, [recherche])

  const produitsFiltres = useMemo(() => {
    const terme = rechercheDebounce.trim().toLocaleLowerCase('fr')
    return [...produits]
      .filter((product) => {
        const matchCat = categorie === 'Tous' || product.categorie === categorie
        const matchRecherche = `${product.name} ${product.description}`.toLocaleLowerCase('fr').includes(terme)
        return matchCat && matchRecherche
      })
      .sort((a, b) => {
        if (tri === 'Prix croissant') return a.price - b.price
        if (tri === 'Prix décroissant') return b.price - a.price
        return 0
      })
  }, [categorie, rechercheDebounce, tri, produits])

  const produitsParCategorie = useMemo(() => {
    const map = new Map<string, Produit[]>()
    for (const product of produitsFiltres) {
      const liste = map.get(product.categorie) ?? []
      liste.push(product)
      map.set(product.categorie, liste)
    }
    return map
  }, [produitsFiltres])

  const totalParCategorie = useMemo(() => {
    const map = new Map<string, number>()
    for (const product of produits) {
      map.set(product.categorie, (map.get(product.categorie) ?? 0) + 1)
    }
    return map
  }, [produits])

  const handleAjouter = (product: Produit) => {
    ajouterAuPanier({ id: product.id, name: product.name, price: product.price, image: product.image, description: product.description })
    setAjoutId(product.id)
    window.setTimeout(() => setAjoutId((current) => current === product.id ? null : current), 1800)
  }

  const categorieLabel = categories.find((item) => item.value === categorie)?.label ?? 'Tous'
  useEffect(() => {
    document.title = categorie === 'Tous' ? 'La boutique · SALMANE_UNIVERS' : `${categorieLabel} · SALMANE_UNIVERS`
  }, [categorie, categorieLabel])

  const produitsParSousCategorie = (famille: (typeof FAMILLES)[number]) =>
    famille.sousCategories.map((sc) => ({
      sousCategorie: sc,
      produits: produitsParCategorie.get(sc.valeur) ?? [],
    }))

  return (
    <main className="seneora-page seneora-shop-page">
      <section className="seneora-shop-intro">
        <p className="seneora-eyebrow">SALMANE_UNIVERS · LA SÉLECTION</p>
        <h1>La boutique <em>pour tous vos styles.</em></h1>
        <p>Parcourez nos parfums, montres, chaussures et vêtements.</p>
      </section>

      <section className="seneora-shop-content" aria-label="Catalogue de la boutique">
        <div className="seneora-shop-toolbar">
          <label className="seneora-search-field">
            <span className="sr-only">Rechercher un produit</span>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.5"/><path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
            <input type="search" placeholder="Rechercher un produit…" value={recherche} onChange={(event) => setRecherche(event.target.value)} />
          </label>
          <label className="seneora-sort-field"><span>Trier par</span><select value={tri} onChange={(event) => setTri(event.target.value as Tri)}><option>Pertinence</option><option>Prix croissant</option><option>Prix décroissant</option></select></label>
        </div>

        <div className="seneora-shop-categories" aria-label="Filtrer par univers">
          {categories.map((item) => (
            <button key={item.value} onClick={() => choisirCategorie(item.value)} aria-pressed={categorie === item.value} className={categorie === item.value ? 'is-active' : ''}>
              {item.label}
            </button>
          ))}
        </div>

        <div className="seneora-shop-results"><span>{produitsFiltres.length} article{produitsFiltres.length > 1 ? 's' : ''}</span>{(categorie !== 'Tous' || recherche) && <button onClick={() => { setRecherche(''); choisirCategorie('Tous') }}>Effacer les filtres ×</button>}</div>

        {chargementProduits ? (
          <div className="seneora-shop-skeleton">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="seneora-shop-skeleton-card">
                <div className="seneora-shop-skeleton-image" />
                <div className="seneora-shop-skeleton-info">
                  <div className="seneora-shop-skeleton-line wide" />
                  <div className="seneora-shop-skeleton-line" />
                  <div className="seneora-shop-skeleton-line price" />
                </div>
              </div>
            ))}
          </div>
        ) : erreurProduits ? <div className="seneora-shop-state" role="alert"><p>{erreurProduits}</p><button className="seneora-button seneora-button-dark" onClick={() => void recharger()}>Réessayer</button></div> : produitsFiltres.length === 0 ? <div className="seneora-shop-empty"><span>⌕</span><h2>{produits.length === 0 ? 'Le catalogue est vide' : 'Aucun article trouvé'}</h2><p>{produits.length === 0 ? 'Les produits disponibles apparaîtront ici.' : 'Essayez un autre nom ou explorez un autre univers.'}</p>{produits.length > 0 && <button className="seneora-button seneora-button-dark" onClick={() => { setRecherche(''); choisirCategorie('Tous') }}>Voir toute la collection</button>}</div> : (
          <>
            {FAMILLES.map((famille) => {
              const groupes = produitsParSousCategorie(famille).filter((g) => g.produits.length > 0)
              if (groupes.length === 0) return null
              const totalSection = groupes.reduce((s, g) => s + g.produits.length, 0)
              const totalFamille = famille.sousCategories.reduce((s, sc) => s + (totalParCategorie.get(sc.valeur) ?? 0), 0)
              return (
                <section key={famille.titre} className="seneora-shop-section">
                  <div className="seneora-shop-section-header">
                    <div>
                      <p className="seneora-eyebrow">{famille.titre.toUpperCase()}</p>
                      <h2>{famille.titre}</h2>
                    </div>
                    <span className="seneora-shop-section-count">{totalSection} / {totalFamille}</span>
                  </div>
                  <div className="seneora-shop-sous-categories">
                    {famille.sousCategories.map((sc) => {
                      const produitsSc = produitsParCategorie.get(sc.valeur) ?? []
                      if (produitsSc.length === 0) return null
                      return (
                        <div key={sc.valeur} className="seneora-shop-sous-groupe">
                          <h3>{sc.label}</h3>
                          <div className="seneora-shop-grid">
                            {produitsSc.map((product) => (
                              <article key={product.id} className="seneora-shop-card">
                                <button className="seneora-shop-image" onClick={() => navigate(`/products/${product.id}`)} aria-label={`Découvrir ${product.name}`}>
                                  <img src={product.image} alt={product.name} loading="lazy" />
                                  <span className="seneora-shop-category">{product.categorie}</span>
                                  {product.stock <= 0 && <span className="seneora-shop-stock">Rupture de stock</span>}
                                  <button className="seneora-shop-wishlist" onClick={(e) => {
                                    e.stopPropagation()
                                    if (estDansWishlist(product.id)) retirerWishlist(product.id)
                                    else ajouterWishlist({ id: product.id, name: product.name, price: product.price, image: product.image })
                                  }} aria-label={estDansWishlist(product.id) ? 'Retirer des favoris' : 'Ajouter aux favoris'}>
                                    {estDansWishlist(product.id) ? '♥' : '♡'}
                                  </button>
                                </button>
                                <div className="seneora-shop-card-info"><div><h2>{product.name}</h2><p>{product.description}</p></div><strong>{prix(product.price)}</strong></div>
                                <button className="seneora-shop-detail-link" onClick={() => navigate(`/products/${product.id}`)}>Voir l’article <span aria-hidden="true">↗</span></button>
                                <button className="seneora-add-button" onClick={() => handleAjouter(product)} disabled={product.stock <= 0}>{product.stock <= 0 ? 'Indisponible' : ajoutId === product.id ? 'Ajouté au panier ✓' : 'Ajouter au panier'}</button>
                              </article>
                            ))}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </section>
              )
            })}
          </>
        )}
      </section>
      <section className="seneora-shop-contact"><p className="seneora-eyebrow">BESOIN D’UN CONSEIL ?</p><h2>Le bon choix fait toute la différence.</h2><p>Écrivez-nous : nous serons heureux de vous orienter dans votre choix.</p><button className="seneora-button seneora-button-dark" onClick={() => navigate('/contact')}>Nous contacter <span aria-hidden="true">↗</span></button></section>
      <Footer />
    </main>
  )
}
