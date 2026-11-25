import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="amko-footer">
      <Link to="/" className="amko-footer-brand">AMKO <small>PARFUMERIE</small></Link>
      <p>© {new Date().getFullYear()} AMKO Parfumerie · Tous droits réservés.</p>
      <Link to="/contact">Une question ? Contactez-nous ↗</Link>
    </footer>
  )
}
