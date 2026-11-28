import { createClient } from 'npm:@supabase/supabase-js@2'

type Callback = Record<string, string>

async function digestHex(algorithm: 'SHA-256', value: string): Promise<string> {
  const digest = await crypto.subtle.digest(algorithm, new TextEncoder().encode(value))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function hmacHex(secret: string, value: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value))
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function constantTimeEqual(left: string, right: string): boolean {
  if (!left || left.length !== right.length) return false
  let mismatch = 0
  for (let index = 0; index < left.length; index += 1) mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index)
  return mismatch === 0
}

async function parseCallback(request: Request): Promise<Callback> {
  const body = await request.text()
  if (request.headers.get('content-type')?.includes('application/json')) {
    const parsed = JSON.parse(body) as Record<string, unknown>
    return Object.fromEntries(Object.entries(parsed).map(([key, value]) => [key, String(value ?? '')]))
  }
  return Object.fromEntries(new URLSearchParams(body).entries())
}

function verifySignature(callback: Callback, apiKey: string, apiSecret: string): Promise<boolean> {
  const receivedHmac = callback.hmac_compute?.toLowerCase()
  if (receivedHmac) {
    const finalAmount = callback.final_item_price || callback.item_price
    return hmacHex(apiSecret, `${finalAmount}|${callback.ref_command}|${apiKey}`)
      .then((expected) => constantTimeEqual(receivedHmac, expected))
  }

  return Promise.all([digestHex('SHA-256', apiKey), digestHex('SHA-256', apiSecret)])
    .then(([keyHash, secretHash]) => constantTimeEqual(callback.api_key_sha256?.toLowerCase() ?? '', keyHash)
      && constantTimeEqual(callback.api_secret_sha256?.toLowerCase() ?? '', secretHash))
}

const respond = (status: number, message: string) => new Response(message, { status, headers: { 'Content-Type': 'text/plain' } })

Deno.serve(async (request) => {
  if (request.method !== 'POST') return respond(405, 'Method not allowed')
  const apiKey = Deno.env.get('PAYTECH_API_KEY')
  const apiSecret = Deno.env.get('PAYTECH_API_SECRET')
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!apiKey || !apiSecret || !supabaseUrl || !serviceKey) return respond(503, 'Payment service not configured')

  let callback: Callback
  try { callback = await parseCallback(request) } catch { return respond(400, 'Invalid callback') }
  if (!await verifySignature(callback, apiKey, apiSecret)) return respond(403, 'Invalid PayTech signature')

  const event = callback.type_event
  if (event !== 'sale_complete' && event !== 'sale_canceled') return respond(200, 'Event ignored')
  const reference = callback.ref_command
  const providerToken = callback.token
  const amount = Number(callback.final_item_price || callback.item_price)
  if (!reference || !providerToken || !Number.isFinite(amount) || amount <= 0 || callback.currency?.toUpperCase() !== 'XOF') {
    return respond(400, 'Invalid payment data')
  }

  const serviceClient = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: paiement, error: lookupError } = await serviceClient.from('paiements')
    .select('reference,montant,statut')
    .eq('provider_reference', providerToken)
    .eq('fournisseur', 'paytech')
    .maybeSingle()
  if (lookupError || !paiement) return respond(404, 'Payment not found')
  if (paiement.reference !== reference || Number(paiement.montant) !== amount) return respond(400, 'Payment reference or amount mismatch')

  const { error } = await serviceClient.rpc('seneora_traiter_paiement_paytech', {
    p_reference: providerToken,
    p_statut: event === 'sale_complete' ? 'completed' : 'cancelled',
    p_montant: amount,
    p_url_recu: '',
  })
  if (error) return respond(500, 'Payment update failed')
  return respond(200, 'IPN OK')
})
