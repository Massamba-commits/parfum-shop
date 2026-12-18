import { createClient } from 'npm:@supabase/supabase-js@2'

const respond = (status: number, body: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

async function hmacHex(secret: string, body: Uint8Array): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const signature = await crypto.subtle.sign('HMAC', key, body)
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function constantTimeEqual(left: string, right: string): boolean {
  if (!left || left.length !== right.length) return false
  let mismatch = 0
  for (let index = 0; index < left.length; index += 1) mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index)
  return mismatch === 0
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return respond(405, { error: 'method_not_allowed' })

  const webhookSecret = Deno.env.get('NABOOPAY_WEBHOOK_SECRET')
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!webhookSecret || !supabaseUrl || !serviceKey) return respond(503, { error: 'webhook_not_configured' })

  const rawBody = new Uint8Array(await request.arrayBuffer())
  const receivedSignature = request.headers.get('X-Signature')?.toLowerCase() ?? ''
  const expectedSignature = await hmacHex(webhookSecret, rawBody)
  if (!constantTimeEqual(receivedSignature, expectedSignature)) return respond(401, { error: 'invalid_signature' })

  let payload: { order_id?: unknown; transaction_status?: unknown; amount?: unknown; currency?: unknown }
  try { payload = JSON.parse(new TextDecoder().decode(rawBody)) } catch { return respond(400, { error: 'invalid_payload' }) }
  if (payload.transaction_status !== 'paid') return respond(200, { status: 'ignored' })

  const providerOrderId = typeof payload.order_id === 'string' ? payload.order_id : ''
  const amount = Number(payload.amount)
  if (!providerOrderId || !Number.isSafeInteger(amount) || amount <= 0 || payload.currency !== 'XOF') {
    return respond(400, { error: 'invalid_payment_data' })
  }

  const serviceClient = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: paiement, error: lookupError } = await serviceClient.from('paiements')
    .select('montant')
    .eq('provider_reference', providerOrderId)
    .eq('fournisseur', 'naboopay')
    .maybeSingle()
  if (lookupError) {
    console.error('Could not find NabooPay payment:', lookupError.message)
    return respond(500, { error: 'payment_lookup_failed' })
  }
  if (!paiement) return respond(404, { error: 'payment_not_found' })
  if (Number(paiement.montant) !== amount) return respond(400, { error: 'payment_amount_mismatch' })

  const { error: updateError } = await serviceClient.rpc('seneora_traiter_paiement_naboopay', {
    p_reference: providerOrderId,
    p_statut: 'completed',
    p_montant: amount,
    p_url_recu: '',
  })
  if (updateError) {
    console.error('Could not apply NabooPay payment confirmation:', updateError.message)
    return respond(500, { error: 'payment_update_failed' })
  }

  return respond(200, { status: 'received' })
})
