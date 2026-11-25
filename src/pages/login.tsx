import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import Footer from '../composants/Footer'

export default function Login() {
  const navigate = useNavigate()
  const { connexion, inscription } = useAuth()
  const [mode, setMode] = useState<'connexion' | 'inscription'>('connexion')
  const [form, setForm] = useState({ nom: '', email: '', password: '', confirm: '' })
  const [erreur, setErreur] = useState('')
  const [loading, setLoading] = useState(false)

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
    setErreur('')
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErreur('')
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
        navigate(profil?.role === 'admin' ? '/admin' : '/')
      } else {
        await inscription(form.email.trim(), form.password, form.nom.trim())
        navigate('/')
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : ''
      const messages: Record<string, string> = {
        'Invalid login credentials': 'Adresse e-mail ou mot de passe incorrect.',
        'Email already registered': 'Cette adresse e-mail est déjà utilisée.',
        'Password should be at least 6': 'Le mot de passe doit contenir au moins 6 caractères.',
        'Unable to validate email': 'Cette adresse e-mail semble invalide.',
        'User already registered': 'Cette adresse e-mail est déjà utilisée.',
      }
      const correspondance = Object.entries(messages).find(([key]) => message.includes(key))
      setErreur(correspondance?.[1] ?? 'Une erreur est survenue. Veuillez réessayer.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="seneora-page seneora-auth-page">
      <section className="seneora-auth-layout">
        <div className="seneora-auth-story"><Link to="/" className="seneora-auth-brand">SENEORA <span>PARFUMERIE</span></Link><p className="seneora-eyebrow">L’ART DE LA SIGNATURE</p><h1>Le parfum est<br /><em>une mémoire.</em></h1><p>Retrouvez votre espace SENEORA et poursuivez votre découverte de nos fragrances.</p><span className="seneora-auth-mark" aria-hidden="true">S</span></div>
        <div className="seneora-auth-card">
          <p className="seneora-eyebrow">VOTRE ESPACE SENEORA</p><h2>{mode === 'connexion' ? 'Heureux de vous retrouver.' : 'Bienvenue chez SENEORA.'}</h2><p className="seneora-auth-intro">{mode === 'connexion' ? 'Connectez-vous pour accéder à votre compte.' : 'Créez votre compte pour rejoindre notre maison.'}</p>
          <div className="seneora-auth-tabs" role="group" aria-label="Choisir une action">
            <button type="button" aria-pressed={mode === 'connexion'} onClick={() => { setMode('connexion'); setErreur('') }} className={mode === 'connexion' ? 'is-active' : ''}>Connexion</button>
            <button type="button" aria-pressed={mode === 'inscription'} onClick={() => { setMode('inscription'); setErreur('') }} className={mode === 'inscription' ? 'is-active' : ''}>Créer un compte</button>
          </div>
          <form className="seneora-auth-form" onSubmit={handleSubmit}>
            {mode === 'inscription' && <label>Nom complet *<input type="text" name="nom" value={form.nom} onChange={handleChange} placeholder="Ex. Aminata Diallo" autoComplete="name" required /></label>}
            <label>Adresse e-mail *<input type="email" name="email" value={form.email} onChange={handleChange} placeholder="vous@exemple.com" autoComplete="email" required /></label>
            <label>Mot de passe *<input type="password" name="password" value={form.password} onChange={handleChange} placeholder="6 caractères minimum" autoComplete={mode === 'connexion' ? 'current-password' : 'new-password'} minLength={mode === 'inscription' ? 6 : undefined} required /></label>
            {mode === 'inscription' && <label>Confirmer le mot de passe *<input type="password" name="confirm" value={form.confirm} onChange={handleChange} placeholder="Répétez le mot de passe" autoComplete="new-password" required /></label>}
            {erreur && <p className="seneora-form-error" role="alert">{erreur}</p>}
            <button className="seneora-button seneora-button-dark seneora-auth-submit" type="submit" disabled={loading}>{loading ? 'Veuillez patienter…' : mode === 'connexion' ? 'Se connecter' : 'Créer mon compte'}<span aria-hidden="true">↗</span></button>
          </form>
          <Link to="/" className="seneora-auth-back">← Retour à la boutique</Link>
        </div>
      </section>
      <Footer />
    </main>
  )
}
