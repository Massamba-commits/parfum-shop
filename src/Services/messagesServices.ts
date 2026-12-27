import { supabase } from '../supabase'

export interface Message {
  id?: number
  nom: string
  email: string
  sujet: string
  message: string
  date?: string
  lu?: boolean
}

// Les messages passent par la fonction qui applique les limites anti-abus.
export const envoyerMessage = async (msg: Omit<Message, 'id' | 'date' | 'lu'>) => {
  const { data, error } = await supabase.functions.invoke('seneora-notifier-message', {
    body: msg,
  })

  if (error) throw error
  if (!data?.saved) throw new Error('message_not_saved')
}

// 📖 Lire tous les messages
export const lireMessages = async (): Promise<Message[]> => {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .order('date', { ascending: false })

  if (error) throw error
  return data || []
}
