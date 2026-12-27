import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import Footer from '../composants/Footer'

function expliquerErreurEmail(error: unknown) {
  const message = error instanceof Error ? error.message.toLowerCase() : ''
  if (message.includes('email_address_not_authorized') || message.includes('email address not authorized')) {
    return "Supabase n'autorise pas cette adresse avec son service e-mail de test. Configure un SMTP personnalisé dans Supabase ou utilise une adresse d'un membre de l'équipe du projet."
  }
  if (message.includes('over_email_send_rate_limit') || message.includes('email rate limit exceeded')) {
    return "La limite d'envoi des e-mails Supabase est atteinte. Réessaie plus tard ou configure un SMTP personnalisé."
  }
  if (message.includes('error sending confirmation email') || message.includes('failed to send email') || message.includes('smtp')) {
    return "Le compte n'a pas pu être créé car l'e-mail de confirmation n'a pas été envoyé. Vérifie les identifiants SMTP Brevo, l'adresse d'expédition vérifiée et les journaux Auth de Supabase."
  }
  return null
}

function expliquerErreurInscription(error: unknown) {
  const message = error instanceof Error ? error.message.toLowerCase() : ''
  if (message.includes('user already registered') || message.includes('email already registered')) {
    return 'Un compte existe déjà avec cette adresse. Connectez-vous ou demandez un nouveau lien de confirmation.'
  }
  if (message.includes('signup is disabled') || message.includes('signups not allowed')) {
    return "Les inscriptions sont désactivées pour ce projet Supabase. Vérifiez Authentication > Settings > Allow new users to sign up."
  }
  if (message.includes('database error saving new user') || message.includes('database error creating user')) {
    return "Supabase n'a pas pu créer le profil du compte. Vérifiez que le script de configuration a bien été exécuté sur le projet Supabase et consultez les journaux Auth."
  }
  if (message.includes('weak_password') || message.includes('password should be at least')) {
    return 'Choisissez un mot de passe d’au moins 6 caractères.'
  }
  if (message.includes('invalid email') || message.includes('unable to validate email')) {
    return 'Vérifiez le format de votre adresse e-mail.'
  }
  return null
}

function expliquerErreurConnexion(error: unknown) {
  const message = error instanceof Error ? error.message.toLowerCase() : ''
  if (message.includes('jwt') || message.includes('token has expired')) {
    return 'La session Supabase est invalide ou expirée. Déconnectez-vous, actualisez la page et reconnectez-vous. Si le problème revient, vérifiez que l’URL et la clé Supabase viennent du même projet.'
  }
  if (message.includes('failed to fetch') || message.includes('networkerror') || message.includes('fetch failed') || message.includes('load failed')) {
    return 'Connexion au serveur impossible. Vérifiez votre accès Internet et la configuration Supabase du projet, puis réessayez.'
  }
  return null
}

export default function Login() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { user, profile, loading: authLoading, connexion, inscription, renvoyerConfirmation } = useAuth()
  const [mode, setMode] = useState<'connexion' | 'inscription'>('connexion')
  const [form, setForm] = useState({ nom: '', email: '', password: '', confirm: '' })
  const [erreur, setErreur] = useState('')
  const [information, setInformation] = useState('')
  const [emailConfirmation, setEmailConfirmation] = useState('')
  const [loading, setLoading] = useState(false)
  const [renvoiLoading, setRenvoiLoading] = useState(false)

  useEffect(() => {
    if (searchParams.get('confirmed') !== '1' || authLoading) return

    const fragment = new URLSearchParams(window.location.hash.slice(1))
    if (fragment.has('error_code') || fragment.has('error')) {
      setErreur('Le lien de confirmation est invalide ou a expiré. Demandez un nouveau lien et ouvrez le plus récent.')
      return
    }

    setEmailConfirmation('')
    if (user) {
      navigate(profile?.role === 'admin' ? '/admin' : '/', { replace: true })
    } else {
      setInformation('Le lien a été ouvert. Connectez-vous avec votre adresse e-mail et votre mot de passe pour continuer.')
    }
  }, [authLoading, navigate, profile?.role, searchParams, user])

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
    setErreur('')
    setInformation('')
    if (event.target.name === 'email') setEmailConfirmation('')
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErreur('')
    setInformation('')
    if (!form.email.trim() || !form.password) {
      setErreur('Veuillez renseigner votre adresse e-mail et votre mot de passe.')
      return
    }
    if (mode === 'inscription') {
      if (!form.nom.trim()) { setErreur('Veuillez renseigner votre nom.'); return }
      if (form.password.length < 6) { setErreur('Le mot de passe doit contenir au moins 6 caractères.'); return }
      if (form.password !== form.confirm) { setErreur('Les mots de passe ne correspondent pas.'); return }
    }

    setLoading(true)
    try {
      if (mode === 'connexion') {
        const profil = await connexion(form.email.trim(), form.password)
        const destination = searchParams.get('next') === '/panier' ? '/panier' : '/'
        navigate(profil?.role === 'admin' ? '/admin' : destination)
      } else {
        const sessionAbsente = await inscription(form.email.trim(), form.password, form.nom.trim())
        if (sessionAbsente) {
          setMode('connexion')
          setEmailConfirmation(form.email.trim())
          setInformation('Vérifiez votre boîte e-mail et vos courriers indésirables si un lien de confirmation est nécessaire. Si vous avez déjà un compte, connectez-vous ou utilisez « Mot de passe oublié ? ».')
          setForm((current) => ({ ...current, password: '', confirm: '' }))
        } else {
          navigate('/')
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : ''
      const messages: Record<string, string> = {
        'Invalid login credentials': 'Adresse e-mail ou mot de passe incorrect. Vérifiez vos informations ou utilisez « Mot de passe oublié ? » pour réinitialiser votre mot de passe.',
        'Email not confirmed': 'Votre adresse e-mail n’est pas encore confirmée. Renvoyez le lien si nécessaire.',
        'Email already registered': 'Cette adresse e-mail est déjà utilisée.',
        'Password should be at least 6': 'Le mot de passe doit contenir au moins 6 caractères.',
        'Unable to validate email': 'Cette adresse e-mail semble invalide.',
        'User already registered': 'Cette adresse e-mail est déjà utilisée.',
      }
      const correspondance = Object.entries(messages).find(([key]) => message.includes(key))
      setErreur(expliquerErreurEmail(error) ?? (mode === 'inscription' ? expliquerErreurInscription(error) : null) ?? expliquerErreurConnexion(error) ?? correspondance?.[1] ?? 'Une erreur est survenue. Veuillez réessayer.')
      if (message.includes('Email not confirmed')) setEmailConfirmation(form.email.trim())
      if (mode === 'inscription' && (message.includes('user already registered') || message.includes('email already registered'))) {
        setEmailConfirmation(form.email.trim())
      }
    } finally {
      setLoading(false)
    }
  }

  const handleRenvoyerConfirmation = async () => {
    if (!emailConfirmation) return
    setRenvoiLoading(true)
    setErreur('')
    try {
      await renvoyerConfirmation(emailConfirmation)
      setInformation('Demande prise en compte. Si cette adresse nécessite encore une confirmation, vérifiez votre boîte e-mail et vos courriers indésirables. Si elle est déjà confirmée, connectez-vous.')
    } catch (error) {
      setErreur(expliquerErreurEmail(error) ?? "Le lien n'a pas pu être renvoyé. Vérifiez l'adresse et réessayez dans quelques instants.")
    } finally {
      setRenvoiLoading(false)
    }
  }

  return (
    <main className="seneora-page seneora-auth-page">
      <section className="seneora-auth-layout">
        <div className="seneora-auth-story"><Link to="/" className="seneora-auth-brand">SALMANE_UNIVERS <span>MODE · ACCESSOIRES · PARFUM</span></Link><p className="seneora-eyebrow">L’ART DE LA SIGNATURE</p><h1>Le parfum est<br /><em>une mémoire.</em></h1><p>Retrouvez votre espace SALMANE_UNIVERS et poursuivez votre découverte de nos collections.</p><span className="seneora-auth-mark" aria-hidden="true">S</span></div>
        <div className="seneora-auth-card">
          <p className="seneora-eyebrow">VOTRE ESPACE SALMANE_UNIVERS</p><h2>{mode === 'connexion' ? 'Heureux de vous retrouver.' : 'Bienvenue chez SALMANE_UNIVERS.'}</h2><p className="seneora-auth-intro">{mode === 'connexion' ? 'Connectez-vous pour accéder à votre compte.' : 'Créez votre compte pour rejoindre notre maison.'}</p>
          <div className="seneora-auth-tabs" role="group" aria-label="Choisir une action">
            <button type="button" aria-pressed={mode === 'connexion'} onClick={() => { setMode('connexion'); setErreur(''); setInformation('') }} className={mode === 'connexion' ? 'is-active' : ''}>Connexion</button>
            <button type="button" aria-pressed={mode === 'inscription'} onClick={() => { setMode('inscription'); setErreur(''); setInformation('') }} className={mode === 'inscription' ? 'is-active' : ''}>Créer un compte</button>
          </div>
          {information && <div className="seneora-form-success" role="status"><p>{information}</p></div>}
          <form className="seneora-auth-form" onSubmit={handleSubmit}>
            {mode === 'inscription' && <label>Nom complet *<input type="text" name="nom" value={form.nom} onChange={handleChange} placeholder="Ex. Aminata Diallo" autoComplete="name" required /></label>}
            <label>Adresse e-mail *<input type="email" name="email" value={form.email} onChange={handleChange} placeholder="vous@exemple.com" autoComplete="email" required /></label>
            <label>Mot de passe *<input type="password" name="password" value={form.password} onChange={handleChange} placeholder="6 caractères minimum" autoComplete={mode === 'connexion' ? 'current-password' : 'new-password'} minLength={mode === 'inscription' ? 6 : undefined} required /></label>
            {mode === 'connexion' && <Link to="/reset-password" className="seneora-reset-link">Mot de passe oublié ?</Link>}
            {mode === 'inscription' && <label>Confirmer le mot de passe *<input type="password" name="confirm" value={form.confirm} onChange={handleChange} placeholder="Répétez le mot de passe" autoComplete="new-password" required /></label>}
            {erreur && <p className="seneora-form-error" role="alert">{erreur}</p>}
            {emailConfirmation && <button className="seneora-confirm-resend" type="button" onClick={() => void handleRenvoyerConfirmation()} disabled={renvoiLoading}>{renvoiLoading ? 'Demande en cours…' : 'Demander un lien de confirmation'}</button>}
            <button className="seneora-button seneora-button-dark seneora-auth-submit" type="submit" disabled={loading}>{loading ? 'Veuillez patienter…' : mode === 'connexion' ? 'Se connecter' : 'Créer mon compte'}<span aria-hidden="true">↗</span></button>
          </form>
          <Link to="/" className="seneora-auth-back">← Retour à la boutique</Link>
        </div>
      </section>
      <Footer />
    </main>
  )
}
