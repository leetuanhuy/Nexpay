export interface CatalogProduct {
  readonly id: string;
  readonly merchantId?: string;
  readonly name: string;
  readonly category: string;
  readonly description: string;
  readonly price: number;
  readonly stock?: number;
  readonly imageUrl?: string;
  readonly isActive?: boolean;
}

export interface CommerceOrderItem {
  readonly id: string;
  readonly productId: string;
  readonly productName: string;
  readonly unitPrice: number;
  readonly quantity: number;
  readonly lineTotal: number;
}

export type CommerceOrderStatus = 'AwaitingPayment' | 'Paid' | 'PaymentFailed' | 'Cancelled';
export type FulfillmentStatus = 'Unfulfilled' | 'Preparing' | 'Shipping' | 'Delivered';
export type SettlementStatus = 'None' | 'PendingSettlement' | 'Settled' | 'Refunded';
export type RefundStatus = 'None' | 'Requested' | 'Approved' | 'Rejected';

export interface CommerceOrder {
  readonly id: string;
  readonly orderCode: string;
  readonly userId: string;
  readonly merchantId?: string;
  readonly totalAmount: number;
  readonly currency: string;
  readonly status: CommerceOrderStatus;
  readonly fulfillmentStatus?: FulfillmentStatus;
  readonly settlementStatus?: SettlementStatus;
  readonly refundStatus?: RefundStatus;
  readonly refundReason?: string;
  readonly paymentOrderId?: string;
  readonly paymentMethod?: string;
  readonly failureReason?: string;
  readonly createdAtUtc: string;
  readonly updatedAtUtc?: string;
  readonly items: CommerceOrderItem[];
}

export interface CreateOrderItemInput {
  productId: string;
  quantity: number;
}
