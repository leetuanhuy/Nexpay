import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  CreditCard,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';
import { Card } from '../../../shared/Card';
import { Button } from '../../../shared/Button';
import { Badge } from '../../../shared/Badge';
import { CurrencyFormatter, DateFormatter } from '../../../core/utils/formatters';
import { defaultHttpClient } from '../../../core/http/HttpClient';
import { HttpOrderRepository } from '../infrastructure/HttpOrderRepository';
import type { CatalogProduct, CommerceOrder } from '../domain/CommerceOrder';

interface StoreAndOrdersViewProps {
  currentBalance: number;
  onPayOrder: (order: CommerceOrder) => void;
  refreshTrigger?: number;
}

interface CartItem {
  product: CatalogProduct;
  quantity: number;
}

export const StoreAndOrdersView: React.FC<StoreAndOrdersViewProps> = ({
  onPayOrder,
  refreshTrigger = 0,
}) => {
  const [subTab, setSubTab] = useState<'store' | 'orders'>('store');
  const [catalog, setCatalog] = useState<CatalogProduct[]>([]);
  const [orders, setOrders] = useState<CommerceOrder[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [placingOrder, setPlacingOrder] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const orderRepo = useMemo(() => new HttpOrderRepository(defaultHttpClient), []);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [catData, myOrders] = await Promise.all([
        orderRepo.getCatalog(),
        orderRepo.getMyOrders(),
      ]);
      setCatalog(catData);
      setOrders(myOrders);
    } catch (err: any) {
      setError(err.message || 'Unable to load store or orders.');
    } finally {
      setLoading(false);
    }
  }, [orderRepo]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshTrigger]);

  const addToCart = (product: CatalogProduct) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) =>
          i.product.id === productId ? { ...i, quantity: i.quantity + delta } : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const cartTotal = cart.reduce((sum, i) => sum + i.product.price * i.quantity, 0);

  const handlePlaceOrder = async () => {
    if (cart.length === 0) return;
    setError(null);
    setPlacingOrder(true);
    try {
      const created = await orderRepo.createOrder(
        cart.map((c) => ({ productId: c.product.id, quantity: c.quantity }))
      );
      setCart([]);
      await loadData();
      setSubTab('orders');
      onPayOrder(created);
    } catch (err: any) {
      setError(err.message || 'Failed to place order.');
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    setError(null);
    try {
      await orderRepo.cancelOrder(orderId);
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Unable to cancel order.');
    }
  };

  const getOrderBadge = (status: CommerceOrder['status']) => {
    switch (status) {
      case 'Paid':
        return (
          <Badge variant="success" icon={<CheckCircle2 className="h-3 w-3" />}>
            Paid
          </Badge>
        );
      case 'AwaitingPayment':
        return (
          <Badge variant="warning" icon={<Clock className="h-3 w-3" />}>
            Awaiting Payment
          </Badge>
        );
      case 'PaymentFailed':
        return (
          <Badge variant="danger" icon={<XCircle className="h-3 w-3" />}>
            Payment Failed
          </Badge>
        );
      case 'Cancelled':
        return <Badge variant="neutral">Cancelled</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px] flex items-start gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Sub-navigation separating Purchasing vs Order Management */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200">
          <button
            type="button"
            onClick={() => setSubTab('store')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
              subTab === 'store'
                ? 'bg-blue-700 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Storefront Catalog
          </button>
          <button
            type="button"
            onClick={() => setSubTab('orders')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
              subTab === 'orders'
                ? 'bg-blue-700 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            My Orders ({orders.length})
          </button>
        </div>

        <Button variant="secondary" size="sm" onClick={loadData} loading={loading}>
          Refresh
        </Button>
      </div>

      {subTab === 'store' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Catalog */}
          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {catalog.map((product) => (
              <Card key={product.id} className="flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-slate-500">{product.category}</span>
                  <h3 className="text-base font-semibold text-slate-900">{product.name}</h3>
                  <p className="text-[13px] text-slate-600">{product.description}</p>
                </div>
                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                    {CurrencyFormatter.formatVND(product.price)}
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => addToCart(product)}
                    icon={<Plus className="h-3.5 w-3.5" />}
                  >
                    Add to cart
                  </Button>
                </div>
              </Card>
            ))}
          </div>

          {/* Cart */}
          <Card className="space-y-4 sticky top-24">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-blue-700" />
                <span>Order Cart</span>
              </h3>
              <span className="text-xs text-slate-500">{cart.length} item(s)</span>
            </div>

            {cart.length === 0 ? (
              <p className="text-[13px] text-slate-500 py-6 text-center">
                Add products from the catalog to create an order.
              </p>
            ) : (
              <>
                <div className="space-y-3 divide-y divide-slate-100">
                  {cart.map((item) => (
                    <div key={item.product.id} className="pt-3 first:pt-0 space-y-2">
                      <div className="flex justify-between gap-2 text-[13px]">
                        <span className="font-medium text-slate-900">{item.product.name}</span>
                        <button
                          type="button"
                          onClick={() => updateQty(item.product.id, -item.quantity)}
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="inline-flex items-center border border-slate-200 rounded-lg">
                          <button
                            type="button"
                            onClick={() => updateQty(item.product.id, -1)}
                            className="p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="px-2.5 text-xs font-mono">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQty(item.product.id, 1)}
                            className="p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                        <span className="font-mono text-[13px] font-semibold text-slate-900 tabular-nums">
                          {CurrencyFormatter.formatVND(item.product.price * item.quantity)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-slate-200 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-slate-600">Order total</span>
                    <span className="text-lg font-bold font-mono text-slate-900 tabular-nums">
                      {CurrencyFormatter.formatVND(cartTotal)}
                    </span>
                  </div>
                  <Button
                    className="w-full"
                    loading={placingOrder}
                    onClick={handlePlaceOrder}
                    icon={<CreditCard className="h-4 w-4" />}
                  >
                    Place order &amp; proceed to pay
                  </Button>
                </div>
              </>
            )}
          </Card>
        </div>
      )}

      {subTab === 'orders' && (
        <Card className="p-0 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="text-base font-semibold text-slate-900">My Commerce Orders</h3>
            <p className="text-[13px] text-slate-500">
              Unpaid or failed orders can be retried with any payment method in the Cashier.
            </p>
          </div>

          {orders.length === 0 ? (
            <div className="py-12 px-6 text-center text-sm text-slate-500">
              You have not placed any commerce orders yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {orders.map((order) => {
                const canPay =
                  order.status === 'AwaitingPayment' || order.status === 'PaymentFailed';
                return (
                  <div
                    key={order.id}
                    className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-mono text-sm font-semibold text-slate-900">
                          {order.orderCode}
                        </span>
                        {getOrderBadge(order.status)}
                        {order.paymentMethod && (
                          <span className="text-xs text-slate-500">via {order.paymentMethod}</span>
                        )}
                      </div>
                      <p className="text-[13px] text-slate-600">
                        {order.items.map((i) => `${i.productName} ×${i.quantity}`).join(', ')}
                      </p>
                      {order.failureReason && (
                        <p className="text-xs text-red-700">Last payment error: {order.failureReason}</p>
                      )}
                      <p className="text-xs text-slate-400">
                        Created {DateFormatter.format(order.createdAtUtc)}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                        {CurrencyFormatter.formatVND(order.totalAmount)}
                      </span>
                      {canPay && (
                        <>
                          <Button
                            size="sm"
                            onClick={() => onPayOrder(order)}
                            icon={
                              order.status === 'PaymentFailed' ? (
                                <RotateCcw className="h-3.5 w-3.5" />
                              ) : (
                                <CreditCard className="h-3.5 w-3.5" />
                              )
                            }
                          >
                            {order.status === 'PaymentFailed' ? 'Retry payment' : 'Pay now'}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleCancelOrder(order.id)}
                          >
                            Cancel
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}
    </div>
  );
};
