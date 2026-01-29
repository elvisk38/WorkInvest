const MPESA_CONSUMER_KEY = process.env.MPESA_CONSUMER_KEY || '';
const MPESA_CONSUMER_SECRET = process.env.MPESA_CONSUMER_SECRET || '';
const MPESA_SHORTCODE = process.env.MPESA_SHORTCODE || '';
const MPESA_INITIATOR_NAME = process.env.MPESA_INITIATOR_NAME || '';
const MPESA_INITIATOR_PASSWORD = process.env.MPESA_INITIATOR_PASSWORD || '';
const MPESA_SECURITY_CREDENTIAL = process.env.MPESA_SECURITY_CREDENTIAL || '';
const MPESA_ENV = process.env.MPESA_ENV || 'sandbox';

const MPESA_BASE_URL = MPESA_ENV === 'production'
  ? 'https://api.safaricom.co.ke'
  : 'https://sandbox.safaricom.co.ke';

interface MpesaAuthResponse {
  access_token: string;
  expires_in: string;
}

interface B2CRequest {
  OriginatorConversationID: string;
  InitiatorName: string;
  SecurityCredential: string;
  CommandID: string;
  Amount: number;
  PartyA: string;
  PartyB: string;
  Remarks: string;
  QueueTimeOutURL: string;
  ResultURL: string;
  Occasion: string;
}

interface B2CResponse {
  ConversationID: string;
  OriginatorConversationID: string;
  ResponseCode: string;
  ResponseDescription: string;
}

let cachedToken: { token: string; expiresAt: Date } | null = null;

async function getAuthToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > new Date()) {
    return cachedToken.token;
  }

  const auth = Buffer.from(`${MPESA_CONSUMER_KEY}:${MPESA_CONSUMER_SECRET}`).toString('base64');
  
  const response = await fetch(`${MPESA_BASE_URL}/oauth/v1/generate?grant_type=client_credentials`, {
    method: 'GET',
    headers: {
      'Authorization': `Basic ${auth}`,
    },
  });

  const data: MpesaAuthResponse = await response.json();
  
  if (!data.access_token) {
    throw new Error('Failed to get M-Pesa access token');
  }

  cachedToken = {
    token: data.access_token,
    expiresAt: new Date(Date.now() + parseInt(data.expires_in) * 1000 - 60000),
  };

  return data.access_token;
}

export function formatPhoneNumber(phone: string): string {
  let cleaned = phone.replace(/\D/g, '');
  
  if (cleaned.startsWith('0')) {
    cleaned = '254' + cleaned.substring(1);
  } else if (cleaned.startsWith('+254')) {
    cleaned = cleaned.substring(1);
  } else if (!cleaned.startsWith('254')) {
    cleaned = '254' + cleaned;
  }
  
  return cleaned;
}

export async function initiateB2CPayment(
  phoneNumber: string,
  amount: number,
  conversationId: string,
  resultUrl: string,
  timeoutUrl: string,
  remarks: string = 'WorkInvest Withdrawal'
): Promise<B2CResponse> {
  const token = await getAuthToken();
  const formattedPhone = formatPhoneNumber(phoneNumber);
  
  const request: B2CRequest = {
    OriginatorConversationID: conversationId,
    InitiatorName: MPESA_INITIATOR_NAME,
    SecurityCredential: MPESA_SECURITY_CREDENTIAL,
    CommandID: 'BusinessPayment',
    Amount: Math.floor(amount / 100),
    PartyA: MPESA_SHORTCODE,
    PartyB: formattedPhone,
    Remarks: remarks,
    QueueTimeOutURL: timeoutUrl,
    ResultURL: resultUrl,
    Occasion: 'Withdrawal',
  };

  const response = await fetch(`${MPESA_BASE_URL}/mpesa/b2c/v3/paymentrequest`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify(request),
  });

  const data: B2CResponse = await response.json();
  
  if (data.ResponseCode !== '0') {
    throw new Error(`M-Pesa B2C error: ${data.ResponseDescription}`);
  }

  return data;
}

export interface B2CCallbackResult {
  success: boolean;
  resultCode: number;
  resultDesc: string;
  originatorConversationId: string;
  conversationId: string;
  transactionId: string;
  transactionAmount?: number;
  transactionReceipt?: string;
  receiverPhoneNumber?: string;
}

export function parseB2CCallback(callback: any): B2CCallbackResult {
  const result = callback.Result;
  
  const baseResult: B2CCallbackResult = {
    success: result.ResultCode === 0,
    resultCode: result.ResultCode,
    resultDesc: result.ResultDesc,
    originatorConversationId: result.OriginatorConversationID,
    conversationId: result.ConversationID,
    transactionId: result.TransactionID,
  };

  if (result.ResultCode === 0 && result.ResultParameters?.ResultParameter) {
    const params = result.ResultParameters.ResultParameter;
    for (const param of params) {
      switch (param.Key) {
        case 'TransactionAmount':
          baseResult.transactionAmount = Number(param.Value) * 100;
          break;
        case 'TransactionReceipt':
          baseResult.transactionReceipt = String(param.Value);
          break;
        case 'ReceiverPartyPublicName':
          baseResult.receiverPhoneNumber = String(param.Value).split(' - ')[0];
          break;
      }
    }
  }

  return baseResult;
}

export function generateConversationId(): string {
  return `WI-B2C-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
}
