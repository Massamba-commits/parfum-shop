import { createContext } from 'react'
import type { User } from '@supabase/supabase-js'

export interface UserProfile {
  id: string
  nom: string
  email: string
  role: 'user' | 'admin'
}

export interface AuthContextType {
  user: User | null
  profile: UserProfile | null
  loading: boolean
  isAdmin: boolean
  inscription: (email: string, password: string, nom: string) => Promise<boolean>
  renvoyerConfirmation: (email: string) => Promise<void>
  demanderReinitialisation: (email: string) => Promise<void>
  mettreAJourMotDePasse: (password: string) => Promise<void>
  connexion: (email: string, password: string) => Promise<UserProfile | null>
  deconnexion: () => Promise<void>
}

export const AuthContext = createContext<AuthContextType | null>(null)
