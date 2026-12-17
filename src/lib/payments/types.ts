export interface PaymentItem {
  sku: string;
  name: string;
  quantity: number;
  /** Minor units (cents). */
  unitAmount: number;
  currency: string;
  description: string;
}

export interface PaymentCustomer {
  email: string;
  name: string;
}

export interface ReturnUrls {
  success: string;
  cancel: string;
}

export interface Order {
  sessionId: string;
  railId: string;
  status: 'awaiting_payment' | 'paid' | 'expired';
  items: PaymentItem[];
  customer: PaymentCustomer;
  currency: string;
  total: number;
  instructions: string;
}

export interface PaymentRail {
  id: string;
  createSession(
    items: PaymentItem[],
    customer: PaymentCustomer,
    returnUrls: ReturnUrls,
  ): Promise<{ url: string; sessionId: string }>;
  readSession(sessionId: string): Promise<Order>;
  verifyWebhook(rawBody: string, signature: string): boolean;
}
