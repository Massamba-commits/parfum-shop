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

export type ModePaiement = 'naboopay' | 'cash_on_delivery' | 'mobile_money_on_delivery'

export interface CheckoutPaiement {
  commandeId: number
  checkoutUrl?: string
  paiementAReception: boolean
}

export const creerCommande = async (
  commande: Pick<Commande, 'items'>,
  livraison: DetailsLivraison,
  paymentMethod: ModePaiement,
): Promise<CheckoutPaiement> => {
  const { data, error } = await supabase.functions.invoke('naboopay-create-checkout', {
    body: {
      items: commande.items.map(({ id, quantite }) => ({ id, quantite })),
      livraison,
      paymentMethod,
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
  if (!data?.commandeId) {
    throw new Error('La commande n’a pas pu être créée.')
  }
  const checkoutUrl = typeof data.checkoutUrl === 'string' ? data.checkoutUrl : undefined
  const paiementAReception = data.paiementAReception === true
  if (paymentMethod === 'naboopay' ? !checkoutUrl : !paiementAReception) {
    throw new Error('La réponse de création de commande est invalide.')
  }
  return { checkoutUrl, commandeId: Number(data.commandeId), paiementAReception }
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
