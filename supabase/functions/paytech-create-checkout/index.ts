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

type ItemSnapshot = { name: string; description: string; price: number | string; quantite: number }

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return respond(405, { error: 'method_not_allowed' })

  const authorization = request.headers.get('Authorization')
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')

  if (!authorization?.startsWith('Bearer ')) return respond(401, { error: 'session_required' })
  if (!supabaseUrl || !anonKey) return respond(503, { error: 'supabase_not_configured' })

  let body: { items?: Array<{ id: number; quantite: number }>; livraison?: Record<string, string>; paymentMethod?: string }
  try { body = await request.json() } catch { return respond(400, { error: 'invalid_request' }) }
  if (!Array.isArray(body.items) || body.items.length === 0 || !body.livraison) {
    return respond(400, { error: 'delivery_and_items_required' })
  }
  const telephoneSaisi = typeof body.livraison.telephone === 'string' ? body.livraison.telephone : ''
  const telephone = normaliserTelephoneSenegal(telephoneSaisi)
  if (!telephone) return respond(400, { error: 'invalid_delivery_phone' })
  body.livraison.telephone = telephone
  const paymentMethod = body.paymentMethod || 'paytech'
  if (!['paytech', 'cash_on_delivery', 'mobile_money_on_delivery'].includes(paymentMethod)) {
    return respond(400, { error: 'invalid_payment_method' })
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: { user }, error: authError } = await userClient.auth.getUser()
  if (authError || !user) return respond(401, { error: 'invalid_session' })

  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const apiKey = Deno.env.get('PAYTECH_API_KEY')
  const apiSecret = Deno.env.get('PAYTECH_API_SECRET')
  const siteUrl = Deno.env.get('SITE_URL')?.replace(/\/$/, '')
  const mode = Deno.env.get('PAYTECH_MODE') ?? 'test'
  if (paymentMethod === 'paytech' && (!serviceKey || !apiKey || !apiSecret || !siteUrl)) {
    return respond(503, { error: 'payment_service_not_configured' })
  }
  if (paymentMethod === 'paytech' && mode !== 'test' && mode !== 'prod') {
    return respond(500, { error: 'invalid_payment_mode' })
  }

  const { data: commande, error: commandeError } = await userClient.rpc('seneora_creer_commande_paiement', {
    p_items: body.items.map(({ id, quantite }) => ({ id, quantite })),
    p_livraison: { ...body.livraison, mode_paiement: paymentMethod },
  })
  if (commandeError || !commande) return respond(400, { error: 'order_could_not_be_created', detail: commandeError?.message ?? 'unknown_error' })

  if (paymentMethod !== 'paytech') {
    return respond(200, { commandeId: commande.commande_id, paymentMethod, paiementAReception: true })
  }

  if (!serviceKey || !apiKey || !apiSecret || !siteUrl) {
    return respond(503, { error: 'payment_service_not_configured' })
  }
  const serviceClient = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const paymentReference = crypto.randomUUID()
  const amount = Number(commande.montant)
  const { data: paiement, error: paiementError } = await serviceClient.from('paiements').insert({
    commande_id: commande.commande_id,
    fournisseur: 'paytech',
    reference: paymentReference,
    montant: amount,
    devise: 'XOF',
    statut: 'pending',
  }).select('id').single()

  if (paiementError || !paiement) {
    await serviceClient.rpc('seneora_annuler_commande_paiement', { p_commande_id: commande.commande_id })
    return respond(500, { error: 'payment_record_could_not_be_created' })
  }

  const productNames = (commande.items as ItemSnapshot[]).map((item) => `${item.name} x${item.quantite}`).join(', ')
  const paymentRequest = {
    item_name: productNames.slice(0, 240) || `Commande SALMANE_UNIVERS #${commande.commande_id}`,
    item_price: amount,
    currency: 'XOF',
    ref_command: paymentReference,
    command_name: `Commande SALMANE_UNIVERS #${commande.commande_id}`,
    target_payment: 'Orange Money, Wave',
    env: mode,
    ipn_url: `${supabaseUrl.replace(/\/$/, '')}/functions/v1/paytech-ipn`,
    success_url: `${siteUrl}/paiement/retour?reference=${encodeURIComponent(paymentReference)}`,
    cancel_url: `${siteUrl}/paiement/retour?reference=${encodeURIComponent(paymentReference)}&result=cancelled`,
    custom_field: JSON.stringify({ commande_id: commande.commande_id, reference: paymentReference }),
  }

  try {
    let providerResponse: Response | null = null
    let result: Record<string, unknown> = {}

    for (let attempt = 0; attempt < 2 && providerResponse === null; attempt += 1) {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 12_000)
      try {
        const response = await fetch('https://paytech.sn/api/payment/request-payment', {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json', API_KEY: apiKey, API_SECRET: apiSecret },
          body: JSON.stringify(paymentRequest),
          signal: controller.signal,
        })
        const body = await response.text()
        try { result = JSON.parse(body) as Record<string, unknown> } catch { result = {} }

        if ([502, 503, 504].includes(response.status) && attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 1500))
          continue
        }
        providerResponse = response
      } catch {
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 1500))
          continue
        }
      } finally {
        clearTimeout(timeout)
      }
    }

    if (!providerResponse) {
      await serviceClient.rpc('seneora_annuler_commande_paiement', { p_commande_id: commande.commande_id })
      await serviceClient.from('paiements').update({ statut: 'failed' }).eq('id', paiement.id)
      return respond(502, { error: 'payment_provider_unavailable' })
    }

    const checkoutUrl = typeof result.redirect_url === 'string' ? result.redirect_url : typeof result.redirectUrl === 'string' ? result.redirectUrl : ''
    const providerToken = typeof result.token === 'string' ? result.token : ''
    const parsedUrl = checkoutUrl ? new URL(checkoutUrl) : null
    const providerHostAllowed = parsedUrl?.hostname === 'paytech.sn' || parsedUrl?.hostname.endsWith('.paytech.sn')
    if ([502, 503, 504].includes(providerResponse.status)) {
      await serviceClient.rpc('seneora_annuler_commande_paiement', { p_commande_id: commande.commande_id })
      await serviceClient.from('paiements').update({ statut: 'failed' }).eq('id', paiement.id)
      return respond(502, { error: 'payment_provider_unavailable' })
    }
    if (!providerResponse.ok || Number(result.success) !== 1 || !parsedUrl || parsedUrl.protocol !== 'https:' || !providerHostAllowed || !providerToken) {
      await serviceClient.rpc('seneora_annuler_commande_paiement', { p_commande_id: commande.commande_id })
      await serviceClient.from('paiements').update({ statut: 'failed' }).eq('id', paiement.id)
      return respond(502, { error: 'payment_provider_rejected_request' })
    }

    const { error: updateError } = await serviceClient.from('paiements')
      .update({ provider_reference: providerToken, url_paiement: checkoutUrl, modifie_le: new Date().toISOString() })
      .eq('id', paiement.id)
    if (updateError) {
      await serviceClient.rpc('seneora_annuler_commande_paiement', { p_commande_id: commande.commande_id })
      await serviceClient.from('paiements').update({ statut: 'failed' }).eq('id', paiement.id)
      return respond(500, { error: 'checkout_created_but_not_saved' })
    }

    return respond(200, { checkoutUrl, commandeId: commande.commande_id })
  } catch {
    await serviceClient.rpc('seneora_annuler_commande_paiement', { p_commande_id: commande.commande_id })
    await serviceClient.from('paiements').update({ statut: 'failed' }).eq('id', paiement.id)
    return respond(502, { error: 'payment_provider_unavailable' })
  }
})
