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

export interface DetailsLivraison {
  nom: string
  telephone: string
  region: string
  commune: string
  adresse: string
  instructions: string
}

export interface CheckoutPaiement {
  checkoutUrl: string
  commandeId: number
}

export const creerCheckoutPaytech = async (
  commande: Pick<Commande, 'items'>,
  livraison: DetailsLivraison,
): Promise<CheckoutPaiement> => {
  const { data, error } = await supabase.functions.invoke('paytech-create-checkout', {
    body: {
      items: commande.items.map(({ id, quantite }) => ({ id, quantite })),
      livraison,
    },
  })

  if (error) {
    const response = (error as { context?: unknown }).context
    if (response instanceof Response) {
      const payload = await response.clone().json().catch(() => null) as { error?: unknown } | null
      if (typeof payload?.error === 'string') throw new Error(payload.error)
    }
    throw error
  }
  if (!data?.checkoutUrl || !data?.commandeId) {
    throw new Error('Le lien de paiement n’a pas pu être créé.')
  }
  return { checkoutUrl: data.checkoutUrl as string, commandeId: Number(data.commandeId) }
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
