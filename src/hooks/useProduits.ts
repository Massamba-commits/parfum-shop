import { useCallback, useEffect, useState } from 'react'
import { lireProduits, type Produit } from '../Services/ProduitsService'

export function useProduits() {
  const [produits, setProduits] = useState<Produit[]>([])
  const [loading, setLoading] = useState(true)
  const [erreur, setErreur] = useState('')

  const charger = useCallback(async () => {
    setLoading(true)
    setErreur('')
    try {
      const resultat = await lireProduits()
      setProduits(resultat)
    } catch {
      setErreur('Le catalogue est momentanément indisponible. Vérifiez votre connexion puis réessayez.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void charger() }, [charger])

  return { produits, loading, erreur, recharger: charger }
}
