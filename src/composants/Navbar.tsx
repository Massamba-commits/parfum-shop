import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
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
        <Link to="/" className="seneora-brand" onClick={fermerMenu}><span>SALMANE_UNIVERS</span><small>MODE · ACCESSOIRES · PARFUM</small></Link>
        <div className="seneora-nav-links">
          <NavLink end to="/" className={({ isActive }) => `seneora-nav-link${isActive ? ' is-active' : ''}`}>Accueil</NavLink>
          <NavLink to="/products" className={({ isActive }) => `seneora-nav-link${isActive ? ' is-active' : ''}`}>La boutique</NavLink>
          <NavLink to="/mode" className={({ isActive }) => `seneora-nav-link${isActive ? ' is-active' : ''}`}>Mode</NavLink>
          <NavLink to="/contact" className={({ isActive }) => `seneora-nav-link${isActive ? ' is-active' : ''}`}>Contact</NavLink>
          {user && <NavLink to="/mes-commandes" className={({ isActive }) => `seneora-nav-link${isActive ? ' is-active' : ''}`}>Mes commandes</NavLink>}
          {isAdmin && <NavLink to="/admin" className={({ isActive }) => `seneora-nav-link${isActive ? ' is-active' : ''}`}>Administration</NavLink>}
        </div>
        <div className="seneora-nav-actions">
          {user ? <button type="button" className="seneora-account-button" onClick={handleDeconnexion} title={`Déconnexion${profile?.nom ? ` de ${profile.nom}` : ''}`}>Déconnexion</button> : <button type="button" className="seneora-account-button" onClick={() => navigate('/login')}>Connexion</button>}
          <button type="button" className="seneora-cart-button" onClick={() => navigate('/panier')} aria-label={`Ouvrir le panier, ${totalArticles} article${totalArticles > 1 ? 's' : ''}`}>
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 4h2l2.1 10.1a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.6L20.5 8H6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/><circle cx="9.5" cy="20" r="1" fill="currentColor"/><circle cx="17" cy="20" r="1" fill="currentColor"/></svg>
            {totalArticles > 0 && <span>{totalArticles}</span>}
          </button>
          <button type="button" className="seneora-menu-toggle" onClick={() => setMenuOuvert(!menuOuvert)} aria-expanded={menuOuvert} aria-controls="seneora-mobile-menu" aria-label={menuOuvert ? 'Fermer le menu' : 'Ouvrir le menu'}><span /><span /></button>
        </div>
      </nav>
      <div id="seneora-mobile-menu" className="seneora-mobile-menu" hidden={!menuOuvert}><NavLink end to="/" onClick={fermerMenu}>Accueil</NavLink><NavLink to="/products" onClick={fermerMenu}>La boutique</NavLink><NavLink to="/mode" onClick={fermerMenu}>Mode & accessoires</NavLink><NavLink to="/contact" onClick={fermerMenu}>Contact</NavLink>{user && <NavLink to="/mes-commandes" onClick={fermerMenu}>Mes commandes</NavLink>}{isAdmin && <NavLink to="/admin" onClick={fermerMenu}>Administration</NavLink>}{user && <span>Connecté{profile?.nom ? ` : ${profile.nom}` : ''}</span>}</div>
    </header>
  )
}
