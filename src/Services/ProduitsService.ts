import { supabase } from '../supabase'

export interface Produit {
  id: number
  name: string
  price: number
  image: string
  description: string
  categorie: (typeof CATEGORIES_PRODUIT)[number]
  stock: number
}

export const CATEGORIES_PRODUIT = [
  'Homme',
  'Femme',
  'Mixte',
  'Vêtements homme',
  'Vêtements femme',
  'Montres',
  'Chaussures',
] as const

export type NouveauProduit = Omit<Produit, 'id'>
export const TAILLE_MAX_IMAGE_PRODUIT = 5 * 1024 * 1024
export const TAILLE_MAX_URL_IMAGE_PRODUIT = 2048
const BUCKET_IMAGES_PRODUITS = 'produits-images'

export const sourceImageProduitValide = (source: string): boolean => {
  const valeur = source.trim()
  if (!valeur || valeur.length > TAILLE_MAX_URL_IMAGE_PRODUIT || /\s/.test(valeur)) return false
  if (valeur.startsWith('/') && !valeur.startsWith('//') && !valeur.includes('\\')) return true

  try {
    const url = new URL(valeur)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch {
    return false
  }
}

// Lit le catalogue depuis le tableau de bord ou depuis les pages publiques.
export const lireProduits = async (): Promise<Produit[]> => {
  const { data, error } = await supabase
    .from('produits')
    .select('id, name, price, image, description, categorie, stock')
    .order('name')

  if (error) throw error
  return (data || []).map((produit) => ({
    ...produit,
    image: sourceImageProduitValide(produit.image) ? produit.image : '/images_Parf/image3.jpeg',
  }))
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

  const contenu = new Uint8Array(await fichier.slice(0, 12).arrayBuffer())
  const imageValide = fichier.type === 'image/jpeg'
    ? contenu[0] === 0xff && contenu[1] === 0xd8 && contenu[2] === 0xff
    : fichier.type === 'image/png'
      ? contenu.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((octet, index) => contenu[index] === octet)
      : contenu.length >= 12
        && String.fromCharCode(...contenu.slice(0, 4)) === 'RIFF'
        && String.fromCharCode(...contenu.slice(8, 12)) === 'WEBP'

  if (!imageValide) {
    throw new Error('Le contenu du fichier ne correspond pas à une image JPEG, PNG ou WebP valide.')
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
