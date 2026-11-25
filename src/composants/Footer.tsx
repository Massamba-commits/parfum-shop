import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="seneora-footer">
      <Link to="/" className="seneora-footer-brand">SENEORA <small>PARFUMERIE</small></Link>
      <p>© {new Date().getFullYear()} SENEORA Parfumerie · Tous droits réservés.</p>
      <Link to="/contact">Une question ? Contactez-nous ↗</Link>
    </footer>
  )
}
