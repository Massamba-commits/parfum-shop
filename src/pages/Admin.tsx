import { useEffect, useState } from 'react'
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

export default function Admin() {
  const navigate = useNavigate()
  const { user, profile, isAdmin, deconnexion, loading: authLoading } = useAuth()
  const [onglet, setOnglet] = useState<'commandes' | 'messages' | 'stats'>('stats')
  const [commandes, setCommandes] = useState<Commande[]>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [erreur, setErreur] = useState('')
  const [erreurAction, setErreurAction] = useState('')
  const [actionEnCours, setActionEnCours] = useState<string | null>(null)
  const [tentative, setTentative] = useState(0)
  const userId = user?.id

  // Redirection si pas admin
  useEffect(() => {
    if (!authLoading && (!user || !isAdmin)) navigate('/login', { replace: true })
  }, [isAdmin, authLoading, user, navigate])

  useEffect(() => {
    if (authLoading || !userId || !isAdmin) return
    let actif = true

    const charger = async () => {
      setLoading(true)
      setErreur('')
      const [commandesResultat, messagesResultat] = await Promise.all([
        supabase.from('commandes').select('*').order('date', { ascending: false }),
        supabase.from('messages').select('*').order('date', { ascending: false }),
      ])

      if (!actif) return
      if (commandesResultat.error || messagesResultat.error) {
        setErreur('Impossible de charger les données. Vérifiez les règles RLS et réessayez.')
      } else {
        setCommandes((commandesResultat.data || []) as Commande[])
        setMessages((messagesResultat.data || []) as Message[])
      }
      setLoading(false)
    }

    void charger().catch(() => {
      if (actif) {
        setErreur('Une erreur est survenue lors du chargement du tableau de bord.')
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

  const handleDeconnexion = async () => {
    setErreurAction('')
    try {
      await deconnexion()
      navigate('/login', { replace: true })
    } catch {
      setErreurAction('La déconnexion a échoué. Réessayez.')
    }
  }

  const totalRevenu = commandes.reduce((acc, c) => acc + Number(c.total || 0), 0)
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
          {(['stats', 'commandes', 'messages'] as const).map((o) => (
            <button key={o} onClick={() => setOnglet(o)} aria-selected={onglet === o} role="tab"
              className={onglet === o ? 'is-active' : ''}>
              {o === 'stats' ? 'Vue générale' : o === 'commandes' ? 'Commandes' : 'Messages'}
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
              <div className="seneora-admin-table-wrap">
                <table>
                  <thead className="bg-gray-50 border-b border-gray-100">
                    <tr>
                      {['#ID', 'Articles', 'Total', 'Date', 'Statut', 'Action'].map((h) => (
                        <th key={h} className="text-left px-4 py-3 font-semibold text-gray-600">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {commandes.map((c) => (
                      <tr key={c.id} className="border-b border-gray-50 hover:bg-gray-50 transition">
                        <td className="px-4 py-3 font-bold text-gray-700">#{c.id}</td>
                        <td className="px-4 py-3 text-gray-500">{c.items?.length || 0} article(s)</td>
                        <td className="px-4 py-3 font-bold text-pink-600">{Number(c.total).toLocaleString('fr-FR')} FCFA</td>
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
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {commandes.length === 0 && (
                  <div className="text-center py-16 text-gray-400">
                    <div className="text-5xl mb-3">🛒</div>
                    <p>Aucune commande pour l'instant.</p>
                  </div>
                )}
              </div>
            )}

            {/* ───── MESSAGES ───── */}
            {onglet === 'messages' && (
              <div className="seneora-admin-message-list">
                {messages.map((m) => (
                  <article key={m.id} className={`seneora-admin-message ${m.lu ? '' : 'is-unread'}`}>
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-bold text-gray-800">{m.nom}
                          {!m.lu && <span className="ml-2 bg-pink-500 text-white text-xs px-2 py-0.5 rounded-full">Nouveau</span>}
                        </p>
                        <p className="text-gray-400 text-sm">{m.email}</p>
                        <p className="text-pink-500 text-sm font-semibold mt-1">{m.sujet || 'Sans sujet'}</p>
                      </div>
                      <p className="text-xs text-gray-400">{new Date(m.date).toLocaleDateString('fr-FR')}</p>
                    </div>
                    <p className="text-gray-600 text-sm mt-3 leading-relaxed">{m.message}</p>
                    {!m.lu && (
                      <button disabled={actionEnCours === `message-${m.id}`} onClick={() => void marquerLu(m.id)}
                        className="mt-3 text-xs text-pink-500 hover:text-pink-700 font-semibold transition">
                        {actionEnCours === `message-${m.id}` ? 'Enregistrement…' : '✔ Marquer comme lu'}
                      </button>
                    )}
                  </article>
                ))}
                {messages.length === 0 && (
                  <div className="text-center py-16 text-gray-400">
                    <div className="text-5xl mb-3">📧</div>
                    <p>Aucun message pour l'instant.</p>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
