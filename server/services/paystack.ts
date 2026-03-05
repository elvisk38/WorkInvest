import { createHmac } from "node:crypto";

const PAYSTACK_BASE_URL = "https://api.paystack.co";

let cachedSecretKey: string | null = null;
let cachedPublicKey: string | null = null;
let secretCacheTimestamp = 0;
let publicCacheTimestamp = 0;
const CACHE_TTL = 60_000;

async function getPaystackSecretKey(): Promise<string> {
  const now = Date.now();
  if (cachedSecretKey !== null && now - secretCacheTimestamp < CACHE_TTL) {
    return cachedSecretKey;
  }

  try {
    const { storage } = await import("../storage");
    const dbKey = await storage.getPlatformConfig("PAYSTACK_SECRET_KEY");
    if (dbKey) {
      cachedSecretKey = dbKey;
      secretCacheTimestamp = now;
      return dbKey;
    }
  } catch {}

  const envKey = process.env.PAYSTACK_SECRET_KEY || "";
  cachedSecretKey = envKey;
  secretCacheTimestamp = now;
  return envKey;
}

export async function getPaystackPublicKey(): Promise<string> {
  const now = Date.now();
  if (cachedPublicKey !== null && now - publicCacheTimestamp < CACHE_TTL) {
    return cachedPublicKey;
  }

  try {
    const { storage } = await import("../storage");
    const dbKey = await storage.getPlatformConfig("PAYSTACK_PUBLIC_KEY");
    if (dbKey) {
      cachedPublicKey = dbKey;
      publicCacheTimestamp = now;
      return dbKey;
    }
  } catch {}

  const envKey = process.env.PAYSTACK_PUBLIC_KEY || "";
  cachedPublicKey = envKey;
  publicCacheTimestamp = now;
  return envKey;
}

export function clearPaystackKeyCache() {
  cachedSecretKey = null;
  cachedPublicKey = null;
  secretCacheTimestamp = 0;
  publicCacheTimestamp = 0;
}

interface PaystackInitResponse {
  status: boolean;
  message: string;
  data: {
    authorization_url: string;
    access_code: string;
    reference: string;
  };
}

interface PaystackVerifyResponse {
  status: boolean;
  message: string;
  data: {
    id: number;
    status: string;
    reference: string;
    amount: number;
    currency: string;
    channel: string;
    paid_at: string;
    customer: {
      email: string;
    };
    metadata: Record<string, any>;
  };
}

export async function initializeTransaction(params: {
  email: string;
  amount: number;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, any>;
}): Promise<PaystackInitResponse> {
  const secretKey = await getPaystackSecretKey();
  if (!secretKey) {
    throw new Error("Paystack secret key is not configured");
  }

  const res = await fetch(`${PAYSTACK_BASE_URL}/transaction/initialize`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: params.email,
      amount: params.amount,
      reference: params.reference,
      callback_url: params.callbackUrl,
      metadata: params.metadata || {},
      currency: "KES",
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Paystack init failed: ${err}`);
  }

  return res.json();
}

export async function verifyTransaction(reference: string): Promise<PaystackVerifyResponse> {
  const secretKey = await getPaystackSecretKey();
  if (!secretKey) {
    throw new Error("Paystack secret key is not configured");
  }

  const res = await fetch(`${PAYSTACK_BASE_URL}/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: {
      Authorization: `Bearer ${secretKey}`,
    },
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Paystack verify failed: ${err}`);
  }

  return res.json();
}

export async function verifyWebhookSignature(body: string, signature: string): Promise<boolean> {
  const secretKey = await getPaystackSecretKey();
  if (!secretKey) return false;

  const hash = createHmac("sha512", secretKey)
    .update(body)
    .digest("hex");
  return hash === signature;
}
