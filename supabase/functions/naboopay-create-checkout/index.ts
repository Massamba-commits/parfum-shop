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

type ItemSnapshot = { name: string; description?: string; price: number | string; quantite: number }
type NabooTransaction = { order_id?: unknown; checkout_url?: unknown; amount?: unknown; currency?: unknown }

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return respond(405, { error: 'method_not_allowed' })

  const authorization = request.headers.get('Authorization')
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const apiKey = Deno.env.get('NABOOPAY_API_KEY')
  const siteUrl = Deno.env.get('SITE_URL')?.replace(/\/$/, '')

  if (!authorization?.startsWith('Bearer ')) return respond(401, { error: 'session_required' })
  if (!supabaseUrl || !anonKey || !serviceKey) return respond(503, { error: 'supabase_not_configured' })

  let body: { items?: Array<{ id: number; quantite: number }>; livraison?: Record<string, string>; paymentMethod?: string }
  try { body = await request.json() } catch { return respond(400, { error: 'invalid_request' }) }
  if (!Array.isArray(body.items) || body.items.length === 0 || !body.livraison) {
    return respond(400, { error: 'delivery_and_items_required' })
  }
  if (!['naboopay', 'cash_on_delivery', 'mobile_money_on_delivery'].includes(body.paymentMethod ?? 'naboopay')) {
    return respond(400, { error: 'invalid_payment_method' })
  }

  const paymentMethod = body.paymentMethod ?? 'naboopay'
  if (paymentMethod === 'naboopay' && (!apiKey || !siteUrl)) {
    return respond(503, { error: 'payment_service_not_configured' })
  }

  const telephoneSaisi = typeof body.livraison.telephone === 'string' ? body.livraison.telephone : ''
  const telephone = normaliserTelephoneSenegal(telephoneSaisi)
  if (!telephone) return respond(400, { error: 'invalid_delivery_phone' })
  body.livraison.telephone = telephone

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: { user }, error: authError } = await userClient.auth.getUser()
  if (authError || !user) return respond(401, { error: 'invalid_session' })

  const { data: commande, error: commandeError } = await userClient.rpc('seneora_creer_commande_paiement', {
    p_items: body.items.map(({ id, quantite }) => ({ id, quantite })),
    p_livraison: { ...body.livraison, mode_paiement: paymentMethod },
  })
  if (commandeError || !commande) {
    console.error('Could not create order for NabooPay checkout:', commandeError?.message ?? 'empty order response')
    return respond(400, { error: 'order_could_not_be_created' })
  }

  if (paymentMethod !== 'naboopay') {
    return respond(200, { commandeId: commande.commande_id, paymentMethod, paiementAReception: true })
  }

  const serviceClient = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const paymentReference = crypto.randomUUID()
  const amount = Number(commande.montant)
  const { data: paiement, error: paiementError } = await serviceClient.from('paiements').insert({
    commande_id: commande.commande_id,
    fournisseur: 'naboopay',
    reference: paymentReference,
    montant: amount,
    devise: 'XOF',
    statut: 'pending',
  }).select('id').single()

  if (paiementError || !paiement) {
    console.error('Could not create NabooPay payment record:', paiementError?.message ?? 'empty payment response')
    const { error: cancelError } = await serviceClient.rpc('seneora_annuler_commande_paiement', { p_commande_id: commande.commande_id })
    if (cancelError) console.error('Could not release stock after payment-record failure:', cancelError.message)
    return respond(500, { error: 'payment_record_could_not_be_created' })
  }

  const items = Array.isArray(commande.items) ? commande.items as ItemSnapshot[] : []
  const products = items.map((item) => ({
    name: item.name,
    price: Number(item.price),
    quantity: Number(item.quantite),
    description: typeof item.description === 'string' ? item.description.slice(0, 500) : '',
  }))
  const fraisLivraison = Number(commande.frais_livraison)
  const totalProduits = products.reduce((sum, item) => sum + item.price * item.quantity, 0)
  if (!Number.isSafeInteger(amount) || !Number.isSafeInteger(fraisLivraison)
    || products.some((item) => !item.name || !Number.isSafeInteger(item.price) || item.price <= 0
      || !Number.isSafeInteger(item.quantity) || item.quantity <= 0)
    || totalProduits + fraisLivraison !== amount) {
    console.error('Order amount does not match the NabooPay product lines:', commande.commande_id)
    const { error: updateError } = await serviceClient.from('paiements').update({ statut: 'failed' }).eq('id', paiement.id)
    if (updateError) console.error('Could not mark invalid NabooPay payment failed:', updateError.message)
    const { error: cancelError } = await serviceClient.rpc('seneora_annuler_commande_paiement', { p_commande_id: commande.commande_id })
    if (cancelError) console.error('Could not release stock after invalid payment amount:', cancelError.message)
    return respond(500, { error: 'order_amount_invalid' })
  }
  if (fraisLivraison > 0) {
    products.push({ name: 'Frais de livraison', price: fraisLivraison, quantity: 1, description: 'Livraison de la commande SALMANE_UNIVERS' })
  }

  const nom = typeof commande.nom === 'string' ? commande.nom.trim().split(/\s+/) : []
  const firstName = nom[0] || 'Client'
  const lastName = nom.slice(1).join(' ') || firstName
  const paymentRequest = {
    method_of_payment: ['wave', 'orange_money'],
    products,
    customer: { first_name: firstName, last_name: lastName, phone: telephone },
    success_url: `${siteUrl}/paiement/retour?reference=${encodeURIComponent(paymentReference)}`,
    error_url: `${siteUrl}/paiement/retour?reference=${encodeURIComponent(paymentReference)}&result=cancelled`,
    fees_customer_side: false,
    is_escrow: false,
  }

  let providerResponse: Response
  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15_000)
    try {
      providerResponse = await fetch('https://api.naboopay.com/api/v2/transactions', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify(paymentRequest),
        signal: controller.signal,
      })
    } finally {
      clearTimeout(timeout)
    }
  } catch (error) {
    console.error('NabooPay checkout request had no definitive response:', error)
    return respond(502, { error: 'payment_provider_unavailable', commandeId: commande.commande_id })
  }

  if (!providerResponse.ok) {
    console.error('NabooPay rejected checkout request:', providerResponse.status)
    if (providerResponse.status >= 500) {
      return respond(502, { error: 'payment_provider_unavailable', commandeId: commande.commande_id })
    }
    const { error: updateError } = await serviceClient.from('paiements')
      .update({ statut: 'failed', modifie_le: new Date().toISOString() })
      .eq('id', paiement.id)
    if (updateError) console.error('Could not mark rejected NabooPay payment failed:', updateError.message)
    const { error: cancelError } = await serviceClient.rpc('seneora_annuler_commande_paiement', { p_commande_id: commande.commande_id })
    if (cancelError) console.error('Could not release stock after NabooPay rejection:', cancelError.message)
    return respond(502, { error: 'payment_provider_rejected_request' })
  }

  let transaction: NabooTransaction
  try {
    transaction = await providerResponse.json() as NabooTransaction
  } catch (error) {
    console.error('NabooPay returned an unreadable successful response:', error)
    return respond(502, { error: 'payment_provider_invalid_response', commandeId: commande.commande_id })
  }

  const providerOrderId = typeof transaction.order_id === 'string' ? transaction.order_id : ''
  const checkoutUrl = typeof transaction.checkout_url === 'string' ? transaction.checkout_url : ''
  let parsedUrl: URL | null = null
  try { parsedUrl = checkoutUrl ? new URL(checkoutUrl) : null } catch { parsedUrl = null }
  const validOrderId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(providerOrderId)
  if (!validOrderId || !parsedUrl || parsedUrl.protocol !== 'https:' || parsedUrl.hostname !== 'checkout.naboopay.com'
    || Number(transaction.amount) !== amount || transaction.currency !== 'XOF') {
    console.error('NabooPay returned invalid checkout details:', commande.commande_id)
    return respond(502, { error: 'payment_provider_invalid_response', commandeId: commande.commande_id })
  }

  const { error: updateError } = await serviceClient.from('paiements')
    .update({ provider_reference: providerOrderId, url_paiement: checkoutUrl, modifie_le: new Date().toISOString() })
    .eq('id', paiement.id)
  if (updateError) {
    console.error('Could not save NabooPay checkout reference:', updateError.message)
    return respond(500, { error: 'checkout_created_but_not_saved', commandeId: commande.commande_id })
  }

  return respond(200, { checkoutUrl, commandeId: commande.commande_id })
})
