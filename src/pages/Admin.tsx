import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import ConfirmationDialog from '../composants/ConfirmationDialog'
import { useAuth } from '../context/useAuth'
import {
  ajouterProduit,
  CATEGORIES_PRODUIT,
  lireProduits,
  modifierProduit,
  supprimerImageProduit,
  supprimerProduit,
  sourceImageProduitValide,
  TAILLE_MAX_URL_IMAGE_PRODUIT,
  televerserImageProduit,
  type NouveauProduit,
  type Produit,
} from '../Services/ProduitsService'
import { supabase } from '../supabase'
import type { PanierItem } from '../context/panierContextValue'

interface Commande {
  id: number
  total: number
  statut: string
  date: string
  items: PanierItem[]
  payment_status?: string
  payment_method?: string
}

interface Message {
  id: number
  nom: string
  email: string
  telephone?: string | null
  sujet: string
  message: string
  date: string
  lu: boolean
}

interface NotificationAdmin {
  id: number
  commande_id: number
  type: string
  titre: string
  message: string
  cree_le: string
  lu: boolean
}

interface Livraison {
  id: number
  commande_id: number
  nom_destinataire: string
  telephone: string
  region: string
  commune: string
  adresse: string
  instructions: string
  statut: string
  transporteur: string
  numero_suivi: string
  livreur_nom: string
  livreur_telephone: string
  date_livraison_estimee: string | null
}

type BrouillonLivraison = {
  transporteur: string
  numero_suivi: string
  livreur_nom: string
  livreur_telephone: string
  date_livraison_estimee: string
}

type FormulaireProduit = {
  name: string
  price: string
  image: string
  description: string
  categorie: Produit['categorie']
  stock: string
}

const FORMULAIRE_PRODUIT_VIDE: FormulaireProduit = {
  name: '',
  price: '',
  image: '',
  description: '',
  categorie: 'Mixte',
  stock: '0',
}

type IconeIndicateur = 'commandes' | 'attente' | 'annulees' | 'revenu' | 'messages'

function IconeAdmin({ nom }: { nom: IconeIndicateur }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      {nom === 'commandes' && <><path d="M4 8h16l-1 12H5L4 8Z" /><path d="M9 8a3 3 0 0 1 6 0" /></>}
      {nom === 'attente' && <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>}
      {nom === 'annulees' && <><circle cx="12" cy="12" r="9" /><path d="m8.5 8.5 7 7" /></>}
      {nom === 'revenu' && <><path d="M12 2v20" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></>}
      {nom === 'messages' && <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>}
    </svg>
  )
}

export default function Admin() {
  const navigate = useNavigate()
  const { user, profile, isAdmin, deconnexion, loading: authLoading } = useAuth()
  const [onglet, setOnglet] = useState<'commandes' | 'livraisons' | 'messages' | 'notifications' | 'stats' | 'produits'>('stats')
  const [commandes, setCommandes] = useState<Commande[]>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [notifications, setNotifications] = useState<NotificationAdmin[]>([])
  const [produits, setProduits] = useState<Produit[]>([])
  const [chargementProduits, setChargementProduits] = useState(false)
  const [erreurProduits, setErreurProduits] = useState('')
  const [tentativeChargementProduits, setTentativeChargementProduits] = useState(0)
  const [formulaireProduit, setFormulaireProduit] = useState<FormulaireProduit>(FORMULAIRE_PRODUIT_VIDE)
  const [produitEnEdition, setProduitEnEdition] = useState<number | null>(null)
  const [produitASupprimer, setProduitASupprimer] = useState<Produit | null>(null)
  const [fichierImageProduit, setFichierImageProduit] = useState<File | null>(null)
  const [apercuImageProduit, setApercuImageProduit] = useState('')
  const fichierImageInputRef = useRef<HTMLInputElement>(null)
  const [commandeAnnulationSelectionnee, setCommandeAnnulationSelectionnee] = useState<Commande | null>(null)
  const [livraisons, setLivraisons] = useState<Livraison[]>([])
  const [brouillonsLivraison, setBrouillonsLivraison] = useState<Record<number, BrouillonLivraison>>({})
  const [informationsLivraisonsConfirmees, setInformationsLivraisonsConfirmees] = useState<Record<number, boolean>>({})
  const [loading, setLoading] = useState(true)
  const [erreur, setErreur] = useState('')
  const [erreurAction, setErreurAction] = useState('')
  const [messageAction, setMessageAction] = useState('')
  const [actionEnCours, setActionEnCours] = useState<string | null>(null)
  const [tentative, setTentative] = useState(0)
  const [rechercheCommandes, setRechercheCommandes] = useState('')
  const [rechercheProduits, setRechercheProduits] = useState('')
  const [categorieProduitsFiltre, setCategorieProduitsFiltre] = useState<Produit['categorie'] | 'Tous'>('Tous')
  const [statutCommandeFiltre, setStatutCommandeFiltre] = useState('tous')
  const [paiementCommandeFiltre, setPaiementCommandeFiltre] = useState('tous')
  const [dateCommandeDebut, setDateCommandeDebut] = useState('')
  const [dateCommandeFin, setDateCommandeFin] = useState('')
  const [rechercheLivraisons, setRechercheLivraisons] = useState('')
  const [statutLivraisonFiltre, setStatutLivraisonFiltre] = useState('tous')
  const [rechercheMessages, setRechercheMessages] = useState('')
  const [lectureMessagesFiltre, setLectureMessagesFiltre] = useState('tous')
  // Les actualisations d'arrière-plan ne doivent pas remplacer le formulaire pendant la saisie.
  const premiereChargeTerminee = useRef(false)
  const userId = user?.id

  // Redirection si pas admin
  useEffect(() => {
    if (!authLoading && (!user || !isAdmin)) navigate('/login', { replace: true })
  }, [isAdmin, authLoading, user, navigate])

  useEffect(() => {
    if (authLoading || !userId || !isAdmin) return
    let actif = true

    const charger = async () => {
      if (!premiereChargeTerminee.current) setLoading(true)
      setErreur('')
      const [commandesResultat, messagesResultat, livraisonsResultat, notificationsResultat] = await Promise.all([
        supabase.from('commandes').select('*').order('date', { ascending: false }),
        supabase.from('messages').select('*').order('date', { ascending: false }),
        supabase.from('livraisons').select('*').order('cree_le', { ascending: false }),
        supabase.from('seneora_notifications').select('id,commande_id,type,titre,message,cree_le,lu').order('cree_le', { ascending: false }),
      ])

      if (!actif) return
      if (commandesResultat.error || messagesResultat.error || livraisonsResultat.error || notificationsResultat.error) {
        setErreur('Impossible de charger les données. Vérifiez les règles RLS et réessayez.')
      } else {
        setCommandes((commandesResultat.data || []) as Commande[])
        setMessages((messagesResultat.data || []) as Message[])
        setLivraisons((livraisonsResultat.data || []) as Livraison[])
        setNotifications((notificationsResultat.data || []) as NotificationAdmin[])
      }
      premiereChargeTerminee.current = true
      setLoading(false)
    }

    void charger().catch(() => {
      if (actif) {
        setErreur('Une erreur est survenue lors du chargement du tableau de bord.')
        premiereChargeTerminee.current = true
        setLoading(false)
      }
    })
    return () => { actif = false }
  }, [authLoading, userId, isAdmin, tentative])

  // Ne charge le catalogue d'administration que lorsque l'onglet est ouvert.
  useEffect(() => {
    if (onglet !== 'produits' || authLoading || !userId || !isAdmin) return
    let actif = true

    const chargerProduits = async () => {
      setChargementProduits(true)
      setErreurProduits('')
      try {
        const resultat = await lireProduits()
        if (actif) setProduits(resultat)
      } catch {
        if (actif) setErreurProduits('Le catalogue ne peut pas être chargé. Vérifiez la connexion et les règles RLS puis réessayez.')
      } finally {
        if (actif) setChargementProduits(false)
      }
    }

    void chargerProduits()
    return () => { actif = false }
  }, [onglet, authLoading, userId, isAdmin, tentativeChargementProduits])

  // L'aperçu utilise le fichier local avant l'envoi, puis l'URL en base en édition.
  useEffect(() => {
    if (!fichierImageProduit) {
      setApercuImageProduit(sourceImageProduitValide(formulaireProduit.image) ? formulaireProduit.image : '')
      return
    }

    const urlLocale = URL.createObjectURL(fichierImageProduit)
    setApercuImageProduit(urlLocale)
    return () => URL.revokeObjectURL(urlLocale)
  }, [fichierImageProduit, formulaireProduit.image])

  useEffect(() => {
    if (authLoading || !userId || !isAdmin) return

    const actualiser = () => setTentative(value => value + 1)
    const intervalle = window.setInterval(actualiser, 15000)
    const visibilityChange = () => {
      if (document.visibilityState === 'visible') actualiser()
    }

    document.addEventListener('visibilitychange', visibilityChange)

    const channel = supabase
      .channel('admin-messages')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'messages',
      }, actualiser)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'seneora_notifications',
      }, actualiser)
      .subscribe()

    return () => {
      window.clearInterval(intervalle)
      document.removeEventListener('visibilitychange', visibilityChange)
      void supabase.removeChannel(channel)
    }
  }, [authLoading, userId, isAdmin])

  const reinitialiserFormulaireProduit = () => {
    setProduitEnEdition(null)
    setFormulaireProduit(FORMULAIRE_PRODUIT_VIDE)
    setFichierImageProduit(null)
    if (fichierImageInputRef.current) fichierImageInputRef.current.value = ''
    setErreurAction('')
  }

  const preparerModificationProduit = (produit: Produit) => {
    setProduitEnEdition(produit.id)
    setFormulaireProduit({
      name: produit.name,
      price: String(produit.price),
      image: produit.image,
      description: produit.description,
      categorie: produit.categorie,
      stock: String(produit.stock),
    })
    setFichierImageProduit(null)
    if (fichierImageInputRef.current) fichierImageInputRef.current.value = ''
    setErreurAction('')
    setMessageAction('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const enregistrerProduit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErreurAction('')
    setMessageAction('')

    const prix = Number(formulaireProduit.price)
    const stock = Number(formulaireProduit.stock)
    if (!Number.isFinite(prix) || prix < 0 || !Number.isInteger(stock) || stock < 0) {
      setErreurAction('Le prix doit être positif et le stock doit être un nombre entier positif ou nul.')
      return
    }
    if (!formulaireProduit.name.trim() || !formulaireProduit.description.trim()) {
      setErreurAction('Saisissez un nom et une description pour le produit.')
      return
    }
    if (!fichierImageProduit && !formulaireProduit.image.trim()) {
      setErreurAction('Ajoutez une photo ou indiquez son adresse URL.')
      return
    }
    if (!fichierImageProduit && !sourceImageProduitValide(formulaireProduit.image)) {
      setErreurAction('Utilisez une adresse HTTPS ou un chemin local commençant par /.')
      return
    }

    setActionEnCours('produit-enregistrement')
    let nouvelleImageTeleversee: string | null = null
    try {
      const image = fichierImageProduit
        ? await televerserImageProduit(fichierImageProduit)
        : formulaireProduit.image.trim()
      if (fichierImageProduit) nouvelleImageTeleversee = image

      const fiche: NouveauProduit = {
        name: formulaireProduit.name.trim(),
        price: prix,
        image,
        description: formulaireProduit.description.trim(),
        categorie: formulaireProduit.categorie,
        stock,
      }
      const produitPrecedent = produits.find((produit) => produit.id === produitEnEdition)
      const produitEnregistre = produitEnEdition === null
        ? await ajouterProduit(fiche)
        : await modifierProduit(produitEnEdition, fiche)

      setProduits((valeurs) => {
        const actualises = produitEnEdition === null
          ? [...valeurs, produitEnregistre]
          : valeurs.map((produit) => produit.id === produitEnregistre.id ? produitEnregistre : produit)
        return actualises.sort((a, b) => a.name.localeCompare(b.name, 'fr'))
      })
      setMessageAction(produitEnEdition === null ? 'Le produit a été ajouté au catalogue.' : 'Les modifications du produit ont été enregistrées.')
      reinitialiserFormulaireProduit()

      // Une photo remplacée n'est supprimée qu'après la réussite de la mise à jour en base.
      if (produitPrecedent && produitPrecedent.image !== image) {
        try {
          await supprimerImageProduit(produitPrecedent.image)
        } catch {
          setErreurAction('Le produit est enregistré, mais son ancienne photo n’a pas pu être supprimée du stockage.')
        }
      }
    } catch (error) {
      let detail = error instanceof Error ? ` Détail : ${error.message}` : ''
      if (nouvelleImageTeleversee) {
        try {
          await supprimerImageProduit(nouvelleImageTeleversee)
        } catch {
          detail += ' La photo envoyée n’a pas pu être nettoyée du stockage.'
        }
      }
      setErreurAction(`Le produit n’a pas pu être enregistré. Si vous envoyez une photo, vérifiez que la migration du stockage a été appliquée.${detail}`)
    } finally {
      setActionEnCours(null)
    }
  }

  const confirmerSuppressionProduit = async () => {
    if (!produitASupprimer) return
    const produit = produitASupprimer
    setActionEnCours(`produit-suppression-${produit.id}`)
    setErreurAction('')
    setMessageAction('')

    try {
      await supprimerProduit(produit.id)
      setProduits((valeurs) => valeurs.filter((item) => item.id !== produit.id))
      setProduitASupprimer(null)
      setMessageAction(`« ${produit.name} » a été supprimé du catalogue.`)
      if (produitEnEdition === produit.id) reinitialiserFormulaireProduit()

      try {
        await supprimerImageProduit(produit.image)
      } catch {
        setErreurAction('Le produit est supprimé, mais sa photo n’a pas pu être supprimée du stockage.')
      }
    } catch (error) {
      setErreurAction(`Le produit n’a pas pu être supprimé. Vérifiez les règles RLS puis réessayez.${error instanceof Error ? ` Détail : ${error.message}` : ''}`)
    } finally {
      setActionEnCours(null)
    }
  }

  const changerStatut = async (id: number, statut: string) => {
    setActionEnCours(`commande-${id}`)
    setErreurAction('')
    setMessageAction('')
    try {
      const { error } = await supabase.from('commandes').update({ statut }).eq('id', id)
      if (error) setErreurAction('Le statut de la commande n’a pas pu être modifié.')
      else setCommandes(prev => prev.map(c => c.id === id ? { ...c, statut } : c))
    } catch {
      setErreurAction('Connexion indisponible. Le statut n’a pas été modifié.')
    } finally {
      setActionEnCours(null)
    }
  }

  const annulerCommandeAdmin = async (commande: Commande) => {
    const livraison = livraisons.find((item) => item.commande_id === commande.id)
    const peutAnnuler = ['en attente', 'confirmée'].includes(commande.statut)
      && (!livraison || ['à préparer', 'prête'].includes(livraison.statut))
    if (!peutAnnuler) return

    setActionEnCours(`annulation-${commande.id}`)
    setErreurAction('')
    setMessageAction('')
    try {
      const { data, error } = await supabase.functions.invoke('seneora-annuler-commande', {
        body: { commandeId: commande.id },
      })
      if (error) {
        const response = (error as { context?: unknown }).context
        const payload = response instanceof Response
          ? await response.clone().json().catch(() => null) as { error?: unknown } | null
          : null
        setErreurAction(payload?.error === 'cancellation_window_closed'
          ? 'La commande ne peut plus être annulée : sa livraison a déjà commencé.'
          : 'La commande n’a pas pu être annulée. Réessayez ou vérifiez son statut.')
        setTentative((value) => value + 1)
        return
      }
      if (data?.cancelled !== true) {
        setErreurAction('Cette commande est déjà annulée. Les données vont être actualisées.')
        setTentative((value) => value + 1)
        return
      }

      setCommandes((valeurs) => valeurs.map((item) => item.id === commande.id
        ? { ...item, statut: 'annulée', payment_status: item.payment_status === 'pending' || item.payment_status === 'due_on_delivery' ? 'cancelled' : item.payment_status }
        : item))
      const messageEmail = data.customerEmailSent === true
        ? 'Le client a été averti par e-mail.'
        : 'La commande est annulée, mais l’e-mail au client n’a pas été envoyé : contactez-le directement.'
      const prestataire = commande.payment_method === 'naboopay' ? 'NabooPay' : 'PayTech'
      const messageRemboursement = data.paymentRequiresManualRefund === true
        ? ` Le remboursement ${prestataire} reste à traiter manuellement.`
        : commande.payment_status === 'pending'
          ? ` Vérifiez également auprès de ${prestataire} qu’aucun paiement n’a été capturé après l’annulation.`
          : ''
      setMessageAction(`${messageEmail}${messageRemboursement}`)
    } catch {
      setErreurAction('Connexion indisponible. Actualisez le tableau de bord pour vérifier le statut de la commande.')
      setTentative((value) => value + 1)
    } finally {
      setActionEnCours(null)
    }
  }

  const confirmerAnnulationAdmin = async () => {
    if (!commandeAnnulationSelectionnee) return
    await annulerCommandeAdmin(commandeAnnulationSelectionnee)
    setCommandeAnnulationSelectionnee(null)
  }

  // À utiliser uniquement après confirmation du remboursement chez le prestataire.
  const marquerPaiementRembourse = async (commande: Commande) => {
    if (commande.payment_status !== 'paid' || !['paytech', 'naboopay'].includes(commande.payment_method || '')) return
    const prestataire = commande.payment_method === 'naboopay' ? 'NabooPay' : 'PayTech'
    const confirmation = window.confirm(`Confirmer que le remboursement de la commande #${commande.id} est terminé chez ${prestataire} ?`)
    if (!confirmation) return

    setActionEnCours(`remboursement-${commande.id}`)
    setErreurAction('')
    try {
      const { error } = await supabase
        .from('commandes')
        .update({ payment_status: 'refunded' })
        .eq('id', commande.id)
      if (error) setErreurAction('Le paiement n’a pas pu être marqué comme remboursé.')
      else setCommandes(prev => prev.map(c => c.id === commande.id ? { ...c, payment_status: 'refunded' } : c))
    } catch {
      setErreurAction('Connexion indisponible. Le paiement n’a pas été modifié.')
    } finally {
      setActionEnCours(null)
    }
  }

  const marquerPaiementRecu = async (commande: Commande) => {
    const livraisonTerminee = livraisons.some((livraison) => livraison.commande_id === commande.id && livraison.statut === 'livrée')
    if (commande.payment_status !== 'due_on_delivery' || !livraisonTerminee) return
    const confirmation = window.confirm(`Confirmer que la commande #${commande.id} a été livrée et que son paiement a été reçu ?`)
    if (!confirmation) return

    setActionEnCours(`paiement-recu-${commande.id}`)
    setErreurAction('')
    try {
      const { error } = await supabase.rpc('seneora_confirmer_paiement_reception', { p_commande_id: commande.id })
      if (error) setErreurAction('Le paiement n’a pas pu être confirmé. Vérifiez que la livraison est terminée et que le règlement a été reçu.')
      else setCommandes(prev => prev.map(c => c.id === commande.id ? { ...c, payment_status: 'paid' } : c))
    } catch {
      setErreurAction('Connexion indisponible. Le paiement n’a pas été modifié.')
    } finally {
      setActionEnCours(null)
    }
  }

  const marquerLu = async (id: number) => {
    setActionEnCours(`message-${id}`)
    setErreurAction('')
    try {
      const { data, error } = await supabase
        .from('messages')
        .update({ lu: true })
        .eq('id', id)
        .select('id, lu')
        .maybeSingle()

      if (error || !data) setErreurAction('Le message n’a pas pu être marqué comme lu.')
      else setMessages(prev => prev.map(m => m.id === id ? { ...m, lu: data.lu } : m))
    } catch {
      setErreurAction('Connexion indisponible. Le message n’a pas été modifié.')
    } finally {
      setActionEnCours(null)
    }
  }

  const marquerNotificationLue = async (id: number) => {
    setActionEnCours(`notification-${id}`)
    setErreurAction('')
    try {
      const { data, error } = await supabase
        .from('seneora_notifications')
        .update({ lu: true })
        .eq('id', id)
        .select('id, lu')
        .maybeSingle()

      if (error || !data) setErreurAction('L’alerte n’a pas pu être marquée comme lue.')
      else setNotifications((valeurs) => valeurs.map((alerte) => alerte.id === id ? { ...alerte, lu: data.lu } : alerte))
    } catch {
      setErreurAction('Connexion indisponible. L’alerte n’a pas été modifiée.')
    } finally {
      setActionEnCours(null)
    }
  }

  const modifierLivraison = async (id: number, changements: Partial<Pick<Livraison, 'statut' | 'transporteur' | 'numero_suivi' | 'livreur_nom' | 'livreur_telephone' | 'date_livraison_estimee'>>) => {
    setActionEnCours(`livraison-${id}`)
    setErreurAction('')
    const livraisonAvant = livraisons.find((livraison) => livraison.id === id)
    let miseAJourEnregistree = false
    try {
      const { data, error } = await supabase.from('livraisons').update(changements).eq('id', id).select('*').maybeSingle()
      if (error || !data) {
        setErreurAction('La livraison n’a pas pu être mise à jour. Vérifiez les migrations Supabase et réessayez.')
        return
      }
      const livraisonMiseAJour = data as Livraison
      setLivraisons(prev => prev.map(l => l.id === id ? livraisonMiseAJour : l))
      miseAJourEnregistree = true

      // Seul un véritable changement de statut déclenche l'e-mail transactionnel.
      if (changements.statut && livraisonAvant?.statut !== changements.statut) {
        const { error: notificationError } = await supabase.functions.invoke('seneora-notifier-livraison', {
          body: { livraisonId: id, ancienStatut: livraisonAvant?.statut, nouveauStatut: changements.statut },
        })
        if (notificationError) setErreurAction('Le statut a été enregistré, mais l’e-mail n’a pas pu être envoyé. Vérifiez la configuration Brevo et les journaux de la fonction.')
      }
    } catch {
      setErreurAction(miseAJourEnregistree
        ? 'Le statut a été enregistré, mais l’e-mail n’a pas pu être envoyé. Vérifiez la configuration Brevo et les journaux de la fonction.'
        : 'La connexion a échoué pendant la mise à jour de la livraison.')
    } finally {
      setActionEnCours(null)
    }
  }

  const confirmerInformationsLivraison = async (livraison: Livraison) => {
    const brouillon = brouillonsLivraison[livraison.id]
    const informations: BrouillonLivraison = brouillon ?? {
      transporteur: livraison.transporteur,
      numero_suivi: livraison.numero_suivi,
      livreur_nom: livraison.livreur_nom,
      livreur_telephone: livraison.livreur_telephone,
      date_livraison_estimee: livraison.date_livraison_estimee || '',
    }

    setActionEnCours(`livraison-${livraison.id}`)
    setErreurAction('')
    try {
      const { data, error } = await supabase
        .from('livraisons')
        .update({
          ...informations,
          date_livraison_estimee: informations.date_livraison_estimee || null,
        })
        .eq('id', livraison.id)
        .select('*')
        .maybeSingle()

      if (error || !data) {
        setErreurAction('Les informations de livraison n’ont pas pu être enregistrées. Réessaie.')
        return
      }

      setLivraisons(prev => prev.map(item => item.id === livraison.id ? data as Livraison : item))
      setInformationsLivraisonsConfirmees(prev => ({ ...prev, [livraison.id]: true }))
      setBrouillonsLivraison(prev => {
        const suivants = { ...prev }
        delete suivants[livraison.id]
        return suivants
      })
    } catch {
      setErreurAction('Connexion indisponible. Les informations de livraison n’ont pas été enregistrées.')
    } finally {
      setActionEnCours(null)
    }
  }

  const modifierBrouillonLivraison = (livraison: Livraison, champ: keyof BrouillonLivraison, valeur: string) => {
    setInformationsLivraisonsConfirmees(prev => ({ ...prev, [livraison.id]: false }))
    setBrouillonsLivraison(prev => ({
      ...prev,
      [livraison.id]: {
        ...(prev[livraison.id] ?? {
          transporteur: livraison.transporteur,
          numero_suivi: livraison.numero_suivi,
          livreur_nom: livraison.livreur_nom,
          livreur_telephone: livraison.livreur_telephone,
          date_livraison_estimee: livraison.date_livraison_estimee || '',
        }),
        [champ]: valeur,
      },
    }))
  }

  const handleDeconnexion = async () => {
    setErreurAction('')
    try {
      await deconnexion()
      navigate('/login', { replace: true })
    } catch {
      setErreurAction('La déconnexion a échoué. Réessayez.')
    }
  }

  const commandesFiltrees = useMemo(() => {
    const terme = rechercheCommandes.trim().toLocaleLowerCase('fr')
    return commandes.filter((commande) => {
      const date = new Date(commande.date).toISOString().slice(0, 10)
      const correspondRecherche = !terme || String(commande.id).includes(terme) || commande.items?.some((item) => item.name.toLocaleLowerCase('fr').includes(terme))
      const correspondStatut = statutCommandeFiltre === 'tous' || commande.statut === statutCommandeFiltre
      const correspondPaiement = paiementCommandeFiltre === 'tous' || (commande.payment_status || 'untracked') === paiementCommandeFiltre
      return correspondRecherche && correspondStatut && correspondPaiement && (!dateCommandeDebut || date >= dateCommandeDebut) && (!dateCommandeFin || date <= dateCommandeFin)
    })
  }, [commandes, rechercheCommandes, statutCommandeFiltre, paiementCommandeFiltre, dateCommandeDebut, dateCommandeFin])

  const livraisonsFiltrees = useMemo(() => {
    const terme = rechercheLivraisons.trim().toLocaleLowerCase('fr')
    return livraisons.filter((livraison) => {
      const correspondRecherche = !terme || [livraison.commande_id, livraison.nom_destinataire, livraison.telephone, livraison.commune, livraison.region, livraison.adresse, livraison.instructions, livraison.transporteur, livraison.numero_suivi, livraison.livreur_nom, livraison.livreur_telephone].some((valeur) => String(valeur || '').toLocaleLowerCase('fr').includes(terme))
      return correspondRecherche && (statutLivraisonFiltre === 'tous' || livraison.statut === statutLivraisonFiltre)
    })
  }, [livraisons, rechercheLivraisons, statutLivraisonFiltre])

  const messagesFiltres = useMemo(() => {
    const terme = rechercheMessages.trim().toLocaleLowerCase('fr')
    return messages.filter((message) => {
      const correspondRecherche = !terme || [message.nom, message.email, message.telephone || '', message.sujet, message.message].some((valeur) => valeur.toLocaleLowerCase('fr').includes(terme))
      const correspondLecture = lectureMessagesFiltre === 'tous' || (lectureMessagesFiltre === 'non-lus' ? !message.lu : message.lu)
      return correspondRecherche && correspondLecture
    })
  }, [messages, rechercheMessages, lectureMessagesFiltre])

  const effacerFiltresCommandes = () => { setRechercheCommandes(''); setStatutCommandeFiltre('tous'); setPaiementCommandeFiltre('tous'); setDateCommandeDebut(''); setDateCommandeFin('') }
  const effacerFiltresLivraisons = () => { setRechercheLivraisons(''); setStatutLivraisonFiltre('tous') }
  const effacerFiltresMessages = () => { setRechercheMessages(''); setLectureMessagesFiltre('tous') }

  const totalRevenu = commandes.reduce((acc, c) => acc + (c.payment_status === 'paid' || (!c.payment_status && !['en attente', 'annulée'].includes(c.statut)) ? Number(c.total || 0) : 0), 0)
  const messagesNonLus = messages.filter(m => !m.lu).length
  const notificationsNonLues = notifications.filter((notification) => !notification.lu).length
  const commandesEnAttente = commandes.filter(c => c.statut === 'en attente').length
  const commandesAnnulees = commandes.filter(c => c.statut === 'annulée').length
  const produitsFiltres = useMemo(() => {
    const terme = rechercheProduits.trim().toLocaleLowerCase('fr')
    return produits.filter((produit) => {
      const correspondCategorie = categorieProduitsFiltre === 'Tous' || produit.categorie === categorieProduitsFiltre
      const correspondRecherche = !terme || `${produit.name} ${produit.description}`.toLocaleLowerCase('fr').includes(terme)
      return correspondCategorie && correspondRecherche
    })
  }, [categorieProduitsFiltre, produits, rechercheProduits])

  const statutCouleur: Record<string, string> = {
    'en attente': 'seneora-status seneora-status-attente',
    'confirmée':  'seneora-status seneora-status-confirme',
    'expédiée':   'seneora-status seneora-status-expedie',
    'livrée':     'seneora-status seneora-status-livre',
    'annulée':    'seneora-status seneora-status-annule',
  }

  if (authLoading) return <div className="min-h-screen grid place-items-center text-gray-500" role="status">Vérification de la session…</div>
  if (!user || !isAdmin) return null

  return (
    <div className="seneora-admin">

      {/* ───── NAVBAR ADMIN ───── */}
      <nav className="seneora-admin-nav">
        <div className="flex items-center gap-3">
          <span className="seneora-admin-brand">SALMANE_UNIVERS</span>
          <span className="seneora-admin-badge">ADMINISTRATION</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="seneora-admin-user">{profile?.nom || 'Admin'}</span>
          <button onClick={() => navigate('/')} className="seneora-admin-nav-link">
            Voir la boutique
          </button>
          <button onClick={() => void handleDeconnexion()}
            className="seneora-admin-logout">
            Déconnexion
          </button>
        </div>
      </nav>

      <div className="seneora-admin-main">

        <header className="seneora-admin-heading">
          <p className="seneora-eyebrow">ESPACE DE GESTION</p>
          <h1>Tableau de bord</h1>
          <p>Suivez l’activité de votre boutique et gérez vos commandes.</p>
        </header>

        {erreur && <div role="alert" className="seneora-admin-alert"><span>{erreur}</span><button onClick={() => setTentative(value => value + 1)}>Réessayer</button></div>}
        {erreurAction && <div role="alert" className="seneora-admin-alert">{erreurAction}</div>}
        {messageAction && <div role="status" className="seneora-admin-action-success">{messageAction}</div>}

        {/* ───── STATS ───── */}
        <div className="seneora-admin-metrics">
          {[
            { label: 'Commandes', valeur: commandes.length, icon: 'commandes' as const },
            { label: 'En attente', valeur: commandesEnAttente, icon: 'attente' as const },
            { label: 'Annulées', valeur: commandesAnnulees, icon: 'annulees' as const },
            { label: 'Revenu total', valeur: `${totalRevenu.toLocaleString('fr-FR')} FCFA`, icon: 'revenu' as const },
            { label: 'Messages non lus', valeur: messagesNonLus, icon: 'messages' as const },
          ].map((s) => (
            <div key={s.label} className="seneora-admin-metric">
              <div className="seneora-admin-metric-index"><IconeAdmin nom={s.icon} /></div>
              <div className="seneora-admin-metric-value">{s.valeur}</div>
              <div className="seneora-admin-metric-label">{s.label}</div>
            </div>
          ))}
        </div>

        {/* ───── ONGLETS ───── */}
        <div className="seneora-admin-tabs" role="tablist" aria-label="Sections du tableau de bord">
          {(['stats', 'produits', 'commandes', 'livraisons', 'notifications', 'messages'] as const).map((o) => (
            <button key={o} id={`admin-tab-${o}`} aria-controls={`admin-panel-${o}`} tabIndex={onglet === o ? 0 : -1} onClick={() => setOnglet(o)} aria-selected={onglet === o} role="tab"
              className={onglet === o ? 'is-active' : ''}>
              {o === 'stats' ? 'Vue générale' : o === 'produits' ? `Produits${produits.length ? ` (${produits.length})` : ''}` : o === 'commandes' ? 'Commandes' : o === 'livraisons' ? `Livraisons${livraisons.length ? ` (${livraisons.length})` : ''}` : o === 'notifications' ? 'Alertes' : 'Messages'}
              {o === 'notifications' && notificationsNonLues > 0 && (
                <span className="seneora-admin-tab-count">{notificationsNonLues}</span>
              )}
              {o === 'messages' && messagesNonLus > 0 && (
                <span className="seneora-admin-tab-count">{messagesNonLus}</span>
              )}
            </button>
          ))}
        </div>

        <div id={`admin-panel-${onglet}`} role="tabpanel" aria-labelledby={`admin-tab-${onglet}`} tabIndex={0}>
          {loading ? (
            <div className="seneora-admin-loading" role="status">
              <p>Chargement des données…</p>
            </div>
          ) : (
            <>
            {/* Chaque modification passe par le client Supabase connecté et ses règles RLS admin. */}
            {onglet === 'produits' && (
              <section className="seneora-admin-products" aria-label="Gestion des produits">
                <form className="seneora-admin-product-form" onSubmit={(event) => void enregistrerProduit(event)}>
                  <div className="seneora-admin-product-form-heading">
                    <div>
                      <p className="seneora-eyebrow">{produitEnEdition === null ? 'NOUVEAU PRODUIT' : 'MODIFICATION'}</p>
                      <h2>{produitEnEdition === null ? 'Ajouter au catalogue' : 'Modifier le produit'}</h2>
                      <p>Renseignez tous les détails visibles dans la boutique. Les changements sont enregistrés directement depuis ce tableau de bord.</p>
                    </div>
                    {produitEnEdition !== null && (
                      <button type="button" className="seneora-admin-product-secondary" onClick={reinitialiserFormulaireProduit}>
                        Annuler la modification
                      </button>
                    )}
                  </div>

                  <div className="seneora-admin-product-fields">
                    <label>Nom du produit
                      <input required maxLength={120} value={formulaireProduit.name} onChange={(event) => setFormulaireProduit((formulaire) => ({ ...formulaire, name: event.target.value }))} placeholder="Ex. Yara Tous" />
                    </label>
                    <label>Prix (FCFA)
                      <input required type="number" min="0" step="1" value={formulaireProduit.price} onChange={(event) => setFormulaireProduit((formulaire) => ({ ...formulaire, price: event.target.value }))} placeholder="Ex. 15000" />
                    </label>
                    <label>Catégorie
                      <select value={formulaireProduit.categorie} onChange={(event) => setFormulaireProduit((formulaire) => ({ ...formulaire, categorie: event.target.value as Produit['categorie'] }))}>
                        {CATEGORIES_PRODUIT.map((categorie) => <option key={categorie} value={categorie}>{categorie}</option>)}
                      </select>
                    </label>
                    <label>Stock disponible
                      <input required type="number" min="0" step="1" value={formulaireProduit.stock} onChange={(event) => setFormulaireProduit((formulaire) => ({ ...formulaire, stock: event.target.value }))} />
                    </label>
                    <label className="seneora-admin-product-description">Description
                      <textarea required rows={4} maxLength={2000} value={formulaireProduit.description} onChange={(event) => setFormulaireProduit((formulaire) => ({ ...formulaire, description: event.target.value }))} placeholder="Décrivez le produit, ses matières, ses détails ou ses notes." />
                    </label>
                    <label>Photo du produit
                      <input
                        ref={fichierImageInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(event) => {
                          const fichier = event.target.files?.[0] ?? null
                          setFichierImageProduit(fichier)
                        }}
                      />
                      <small>Formats JPEG, PNG ou WebP. Taille maximale : 5 Mo.</small>
                    </label>
                    <label>Ou adresse URL de la photo
                      <input type="text" inputMode="url" maxLength={TAILLE_MAX_URL_IMAGE_PRODUIT} value={formulaireProduit.image} onChange={(event) => setFormulaireProduit((formulaire) => ({ ...formulaire, image: event.target.value }))} placeholder="https://… ou /images_Parf/…" />
                      <small>Adresse HTTPS ou chemin local. Si un fichier est choisi, il remplace cette adresse.</small>
                    </label>
                  </div>

                  {apercuImageProduit && (
                    <div className="seneora-admin-product-preview">
                      <img src={apercuImageProduit} alt="Aperçu de la photo du produit" />
                      <span>Aperçu de la photo</span>
                    </div>
                  )}

                  <div className="seneora-admin-product-form-actions">
                    <button type="submit" className="seneora-admin-product-primary" disabled={actionEnCours !== null}>
                      {actionEnCours === 'produit-enregistrement' ? 'Enregistrement…' : produitEnEdition === null ? 'Ajouter le produit' : 'Enregistrer les modifications'}
                    </button>
                  </div>
                </form>

                <div className="seneora-admin-products-list-heading">
                  <div>
                    <p className="seneora-eyebrow">CATALOGUE</p>
                    <h2>Produits enregistrés</h2>
                  </div>
                  <span>{produitsFiltres.length} sur {produits.length} produit{produits.length === 1 ? '' : 's'}</span>
                </div>

                {chargementProduits ? (
                  <p className="seneora-admin-loading" role="status">Chargement du catalogue…</p>
                ) : erreurProduits ? (
                  <div className="seneora-admin-alert" role="alert">
                    <span>{erreurProduits}</span>
                    <button type="button" onClick={() => setTentativeChargementProduits((valeur) => valeur + 1)}>Réessayer</button>
                  </div>
                ) : produits.length === 0 ? (
                  <p className="seneora-admin-empty">Aucun produit pour le moment. Utilisez le formulaire ci-dessus pour commencer le catalogue.</p>
                ) : (
                  <>
                    <div className="seneora-admin-product-filters">
                      <label>Rechercher un produit
                        <input type="search" value={rechercheProduits} onChange={(event) => setRechercheProduits(event.target.value)} placeholder="Nom ou description" />
                      </label>
                      <label>Catégorie
                        <select value={categorieProduitsFiltre} onChange={(event) => setCategorieProduitsFiltre(event.target.value as Produit['categorie'] | 'Tous')}>
                          <option value="Tous">Toutes les catégories</option>
                          {CATEGORIES_PRODUIT.map((categorie) => <option key={categorie} value={categorie}>{categorie}</option>)}
                        </select>
                      </label>
                      {(rechercheProduits || categorieProduitsFiltre !== 'Tous') && <button type="button" className="seneora-admin-product-secondary" onClick={() => { setRechercheProduits(''); setCategorieProduitsFiltre('Tous') }}>Effacer les filtres</button>}
                    </div>
                    {produitsFiltres.length === 0 ? (
                      <p className="seneora-admin-empty">Aucun produit ne correspond à ces filtres.</p>
                    ) : (
                  <div className="seneora-admin-products-list">
                    {produitsFiltres.map((produit) => (
                      <article key={produit.id} className="seneora-admin-product-card">
                        <img src={produit.image} alt={produit.name} />
                        <div className="seneora-admin-product-card-info">
                          <span>{produit.categorie} · Stock : {produit.stock}</span>
                          <h3>{produit.name}</h3>
                          <strong>{Number(produit.price).toLocaleString('fr-FR')} FCFA</strong>
                          <p>{produit.description}</p>
                        </div>
                        <div className="seneora-admin-product-card-actions">
                          <button type="button" className="seneora-admin-product-secondary" disabled={actionEnCours !== null} onClick={() => preparerModificationProduit(produit)}>
                            Modifier
                          </button>
                          <button type="button" className="seneora-admin-product-delete" disabled={actionEnCours !== null} onClick={() => setProduitASupprimer(produit)}>
                            Supprimer
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                    )}
                    </>
                  )}
              </section>
            )}

            {/* ───── VUE GÉNÉRALE ───── */}
            {onglet === 'stats' && (
              <div className="seneora-admin-overview">
                {/* Dernières commandes */}
                <div className="seneora-admin-panel">
                  <h2>Dernières commandes</h2>
                  <div className="space-y-3">
                    {commandes.slice(0, 5).map((c) => (
                      <div key={c.id} className="flex items-center justify-between border-b border-gray-50 pb-2">
                        <div>
                          <p className="text-sm font-semibold text-gray-700">Commande #{c.id}</p>
                          <p className="text-xs text-gray-400">{new Date(c.date).toLocaleDateString('fr-FR')}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-pink-600 font-bold text-sm">{c.total.toLocaleString()} FCFA</p>
                          <span className={`${statutCouleur[c.statut] || 'seneora-status seneora-status-attente'}`}>
                            {c.statut}
                          </span>
                        </div>
                      </div>
                    ))}
                    {commandes.length === 0 && <p className="text-gray-400 text-sm">Aucune commande pour l'instant.</p>}
                  </div>
                </div>

                {/* Derniers messages */}
                <div className="seneora-admin-panel">
                  <h2>Derniers messages</h2>
                  <div className="space-y-3">
                    {messages.slice(0, 5).map((m) => (
                      <div key={m.id} className={`flex items-start justify-between border-b border-gray-50 pb-2 ${!m.lu ? 'opacity-100' : 'opacity-60'}`}>
                        <div>
                          <p className="text-sm font-semibold text-gray-700">
                            {!m.lu && <span className="seneora-admin-message-indicator" aria-label="Message non lu"></span>}
                            {m.nom}
                          </p>
                          <p className="text-xs text-gray-400">{m.sujet || 'Sans sujet'}</p>
                        </div>
                        <p className="text-xs text-gray-400">{new Date(m.date).toLocaleDateString('fr-FR')}</p>
                      </div>
                    ))}
                    {messages.length === 0 && <p className="text-gray-400 text-sm">Aucun message pour l'instant.</p>}
                  </div>
                </div>
              </div>
            )}

            {/* ───── COMMANDES ───── */}
            {onglet === 'commandes' && (
              <>
              <section className="seneora-admin-filters" aria-label="Filtres des commandes">
                <label className="seneora-admin-filter-search">Rechercher<input type="search" value={rechercheCommandes} onChange={(event) => setRechercheCommandes(event.target.value)} placeholder="N° commande ou produit" /></label>
                <label>Statut de commande<select value={statutCommandeFiltre} onChange={(event) => setStatutCommandeFiltre(event.target.value)}><option value="tous">Tous les statuts</option>{['en attente', 'confirmée', 'expédiée', 'livrée', 'annulée'].map((statut) => <option key={statut} value={statut}>{statut}</option>)}</select></label>
                <label>Paiement<select value={paiementCommandeFiltre} onChange={(event) => setPaiementCommandeFiltre(event.target.value)}><option value="tous">Tous les paiements</option><option value="paid">Payé</option><option value="pending">En attente</option><option value="due_on_delivery">À payer à la livraison</option><option value="failed">Échoué</option><option value="cancelled">Annulé</option><option value="refunded">Remboursé</option><option value="untracked">À vérifier</option></select></label>
                <label>Du<input type="date" value={dateCommandeDebut} onChange={(event) => setDateCommandeDebut(event.target.value)} /></label>
                <label>Au<input type="date" value={dateCommandeFin} onChange={(event) => setDateCommandeFin(event.target.value)} /></label>
                <button type="button" className="seneora-admin-filter-reset" onClick={effacerFiltresCommandes}>Effacer</button>
              </section>
              <p className="seneora-admin-filter-count" aria-live="polite">{commandesFiltrees.length} commande{commandesFiltrees.length > 1 ? 's' : ''} sur {commandes.length}</p>
              <div className="seneora-admin-table-wrap">
                <table>
                  <thead className="bg-gray-50 border-b border-gray-100">
                    <tr>
                      {['#ID', 'Articles', 'Total', 'Paiement', 'Mode de paiement', 'Date', 'Statut', 'Action'].map((h) => (
                        <th key={h} className="text-left px-4 py-3 font-semibold text-gray-600">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {commandesFiltrees.map((c) => {
                      const livraison = livraisons.find((item) => item.commande_id === c.id)
                      const peutAnnuler = ['en attente', 'confirmée'].includes(c.statut)
                        && (!livraison || ['à préparer', 'prête'].includes(livraison.statut))
                      return (
                      <tr key={c.id} className="border-b border-gray-50 hover:bg-gray-50 transition">
                        <td className="px-4 py-3 font-bold text-gray-700">#{c.id}</td>
                        <td className="px-4 py-3 text-gray-500">{c.items?.length || 0} article(s)</td>
                        <td className="px-4 py-3 font-bold text-pink-600">{Number(c.total).toLocaleString('fr-FR')} FCFA</td>
                        <td className="px-4 py-3">{c.payment_status === 'paid' ? 'Payé' : c.payment_status === 'pending' ? 'En attente' : c.payment_status === 'due_on_delivery' ? 'À payer à la livraison' : c.payment_status === 'failed' ? 'Échoué' : c.payment_status === 'cancelled' ? 'Annulé' : c.payment_status === 'refunded' ? 'Remboursé' : 'À vérifier'}</td>
                        <td className="px-4 py-3">{c.payment_method === 'naboopay' ? 'NabooPay en ligne' : c.payment_method === 'paytech' ? 'PayTech en ligne' : c.payment_method === 'cash_on_delivery' ? 'Espèces à la livraison' : c.payment_method === 'mobile_money_on_delivery' ? 'Mobile money à la livraison' : 'Non renseigné'}</td>
                        <td className="px-4 py-3 text-gray-400">{new Date(c.date).toLocaleDateString('fr-FR')}</td>
                        <td className="px-4 py-3">
                          <span className={`${statutCouleur[c.statut] || 'seneora-status seneora-status-attente'}`}>
                            {c.statut}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <select value={c.statut} disabled={actionEnCours === `commande-${c.id}` || c.statut === 'annulée'} onChange={(e) => void changerStatut(c.id, e.target.value)}
                            className="border border-gray-200 text-xs px-2 py-1 rounded-lg focus:outline-none focus:ring-1 focus:ring-pink-300 bg-white">
                            <option>en attente</option>
                            <option>confirmée</option>
                            <option>expédiée</option>
                            <option>livrée</option>
                            {c.statut === 'annulée' && <option value="annulée">annulée</option>}
                          </select>
                          {peutAnnuler && (
                            <button
                              type="button"
                              disabled={actionEnCours !== null}
                              onClick={() => setCommandeAnnulationSelectionnee(c)}
                              className="seneora-admin-cancel-button"
                            >
                              {actionEnCours === `annulation-${c.id}` ? 'Annulation…' : 'Annuler la commande'}
                            </button>
                          )}
                          {c.payment_status === 'paid' && (
                            <button
                              type="button"
                              disabled={actionEnCours === `remboursement-${c.id}`}
                              onClick={() => void marquerPaiementRembourse(c)}
                              className="mt-2 block rounded border border-amber-300 px-2 py-1 text-xs font-medium text-amber-800 hover:bg-amber-50 disabled:opacity-50"
                            >
                              {actionEnCours === `remboursement-${c.id}` ? 'Mise à jour…' : 'Marquer remboursée'}
                            </button>
                          )}
                          {c.payment_status === 'due_on_delivery' && (
                            <button
                              type="button"
                              disabled={actionEnCours === `paiement-recu-${c.id}` || !livraisons.some((livraison) => livraison.commande_id === c.id && livraison.statut === 'livrée')}
                              title={livraisons.some((livraison) => livraison.commande_id === c.id && livraison.statut === 'livrée') ? undefined : 'Confirmez d’abord que la livraison est terminée.'}
                              onClick={() => void marquerPaiementRecu(c)}
                              className="mt-2 block rounded border border-emerald-300 px-2 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-50 disabled:opacity-50"
                            >
                              {actionEnCours === `paiement-recu-${c.id}` ? 'Mise à jour…' : 'Confirmer paiement reçu'}
                            </button>
                          )}
                        </td>
                      </tr>
                      )
                    })}
                  </tbody>
                </table>
                {commandesFiltrees.length === 0 && (
                  <div className="text-center py-16 text-gray-400">
                    <div className="text-5xl mb-3">⌕</div>
                    <p>{commandes.length === 0 ? "Aucune commande pour l'instant." : 'Aucune commande ne correspond à ces filtres.'}</p>
                  </div>
                )}
              </div>
              </>
            )}

            {onglet === 'livraisons' && (
              <>
              <section className="seneora-admin-filters seneora-admin-filters-delivery" aria-label="Filtres des livraisons">
                <label className="seneora-admin-filter-search">Rechercher<input type="search" value={rechercheLivraisons} onChange={(event) => setRechercheLivraisons(event.target.value)} placeholder="Commande, client, téléphone, suivi…" /></label>
                <label>Statut de livraison<select value={statutLivraisonFiltre} onChange={(event) => setStatutLivraisonFiltre(event.target.value)}><option value="tous">Tous les statuts</option>{['à préparer', 'prête', 'prise en charge', 'en cours', 'livrée', 'échec', 'retournée'].map((statut) => <option key={statut} value={statut}>{statut}</option>)}</select></label>
                <button type="button" className="seneora-admin-filter-reset" onClick={effacerFiltresLivraisons}>Effacer</button>
              </section>
              <p className="seneora-admin-filter-count" aria-live="polite">{livraisonsFiltrees.length} livraison{livraisonsFiltrees.length > 1 ? 's' : ''} sur {livraisons.length}</p>
              <div className="seneora-admin-deliveries">
                {livraisonsFiltrees.map((l) => (
                  <article className="seneora-admin-delivery" key={l.id}>
                    <div className="seneora-admin-delivery-heading"><div><p className="seneora-eyebrow">COMMANDE #{l.commande_id}</p><h2>{l.nom_destinataire}</h2><p>{l.telephone} · {l.commune}, {l.region}</p></div><select aria-label={`État de livraison commande ${l.commande_id}`} value={l.statut} disabled={actionEnCours === `livraison-${l.id}` || Boolean(brouillonsLivraison[l.id])} onChange={(e) => void modifierLivraison(l.id, { statut: e.target.value })}>{['à préparer', 'prête', 'prise en charge', 'en cours', 'livrée', 'échec', 'retournée'].map(s => <option key={s}>{s}</option>)}</select></div>
                    <p className="seneora-admin-delivery-address">{l.adresse}{l.instructions ? ` · Note : ${l.instructions}` : ''}</p>
                    {/* Le nom et le téléphone identifient le livreur affecté; le transporteur reste l'entreprise ou le service. */}
                    <div className="seneora-admin-delivery-fields"><label>Transporteur<input value={brouillonsLivraison[l.id]?.transporteur ?? l.transporteur} placeholder="Ex. coursier de la boutique" onChange={(e) => modifierBrouillonLivraison(l, 'transporteur', e.target.value)} /></label><label>Numéro de suivi<input value={brouillonsLivraison[l.id]?.numero_suivi ?? l.numero_suivi} placeholder="Référence de livraison" onChange={(e) => modifierBrouillonLivraison(l, 'numero_suivi', e.target.value)} /></label><label>Nom du livreur<input value={brouillonsLivraison[l.id]?.livreur_nom ?? l.livreur_nom} placeholder="Nom du livreur" onChange={(e) => modifierBrouillonLivraison(l, 'livreur_nom', e.target.value)} /></label><label>Téléphone du livreur<input type="tel" value={brouillonsLivraison[l.id]?.livreur_telephone ?? l.livreur_telephone} placeholder="Ex. +221 77 000 00 00" onChange={(e) => modifierBrouillonLivraison(l, 'livreur_telephone', e.target.value)} /></label><label>Date estimée de livraison<input type="date" value={brouillonsLivraison[l.id]?.date_livraison_estimee ?? l.date_livraison_estimee ?? ''} onChange={(e) => modifierBrouillonLivraison(l, 'date_livraison_estimee', e.target.value)} /></label></div>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <button type="button" disabled={actionEnCours === `livraison-${l.id}`} onClick={() => void confirmerInformationsLivraison(l)} className="rounded bg-[#4b172b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#64253d] disabled:cursor-wait disabled:opacity-60">{actionEnCours === `livraison-${l.id}` ? 'Enregistrement…' : informationsLivraisonsConfirmees[l.id] ? 'Informations confirmées ✓' : 'Confirmer les informations'}</button>
                      <p className="text-xs text-gray-500">Confirme les informations avant de changer le statut : le nom et le téléphone du livreur seront ajoutés à l’e-mail envoyé au client.</p>
                    </div>
                  </article>
                ))}
                {!livraisonsFiltrees.length && <p className="seneora-admin-empty">{livraisons.length ? 'Aucune livraison ne correspond à ces filtres.' : 'Aucune livraison enregistrée.'}</p>}
              </div>
              </>
            )}

            {/* ───── MESSAGES ───── */}
            {onglet === 'messages' && (
              <>
              <section className="seneora-admin-filters seneora-admin-filters-messages" aria-label="Filtres des messages">
                <label className="seneora-admin-filter-search">Rechercher<input type="search" value={rechercheMessages} onChange={(event) => setRechercheMessages(event.target.value)} placeholder="Nom, e-mail, téléphone, sujet ou message" /></label>
                <label>Lecture<select value={lectureMessagesFiltre} onChange={(event) => setLectureMessagesFiltre(event.target.value)}><option value="tous">Tous les messages</option><option value="non-lus">Non lus</option><option value="lus">Déjà lus</option></select></label>
                <button type="button" className="seneora-admin-filter-reset" onClick={effacerFiltresMessages}>Effacer</button>
              </section>
              <p className="seneora-admin-filter-count" aria-live="polite">{messagesFiltres.length} message{messagesFiltres.length > 1 ? 's' : ''} sur {messages.length}</p>
              <div className="seneora-admin-message-list">
                {messagesFiltres.map((m) => (
                  <article key={m.id} className={`seneora-admin-message ${m.lu ? '' : 'is-unread'}`}>
                    <div className="seneora-admin-message-header">
                      <div>
                        <p className="seneora-admin-message-name">{m.nom}
                          {!m.lu && <span className="seneora-admin-message-badge">Nouveau</span>}
                        </p>
                        <p className="seneora-admin-message-email">{m.email}</p>
                        {m.telephone && <p className="seneora-admin-message-email"><a href={`tel:${m.telephone}`}>{m.telephone}</a></p>}
                        <p className="seneora-admin-message-subject">{m.sujet || 'Sans sujet'}</p>
                      </div>
                      <p className="seneora-admin-message-date">{new Date(m.date).toLocaleDateString('fr-FR')}</p>
                    </div>
                    <p className="seneora-admin-message-content">{m.message}</p>
                    {!m.lu && (
                      <button disabled={actionEnCours === `message-${m.id}`} onClick={() => void marquerLu(m.id)}
                        className="mt-3 text-xs text-brown-500 hover:text-brown-700 font-semibold transition">
                        {actionEnCours === `message-${m.id}` ? 'Enregistrement…' : '✔ Marquer comme lu'}
                      </button>
                    )}
                  </article>
                ))}
                {messagesFiltres.length === 0 && (
                  <div className="text-center py-16 text-gray-400">
                    <div className="text-5xl mb-3">⌕</div>
                    <p>{messages.length ? 'Aucun message ne correspond à ces filtres.' : "Aucun message pour l'instant."}</p>
                  </div>
                )}
              </div>
              </>
            )}

            {onglet === 'notifications' && (
              <section aria-label="Alertes de commandes">
                <p className="seneora-admin-filter-count" aria-live="polite">
                  {notificationsNonLues} alerte{notificationsNonLues === 1 ? '' : 's'} non lue{notificationsNonLues === 1 ? '' : 's'}
                </p>
                <div className="seneora-admin-message-list">
                  {notifications.map((alerte) => (
                    <article key={alerte.id} className={`seneora-admin-message ${alerte.lu ? '' : 'is-unread'}`}>
                      <div className="seneora-admin-message-header">
                        <div>
                          <p className="seneora-admin-message-name">
                            {alerte.titre}
                            {!alerte.lu && <span className="seneora-admin-message-badge">À traiter</span>}
                          </p>
                          <p className="seneora-admin-message-content">{alerte.message}</p>
                        </div>
                        <time className="seneora-admin-message-date" dateTime={alerte.cree_le}>
                          {new Date(alerte.cree_le).toLocaleString('fr-FR')}
                        </time>
                      </div>
                      <div className="seneora-admin-notification-actions">
                        <button
                          type="button"
                          className="seneora-admin-message-action"
                          onClick={() => {
                            setRechercheCommandes(String(alerte.commande_id))
                            setStatutCommandeFiltre('annulée')
                            setOnglet('commandes')
                          }}
                        >
                          Voir la commande
                        </button>
                        {!alerte.lu && (
                          <button
                            type="button"
                            className="seneora-admin-message-action"
                            disabled={actionEnCours === `notification-${alerte.id}`}
                            onClick={() => void marquerNotificationLue(alerte.id)}
                          >
                            {actionEnCours === `notification-${alerte.id}` ? 'Enregistrement…' : 'Marquer comme lue'}
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                  {notifications.length === 0 && (
                    <div className="text-center py-16 text-gray-400">
                      <p>Aucune alerte de commande pour le moment.</p>
                    </div>
                  )}
                </div>
              </section>
            )}
          </>
        )}
      </div>
      </div>
      {commandeAnnulationSelectionnee && (
        <ConfirmationDialog
          title={`Annuler la commande n° ${commandeAnnulationSelectionnee.id} ?`}
          description={(
            <>
              <p>La commande sera annulée, le stock réservé sera restitué et le client recevra un e-mail. Cette action est disponible uniquement avant la prise en charge par le livreur.</p>
              {['paid', 'completed'].includes(commandeAnnulationSelectionnee.payment_status || '') && ['paytech', 'naboopay'].includes(commandeAnnulationSelectionnee.payment_method || '') && (
                <p className="is-warning">Le paiement en ligne est confirmé. Le remboursement devra être effectué auprès du prestataire après l’annulation.</p>
              )}
              {commandeAnnulationSelectionnee.payment_status === 'pending' && (
                <p className="is-warning">Vérifiez auprès du prestataire qu’aucun paiement n’a été capturé si le client avait déjà commencé le paiement.</p>
              )}
            </>
          )}
          confirmLabel="Confirmer l’annulation"
          busy={actionEnCours === `annulation-${commandeAnnulationSelectionnee.id}`}
          onCancel={() => setCommandeAnnulationSelectionnee(null)}
          onConfirm={() => void confirmerAnnulationAdmin()}
        />
      )}
      {produitASupprimer && (
        <ConfirmationDialog
          title={`Supprimer « ${produitASupprimer.name} » ?`}
          description={(
            <>
              <p>Cette action retire définitivement ce produit du catalogue de la boutique.</p>
              <p>La photo envoyée dans le stockage de la boutique sera également supprimée. Les photos hébergées ailleurs ne sont pas modifiées.</p>
            </>
          )}
          confirmLabel="Supprimer le produit"
          cancelLabel="Garder le produit"
          busyLabel="Suppression en cours…"
          busy={actionEnCours === `produit-suppression-${produitASupprimer.id}`}
          onCancel={() => setProduitASupprimer(null)}
          onConfirm={() => void confirmerSuppressionProduit()}
        />
      )}
    </div>
  )
}
