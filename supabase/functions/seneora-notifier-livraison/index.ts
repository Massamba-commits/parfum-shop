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
  const senderName = Deno.env.get('SENEORA_FROM_NAME') || 'SENEORA'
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
    .select('id,commande_id,nom_destinataire,statut,transporteur,numero_suivi,date_livraison_estimee')
    .eq('id', livraisonId)
    .maybeSingle()
  if (livraisonError || !livraison) return respond(404, { error: 'delivery_not_found' })
  // Confirme que le statut envoyé correspond bien à la valeur enregistrée en base.
  if (livraison.statut !== body.nouveauStatut) return respond(409, { error: 'delivery_status_mismatch' })

  const { data: commande, error: commandeError } = await serviceClient
    .from('commandes')
    .select('user_id')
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
  const nomClient = livraison.nom_destinataire || 'Client SENEORA'
  const sujet = `Mise à jour de votre livraison · Commande #${livraison.commande_id}`
  const texte = [
    `Bonjour ${nomClient},`,
    '',
    `Le statut de la livraison de votre commande #${livraison.commande_id} a changé : ${statutLisible}.`,
    estimation ? `Date estimée : ${estimation}.` : '',
    livraison.numero_suivi ? `Numéro de suivi : ${livraison.numero_suivi}.` : '',
    livraison.transporteur ? `Transporteur : ${livraison.transporteur}.` : '',
    '',
    `Consulter ma commande : ${lienSuivi}`,
    '',
    'Merci de votre confiance,',
    'SENEORA',
  ].filter(Boolean).join('\n')

  const html = `<!doctype html><html lang="fr"><body style="margin:0;padding:32px;background:#faf8f5;font-family:Arial,sans-serif;color:#29241f"><main style="max-width:560px;margin:auto;padding:32px;background:#fff;border:1px solid #e9e1d9"><p style="color:#8b555d;letter-spacing:3px;font-size:12px">SENEORA</p><h1 style="color:#4b172b;font-size:24px">Votre livraison évolue</h1><p>Bonjour ${escapeHtml(nomClient)},</p><p>Le statut de la livraison de votre commande <strong>#${livraison.commande_id}</strong> a changé.</p><p style="padding:16px;background:#f8f5f1"><strong>${escapeHtml(statutLisible)}</strong></p>${estimation ? `<p>Livraison estimée : <strong>${escapeHtml(estimation)}</strong></p>` : ''}${livraison.transporteur ? `<p>Transporteur : ${escapeHtml(livraison.transporteur)}</p>` : ''}${livraison.numero_suivi ? `<p>Numéro de suivi : ${escapeHtml(livraison.numero_suivi)}</p>` : ''}<p style="margin-top:28px"><a href="${escapeHtml(lienSuivi)}" style="display:inline-block;padding:13px 18px;background:#4b172b;color:#fff;text-decoration:none">Voir ma commande</a></p><p style="margin-top:32px;color:#827c75;font-size:12px">Merci de votre confiance,<br>SENEORA</p></main></body></html>`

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
