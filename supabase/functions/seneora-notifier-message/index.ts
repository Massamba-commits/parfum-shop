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
  const recipientEmail = Deno.env.get('SENEORA_CONTACT_EMAIL') || 'paparafinha20@gmail.com'

  if (!authorization?.startsWith('Bearer ')) return respond(401, { error: 'session_required' })
  if (!supabaseUrl || !anonKey || !serviceKey) return respond(503, { error: 'supabase_not_configured' })

  let body: { nom?: unknown; sujet?: unknown; message?: unknown }
  try { body = await request.json() } catch { return respond(400, { error: 'invalid_request' }) }
  const nom = typeof body.nom === 'string' ? body.nom.trim() : ''
  const sujet = typeof body.sujet === 'string' ? body.sujet.trim().replace(/[\r\n]+/g, ' ').slice(0, 160) : ''
  const contenu = typeof body.message === 'string' ? body.message.trim() : ''
  if (!nom || nom.length > 120 || !contenu || contenu.length > 5000) {
    return respond(400, { error: 'invalid_message' })
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: { user }, error: authError } = await userClient.auth.getUser()
  if (authError || !user?.email) return respond(401, { error: 'invalid_session' })

  const serviceClient = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: message, error: insertError } = await serviceClient
    .from('messages')
    .insert({ nom, email: user.email, sujet, message: contenu, lu: false })
    .select('id')
    .single()
  if (insertError || !message) {
    console.error('Could not save client message:', insertError?.message)
    return respond(500, { error: 'message_not_saved' })
  }

  if (!brevoApiKey || !senderEmail) {
    console.error('Client message saved but Brevo notification is not configured')
    return respond(200, { saved: true, emailSent: false })
  }

  const email = user.email
  const subjectEmail = `Nouveau message client · ${sujet || 'Sans sujet'}`
  const textContent = [
    'Nouveau message envoyé depuis l’espace client SENEORA.',
    '',
    `Nom : ${nom}`,
    `E-mail : ${email}`,
    `Sujet : ${sujet || 'Sans sujet'}`,
    '',
    contenu,
    '',
    `Répondre au client : ${email}`,
  ].join('\n')
  const gmailComposeUrl = new URL('https://mail.google.com/mail/')
  gmailComposeUrl.searchParams.set('view', 'cm')
  gmailComposeUrl.searchParams.set('fs', '1')
  gmailComposeUrl.searchParams.set('to', email)
  gmailComposeUrl.searchParams.set('su', `Re: ${sujet || 'Votre message à SENEORA'}`)
  gmailComposeUrl.searchParams.set('body', `Bonjour ${nom},\n\nJe reviens vers vous au sujet de votre message.\n\nSENEORA`)
  const htmlContent = `<!doctype html><html lang="fr"><body style="margin:0;padding:16px;background:#faf8f5;font-family:Arial,sans-serif;color:#29241f;font-size:14px;line-height:1.5"><main style="max-width:600px;margin:auto;padding:18px;background:#fff;border:1px solid #e9e1d9"><p style="margin:0 0 10px;color:#8b555d;font-size:12px;font-weight:bold;letter-spacing:2px">SENEORA · ESPACE CLIENT</p><h1 style="margin:0 0 12px;color:#4b172b;font-size:19px">Nouveau message client</h1><p style="margin:0"><strong>Nom :</strong> ${escapeHtml(nom)}</p><p style="margin:0"><strong>E-mail :</strong> <a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></p><p style="margin:0 0 12px"><strong>Sujet :</strong> ${escapeHtml(sujet || 'Sans sujet')}</p><div style="padding:12px;background:#f8f5f1;white-space:pre-wrap">${escapeHtml(contenu)}</div><p style="margin:14px 0 0"><a href="${escapeHtml(gmailComposeUrl.toString())}" style="display:inline-block;padding:9px 13px;background:#4b172b;color:#fff;text-decoration:none">Répondre au client</a></p><p style="margin:8px 0 0;color:#827c75;font-size:12px">Le bouton ouvre une réponse préremplie dans Gmail. Vous pouvez aussi répondre depuis votre messagerie.</p></main></body></html>`

  try {
    const brevoResponse = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json', 'api-key': brevoApiKey },
      body: JSON.stringify({
        sender: { email: senderEmail, name: senderName },
        to: [{ email: recipientEmail, name: 'SENEORA' }],
        replyTo: { email, name: nom },
        subject: subjectEmail,
        textContent,
        htmlContent,
      }),
    })

    if (!brevoResponse.ok) {
      const details = await brevoResponse.text()
      console.error('Brevo rejected client message notification:', brevoResponse.status, details)
      return respond(200, { saved: true, emailSent: false })
    }

    return respond(200, { saved: true, emailSent: true, messageId: message.id })
  } catch (error) {
    console.error('Client message notification failed:', error)
    return respond(200, { saved: true, emailSent: false })
  }
})
