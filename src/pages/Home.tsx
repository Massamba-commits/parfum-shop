import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Footer from '../composants/Footer'
import { useProduits } from '../hooks/useProduits'
import type { Produit } from '../Services/ProduitsService'
import { usePanier } from '../context/usePanier'

const univers = [
  { nom: 'Femme', description: 'Des sillages délicats et affirmés.', image: '/images_Parf/image3.jpeg' },
  { nom: 'Homme', description: 'Des notes fraîches, boisées, intenses.', image: '/images_Parf/Sauvage.jpeg' },
  { nom: 'Mixte', description: 'Des fragrances à porter librement.', image: '/images_Parf/image1.jpeg' },
]

const prix = (montant: number) => `${montant.toLocaleString('fr-FR')} FCFA`

export default function Home() {
  const navigate = useNavigate()
  const { ajouterAuPanier } = usePanier()
  const { produits, loading: chargementProduits, erreur: erreurProduits, recharger } = useProduits()
  const produitsVedettes = produits.slice(0, 4)
  const [ajoutId, setAjoutId] = useState<number | null>(null)

  const handleAjouter = (product: Produit) => {
    ajouterAuPanier({
      id: product.id,
      name: product.name,
      price: product.price,
      image: product.image,
      description: product.description,
    })
    setAjoutId(product.id)
    window.setTimeout(() => setAjoutId(null), 1800)
  }

  return (
    <main className="seneora-page">
      <section className="seneora-hero">
        <div className="seneora-hero-copy">
          <p className="seneora-eyebrow">SENEORA<span>·</span> SÉLECTION DE FRAGRANCES</p>
          <h1>Une fragrance.<br /><em>Une signature.</em></h1>
          <p className="seneora-hero-intro">Découvrez des parfums choisis pour accompagner vos moments, vos envies et votre personnalité.</p>
          <div className="seneora-hero-actions">
            <button className="seneora-button seneora-button-dark" onClick={() => navigate('/products')}>Explorer la boutique <span aria-hidden="true">↗</span></button>
            <button className="seneora-text-link" onClick={() => navigate('/contact')}>Besoin d’un conseil ?</button>
          </div>
          <div className="seneora-hero-note"><span className="seneora-note-line" /> Une sélection pour chaque personnalité</div>
        </div>
        <div className="seneora-hero-visual" aria-label="Flacon de parfum de la collection SENEORA">
          <div className="seneora-hero-orbit" />
          <div className="seneora-hero-image-wrap"><img src="/images_Parf/image1.jpeg" alt="Flacon de parfum SENEORA" /></div>
          <div className="seneora-image-caption"><span>LE PARFUM,</span><br />votre empreinte invisible.</div>
          <span className="seneora-hero-index">01 / SENEORA</span>
        </div>
        <a href="#univers" className="seneora-scroll-cue"><span /> Défiler pour découvrir</a>
      </section>

      <section className="seneora-benefits" aria-label="Nos engagements">
        <div><span>01</span><p>Une sélection pensée avec soin</p></div>
        <div><span>02</span><p>Conseil personnalisé</p></div>
        <div><span>03</span><p>Commande simple et rapide</p></div>
      </section>

      <section className="seneora-section seneora-univers" id="univers">
        <div className="seneora-section-heading">
          <div><p className="seneora-eyebrow">TROUVEZ VOTRE UNIVERS</p><h2>Le parfum vous ressemble.</h2></div>
          <p>Explorez nos inspirations et laissez-vous guider vers votre prochaine fragrance.</p>
        </div>
        <div className="seneora-univers-grid">
          {univers.map((item, index) => (
            <button key={item.nom} className="seneora-univers-card" onClick={() => navigate(`/products?categorie=${item.nom}`)} aria-label={`Découvrir les parfums ${item.nom}`}>
              <img src={item.image} alt="" loading="lazy" />
              <span className="seneora-univers-shade" />
              <span className="seneora-univers-number">0{index + 1}</span>
              <span className="seneora-univers-content"><span className="seneora-univers-name">{item.nom}</span><span className="seneora-univers-description">{item.description}</span><span className="seneora-univers-link">Découvrir <span aria-hidden="true">↗</span></span></span>
            </button>
          ))}
        </div>
      </section>

      <section className="seneora-featured">
        <div className="seneora-section seneora-featured-inner">
          <div className="seneora-section-heading">
            <div><p className="seneora-eyebrow">À DÉCOUVRIR</p><h2>Nos fragrances choisies.</h2></div>
            <button className="seneora-text-link" onClick={() => navigate('/products')}>Toute la collection ({produits.length}) <span aria-hidden="true">↗</span></button>
          </div>
          {chargementProduits ? (
            <div className="seneora-catalogue-state" role="status">Chargement de la sélection…</div>
          ) : erreurProduits ? (
            <div className="seneora-catalogue-state" role="alert"><p>{erreurProduits}</p><button className="seneora-text-link" onClick={() => void recharger()}>Réessayer</button></div>
          ) : produitsVedettes.length === 0 ? (
            <div className="seneora-catalogue-state">La sélection sera bientôt disponible.</div>
          ) : (
          <div className="seneora-product-grid">
            {produitsVedettes.map((product, index) => (
              <article key={product.id} className="seneora-product-card">
                <button className="seneora-product-image" onClick={() => navigate(`/products/${product.id}`)} aria-label={`Découvrir ${product.name}`}>
                  <img src={product.image} alt={product.name} loading="lazy" />
                  {index === 0 && <span className="seneora-product-tag">Sélection SENEORA</span>}
                  <span className="seneora-product-arrow" aria-hidden="true">↗</span>
                </button>
                <div className="seneora-product-details"><div><h3>{product.name}</h3><p>{product.categorie}</p></div><span className="seneora-product-price">{prix(product.price)}</span></div>
                <button className="seneora-add-button" onClick={() => handleAjouter(product)} disabled={product.stock <= 0} aria-label={`Ajouter ${product.name} au panier`}>
                  {product.stock <= 0 ? 'Indisponible' : ajoutId === product.id ? 'Ajouté au panier ✓' : 'Ajouter au panier'}
                </button>
              </article>
            ))}
          </div>
          )}
        </div>
      </section>

      <section className="seneora-story">
        <div className="seneora-story-mark" aria-hidden="true">S</div>
        <div className="seneora-story-copy"><p className="seneora-eyebrow">L’ESPRIT SENEORA</p><h2>Le luxe d’un choix<br /><em>qui vous appartient.</em></h2><p>Un parfum se choisit avec le cœur. SENEORA vous accompagne dans la découverte de fragrances qui vous ressemblent, avec une attention portée à chaque détail.</p><button className="seneora-button seneora-button-light" onClick={() => navigate('/contact')}>Parlons de vos envies <span aria-hidden="true">↗</span></button></div>
        <div className="seneora-story-image"><img src="/images_Parf/box3.jpeg" alt="Coffret parfum de la sélection SENEORA" loading="lazy" /></div>
      </section>

      <section className="seneora-last-call"><p className="seneora-eyebrow">VOTRE PROCHAINE SIGNATURE VOUS ATTEND</p><h2>Et si vous trouviez<br /><em>votre prochain parfum ?</em></h2><button className="seneora-button seneora-button-dark" onClick={() => navigate('/products')}>Voir la boutique <span aria-hidden="true">↗</span></button></section>
      <Footer />
    </main>
  )
}
