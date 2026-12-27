import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Footer from '../composants/Footer'
import { useAuth } from '../context/useAuth'

export default function ResetPassword() {
  const [searchParams] = useSearchParams()
  const { demanderReinitialisation, mettreAJourMotDePasse } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [erreur, setErreur] = useState('')
  const [information, setInformation] = useState('')
  const [loading, setLoading] = useState(false)

  const miseAJourDemandee = searchParams.get('update') === '1'
  const dejaMisAJour = searchParams.get('updated') === '1'
  const fragment = new URLSearchParams(window.location.hash.slice(1))
  const erreurLien = fragment.get('error_description')
  const lienInvalide = Boolean(erreurLien)

  const handleDemande = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErreur('')
    setInformation('')
    setLoading(true)
    try {
      await demanderReinitialisation(email)
      setInformation('Si un compte SALMANE_UNIVERS est associé à cette adresse, un lien de réinitialisation va être envoyé. Pensez à vérifier vos courriers indésirables.')
    } catch (error) {
      const message = error instanceof Error ? error.message.toLowerCase() : ''
      if (message.includes('rate limit') || message.includes('over_email_send_rate_limit')) {
        setErreur('Trop de demandes ont été envoyées. Attendez un peu avant de réessayer.')
      } else if (message.includes('failed to fetch') || message.includes('network')) {
        setErreur('Connexion au serveur impossible. Vérifiez votre connexion Internet et réessayez.')
      } else {
        setErreur('Le lien de réinitialisation n’a pas pu être envoyé. Vérifiez l’adresse et réessayez.')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleMiseAJour = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErreur('')
    setInformation('')
    if (password.length < 6) {
      setErreur('Le nouveau mot de passe doit contenir au moins 6 caractères.')
      return
    }
    if (password !== confirmation) {
      setErreur('Les deux mots de passe ne correspondent pas.')
      return
    }

    setLoading(true)
    try {
      await mettreAJourMotDePasse(password)
      window.history.replaceState({}, document.title, '/reset-password?updated=1')
      setPassword('')
      setConfirmation('')
      setInformation('Votre mot de passe a été modifié. Vous pouvez maintenant vous connecter avec le nouveau mot de passe.')
    } catch (error) {
      const message = error instanceof Error ? error.message.toLowerCase() : ''
      if (message.includes('session') || message.includes('jwt') || message.includes('token')) {
        setErreur('Ce lien est invalide ou a expiré. Demandez un nouveau lien de réinitialisation.')
      } else if (message.includes('weak_password') || message.includes('password should')) {
        setErreur('Choisissez un mot de passe plus long et plus sécurisé.')
      } else {
        setErreur('Le mot de passe n’a pas pu être modifié. Demandez un nouveau lien et réessayez.')
      }
    } finally {
      setLoading(false)
    }
  }

  const ecranTermine = dejaMisAJour || (miseAJourDemandee && Boolean(information) && !erreur)

  return (
    <main className="seneora-page seneora-auth-page seneora-reset-page">
      <section className="seneora-auth-layout">
        <div className="seneora-auth-story">
          <Link to="/" className="seneora-auth-brand">SALMANE_UNIVERS <span>MODE · ACCESSOIRES · PARFUM</span></Link>
          <p className="seneora-eyebrow">VOTRE ESPACE PERSONNEL</p>
          <h1>Retrouvez<br /><em>votre accès.</em></h1>
          <p>Nous vous aiderons à choisir un nouveau mot de passe pour votre compte SALMANE_UNIVERS.</p>
          <span className="seneora-auth-mark" aria-hidden="true">S</span>
        </div>

        <div className="seneora-auth-card">
          <p className="seneora-eyebrow">RÉINITIALISATION</p>
          <h2>{ecranTermine ? 'C’est fait.' : miseAJourDemandee ? 'Choisissez un nouveau mot de passe.' : 'Mot de passe oublié ?'}</h2>
          <p className="seneora-auth-intro">
            {ecranTermine
              ? 'Votre compte est prêt à être utilisé.'
              : miseAJourDemandee
                ? 'Saisissez votre nouveau mot de passe deux fois.'
                : 'Entrez l’adresse e-mail de votre compte pour recevoir un lien de réinitialisation.'}
          </p>

          {lienInvalide && (
            <p className="seneora-form-error" role="alert">Ce lien est invalide ou a expiré. Demandez-en un nouveau.</p>
          )}
          {information && !ecranTermine && <div className="seneora-form-success" role="status"><p>{information}</p></div>}

          {ecranTermine ? (
            <div className="seneora-reset-finished">
              <p className="seneora-form-success" role="status">{information || 'Votre mot de passe a été modifié.'}</p>
              <Link to="/login" className="seneora-button seneora-button-dark seneora-auth-submit">Aller à la connexion <span aria-hidden="true">↗</span></Link>
            </div>
          ) : lienInvalide ? (
            <Link to="/reset-password" className="seneora-button seneora-button-dark seneora-auth-submit">Demander un nouveau lien <span aria-hidden="true">↗</span></Link>
          ) : miseAJourDemandee ? (
            <form className="seneora-auth-form" onSubmit={handleMiseAJour}>
              <label>Nouveau mot de passe *<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" minLength={6} required /></label>
              <label>Confirmer le mot de passe *<input type="password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="new-password" minLength={6} required /></label>
              {erreur && <p className="seneora-form-error" role="alert">{erreur}</p>}
              <button className="seneora-button seneora-button-dark seneora-auth-submit" type="submit" disabled={loading}>{loading ? 'Enregistrement…' : 'Enregistrer le nouveau mot de passe'}<span aria-hidden="true">↗</span></button>
            </form>
          ) : (
            <form className="seneora-auth-form" onSubmit={handleDemande}>
              <label>Adresse e-mail *<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder="vous@exemple.com" required /></label>
              {erreur && <p className="seneora-form-error" role="alert">{erreur}</p>}
              <button className="seneora-button seneora-button-dark seneora-auth-submit" type="submit" disabled={loading}>{loading ? 'Envoi en cours…' : 'Envoyer le lien'}<span aria-hidden="true">↗</span></button>
            </form>
          )}

          {!ecranTermine && <Link to="/login" className="seneora-auth-back">← Retour à la connexion</Link>}
        </div>
      </section>
      <Footer />
    </main>
  )
}
