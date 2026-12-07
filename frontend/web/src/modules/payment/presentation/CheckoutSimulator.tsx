import React, { useState } from 'react';
import { ShoppingBag, ArrowRight, AlertTriangle, FlaskConical, CheckCircle2 } from 'lucide-react';
import { CurrencyFormatter } from '../../../core/utils/formatters';
import { Button } from '../../../shared/Button';
import { Badge } from '../../../shared/Badge';
import { Modal } from '../../../shared/Modal';
import { SagaPipelineTracker } from './SagaPipelineTracker';
import { usePaymentViewModel } from './usePaymentViewModel';

interface CheckoutSimulatorProps {
  currentBalance?: number;
  onOrderCompleted?: () => void;
}

interface DemoProduct {
  id: string;
  name: string;
  category: string;
  description: string;
  price: number;
}

const DEMO_PRODUCTS: DemoProduct[] = [
  {
    id: 'prod-iphone-16',
    name: 'Apple iPhone 16 Pro Max 256GB',
    category: 'Electronics',
    description: 'High-value order scenario to test insufficient balance handling or large debit.',
    price: 34990000,
  },
  {
    id: 'prod-sony-wh1000xm5',
    name: 'Sony WH-1000XM5 Headphones',
    category: 'Audio',
    description: 'Mid-tier order scenario for testing distributed Saga settlement.',
    price: 7490000,
  },
  {
    id: 'prod-cloud-pro',
    name: 'Nexpay Business API Plan (1 Month)',
    category: 'SaaS',
    description: 'Standard recurring subscription test item.',
    price: 490000,
  },
  {
    id: 'prod-coffee-voucher',
    name: 'Partner Coffee Voucher',
    category: 'Voucher',
    description: 'Low-value checkout item for quick wallet debit verification.',
    price: 55000,
  },
];

export const CheckoutSimulator: React.FC<CheckoutSimulatorProps> = ({
  currentBalance = 0,
  onOrderCompleted,
}) => {
  const [selectedProduct, setSelectedProduct] = useState<DemoProduct | null>(null);
  const { activeOrder, sagaStep, loading, error, checkout } = usePaymentViewModel(onOrderCompleted);

  const handleConfirmCheckout = async () => {
    if (!selectedProduct) return;
    const item = selectedProduct;
    setSelectedProduct(null);
    try {
      await checkout(item.price, `Checkout Simulator: ${item.name}`);
    } catch {
      // Handled in view model
    }
  };

  return (
    <div className="space-y-6">
      {/* Sandbox Notice */}
      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <FlaskConical className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-amber-950">Checkout Simulator (Sandbox)</h2>
              <Badge variant="warning">Demo Catalog</Badge>
            </div>
            <p className="text-[13px] text-amber-900 mt-0.5">
              These are sample items for testing the distributed checkout Saga against your real wallet balance.
            </p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <span className="text-xs text-amber-800 block">Available wallet balance</span>
          <span className="text-sm font-bold font-mono text-amber-950 tabular-nums">
            {CurrencyFormatter.formatVND(currentBalance)}
          </span>
        </div>
      </div>

      {/* Active Order Tracker */}
      {activeOrder && (
        <SagaPipelineTracker order={activeOrder} sagaStep={sagaStep} error={error} />
      )}

      {/* Demo Catalog */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {DEMO_PRODUCTS.map((product) => {
          const insufficient = product.price > currentBalance;
          return (
            <div
              key={product.id}
              className="rounded-xl bg-white border border-slate-200 p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500">{product.category}</span>
                  {insufficient ? (
                    <Badge variant="neutral">Exceeds balance (tests Saga failure)</Badge>
                  ) : (
                    <Badge variant="success" icon={<CheckCircle2 className="h-3 w-3" />}>
                      Affordable
                    </Badge>
                  )}
                </div>
                <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4 text-slate-400 shrink-0" />
                  <span>{product.name}</span>
                </h3>
                <p className="text-[13px] text-slate-600">{product.description}</p>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                <span className="text-lg font-bold text-slate-900 font-mono tabular-nums">
                  {CurrencyFormatter.formatVND(product.price)}
                </span>
                <Button
                  size="sm"
                  loading={loading}
                  onClick={() => setSelectedProduct(product)}
                  icon={<ArrowRight className="h-4 w-4" />}
                >
                  Review &amp; pay
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Confirmation Modal */}
      <Modal
        isOpen={!!selectedProduct}
        onClose={() => setSelectedProduct(null)}
        maxWidth="md"
        title="Confirm sandbox checkout"
        description="This will submit a real payment order against your wallet balance."
      >
        {selectedProduct && (
          <div className="space-y-5">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-[13px]">
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Order item</span>
                <span className="font-semibold text-slate-900 text-right">{selectedProduct.name}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Payment amount</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  {CurrencyFormatter.formatVND(selectedProduct.price)}
                </span>
              </div>
              <div className="flex justify-between gap-3 pt-2 border-t border-slate-200">
                <span className="text-slate-500">Current wallet balance</span>
                <span className="font-mono font-medium text-slate-900 tabular-nums">
                  {CurrencyFormatter.formatVND(currentBalance)}
                </span>
              </div>
            </div>

            {selectedProduct.price > currentBalance && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[13px] flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  Your balance is lower than the order amount. Proceeding will trigger a Saga compensation failure from Wallet Service.
                </span>
              </div>
            )}

            <div className="flex gap-2.5">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => setSelectedProduct(null)}
              >
                Cancel
              </Button>
              <Button
                className="flex-1"
                loading={loading}
                onClick={handleConfirmCheckout}
              >
                Confirm &amp; pay
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
