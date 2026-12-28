import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
}

const respond = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders })

const htmlEntities: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => htmlEntities[character] ?? character)
const formaterMontant = (value: number) => `${value.toLocaleString('fr-FR')} FCFA`

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return respond(405, { error: 'method_not_allowed' })

  const authorization = request.headers.get('Authorization')
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!authorization?.startsWith('Bearer ')) return respond(401, { error: 'session_required' })
  if (!supabaseUrl || !anonKey || !serviceKey) return respond(503, { error: 'supabase_not_configured' })

  let body: { commandeId?: unknown }
  try { body = await request.json() } catch { return respond(400, { error: 'invalid_request' }) }
  const commandeId = Number(body.commandeId)
  if (!Number.isSafeInteger(commandeId) || commandeId <= 0) return respond(400, { error: 'invalid_order_id' })

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: { user }, error: authError } = await userClient.auth.getUser()
  if (authError || !user) return respond(401, { error: 'invalid_session' })

  const serviceClient = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: commande, error: commandeError } = await serviceClient
    .from('commandes')
    .select('id,user_id,items,total,payment_status,payment_method')
    .eq('id', commandeId)
    .maybeSingle()
  if (commandeError) {
    console.error('Could not load order for cancellation:', commandeError.message)
    return respond(503, { error: 'order_lookup_failed' })
  }
  if (!commande) return respond(404, { error: 'order_not_found' })

  const demandeParClient = commande.user_id === user.id
  if (!demandeParClient) {
    const { data: profil, error: profilError } = await serviceClient
      .from('utilisateurs')
      .select('role')
      .eq('id', user.id)
      .maybeSingle()
    if (profilError) {
      console.error('Could not verify order cancellation role:', profilError.message)
      return respond(503, { error: 'role_lookup_failed' })
    }
    if (profil?.role !== 'admin') return respond(404, { error: 'order_not_found' })
  }

  const { data: annulation, error: annulationError } = await userClient.rpc('seneora_annuler_commande', {
    p_commande_id: commandeId,
  })
  if (annulationError) {
    const code = annulationError.message.includes('cancellation_window_closed') ? 409
      : annulationError.message.includes('order_not_found') ? 404
        : 500
    console.error('Order cancellation failed:', annulationError.message)
    return respond(code, { error: code === 409 ? 'cancellation_window_closed' : code === 404 ? 'order_not_found' : 'order_cancellation_failed' })
  }
  if (!annulation?.cancelled) return respond(200, { cancelled: false, reason: annulation?.reason ?? 'already_cancelled' })

  const brevoApiKey = Deno.env.get('BREVO_API_KEY')
  const senderEmail = Deno.env.get('SENEORA_FROM_EMAIL')
  const senderName = Deno.env.get('SENEORA_FROM_NAME') || 'SALMANE_UNIVERS'
  const contactEmail = Deno.env.get('SENEORA_CONTACT_EMAIL')
  const { data: compteClient, error: compteClientError } = await serviceClient.auth.admin.getUserById(commande.user_id)
  if (compteClientError) console.error('Could not load cancellation customer:', compteClientError.message)
  const emailClient = compteClient?.user?.email || (demandeParClient ? user.email : null)
  if (!brevoApiKey || !senderEmail) {
    console.error('Order cancellation saved but cancellation emails are not configured')
    return respond(200, {
      cancelled: true,
      customerEmailSent: false,
      adminEmailSent: false,
      paymentRequiresManualRefund: annulation.payment_requires_manual_refund === true,
    })
  }
  if (!contactEmail) console.error('SENEORA_CONTACT_EMAIL is not configured; skipping the shop notification')

  const items = Array.isArray(commande.items) ? commande.items as Array<Record<string, unknown>> : []
  const lignes = items.map((item) => {
    const nom = typeof item.name === 'string' ? item.name : 'Article'
    const quantite = Number(item.quantite) || 0
    return `${nom} × ${quantite}`
  })
  const resumeArticles = lignes.length ? lignes.join(', ') : 'Articles non renseignés'
  const nomClient = typeof compteClient?.user?.user_metadata?.nom === 'string' ? compteClient.user.user_metadata.nom : 'Client SALMANE_UNIVERS'
  const total = formaterMontant(Number(commande.total) || 0)
  const remboursementManuel = annulation.payment_requires_manual_refund === true
  const prestataire = commande.payment_method === 'naboopay' ? 'NabooPay' : 'PayTech'
  const messageRemboursement = remboursementManuel
    ? `Le paiement en ligne est confirmé : un membre de SALMANE_UNIVERS doit traiter le remboursement manuellement auprès de ${prestataire}.`
    : commande.payment_status === 'pending'
      ? `Si vous aviez déjà validé le paiement sur ${prestataire}, contactez SALMANE_UNIVERS afin que le statut de la transaction soit vérifié.`
      : ''
  const sujet = `Annulation de la commande SALMANE_UNIVERS #${commandeId}`
  const lienSuivi = Deno.env.get('SITE_URL')?.replace(/\/$/, '')
  const texteCommun = [
    `Commande SALMANE_UNIVERS #${commandeId} annulée.`,
    `Articles : ${resumeArticles}.`,
    `Total : ${total}.`,
    messageRemboursement,
    lienSuivi ? `Consulter vos commandes : ${lienSuivi}/mes-commandes` : '',
  ].filter(Boolean).join('\n')
  const htmlCommun = `<p>Commande <strong>#${commandeId}</strong> annulée.</p><p>Articles : ${escapeHtml(resumeArticles)}<br>Total : ${escapeHtml(total)}</p>${messageRemboursement ? `<p>${escapeHtml(messageRemboursement)}</p>` : ''}${lienSuivi ? `<p><a href="${escapeHtml(lienSuivi)}/mes-commandes">Consulter les commandes</a></p>` : ''}`

  const envoyerEmail = async (recipient: { email: string; name: string }, subject: string, textContent: string, htmlContent: string) => {
    try {
      const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { accept: 'application/json', 'content-type': 'application/json', 'api-key': brevoApiKey },
        body: JSON.stringify({
          sender: { email: senderEmail, name: senderName },
          to: [recipient],
          subject,
          textContent,
          htmlContent,
        }),
      })
      if (!response.ok) {
        console.error('Brevo rejected order cancellation email:', response.status, await response.text())
        return false
      }
      return true
    } catch (error) {
      console.error('Order cancellation email failed:', error)
      return false
    }
  }

  const texteClient = [
    `Bonjour ${nomClient},`,
    '',
    demandeParClient ? 'Votre demande d’annulation a bien été prise en compte.' : 'SALMANE_UNIVERS a annulé votre commande.',
    texteCommun,
    '',
    'SALMANE_UNIVERS',
  ].join('\n')
  const introClient = demandeParClient ? 'Votre commande a bien été annulée.' : 'SALMANE_UNIVERS a annulé votre commande.'
  const htmlClient = `<!doctype html><html lang="fr"><body style="margin:0;padding:16px;background:#faf8f5;font-family:Arial,sans-serif;color:#29241f;font-size:14px;line-height:1.6"><main style="max-width:560px;margin:auto;padding:20px;background:#fff;border:1px solid #e9e1d9"><p style="color:#8b555d;font-size:12px;font-weight:bold;letter-spacing:2px">SALMANE_UNIVERS</p><h1 style="color:#4b172b;font-size:20px">Annulation confirmée</h1><p>Bonjour ${escapeHtml(nomClient)}, ${escapeHtml(introClient)}</p>${htmlCommun}<p>À bientôt,<br />L’équipe SALMANE_UNIVERS</p></main></body></html>`
  const texteAdmin = [
    `Le client ${nomClient} (${emailClient || 'e-mail indisponible'}) a annulé la commande #${commandeId}.`,
    `Articles : ${resumeArticles}.`,
    `Total : ${total}.`,
    messageRemboursement,
    commande.payment_status === 'pending' ? `Vérifier également auprès de ${prestataire} qu’aucun paiement n’a été capturé après l’annulation.` : '',
  ].filter(Boolean).join('\n')
  const lienClient = emailClient ? `<a href="mailto:${escapeHtml(emailClient)}">${escapeHtml(emailClient)}</a>` : 'e-mail indisponible'
  const htmlAdmin = `<!doctype html><html lang="fr"><body style="margin:0;padding:16px;background:#faf8f5;font-family:Arial,sans-serif;color:#29241f;font-size:14px;line-height:1.6"><main style="max-width:560px;margin:auto;padding:20px;background:#fff;border:1px solid #e9e1d9"><p style="color:#8b555d;font-size:12px;font-weight:bold;letter-spacing:2px">SALMANE_UNIVERS · ADMINISTRATION</p><h1 style="color:#4b172b;font-size:20px">Commande annulée</h1><p>Client : ${escapeHtml(nomClient)} · ${lienClient}</p>${htmlCommun}${commande.payment_status === 'pending' ? `<p>Vérifier auprès de ${escapeHtml(prestataire)} qu’aucun paiement n’a été capturé après l’annulation.</p>` : ''}</main></body></html>`

  const adminRecipient = contactEmail ? { email: contactEmail, name: 'SALMANE_UNIVERS' } : null
  const [customerEmailSent, adminEmailSent] = await Promise.all([
    emailClient
      ? envoyerEmail({ email: emailClient, name: nomClient }, sujet, texteClient, htmlClient)
      : Promise.resolve(false),
    demandeParClient && adminRecipient
      ? envoyerEmail(adminRecipient, sujet, texteAdmin, htmlAdmin)
      : Promise.resolve(false),
  ])
  console.info('Order cancellation emails completed', { customerEmailSent, adminEmailSent, commandeId, demandeParClient })

  return respond(200, {
    cancelled: true,
    customerEmailSent,
    adminEmailSent,
    paymentRequiresManualRefund: annulation.payment_requires_manual_refund === true,
  })
})
