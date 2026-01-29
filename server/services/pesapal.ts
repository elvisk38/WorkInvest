import crypto from 'crypto';

const PESAPAL_CONSUMER_KEY = process.env.PESAPAL_CONSUMER_KEY || '';
const PESAPAL_CONSUMER_SECRET = process.env.PESAPAL_CONSUMER_SECRET || '';
const PESAPAL_ENV = process.env.PESAPAL_ENV || 'sandbox';

const PESAPAL_BASE_URL = PESAPAL_ENV === 'production' 
  ? 'https://pay.pesapal.com/v3'
  : 'https://cybqa.pesapal.com/pesapalv3';

interface PesapalAuthResponse {
  token: string;
  expiryDate: string;
  error?: { code: string; message: string };
  status: string;
}

interface PesapalTransactionStatus {
  payment_method: string;
  amount: number;
  created_date: string;
  confirmation_code: string;
  payment_status_description: string;
  description: string;
  message: string;
  payment_account: string;
  call_back_url: string;
  status_code: number;
  merchant_reference: string;
  payment_status_code: string;
  currency: string;
  error?: { code: string; message: string };
}

interface PesapalOrderRequest {
  id: string;
  currency: string;
  amount: number;
  description: string;
  callback_url: string;
  notification_id: string;
  billing_address: {
    email_address: string;
    phone_number: string;
    country_code: string;
    first_name: string;
    last_name: string;
  };
}

interface PesapalOrderResponse {
  order_tracking_id: string;
  merchant_reference: string;
  redirect_url: string;
  error?: { code: string; message: string };
  status: string;
}

let cachedToken: { token: string; expiresAt: Date } | null = null;

async function getAuthToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > new Date()) {
    return cachedToken.token;
  }

  const response = await fetch(`${PESAPAL_BASE_URL}/api/Auth/RequestToken`, {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      consumer_key: PESAPAL_CONSUMER_KEY,
      consumer_secret: PESAPAL_CONSUMER_SECRET,
    }),
  });

  const data: PesapalAuthResponse = await response.json();
  
  if (data.error || data.status !== '200') {
    throw new Error(`Pesapal auth error: ${data.error?.message || 'Unknown error'}`);
  }

  cachedToken = {
    token: data.token,
    expiresAt: new Date(data.expiryDate),
  };

  return data.token;
}

export async function registerIPN(url: string, ipnType: string = 'GET'): Promise<string> {
  const token = await getAuthToken();
  
  const response = await fetch(`${PESAPAL_BASE_URL}/api/URLSetup/RegisterIPN`, {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify({
      url,
      ipn_notification_type: ipnType,
    }),
  });

  const data = await response.json();
  
  if (data.error) {
    throw new Error(`Pesapal IPN registration error: ${data.error.message}`);
  }

  return data.ipn_id;
}

export async function createOrder(order: PesapalOrderRequest): Promise<PesapalOrderResponse> {
  const token = await getAuthToken();
  
  const response = await fetch(`${PESAPAL_BASE_URL}/api/Transactions/SubmitOrderRequest`, {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify(order),
  });

  const data: PesapalOrderResponse = await response.json();
  
  if (data.error) {
    throw new Error(`Pesapal order error: ${data.error.message}`);
  }

  return data;
}

export async function getTransactionStatus(orderTrackingId: string): Promise<PesapalTransactionStatus> {
  const token = await getAuthToken();
  
  const response = await fetch(
    `${PESAPAL_BASE_URL}/api/Transactions/GetTransactionStatus?orderTrackingId=${orderTrackingId}`,
    {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
    }
  );

  const data: PesapalTransactionStatus = await response.json();
  
  return data;
}

export async function verifyTransaction(orderTrackingId: string): Promise<{
  verified: boolean;
  status: string;
  amount: number;
  paymentMethod: string;
  transactionId: string;
}> {
  const status = await getTransactionStatus(orderTrackingId);
  
  const isVerified = status.payment_status_code === '1' || 
                     status.payment_status_description === 'Completed';
  
  return {
    verified: isVerified,
    status: status.payment_status_description,
    amount: status.amount,
    paymentMethod: status.payment_method,
    transactionId: status.confirmation_code,
  };
}

export async function submitRefundRequest(
  confirmationCode: string,
  amount: number,
  username: string,
  remarks: string
): Promise<{ success: boolean; message: string }> {
  const token = await getAuthToken();
  
  const response = await fetch(`${PESAPAL_BASE_URL}/api/Transactions/RefundRequest`, {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify({
      confirmation_code: confirmationCode,
      amount,
      username,
      remarks,
    }),
  });

  const data = await response.json();
  
  if (data.error) {
    return { success: false, message: data.error.message };
  }

  return { success: true, message: 'Refund request submitted' };
}

export function generateOrderReference(): string {
  return `WI-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}
