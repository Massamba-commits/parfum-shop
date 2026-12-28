import { Link } from 'react-router-dom'
import Footer from '../composants/Footer'
import { useProduits } from '../hooks/useProduits'

const rayons = [
  {
    categorie: 'Vêtements homme',
    titre: 'Vêtements homme',
    description: 'Des essentiels bien choisis pour affirmer votre style.',
    repere: 'H',
    classe: 'homme',
    image: '/images_Parf/pullpantalon.jpeg',
  },
  {
    categorie: 'Vêtements femme',
    titre: 'Vêtements femme',
    description: 'Des pièces élégantes pour toutes vos envies.',
    repere: 'F',
    classe: 'femme',
    image: '/images_Parf/robefemme.jpeg',
  },
  {
    categorie: 'Montres',
    titre: 'Montres',
    description: 'Le détail qui accompagne chaque instant.',
    repere: '01',
    classe: 'montres',
    image: '/images_Parf/montre1.jpeg',
  },
  {
    categorie: 'Chaussures',
    titre: 'Chaussures',
    description: 'Trouvez la paire qui complète votre allure.',
    repere: '02',
    classe: 'chaussures',
    image: '/images_Parf/newbalance.jpeg',
  },
] as const

export default function ModeAccessoires() {
  const { produits, loading, erreur, recharger } = useProduits()

  return (
    <main className="seneora-page seneora-fashion-page">
      <header className="seneora-fashion-heading">
        <p className="seneora-eyebrow">SALMANE_UNIVERS · MODE & ACCESSOIRES</p>
        <h1>Votre style,<br /><em>à votre image.</em></h1>
        <p>Explorez nos rayons et composez une allure qui vous ressemble, des vêtements aux accessoires.</p>
      </header>

      <section className="seneora-fashion-content" aria-label="Rayons mode et accessoires">
        <div className="seneora-fashion-section-heading">
          <div>
            <p className="seneora-eyebrow">NOS RAYONS</p>
            <h2>Choisissez votre univers.</h2>
          </div>
          <Link to="/products">Voir aussi les parfums <span aria-hidden="true">↗</span></Link>
        </div>

        {erreur && <div className="seneora-fashion-error" role="alert">
          <span>Le nombre d’articles n’a pas pu être chargé.</span>
          <button type="button" onClick={() => void recharger()}>Réessayer</button>
        </div>}

        <div className="seneora-fashion-grid">
          {rayons.map((rayon, index) => {
            const nombre = produits.filter((produit) => produit.categorie === rayon.categorie).length

            return (
              <Link
                key={rayon.categorie}
                className={`seneora-fashion-card seneora-fashion-card-${rayon.classe}`}
                to={{ pathname: '/products', search: `?categorie=${encodeURIComponent(rayon.categorie)}` }}
              >
                <span className="seneora-fashion-card-index">0{index + 1}</span>
                <span className="seneora-fashion-card-mark" aria-hidden="true">{rayon.repere}</span>
                {rayon.image && <img className="seneora-fashion-card-image" src={rayon.image} alt="" loading="lazy" decoding="async" />}
                <span className="seneora-fashion-card-shade" />
                <span className="seneora-fashion-card-copy">
                  <span className="seneora-fashion-card-count">{loading ? 'Catalogue…' : `${nombre} article${nombre > 1 ? 's' : ''}`}</span>
                  <strong>{rayon.titre}</strong>
                  <span className="seneora-fashion-card-description">{rayon.description}</span>
                  <span className="seneora-fashion-card-link">Découvrir le rayon <span aria-hidden="true">↗</span></span>
                </span>
              </Link>
            )
          })}
        </div>
      </section>
      <Footer />
    </main>
  )
}
