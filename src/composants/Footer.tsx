import { Link } from 'react-router-dom'
import { SENEORA_CONTACT_EMAIL, SENEORA_WHATSAPP_LABEL, SENEORA_WHATSAPP_URL } from '../config/contact'

export default function Footer() {
  return (
    <footer className="seneora-footer">
      <Link to="/" className="seneora-footer-brand">SALMANE_UNIVERS <small>MODE · ACCESSOIRES · PARFUM</small></Link>
      <p>© {new Date().getFullYear()} SALMANE_UNIVERS · Tous droits réservés.</p>
      <Link to="/contact">Une question ? Contactez-nous ↗</Link>
      <nav className="seneora-footer-info" aria-label="Informations et assistance">
        <Link to="/informations/livraison">Livraison</Link>
        <Link to="/informations/retours">Retours</Link>
        <Link to="/informations/conditions">Conditions de vente</Link>
        <Link to="/informations/confidentialite">Confidentialité</Link>
        <a href={SENEORA_WHATSAPP_URL} target="_blank" rel="noreferrer">WhatsApp · {SENEORA_WHATSAPP_LABEL} ↗</a>
        {SENEORA_CONTACT_EMAIL && <a href={`mailto:${SENEORA_CONTACT_EMAIL}`}>{SENEORA_CONTACT_EMAIL}</a>}
      </nav>
    </footer>
  )
}
