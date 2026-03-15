const BASE = 'https://api.sumup.com/v0.1'

function headers() {
  return { 'Authorization': `Bearer ${process.env.SUMUP_API_KEY}`, 'Content-Type': 'application/json' }
}

async function req(path: string, options: RequestInit) {
  const res = await fetch(`${BASE}${path}`, { ...options, headers: headers() })
  const json = await res.json()
  if (!res.ok) throw new Error(`SumUp error: ${json.message ?? res.status}`)
  return json
}

export const createSumupAuthorize = ({ amount, currency, checkoutReference }: {
  amount: number; currency: string; checkoutReference: string
}) => req('/checkouts', {
  method: 'POST',
  body: JSON.stringify({
    checkout_reference: checkoutReference,
    amount: amount / 100,
    currency,
    purpose: 'AUTHORIZE',
    merchant_code: process.env.SUMUP_MERCHANT_CODE,
  }),
})

export const captureCheckout = (checkoutId: string) =>
  req(`/checkouts/${checkoutId}`, { method: 'PUT', body: JSON.stringify({ status: 'CAPTURE' }) })

export const cancelAuthorization = (checkoutId: string) =>
  req(`/checkouts/${checkoutId}/cancel`, { method: 'PUT', body: JSON.stringify({}) })
