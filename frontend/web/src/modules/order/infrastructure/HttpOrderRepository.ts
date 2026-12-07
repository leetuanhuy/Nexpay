import type { IHttpClient } from '../../../core/http/HttpClient';
import type {
  CatalogProduct,
  CommerceOrder,
  CreateOrderItemInput,
} from '../domain/CommerceOrder';

export class HttpOrderRepository {
  private readonly httpClient: IHttpClient;

  constructor(httpClient: IHttpClient) {
    this.httpClient = httpClient;
  }

  async getCatalog(): Promise<CatalogProduct[]> {
    return this.httpClient.get<CatalogProduct[]>('/api/orders/catalog');
  }

  async createOrder(items: CreateOrderItemInput[], currency = 'VND'): Promise<CommerceOrder> {
    return this.httpClient.post<CommerceOrder>('/api/orders', { items, currency });
  }

  async getMyOrders(limit = 50): Promise<CommerceOrder[]> {
    return this.httpClient.get<CommerceOrder[]>(`/api/orders/my-orders?limit=${limit}`);
  }

  async getOrderById(orderId: string): Promise<CommerceOrder> {
    return this.httpClient.get<CommerceOrder>(`/api/orders/${orderId}`);
  }

  async cancelOrder(orderId: string): Promise<CommerceOrder> {
    return this.httpClient.post<CommerceOrder>(`/api/orders/${orderId}/cancel`, {});
  }

  async getSellerProducts(): Promise<CatalogProduct[]> {
    return this.httpClient.get<CatalogProduct[]>('/api/orders/seller/products');
  }

  async createSellerProduct(payload: {
    name: string;
    category: string;
    description: string;
    price: number;
    stock: number;
    imageUrl?: string;
  }): Promise<CatalogProduct> {
    return this.httpClient.post<CatalogProduct>('/api/orders/seller/products', payload);
  }

  async updateSellerProduct(
    productId: string,
    payload: Partial<{
      name: string;
      category: string;
      description: string;
      price: number;
      stock: number;
      imageUrl: string;
      isActive: boolean;
    }>
  ): Promise<CatalogProduct> {
    return this.httpClient.put<CatalogProduct>(`/api/orders/seller/products/${productId}`, payload);
  }

  async getSellerOrders(): Promise<CommerceOrder[]> {
    return this.httpClient.get<CommerceOrder[]>('/api/orders/seller/orders');
  }

  async updateOrderFulfillment(orderId: string, fulfillmentStatus: string): Promise<CommerceOrder> {
    return this.httpClient.put<CommerceOrder>(`/api/orders/seller/orders/${orderId}/fulfillment`, {
      fulfillmentStatus,
    });
  }

  async requestRefund(orderId: string, reason: string): Promise<CommerceOrder> {
    return this.httpClient.post<CommerceOrder>(`/api/orders/${orderId}/refund-request`, {
      reason,
    });
  }

  async resolveRefund(orderId: string, approve: boolean, note?: string): Promise<CommerceOrder> {
    return this.httpClient.put<CommerceOrder>(`/api/orders/seller/orders/${orderId}/refund`, {
      approve,
      note,
    });
  }
}
