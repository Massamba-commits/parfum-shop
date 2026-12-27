import { useCallback, useEffect, useState } from 'react'

type WishlistItem = { id: number; name: string; price: number; image: string }

export function useWishlist() {
  const [items, setItems] = useState<WishlistItem[]>(() => {
    try {
      const sauvegarde = localStorage.getItem('seneora_wishlist')
      return sauvegarde ? JSON.parse(sauvegarde) : []
    } catch {
      return []
    }
  })

  useEffect(() => {
    localStorage.setItem('seneora_wishlist', JSON.stringify(items))
  }, [items])

  const ajouter = useCallback((produit: WishlistItem) => {
    setItems((prev) => prev.find((i) => i.id === produit.id) ? prev : [...prev, produit])
  }, [])

  const retirer = useCallback((id: number) => {
    setItems((prev) => prev.filter((i) => i.id !== id))
  }, [])

  const estDansWishlist = useCallback((id: number) => items.some((i) => i.id === id), [items])

  return { items, ajouter, retirer, estDansWishlist }
}
