import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Footer from '../composants/Footer'
import { envoyerMessage } from '../Services/messagesServices'
import { useAuth } from '../context/useAuth'
import { SENEORA_CONTACT_EMAIL, SENEORA_WHATSAPP_LABEL, SENEORA_WHATSAPP_URL } from '../config/contact'

export default function Contact() {
  const [searchParams] = useSearchParams()
  const { user, profile } = useAuth()
  const numeroCommande = searchParams.get('commande')
  // Quand le client vient du suivi, on préremplit ses coordonnées et la référence de commande.
  const [form, setForm] = useState(() => ({
    nom: profile?.nom || '',
    email: user?.email || '',
    sujet: numeroCommande ? 'Commande' : '',
    message: numeroCommande ? `Bonjour, je vous contacte au sujet de ma commande n° ${numeroCommande}.\n\n` : '',
  }))
  const [envoye, setEnvoye] = useState(false)
  const [loading, setLoading] = useState(false)
  const [erreur, setErreur] = useState('')

  const handleChange = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
    setErreur('')
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!form.nom.trim() || !form.email.trim() || !form.message.trim()) {
      setErreur('Veuillez remplir les champs obligatoires.')
      return
    }
    setLoading(true)
    try {
      await envoyerMessage({ ...form, nom: form.nom.trim(), email: form.email.trim(), message: form.message.trim() })
      setEnvoye(true)
      setForm({ nom: '', email: '', sujet: '', message: '' })
    } catch {
      setErreur("L'envoi du message a échoué. Veuillez réessayer.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="seneora-page seneora-contact-page">
      <section className="seneora-contact-heading"><p className="seneora-eyebrow">NOUS SOMMES À VOTRE ÉCOUTE</p><h1>Parlons <em>parfum.</em></h1><p>Une question sur une fragrance ou votre commande ? Envoyez-nous un message.</p></section>
      <section className="seneora-contact-layout">
        <div className="seneora-contact-aside"><p className="seneora-eyebrow">SENEORA PARFUMERIE</p><h2>Un conseil,<br /><em>une question ?</em></h2><p>Décrivez-nous ce que vous recherchez. Notre équipe vous répondra dès que possible.</p><a className="seneora-contact-whatsapp" href={SENEORA_WHATSAPP_URL} target="_blank" rel="noreferrer">Écrire sur WhatsApp · {SENEORA_WHATSAPP_LABEL} ↗</a><a className="seneora-contact-email" href={`mailto:${SENEORA_CONTACT_EMAIL}`}>{SENEORA_CONTACT_EMAIL}</a><div className="seneora-contact-aside-rule" /><p className="seneora-contact-aside-note">Pour un conseil parfum, indiquez-nous les senteurs que vous aimez et l’occasion.</p><span className="seneora-contact-monogram" aria-hidden="true">S</span></div>
        <div className="seneora-contact-form-wrap">
          {envoye ? (
            <div className="seneora-contact-success" role="status"><span aria-hidden="true">✓</span><p className="seneora-eyebrow">MESSAGE ENVOYÉ</p><h2>Merci de nous avoir écrit.</h2><p>Votre message a bien été transmis. Nous reviendrons vers vous dès que possible.</p><button className="seneora-text-link" onClick={() => setEnvoye(false)}>Envoyer un autre message</button></div>
          ) : (
            <form className="seneora-contact-form" onSubmit={handleSubmit}>
              <h2>Votre message</h2><p className="seneora-form-hint">Les champs marqués d’un * sont obligatoires.</p>
              <label>Nom complet *<input type="text" name="nom" value={form.nom} onChange={handleChange} placeholder="Ex. Aminata Diallo" autoComplete="name" required /></label>
              <label>Adresse e-mail *<input type="email" name="email" value={form.email} onChange={handleChange} placeholder="vous@exemple.com" autoComplete="email" required /></label>
              <label>Sujet <select name="sujet" value={form.sujet} onChange={handleChange}><option value="">Choisir un sujet</option><option>Commande</option><option>Conseil parfum</option><option>Disponibilité d’un produit</option><option>Autre</option></select></label>
              <label>Votre message *<textarea name="message" value={form.message} onChange={handleChange} rows={5} placeholder="Comment pouvons-nous vous aider ?" required /></label>
              {erreur && <p className="seneora-form-error" role="alert">{erreur}</p>}
              <button className="seneora-button seneora-button-dark seneora-contact-submit" type="submit" disabled={loading}>{loading ? 'Envoi en cours…' : 'Envoyer le message'}<span aria-hidden="true">↗</span></button>
            </form>
          )}
        </div>
      </section>
      <Footer />
    </main>
  )
}
