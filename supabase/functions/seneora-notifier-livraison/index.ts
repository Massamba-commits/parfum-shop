import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
}

const respond = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders })

const statutsAutorises = ['à préparer', 'prête', 'prise en charge', 'en cours', 'livrée', 'échec', 'retournée']
const libellesStatuts: Record<string, string> = {
  'à préparer': 'En préparation',
  'prête': 'Prête à être remise au livreur',
  'prise en charge': 'Prise en charge par le livreur',
  'en cours': 'En cours de livraison',
  'livrée': 'Livrée',
  'échec': 'Un problème est survenu pendant la livraison',
  'retournée': 'En retour vers la boutique',
}

// Échappe les valeurs dynamiques avant leur insertion dans le HTML de l'e-mail.
const entitesHtml: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => entitesHtml[character] ?? character)

const formatDate = (value: string | null) => {
  if (!value) return 'Non communiquée'
  const date = new Date(`${value}T12:00:00Z`)
  if (Number.isNaN(date.getTime())) return 'Non communiquée'
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'Africa/Dakar' }).format(date)
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return respond(405, { error: 'method_not_allowed' })

  const authorization = request.headers.get('Authorization')
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const brevoApiKey = Deno.env.get('BREVO_API_KEY')
  const senderEmail = Deno.env.get('SENEORA_FROM_EMAIL')
  const senderName = Deno.env.get('SENEORA_FROM_NAME') || 'SALMANE_UNIVERS'
  const siteUrl = Deno.env.get('SITE_URL')?.replace(/\/$/, '')

  if (!authorization?.startsWith('Bearer ')) return respond(401, { error: 'session_required' })
  if (!supabaseUrl || !anonKey || !serviceKey) return respond(503, { error: 'supabase_not_configured' })
  if (!brevoApiKey || !senderEmail || !siteUrl) return respond(503, { error: 'brevo_not_configured' })

  let body: { livraisonId?: number; ancienStatut?: string; nouveauStatut?: string }
  try { body = await request.json() } catch { return respond(400, { error: 'invalid_request' }) }
  const livraisonId = Number(body.livraisonId)
  if (!Number.isSafeInteger(livraisonId) || livraisonId <= 0 || !body.nouveauStatut || !statutsAutorises.includes(body.nouveauStatut)) {
    return respond(400, { error: 'invalid_delivery_status' })
  }
  // L'appel ne doit envoyer un message qu'après une vraie transition de statut.
  if (body.ancienStatut === body.nouveauStatut) return respond(200, { sent: false, reason: 'status_unchanged' })

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: { user }, error: authError } = await userClient.auth.getUser()
  if (authError || !user) return respond(401, { error: 'invalid_session' })

  // Le profil est vérifié côté serveur; un client ordinaire ne peut pas déclencher d'e-mail.
  const { data: profil, error: profilError } = await userClient
    .from('utilisateurs')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()
  if (profilError || profil?.role !== 'admin') return respond(403, { error: 'admin_required' })

  const serviceClient = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: livraison, error: livraisonError } = await serviceClient
    .from('livraisons')
    .select('id,commande_id,nom_destinataire,statut,transporteur,numero_suivi,livreur_nom,livreur_telephone,date_livraison_estimee')
    .eq('id', livraisonId)
    .maybeSingle()
  if (livraisonError || !livraison) return respond(404, { error: 'delivery_not_found' })
  // Confirme que le statut envoyé correspond bien à la valeur enregistrée en base.
  if (livraison.statut !== body.nouveauStatut) return respond(409, { error: 'delivery_status_mismatch' })

  const { data: commande, error: commandeError } = await serviceClient
    .from('commandes')
    .select('user_id,items')
    .eq('id', livraison.commande_id)
    .maybeSingle()
  if (commandeError || !commande?.user_id) return respond(500, { error: 'order_not_found' })

  const { data: compte, error: compteError } = await serviceClient.auth.admin.getUserById(commande.user_id)
  const emailClient = compte.user?.email
  if (compteError || !emailClient) return respond(422, { error: 'customer_email_not_found' })

  const statutLisible = libellesStatuts[livraison.statut] || livraison.statut
  // Ne pas afficher une ligne « non communiquée » dans l'e-mail si aucune date n'est définie.
  const estimation = livraison.date_livraison_estimee ? formatDate(livraison.date_livraison_estimee) : ''
  const lienSuivi = `${siteUrl}/mes-commandes`
  const nomClient = livraison.nom_destinataire || 'Client SALMANE_UNIVERS'
  const nomLivreur = livraison.livreur_nom?.trim() || ''
  const telephoneLivreur = livraison.livreur_telephone?.trim() || ''
  const telephoneLivreurLien = telephoneLivreur.replace(/[^\d+]/g, '')
  const articles = Array.isArray(commande.items) ? commande.items as Array<{ name?: unknown }> : []
  const nomPremierProduit = typeof articles[0]?.name === 'string' ? articles[0].name.trim().replace(/\s+/g, ' ').slice(0, 100) : ''
  const libelleProduit = nomPremierProduit
    ? `${nomPremierProduit}${articles.length > 1 ? '…' : ''}`
    : 'Votre commande'
  const sujet = `Mise à jour de livraison · ${libelleProduit}`
  const texte = [
    `Bonjour ${nomClient} · ${libelleProduit}`,
    `Statut : ${statutLisible}.`,
    estimation ? `Date estimée : ${estimation}.` : '',
    livraison.numero_suivi ? `Numéro de suivi : ${livraison.numero_suivi}.` : '',
    livraison.transporteur ? `Transporteur : ${livraison.transporteur}.` : '',
    nomLivreur ? `Livreur : ${nomLivreur}.` : '',
    telephoneLivreur ? `Téléphone du livreur : ${telephoneLivreur}.` : '',
    '',
    `Suivre ma commande : ${lienSuivi}`,
    'SALMANE_UNIVERS',
  ].filter(Boolean).join('\n')

  const html = `<!doctype html><html lang="fr"><body style="margin:0;padding:12px;background:#faf8f5;font-family:Arial,sans-serif;color:#29241f;font-size:14px;line-height:1.45"><main style="max-width:520px;margin:auto;padding:16px;background:#fff;border:1px solid #e9e1d9"><p style="margin:0 0 8px;color:#8b555d;font-size:12px;font-weight:bold;letter-spacing:2px">SALMANE_UNIVERS</p><p style="margin:0 0 8px">Bonjour ${escapeHtml(nomClient)} · <strong>${escapeHtml(libelleProduit)}</strong></p><p style="margin:0 0 8px"><strong>Statut : ${escapeHtml(statutLisible)}</strong></p>${estimation ? `<p style="margin:0">Livraison estimée : ${escapeHtml(estimation)}</p>` : ''}${livraison.numero_suivi ? `<p style="margin:0">Suivi : ${escapeHtml(livraison.numero_suivi)}</p>` : ''}${livraison.transporteur ? `<p style="margin:0">Transporteur : ${escapeHtml(livraison.transporteur)}</p>` : ''}${nomLivreur ? `<p style="margin:0">Livreur : ${escapeHtml(nomLivreur)}</p>` : ''}${telephoneLivreur ? `<p style="margin:0">Téléphone : <a href="tel:${escapeHtml(telephoneLivreurLien)}">${escapeHtml(telephoneLivreur)}</a></p>` : ''}<p style="margin:12px 0 0"><a href="${escapeHtml(lienSuivi)}" style="display:inline-block;padding:9px 13px;background:#4b172b;color:#fff;text-decoration:none">Suivre ma commande</a></p></main></body></html>`

  try {
    const brevoResponse = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json', 'api-key': brevoApiKey },
      body: JSON.stringify({
        sender: { email: senderEmail, name: senderName },
        to: [{ email: emailClient, name: nomClient }],
        subject: sujet,
        textContent: texte,
        htmlContent: html,
      }),
    })
    if (!brevoResponse.ok) {
      const details = await brevoResponse.text()
      console.error('Brevo rejected delivery notification:', brevoResponse.status, details)
      return respond(502, { error: 'email_provider_rejected_request' })
    }
    return respond(200, { sent: true })
  } catch (error) {
    console.error('Delivery notification failed:', error)
    return respond(502, { error: 'email_provider_unavailable' })
  }
})
