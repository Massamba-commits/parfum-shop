import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { supabase } from '../supabase'
import type { User } from '@supabase/supabase-js'
import { AuthContext } from './authContextValue'
import type { UserProfile } from './authContextValue'

async function lireProfil(userId: string): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from('utilisateurs')
    .select('id, nom, email, role')
    .eq('id', userId)
    .maybeSingle()

  if (error) throw error
  return data as UserProfile | null
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let actif = true
    let evenementAuthRecu = false
    let requeteProfil = 0

    const chargerProfil = async (userId: string, numeroRequete: number) => {
      try {
        const profil = await lireProfil(userId)
        if (!actif || numeroRequete !== requeteProfil) return
        setProfile(profil)
      } catch {
        if (!actif || numeroRequete !== requeteProfil) return
        setProfile(null)
      } finally {
        if (actif && numeroRequete === requeteProfil) setLoading(false)
      }
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      evenementAuthRecu = true
      const utilisateur = session?.user ?? null
      const numeroRequete = ++requeteProfil

      setUser(utilisateur)
      if (!utilisateur) {
        setProfile(null)
        setLoading(false)
        return
      }

      setProfile(null)
      setLoading(true)
      // Supabase recommande de différer les appels réseau hors du callback auth.
      window.setTimeout(() => { void chargerProfil(utilisateur.id, numeroRequete) }, 0)
    })

    // Couvre les versions/configurations qui ne livrent pas INITIAL_SESSION au listener.
    void supabase.auth.getSession().then(({ data: { session } }) => {
      if (!actif || evenementAuthRecu) return
      const utilisateur = session?.user ?? null
      const numeroRequete = ++requeteProfil
      setUser(utilisateur)
      if (!utilisateur) {
        setProfile(null)
        setLoading(false)
      } else {
        setProfile(null)
        void chargerProfil(utilisateur.id, numeroRequete)
      }
    }).catch(() => {
      if (!actif || evenementAuthRecu) return
      setUser(null)
      setProfile(null)
      setLoading(false)
    })

    return () => {
      actif = false
      requeteProfil += 1
      subscription.unsubscribe()
    }
  }, [])

  const inscription = async (email: string, password: string, nom: string) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { nom: nom.trim() },
        emailRedirectTo: `${window.location.origin}/login?confirmed=1`,
      },
    })
    if (error) throw error
    return !data.session
  }

  const renvoyerConfirmation = async (email: string) => {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/login?confirmed=1` },
    })
    if (error) throw error
  }

  const demanderReinitialisation = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password?update=1`,
    })
    if (error) throw error
  }

  const mettreAJourMotDePasse = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw error
  }

  const connexion = async (email: string, password: string): Promise<UserProfile | null> => {
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) throw error
    if (!data.user) return null

    const profil = await lireProfil(data.user.id)
    if (!profil) throw new Error('Le profil du compte est introuvable. Contactez l’administrateur.')
    setUser(data.user)
    setProfile(profil)
    setLoading(false)
    return profil
  }

  const deconnexion = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    setProfile(null)
    setUser(null)
    setLoading(false)
  }

  const isAdmin = profile?.role === 'admin'

  return (
    <AuthContext.Provider value={{ user, profile, loading, isAdmin, inscription, renvoyerConfirmation, demanderReinitialisation, mettreAJourMotDePasse, connexion, deconnexion }}>
      {children}
    </AuthContext.Provider>
  )
}
