// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { I18nProvider } from '../../../core/i18n/I18nContext';
import { SellerStudioView } from './SellerStudioView';

const mockGetSellerProducts = vi.fn();
const mockGetSellerOrders = vi.fn();

vi.mock('../infrastructure/HttpOrderRepository', () => ({
  HttpOrderRepository: class {
    getSellerProducts = mockGetSellerProducts;
    getSellerOrders = mockGetSellerOrders;
    updateOrderFulfillment = vi.fn();
    resolveRefund = vi.fn();
    updateSellerProduct = vi.fn();
    createSellerProduct = vi.fn();
  },
}));

describe('SellerStudioView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem('nexpay_lang', 'en');
    mockGetSellerProducts.mockResolvedValue([
      {
        id: 'p1',
        name: 'Mechanical Keyboard',
        category: 'Electronics',
        description: 'Hot-swappable',
        price: 1_000_000,
        stock: 5,
        isActive: true,
      },
      {
        id: 'p2',
        name: 'USB-C Hub',
        category: 'Electronics',
        description: '7-in-1',
        price: 500_000,
        stock: 25,
        isActive: true,
      },
    ]);
    mockGetSellerOrders.mockResolvedValue([
      {
        id: 'o1',
        orderCode: 'SHOP-1001',
        totalAmount: 1_000_000,
        status: 'Paid',
        fulfillmentStatus: 'Delivered',
        settlementStatus: 'Settled',
        refundStatus: 'None',
        createdAtUtc: new Date().toISOString(),
        items: [{ productId: 'p1', productName: 'Mechanical Keyboard', unitPrice: 1_000_000, quantity: 1 }],
      },
      {
        id: 'o2',
        orderCode: 'SHOP-1002',
        totalAmount: 500_000,
        status: 'Paid',
        fulfillmentStatus: 'Preparing',
        settlementStatus: 'PendingSettlement',
        refundStatus: 'None',
        createdAtUtc: new Date().toISOString(),
        items: [{ productId: 'p2', productName: 'USB-C Hub', unitPrice: 500_000, quantity: 1 }],
      },
    ]);
  });

  afterEach(() => {
    cleanup();
  });

  it('computes Settled Revenue (95%), Pending Escrow, and Low Stock KPIs accurately', async () => {
    render(
      <I18nProvider>
        <SellerStudioView />
      </I18nProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('SHOP-1001')).toBeInTheDocument();
    });

    expect(screen.getByText(/950\.000/)).toBeInTheDocument();
    expect(screen.getAllByText(/500\.000/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('1 low stock (<10)')).toBeInTheDocument();
  });

  it('switches to Products tab and shows low stock badge', async () => {
    render(
      <I18nProvider>
        <SellerStudioView />
      </I18nProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Products (2)')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Products (2)'));

    await waitFor(() => {
      expect(screen.getByText('Mechanical Keyboard')).toBeInTheDocument();
      expect(screen.getByText('Low stock')).toBeInTheDocument();
    });
  });
});
