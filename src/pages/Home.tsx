import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Footer from '../composants/Footer'
import { products } from '../data/products'
import { usePanier } from '../context/PanierContext'

const produitsVedettes = products.slice(0, 4)
const univers = [
  { nom: 'Femme', description: 'Des sillages délicats et affirmés.', image: '/images_Parf/image3.jpeg' },
  { nom: 'Homme', description: 'Des notes fraîches, boisées, intenses.', image: '/images_Parf/Sauvage.jpeg' },
  { nom: 'Mixte', description: 'Des fragrances à porter librement.', image: '/images_Parf/image1.jpeg' },
]

const prix = (montant: number) => `${montant.toLocaleString('fr-FR')} FCFA`

export default function Home() {
  const navigate = useNavigate()
  const { ajouterAuPanier } = usePanier()
  const [ajoutId, setAjoutId] = useState<number | null>(null)

  const handleAjouter = (product: typeof products[number]) => {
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
    <main className="amko-page">
      <section className="amko-hero">
        <div className="amko-hero-copy">
          <p className="amko-eyebrow">SENEORA<span>·</span> SÉLECTION DE FRAGRANCES</p>
          <h1>Une fragrance.<br /><em>Une signature.</em></h1>
          <p className="amko-hero-intro">Découvrez des parfums choisis pour accompagner vos moments, vos envies et votre personnalité.</p>
          <div className="amko-hero-actions">
            <button className="amko-button amko-button-dark" onClick={() => navigate('/products')}>Explorer la boutique <span aria-hidden="true">↗</span></button>
            <button className="amko-text-link" onClick={() => navigate('/contact')}>Besoin d’un conseil ?</button>
          </div>
          <div className="amko-hero-note"><span className="amko-note-line" /> Une sélection pour chaque personnalité</div>
        </div>
        <div className="amko-hero-visual" aria-label="Flacon de parfum de la collection AMKO">
          <div className="amko-hero-orbit" />
          <div className="amko-hero-image-wrap"><img src="/images_Parf/image1.jpeg" alt="Flacon de parfum AMKO" /></div>
          <div className="amko-image-caption"><span>LE PARFUM,</span><br />votre empreinte invisible.</div>
          <span className="amko-hero-index">01 / AMKO</span>
        </div>
        <a href="#univers" className="amko-scroll-cue"><span /> Défiler pour découvrir</a>
      </section>

      <section className="amko-benefits" aria-label="Nos engagements">
        <div><span>01</span><p>Une sélection pensée avec soin</p></div>
        <div><span>02</span><p>Conseil personnalisé</p></div>
        <div><span>03</span><p>Commande simple et rapide</p></div>
      </section>

      <section className="amko-section amko-univers" id="univers">
        <div className="amko-section-heading">
          <div><p className="amko-eyebrow">TROUVEZ VOTRE UNIVERS</p><h2>Le parfum vous ressemble.</h2></div>
          <p>Explorez nos inspirations et laissez-vous guider vers votre prochaine fragrance.</p>
        </div>
        <div className="amko-univers-grid">
          {univers.map((item, index) => (
            <button key={item.nom} className="amko-univers-card" onClick={() => navigate(`/products?categorie=${item.nom}`)} aria-label={`Découvrir les parfums ${item.nom}`}>
              <img src={item.image} alt="" loading="lazy" />
              <span className="amko-univers-shade" />
              <span className="amko-univers-number">0{index + 1}</span>
              <span className="amko-univers-content"><span className="amko-univers-name">{item.nom}</span><span className="amko-univers-description">{item.description}</span><span className="amko-univers-link">Découvrir <span aria-hidden="true">↗</span></span></span>
            </button>
          ))}
        </div>
      </section>

      <section className="amko-featured">
        <div className="amko-section amko-featured-inner">
          <div className="amko-section-heading">
            <div><p className="amko-eyebrow">À DÉCOUVRIR</p><h2>Nos fragrances choisies.</h2></div>
            <button className="amko-text-link" onClick={() => navigate('/products')}>Toute la collection <span aria-hidden="true">↗</span></button>
          </div>
          <div className="amko-product-grid">
            {produitsVedettes.map((product, index) => (
              <article key={product.id} className="amko-product-card">
                <button className="amko-product-image" onClick={() => navigate('/products')} aria-label={`Voir ${product.name}`}>
                  <img src={product.image} alt={product.name} loading="lazy" />
                  {index === 0 && <span className="amko-product-tag">Sélection AMKO</span>}
                  <span className="amko-product-arrow" aria-hidden="true">↗</span>
                </button>
                <div className="amko-product-details"><div><h3>{product.name}</h3><p>{product.categorie}</p></div><span className="amko-product-price">{prix(product.price)}</span></div>
                <button className="amko-add-button" onClick={() => handleAjouter(product)} aria-label={`Ajouter ${product.name} au panier`}>
                  {ajoutId === product.id ? 'Ajouté au panier ✓' : 'Ajouter au panier'}
                </button>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="amko-story">
        <div className="amko-story-mark" aria-hidden="true">A</div>
        <div className="amko-story-copy"><p className="amko-eyebrow">L’ESPRIT AMKO</p><h2>Le luxe d’un choix<br /><em>qui vous appartient.</em></h2><p>Un parfum se choisit avec le cœur. AMKO vous accompagne dans la découverte de fragrances qui vous ressemblent, avec une attention portée à chaque détail.</p><button className="amko-button amko-button-light" onClick={() => navigate('/contact')}>Parlons de vos envies <span aria-hidden="true">↗</span></button></div>
        <div className="amko-story-image"><img src="/images_Parf/box3.jpeg" alt="Coffret parfum de la sélection AMKO" loading="lazy" /></div>
      </section>

      <section className="amko-last-call"><p className="amko-eyebrow">VOTRE PROCHAINE SIGNATURE VOUS ATTEND</p><h2>Et si vous trouviez<br /><em>votre prochain parfum ?</em></h2><button className="amko-button amko-button-dark" onClick={() => navigate('/products')}>Voir la boutique <span aria-hidden="true">↗</span></button></section>
      <Footer />
    </main>
  )
}
