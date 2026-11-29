import { useContext } from 'react'
import { PanierContext } from './panierContextValue'

export function usePanier() {
  const ctx = useContext(PanierContext)
  if (!ctx) throw new Error('usePanier doit être dans PanierProvider')
  return ctx
}
