import { createClient } from 'npm:@supabase/supabase-js@2'
import { normaliserTelephoneSenegal } from '../_shared/telephone.ts'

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

const hashRateLimitKey = async (secret: string, value: string) => {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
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
  const recipientEmail = Deno.env.get('SENEORA_CONTACT_EMAIL')?.trim() || ''

  if (!authorization?.startsWith('Bearer ')) return respond(401, { error: 'session_required' })
  if (!supabaseUrl || !anonKey || !serviceKey) return respond(503, { error: 'supabase_not_configured' })

  let body: { nom?: unknown; email?: unknown; telephone?: unknown; sujet?: unknown; message?: unknown }
  try { body = await request.json() } catch { return respond(400, { error: 'invalid_request' }) }
  const nom = typeof body.nom === 'string' ? body.nom.trim() : ''
  let email = typeof body.email === 'string' ? body.email.trim() : ''
  if (body.telephone !== undefined && body.telephone !== null && typeof body.telephone !== 'string') {
    return respond(400, { error: 'invalid_phone_number' })
  }
  const telephoneSaisi = typeof body.telephone === 'string' ? body.telephone.trim() : ''
  const telephone = telephoneSaisi ? normaliserTelephoneSenegal(telephoneSaisi) : ''
  const sujet = typeof body.sujet === 'string' ? body.sujet.trim().replace(/[\r\n]+/g, ' ').slice(0, 160) : ''
  const contenu = typeof body.message === 'string' ? body.message.trim() : ''
  if (telephoneSaisi && !telephone) return respond(400, { error: 'invalid_phone_number' })
  if (!nom || nom.length > 120 || !email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !contenu || contenu.length > 5000) {
    return respond(400, { error: 'invalid_message' })
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: { user }, error: authError } = await userClient.auth.getUser()
  if (authError || !user?.email) return respond(401, { error: 'invalid_session' })
  email = user.email

  const serviceClient = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const clientIp = request.headers.get('cf-connecting-ip')?.trim()
    || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  if (!clientIp) {
    console.error('Client message rejected because the request IP is unavailable')
    return respond(503, { error: 'rate_limit_unavailable' })
  }

  const rateLimits = [
    { key: `ip:${await hashRateLimitKey(serviceKey, `ip:${clientIp}`)}`, limit: 5, windowSeconds: 3600 },
    { key: `email:${await hashRateLimitKey(serviceKey, `email:${email.toLocaleLowerCase('en-US')}`)}`, limit: 2, windowSeconds: 600 },
  ]
  for (const rateLimit of rateLimits) {
    const { data: allowed, error } = await serviceClient.rpc('seneora_consume_message_rate_limit', {
      p_bucket_key: rateLimit.key,
      p_limit: rateLimit.limit,
      p_window_seconds: rateLimit.windowSeconds,
    })
    if (error) {
      console.error('Could not apply contact message rate limit:', error.message)
      return respond(503, { error: 'rate_limit_unavailable' })
    }
    if (!allowed) return respond(429, { error: 'message_rate_limited' })
  }

  const { data: message, error: insertError } = await serviceClient
    .from('messages')
    .insert({ nom, email, telephone: telephone || null, sujet, message: contenu, lu: false })
    .select('id')
    .single()
  if (insertError || !message) {
    console.error('Could not save client message:', insertError?.message)
    return respond(500, { error: 'message_not_saved' })
  }

  if (!brevoApiKey || !senderEmail) {
    console.error('Client message saved but Brevo email is not configured')
    return respond(200, { saved: true, emailSent: false, confirmationSent: false })
  }
  if (!recipientEmail) console.error('SENEORA_CONTACT_EMAIL is not configured; skipping the shop notification')
  const canNotifyShop = Boolean(recipientEmail)

  const subjectEmail = `Nouveau message client · ${sujet || 'Sans sujet'}`
  const textContent = [
    'Nouveau message envoyé depuis l’espace client SALMANE_UNIVERS.',
    '',
    `Nom : ${nom}`,
    `E-mail : ${email}`,
    telephone ? `Téléphone : ${telephone}` : '',
    `Sujet : ${sujet || 'Sans sujet'}`,
    '',
    contenu,
    '',
    `Répondre au client : ${email}`,
  ].join('\n')
  const replyMailtoParams = new URLSearchParams({
    subject: `Re: ${sujet || 'Votre message à SALMANE_UNIVERS'}`,
    body: `Bonjour ${nom},\n\nJe reviens vers vous au sujet de votre message.\n\nSALMANE_UNIVERS`,
  })
  const replyMailtoUrl = `mailto:${encodeURIComponent(email)}?${replyMailtoParams.toString()}`
  const htmlContent = `<!doctype html><html lang="fr"><body style="margin:0;padding:16px;background:#faf8f5;font-family:Arial,sans-serif;color:#29241f;font-size:14px;line-height:1.5"><main style="max-width:600px;margin:auto;padding:18px;background:#fff;border:1px solid #e9e1d9"><p style="margin:0 0 10px;color:#8b555d;font-size:12px;font-weight:bold;letter-spacing:2px">SALMANE_UNIVERS · ESPACE CLIENT</p><h1 style="margin:0 0 12px;color:#4b172b;font-size:19px">Nouveau message client</h1><p style="margin:0"><strong>Nom :</strong> ${escapeHtml(nom)}</p><p style="margin:0"><strong>E-mail :</strong> <a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></p>${telephone ? `<p style="margin:0"><strong>Téléphone :</strong> <a href="tel:${escapeHtml(telephone)}">${escapeHtml(telephone)}</a></p>` : ''}<p style="margin:0 0 12px"><strong>Sujet :</strong> ${escapeHtml(sujet || 'Sans sujet')}</p><div style="padding:12px;background:#f8f5f1;white-space:pre-wrap">${escapeHtml(contenu)}</div><p style="margin:14px 0 0"><a href="${escapeHtml(replyMailtoUrl)}" style="display:inline-block;padding:9px 13px;background:#4b172b;color:#fff;text-decoration:none">Répondre au client</a></p><p style="margin:8px 0 0;color:#827c75;font-size:12px">Le bouton ouvre une réponse préremplie dans votre application de messagerie par défaut.</p></main></body></html>`

  const confirmationSubject = 'Nous avons bien reçu votre message · SALMANE_UNIVERS'
  const confirmationText = [
    `Bonjour ${nom},`,
    '',
    'Nous avons bien reçu votre message et notre équipe vous répondra dès que possible.',
    sujet ? `Sujet : ${sujet}` : '',
    '',
    'Votre message :',
    contenu,
    '',
    'SALMANE_UNIVERS',
  ].filter(Boolean).join('\n')
  const confirmationHtml = `<!doctype html><html lang="fr"><body style="margin:0;padding:16px;background:#faf8f5;font-family:Arial,sans-serif;color:#29241f;font-size:14px;line-height:1.6"><main style="max-width:600px;margin:auto;padding:20px;background:#fff;border:1px solid #e9e1d9"><p style="margin:0 0 10px;color:#8b555d;font-size:12px;font-weight:bold;letter-spacing:2px">SALMANE_UNIVERS</p><h1 style="margin:0 0 12px;color:#4b172b;font-size:20px">Message bien reçu</h1><p>Bonjour ${escapeHtml(nom)},</p><p>Nous avons bien reçu votre message et notre équipe vous répondra dès que possible.</p>${sujet ? `<p><strong>Sujet :</strong> ${escapeHtml(sujet)}</p>` : ''}<div style="padding:12px;background:#f8f5f1;white-space:pre-wrap">${escapeHtml(contenu)}</div><p style="margin:16px 0 0">À bientôt,<br />L’équipe SALMANE_UNIVERS</p></main></body></html>`

  const envoyerEmail = async (libelle: string, payload: Record<string, unknown>) => {
    try {
      const brevoResponse = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { accept: 'application/json', 'content-type': 'application/json', 'api-key': brevoApiKey },
        body: JSON.stringify(payload),
      })
      if (!brevoResponse.ok) {
        console.error(`Brevo rejected ${libelle}:`, brevoResponse.status, await brevoResponse.text())
        return false
      }
      return true
    } catch (error) {
      console.error(`${libelle} failed:`, error)
      return false
    }
  }

  const [emailSent, confirmationSent] = await Promise.all([
    canNotifyShop
      ? envoyerEmail('client message notification', {
          sender: { email: senderEmail, name: senderName },
          to: [{ email: recipientEmail, name: 'SALMANE_UNIVERS' }],
          replyTo: { email, name: nom },
          subject: subjectEmail,
          textContent,
          htmlContent,
        })
      : Promise.resolve(false),
    envoyerEmail('client message confirmation', {
      sender: { email: senderEmail, name: senderName },
      to: [{ email, name: nom }],
      ...(recipientEmail ? { replyTo: { email: recipientEmail, name: 'SALMANE_UNIVERS' } } : {}),
      subject: confirmationSubject,
      textContent: confirmationText,
      htmlContent: confirmationHtml,
    }),
  ])

  console.info('Brevo contact email requests completed', {
    notificationAccepted: emailSent,
    confirmationAccepted: confirmationSent,
  })

  return respond(200, { saved: true, emailSent, confirmationSent, messageId: message.id })
})
