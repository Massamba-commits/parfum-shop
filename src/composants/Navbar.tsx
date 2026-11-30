import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { usePanier } from '../context/usePanier'

export default function Navbar() {
  const navigate = useNavigate()
  const [menuOuvert, setMenuOuvert] = useState(false)
  const { user, profile, isAdmin, deconnexion } = useAuth()
  const { totalArticles } = usePanier()

  const handleDeconnexion = async () => {
    await deconnexion()
    navigate('/')
    setMenuOuvert(false)
  }

  const fermerMenu = () => setMenuOuvert(false)

  return (
    <header className="seneora-nav-shell">
      <nav className="seneora-nav" aria-label="Navigation principale">
        <Link to="/" className="seneora-brand" onClick={fermerMenu}><span>SENEORA</span><small>PARFUMERIE</small></Link>
        <div className="seneora-nav-links">
          <Link to="/" className="seneora-nav-link">Accueil</Link>
          <Link to="/products" className="seneora-nav-link">La boutique</Link>
          <Link to="/contact" className="seneora-nav-link">Contact</Link>
          {user && <Link to="/mes-commandes" className="seneora-nav-link">Mes commandes</Link>}
          {isAdmin && <Link to="/admin" className="seneora-nav-link">Administration</Link>}
        </div>
        <div className="seneora-nav-actions">
          {user ? <button className="seneora-account-button" onClick={handleDeconnexion} title={`Déconnexion${profile?.nom ? ` de ${profile.nom}` : ''}`}>Déconnexion</button> : <button className="seneora-account-button" onClick={() => navigate('/login')}>Connexion</button>}
          <button className="seneora-cart-button" onClick={() => navigate('/panier')} aria-label={`Ouvrir le panier, ${totalArticles} article${totalArticles > 1 ? 's' : ''}`}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 4h2l2.1 10.1a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.6L20.5 8H6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/><circle cx="9.5" cy="20" r="1" fill="currentColor"/><circle cx="17" cy="20" r="1" fill="currentColor"/></svg>
            {totalArticles > 0 && <span>{totalArticles}</span>}
          </button>
          <button className="seneora-menu-toggle" onClick={() => setMenuOuvert(!menuOuvert)} aria-expanded={menuOuvert} aria-label={menuOuvert ? 'Fermer le menu' : 'Ouvrir le menu'}><span /><span /></button>
        </div>
      </nav>
      {menuOuvert && <div className="seneora-mobile-menu"><Link to="/" onClick={fermerMenu}>Accueil</Link><Link to="/products" onClick={fermerMenu}>La boutique</Link><Link to="/contact" onClick={fermerMenu}>Contact</Link>{user && <Link to="/mes-commandes" onClick={fermerMenu}>Mes commandes</Link>}{isAdmin && <Link to="/admin" onClick={fermerMenu}>Administration</Link>}{user && <span>Connecté{profile?.nom ? ` : ${profile.nom}` : ''}</span>}</div>}
    </header>
  )
}
