const BASE = "https://api.sumup.com/v0.1";

function headers() {
  return {
    Authorization: `Bearer ${process.env.SUMUP_API_KEY}`,
    "Content-Type": "application/json",
  };
}

async function req(path: string, options: RequestInit) {
  const res = await fetch(`${BASE}${path}`, { ...options, headers: headers() });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(`SumUp error ${res.status}: ${JSON.stringify(json)}`);
  }
  return json;
}

export const createSumupAuthorize = ({
  amount,
  currency,
  checkoutReference,
}: {
  amount: number;
  currency: string;
  checkoutReference: string;
}) => {
  // purpose: "AUTHORIZE" (card imprint / pre-auth) requires explicit activation
  // on the SumUp account — omit for now, enable in production via SumUp support
  const payload = {
    checkout_reference: checkoutReference,
    amount: amount / 100,
    currency,
    merchant_code: process.env.SUMUP_MERCHANT_CODE,
  };
  return req("/checkouts", {
    method: "POST",
    body: JSON.stringify(payload),
  });
};

export const getCheckout = (checkoutId: string) =>
  req(`/checkouts/${checkoutId}`, { method: "GET" });

export const captureCheckout = (checkoutId: string) =>
  req(`/checkouts/${checkoutId}`, {
    method: "PUT",
    body: JSON.stringify({ status: "CAPTURE" }),
  });

export const cancelAuthorization = (checkoutId: string) =>
  req(`/checkouts/${checkoutId}/cancel`, {
    method: "PUT",
    body: JSON.stringify({}),
  });
