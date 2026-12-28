import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FunctionsHttpError } from '@supabase/supabase-js'
import Footer from '../composants/Footer'
import { useAuth } from '../context/useAuth'
import { supabase } from '../supabase'
import { SENEORA_CONTACT_EMAIL, SENEORA_WHATSAPP_LABEL, SENEORA_WHATSAPP_URL } from '../config/contact'
import { normaliserTelephoneSenegal } from '../../supabase/functions/_shared/telephone'

const MESSAGE_COMMANDE_DEFAUT = 'Bonjour, je vous contacte au sujet de ma commande et des produits commandés.\n\n'

export default function Contact() {
  const [searchParams] = useSearchParams()
  const { user, profile } = useAuth()
  const numeroCommande = searchParams.get('commande')
  // Quand le client vient du suivi, on préremplit ses coordonnées et la référence de commande.
  const [form, setForm] = useState(() => ({
    nom: profile?.nom || '',
    email: user?.email || '',
    telephone: '',
    sujet: numeroCommande ? 'Commande' : '',
    message: numeroCommande ? MESSAGE_COMMANDE_DEFAUT : '',
  }))
  const [envoye, setEnvoye] = useState(false)
  const [loading, setLoading] = useState(false)
  const [erreur, setErreur] = useState('')
  const [erreurNotification, setErreurNotification] = useState('')
  const [messageConfirmation, setMessageConfirmation] = useState('')

  useEffect(() => {
    const commandeId = Number(numeroCommande)
    if (!numeroCommande || !Number.isSafeInteger(commandeId) || commandeId <= 0) return
    let actif = true

    const chargerProduitsCommande = async () => {
      const { data, error } = await supabase
        .from('commandes')
        .select('items')
        .eq('id', commandeId)
        .maybeSingle()
      if (!actif || error || !Array.isArray(data?.items)) return

      const produits = [...new Set(data.items
        .map((article: { name?: unknown }) => typeof article.name === 'string' ? article.name.trim() : '')
        .filter(Boolean))]
      if (!produits.length) return

      const messagePrefill = `Bonjour, je vous contacte au sujet de ma commande ${produits.length === 1 ? '' : 'contenant les articles '}« ${produits.join(', ')} ».\n\n`
      setForm(current => current.message === MESSAGE_COMMANDE_DEFAUT
        ? { ...current, message: messagePrefill }
        : current)
    }

    void chargerProduitsCommande()
    return () => { actif = false }
  }, [numeroCommande])

  const handleChange = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
    setErreur('')
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nom = form.nom.trim()
    const emailContact = (user?.email || form.email).trim()
    const telephone = form.telephone.trim() ? normaliserTelephoneSenegal(form.telephone) : ''
    const message = form.message.trim()
    if (form.telephone.trim() && !telephone) {
      setErreur('Saisissez un numéro sénégalais valide : 9 chiffres, avec ou sans +221.')
      return
    }
    if (!nom || !emailContact || !message) {
      setErreur('Veuillez remplir les champs obligatoires.')
      return
    }
    setLoading(true)
    try {
      setErreurNotification('')
      const { data, error: notificationError } = await supabase.functions.invoke('seneora-notifier-message', {
        body: {
          nom,
          email: emailContact,
          telephone,
          sujet: form.sujet.trim(),
          message,
        },
      })
      if (notificationError) throw notificationError
      if (!data?.saved) throw new Error('message_not_saved')

      const avertissements = []
      if (!data.emailSent) avertissements.push("L'alerte e-mail à la boutique n'a pas pu partir.")
      if (!data.confirmationSent) avertissements.push("L'accusé de réception n'a pas pu être envoyé.")
      setErreurNotification(avertissements.join(' '))
      setMessageConfirmation(data.confirmationSent ? `Un accusé de réception a été envoyé à ${emailContact}.` : '')

      setEnvoye(true)
      setForm({ nom: '', email: '', telephone: '', sujet: '', message: '' })
    } catch (error) {
      if (error instanceof FunctionsHttpError && error.context.status === 429) {
        setErreur('Vous avez déjà envoyé un message récemment. Veuillez réessayer dans quelques minutes.')
      } else {
        console.error('Échec de l’envoi du message de contact :', error)
        setErreur("L'envoi du message a échoué. Veuillez réessayer.")
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="seneora-page seneora-contact-page">
      <section className="seneora-contact-heading"><p className="seneora-eyebrow">NOUS SOMMES À VOTRE ÉCOUTE</p><h1>Parlons <em>parfum.</em></h1><p>Une question sur une fragrance ou votre commande ? Envoyez-nous un message.</p></section>
      <section className="seneora-contact-layout">
        <div className="seneora-contact-aside"><p className="seneora-eyebrow">SALMANE_UNIVERS</p><h2>Un conseil,<br /><em>une question ?</em></h2><p>Décrivez-nous ce que vous recherchez. Notre équipe vous répondra dès que possible.</p><a className="seneora-contact-whatsapp" href={SENEORA_WHATSAPP_URL} target="_blank" rel="noreferrer">Écrire sur WhatsApp · {SENEORA_WHATSAPP_LABEL} ↗</a>{SENEORA_CONTACT_EMAIL && <a className="seneora-contact-email" href={`mailto:${SENEORA_CONTACT_EMAIL}`}>{SENEORA_CONTACT_EMAIL}</a>}<div className="seneora-contact-aside-rule" /><p className="seneora-contact-aside-note">Pour un conseil, indiquez-nous l’article recherché et vos préférences.</p><span className="seneora-contact-monogram" aria-hidden="true">S</span></div>
        <div className="seneora-contact-form-wrap">
          {envoye ? (
            <div className="seneora-contact-success" role="status"><span aria-hidden="true">✓</span><p className="seneora-eyebrow">MESSAGE ENVOYÉ</p><h2>Merci de nous avoir écrit.</h2><p>Votre message est enregistré et notre équipe le consultera dans son espace de gestion. {messageConfirmation}</p>{erreurNotification && <p className="seneora-form-error" role="alert">{erreurNotification} Pour une demande urgente, contactez-nous par WhatsApp.</p>}<button className="seneora-text-link" onClick={() => setEnvoye(false)}>Envoyer un autre message</button></div>
          ) : (
            <form className="seneora-contact-form" onSubmit={handleSubmit}>
              <h2>Votre message</h2><p className="seneora-form-hint">Les champs marqués d’un * sont obligatoires.</p>
              <label>Nom complet *<input type="text" name="nom" value={form.nom} onChange={handleChange} placeholder="Ex. Aminata Diallo" autoComplete="name" required /></label>
              <label>Adresse e-mail *<input type="email" name="email" value={user?.email || form.email} onChange={handleChange} placeholder="vous@exemple.com" autoComplete="email" readOnly={Boolean(user)} required /></label>
              <label>Téléphone<input type="tel" name="telephone" value={form.telephone} onChange={handleChange} placeholder="Ex. 77 000 00 00 ou +221 77 000 00 00" autoComplete="tel" inputMode="tel" /></label>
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
