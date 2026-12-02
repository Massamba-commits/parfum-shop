import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { supabase } from '../supabase'
import type { PanierItem } from '../context/panierContextValue'

interface Commande {
  id: number
  total: number
  statut: string
  date: string
  items: PanierItem[]
  payment_status?: string
}

interface Message {
  id: number
  nom: string
  email: string
  sujet: string
  message: string
  date: string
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

export default function Admin() {
  const navigate = useNavigate()
  const { user, profile, isAdmin, deconnexion, loading: authLoading } = useAuth()
  const [onglet, setOnglet] = useState<'commandes' | 'livraisons' | 'messages' | 'stats'>('stats')
  const [commandes, setCommandes] = useState<Commande[]>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [livraisons, setLivraisons] = useState<Livraison[]>([])
  const [brouillonsLivraison, setBrouillonsLivraison] = useState<Record<number, BrouillonLivraison>>({})
  const [informationsLivraisonsConfirmees, setInformationsLivraisonsConfirmees] = useState<Record<number, boolean>>({})
  const [loading, setLoading] = useState(true)
  const [erreur, setErreur] = useState('')
  const [erreurAction, setErreurAction] = useState('')
  const [actionEnCours, setActionEnCours] = useState<string | null>(null)
  const [tentative, setTentative] = useState(0)
  const [rechercheCommandes, setRechercheCommandes] = useState('')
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
      const [commandesResultat, messagesResultat, livraisonsResultat] = await Promise.all([
        supabase.from('commandes').select('*').order('date', { ascending: false }),
        supabase.from('messages').select('*').order('date', { ascending: false }),
        supabase.from('livraisons').select('*').order('cree_le', { ascending: false }),
      ])

      if (!actif) return
      if (commandesResultat.error || messagesResultat.error || livraisonsResultat.error) {
        setErreur('Impossible de charger les données. Vérifiez les règles RLS et réessayez.')
      } else {
        setCommandes((commandesResultat.data || []) as Commande[])
        setMessages((messagesResultat.data || []) as Message[])
        setLivraisons((livraisonsResultat.data || []) as Livraison[])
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
      .subscribe()

    return () => {
      window.clearInterval(intervalle)
      document.removeEventListener('visibilitychange', visibilityChange)
      void supabase.removeChannel(channel)
    }
  }, [authLoading, userId, isAdmin])

  const changerStatut = async (id: number, statut: string) => {
    setActionEnCours(`commande-${id}`)
    setErreurAction('')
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

  // À utiliser uniquement après confirmation du remboursement dans PayTech.
  const marquerPaiementRembourse = async (commande: Commande) => {
    if (commande.payment_status !== 'paid') return
    const confirmation = window.confirm(`Confirmer que le remboursement de la commande #${commande.id} est terminé dans PayTech ?`)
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
      const correspondRecherche = !terme || [message.nom, message.email, message.sujet, message.message].some((valeur) => valeur.toLocaleLowerCase('fr').includes(terme))
      const correspondLecture = lectureMessagesFiltre === 'tous' || (lectureMessagesFiltre === 'non-lus' ? !message.lu : message.lu)
      return correspondRecherche && correspondLecture
    })
  }, [messages, rechercheMessages, lectureMessagesFiltre])

  const effacerFiltresCommandes = () => { setRechercheCommandes(''); setStatutCommandeFiltre('tous'); setPaiementCommandeFiltre('tous'); setDateCommandeDebut(''); setDateCommandeFin('') }
  const effacerFiltresLivraisons = () => { setRechercheLivraisons(''); setStatutLivraisonFiltre('tous') }
  const effacerFiltresMessages = () => { setRechercheMessages(''); setLectureMessagesFiltre('tous') }

  const totalRevenu = commandes.reduce((acc, c) => acc + (c.payment_status === 'paid' || (!c.payment_status && !['en attente', 'annulée'].includes(c.statut)) ? Number(c.total || 0) : 0), 0)
  const messagesNonLus = messages.filter(m => !m.lu).length
  const commandesEnAttente = commandes.filter(c => c.statut === 'en attente').length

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
          <span className="seneora-admin-brand">SENEORA</span>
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

        {/* ───── STATS ───── */}
        <div className="seneora-admin-metrics">
          {[
            { label: 'Commandes', valeur: commandes.length, icon: '01' },
            { label: 'En attente', valeur: commandesEnAttente, icon: '02' },
            { label: 'Revenu total', valeur: `${totalRevenu.toLocaleString('fr-FR')} FCFA`, icon: '03' },
            { label: 'Messages non lus', valeur: messagesNonLus, icon: '04' },
          ].map((s) => (
            <div key={s.label} className="seneora-admin-metric">
              <div className="seneora-admin-metric-index">{s.icon}</div>
              <div className="seneora-admin-metric-value">{s.valeur}</div>
              <div className="seneora-admin-metric-label">{s.label}</div>
            </div>
          ))}
        </div>

        {/* ───── ONGLETS ───── */}
        <div className="seneora-admin-tabs" role="tablist" aria-label="Sections du tableau de bord">
          {(['stats', 'commandes', 'livraisons', 'messages'] as const).map((o) => (
            <button key={o} onClick={() => setOnglet(o)} aria-selected={onglet === o} role="tab"
              className={onglet === o ? 'is-active' : ''}>
              {o === 'stats' ? 'Vue générale' : o === 'commandes' ? 'Commandes' : o === 'livraisons' ? `Livraisons${livraisons.length ? ` (${livraisons.length})` : ''}` : 'Messages'}
              {o === 'messages' && messagesNonLus > 0 && (
                <span className="seneora-admin-tab-count">{messagesNonLus}</span>
              )}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="seneora-admin-loading" role="status">
            <p>Chargement des données…</p>
          </div>
        ) : (
          <>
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
                <label>Paiement<select value={paiementCommandeFiltre} onChange={(event) => setPaiementCommandeFiltre(event.target.value)}><option value="tous">Tous les paiements</option><option value="paid">Payé</option><option value="pending">En attente</option><option value="failed">Échoué</option><option value="cancelled">Annulé</option><option value="refunded">Remboursé</option><option value="untracked">À vérifier</option></select></label>
                <label>Du<input type="date" value={dateCommandeDebut} onChange={(event) => setDateCommandeDebut(event.target.value)} /></label>
                <label>Au<input type="date" value={dateCommandeFin} onChange={(event) => setDateCommandeFin(event.target.value)} /></label>
                <button type="button" className="seneora-admin-filter-reset" onClick={effacerFiltresCommandes}>Effacer</button>
              </section>
              <p className="seneora-admin-filter-count" aria-live="polite">{commandesFiltrees.length} commande{commandesFiltrees.length > 1 ? 's' : ''} sur {commandes.length}</p>
              <div className="seneora-admin-table-wrap">
                <table>
                  <thead className="bg-gray-50 border-b border-gray-100">
                    <tr>
                      {['#ID', 'Articles', 'Total', 'Paiement', 'Date', 'Statut', 'Action'].map((h) => (
                        <th key={h} className="text-left px-4 py-3 font-semibold text-gray-600">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {commandesFiltrees.map((c) => (
                      <tr key={c.id} className="border-b border-gray-50 hover:bg-gray-50 transition">
                        <td className="px-4 py-3 font-bold text-gray-700">#{c.id}</td>
                        <td className="px-4 py-3 text-gray-500">{c.items?.length || 0} article(s)</td>
                        <td className="px-4 py-3 font-bold text-pink-600">{Number(c.total).toLocaleString('fr-FR')} FCFA</td>
                        <td className="px-4 py-3">{c.payment_status === 'paid' ? 'Payé' : c.payment_status === 'pending' ? 'En attente' : c.payment_status === 'failed' ? 'Échoué' : c.payment_status === 'cancelled' ? 'Annulé' : c.payment_status === 'refunded' ? 'Remboursé' : 'À vérifier'}</td>
                        <td className="px-4 py-3 text-gray-400">{new Date(c.date).toLocaleDateString('fr-FR')}</td>
                        <td className="px-4 py-3">
                          <span className={`${statutCouleur[c.statut] || 'seneora-status seneora-status-attente'}`}>
                            {c.statut}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <select value={c.statut} disabled={actionEnCours === `commande-${c.id}`} onChange={(e) => void changerStatut(c.id, e.target.value)}
                            className="border border-gray-200 text-xs px-2 py-1 rounded-lg focus:outline-none focus:ring-1 focus:ring-pink-300 bg-white">
                            <option>en attente</option>
                            <option>confirmée</option>
                            <option>expédiée</option>
                            <option>livrée</option>
                            <option>annulée</option>
                          </select>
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
                        </td>
                      </tr>
                    ))}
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
                    <div className="seneora-admin-delivery-fields"><label>Transporteur<input value={brouillonsLivraison[l.id]?.transporteur ?? l.transporteur} placeholder="Ex. coursier SENEORA" onChange={(e) => modifierBrouillonLivraison(l, 'transporteur', e.target.value)} /></label><label>Numéro de suivi<input value={brouillonsLivraison[l.id]?.numero_suivi ?? l.numero_suivi} placeholder="Référence de livraison" onChange={(e) => modifierBrouillonLivraison(l, 'numero_suivi', e.target.value)} /></label><label>Nom du livreur<input value={brouillonsLivraison[l.id]?.livreur_nom ?? l.livreur_nom} placeholder="Nom du livreur" onChange={(e) => modifierBrouillonLivraison(l, 'livreur_nom', e.target.value)} /></label><label>Téléphone du livreur<input type="tel" value={brouillonsLivraison[l.id]?.livreur_telephone ?? l.livreur_telephone} placeholder="Ex. +221 77 000 00 00" onChange={(e) => modifierBrouillonLivraison(l, 'livreur_telephone', e.target.value)} /></label><label>Date estimée de livraison<input type="date" value={brouillonsLivraison[l.id]?.date_livraison_estimee ?? l.date_livraison_estimee ?? ''} onChange={(e) => modifierBrouillonLivraison(l, 'date_livraison_estimee', e.target.value)} /></label></div>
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
                <label className="seneora-admin-filter-search">Rechercher<input type="search" value={rechercheMessages} onChange={(event) => setRechercheMessages(event.target.value)} placeholder="Nom, e-mail, sujet ou message" /></label>
                <label>Lecture<select value={lectureMessagesFiltre} onChange={(event) => setLectureMessagesFiltre(event.target.value)}><option value="tous">Tous les messages</option><option value="non-lus">Non lus</option><option value="lus">Déjà lus</option></select></label>
                <button type="button" className="seneora-admin-filter-reset" onClick={effacerFiltresMessages}>Effacer</button>
              </section>
              <p className="seneora-admin-filter-count" aria-live="polite">{messagesFiltres.length} message{messagesFiltres.length > 1 ? 's' : ''} sur {messages.length}</p>
              <div className="seneora-admin-message-list">
                {messagesFiltres.map((m) => (
                  <article key={m.id} className={`seneora-admin-message ${m.lu ? '' : 'is-unread'}`}>
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-bold text-gray-800">{m.nom}
                          {!m.lu && <span className="ml-2 bg-pink-500 text-white text-xs px-2 py-0.5 rounded-full">Nouveau</span>}
                        </p>
                        <p className="text-gray-400 text-sm">{m.email}</p>
                        <p className="font-bold text-gray-800">{m.sujet || 'Sans sujet'}</p>
                      </div>
                      <p className="text-xs text-gray-400">{new Date(m.date).toLocaleDateString('fr-FR')}</p>
                    </div>
                    <p className="text-gray-600 text-sm mt-3 leading-relaxed">{m.message}</p>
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
          </>
        )}
      </div>
    </div>
  )
}
