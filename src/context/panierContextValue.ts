import { createContext } from 'react'

export interface PanierItem {
  id: number
  name: string
  price: number
  image: string
  description: string
  quantite: number
}

export interface PanierContextType {
  items: PanierItem[]
  ajouterAuPanier: (produit: Omit<PanierItem, 'quantite'>) => void
  retirerDuPanier: (id: number) => void
  modifierQuantite: (id: number, quantite: number) => void
  viderPanier: () => void
  totalArticles: number
  totalPrix: number
}

export const PanierContext = createContext<PanierContextType | null>(null)
