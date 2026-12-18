import { supabase } from '../supabase'

export interface Produit {
  id: number
  name: string
  price: number
  image: string
  description: string
  categorie: 'Homme' | 'Femme' | 'Mixte'
  stock: number
}

export type NouveauProduit = Omit<Produit, 'id'>
export const TAILLE_MAX_IMAGE_PRODUIT = 5 * 1024 * 1024
const BUCKET_IMAGES_PRODUITS = 'produits-images'

// Lit le catalogue depuis le tableau de bord ou depuis les pages publiques.
export const lireProduits = async (): Promise<Produit[]> => {
  const { data, error } = await supabase
    .from('produits')
    .select('id, name, price, image, description, categorie, stock')
    .order('name')

  if (error) throw error
  return data || []
}

// Crée un produit. La politique RLS de la base réserve cette action aux admins.
export const ajouterProduit = async (produit: NouveauProduit): Promise<Produit> => {
  const { data, error } = await supabase
    .from('produits')
    .insert([produit])
    .select('id, name, price, image, description, categorie, stock')
    .single()

  if (error) throw error
  return data
}

// Enregistre la fiche complète pour éviter de perdre une valeur du formulaire.
export const modifierProduit = async (id: number, updates: NouveauProduit): Promise<Produit> => {
  const { data, error } = await supabase
    .from('produits')
    .update(updates)
    .eq('id', id)
    .select('id, name, price, image, description, categorie, stock')
    .single()

  if (error) throw error
  return data
}

// Supprime le produit uniquement après validation par les règles RLS.
export const supprimerProduit = async (id: number) => {
  const { data, error } = await supabase
    .from('produits')
    .delete()
    .eq('id', id)
    .select('id')
    .single()

  if (error) throw error
  return data
}

// Les images vont dans Supabase Storage; seul leur lien public est enregistré
// dans la ligne du produit, ce qui garde la base légère et l'image réutilisable.
export const televerserImageProduit = async (fichier: File): Promise<string> => {
  const extensionsAutorisees: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
  }
  const extension = extensionsAutorisees[fichier.type]

  if (!extension) {
    throw new Error('Choisissez une image JPEG, PNG ou WebP.')
  }
  if (fichier.size > TAILLE_MAX_IMAGE_PRODUIT) {
    throw new Error('La photo ne doit pas dépasser 5 Mo.')
  }

  const chemin = `produits/${crypto.randomUUID()}.${extension}`
  const { error } = await supabase.storage
    .from(BUCKET_IMAGES_PRODUITS)
    .upload(chemin, fichier, { cacheControl: '3600', contentType: fichier.type, upsert: false })

  if (error) throw error
  return supabase.storage.from(BUCKET_IMAGES_PRODUITS).getPublicUrl(chemin).data.publicUrl
}

// Ignore les URL externes et ne supprime que les photos de notre propre bucket.
export const supprimerImageProduit = async (urlImage: string): Promise<void> => {
  const marqueur = `/storage/v1/object/public/${BUCKET_IMAGES_PRODUITS}/`
  const position = urlImage.indexOf(marqueur)
  if (position === -1) return

  const cheminEncode = urlImage.slice(position + marqueur.length).split('?')[0]
  const chemin = cheminEncode.split('/').map(decodeURIComponent).join('/')
  const { error } = await supabase.storage.from(BUCKET_IMAGES_PRODUITS).remove([chemin])

  if (error) throw error
}
