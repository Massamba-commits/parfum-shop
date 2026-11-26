import { supabase } from '../supabase'
import type { PanierItem } from '../context/panierContextValue'

export interface Commande {
  id?: number
  items: PanierItem[]
  total: number
  frais_livraison: number
  statut: string
  date?: string
  user_id?: string
}

// ➕ Sauvegarder une commande
export const sauvegarderCommande = async (commande: Pick<Commande, 'items'>) => {
  const { data, error } = await supabase.rpc('seneora_creer_commande', {
    p_items: commande.items.map(({ id, quantite }) => ({ id, quantite })),
  })

  if (error) throw error
  return data
}

// 📖 Lire toutes les commandes
export const lireCommandes = async (): Promise<Commande[]> => {
  const { data, error } = await supabase
    .from('commandes')
    .select('*')
    .order('date', { ascending: false })

  if (error) throw error
  return data || []
}
