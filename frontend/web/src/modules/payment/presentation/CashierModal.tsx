import React, { useState, useEffect, useRef } from 'react';
import {
  Wallet as WalletIcon,
  QrCode,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Copy,
  Check,
  Terminal,
  ChevronDown,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { Modal } from '../../../shared/Modal';
import { Button } from '../../../shared/Button';
import { Badge } from '../../../shared/Badge';
import { CurrencyFormatter } from '../../../core/utils/formatters';
import { defaultHttpClient } from '../../../core/http/HttpClient';
import { HttpPaymentRepository } from '../infrastructure/HttpPaymentRepository';
import type { PaymentOrder, TopUpOrderResponse } from '../domain/PaymentOrder';
import type { CommerceOrder } from '../../order/domain/CommerceOrder';

interface CashierModalProps {
  isOpen: boolean;
  order: CommerceOrder | null;
  currentBalance: number;
  onClose: () => void;
  onPaymentSettled: () => void;
}

interface PayOrderResponse {
  paymentOrder: PaymentOrder;
  vietQr: TopUpOrderResponse | null;
}

export const CashierModal: React.FC<CashierModalProps> = ({
  isOpen,
  order,
  currentBalance,
  onClose,
  onPaymentSettled,
}) => {
  const [method, setMethod] = useState<'InternalWallet' | 'VietQR' | 'VNPAY'>('InternalWallet');
  const [step, setStep] = useState<'select' | 'pending_wallet' | 'pending_qr' | 'success' | 'failed'>('select');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentOrder, setPaymentOrder] = useState<PaymentOrder | null>(null);
  const [vietQr, setVietQr] = useState<TopUpOrderResponse | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [showSandbox, setShowSandbox] = useState<boolean>(false);
  const [simulating, setSimulating] = useState<boolean>(false);

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (isOpen) {
      setStep('select');
      setMethod('InternalWallet');
      setError(null);
      setPaymentOrder(null);
      setVietQr(null);
      setShowSandbox(false);
      setSubmitting(false);
      setSimulating(false);
    } else if (pollRef.current) {
      clearInterval(pollRef.current);
    }
  }, [isOpen]);

  useEffect(() => {
    if ((step !== 'pending_wallet' && step !== 'pending_qr') || !paymentOrder) return;

    const repo = new HttpPaymentRepository(defaultHttpClient);
    pollRef.current = setInterval(async () => {
      try {
        const res = await repo.getOrderById(paymentOrder.id);
        if (res.status === 'Completed') {
          if (pollRef.current) clearInterval(pollRef.current);
          setPaymentOrder(res);
          setStep('success');
          onPaymentSettled();
        } else if (res.status === 'Failed' || res.status === 'Cancelled') {
          if (pollRef.current) clearInterval(pollRef.current);
          setPaymentOrder(res);
          setError(res.failureReason || 'Payment failed.');
          setStep('failed');
          onPaymentSettled();
        }
      } catch {
        // Ignore transient polling errors
      }
    }, 2000);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [step, paymentOrder, onPaymentSettled]);

  if (!isOpen || !order) return null;

  const insufficientWallet = order.totalAmount > currentBalance;

  const handleCopy = (field: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const handlePayNow = async () => {
    setError(null);
    setSubmitting(true);
    try {
      if (method === 'VNPAY') {
        const res = await defaultHttpClient.post<{ paymentUrl: string }>('/api/payments/vnpay/create-url', {
          amount: order.totalAmount,
          orderType: 'CommercePayment',
          commerceOrderId: order.id,
          commerceOrderCode: order.orderCode,
          returnUrl: `${window.location.origin}/vnpay-return`,
        });
        window.location.href = res.paymentUrl;
        return;
      }

      const res = await defaultHttpClient.post<PayOrderResponse>('/api/payments/pay-order', {
        commerceOrderId: order.id,
        commerceOrderCode: order.orderCode,
        amount: order.totalAmount,
        paymentMethod: method,
        currency: order.currency,
      });

      setPaymentOrder(res.paymentOrder);
      if (method === 'VietQR' && res.vietQr) {
        setVietQr(res.vietQr);
        setStep('pending_qr');
      } else {
        setStep('pending_wallet');
      }
    } catch (err: any) {
      setError(err.message || 'Unable to initiate payment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSimulateQrWebhook = async () => {
    if (!vietQr || !paymentOrder) return;
    setSimulating(true);
    setError(null);
    try {
      const repo = new HttpPaymentRepository(defaultHttpClient);
      await repo.simulateWebhook(vietQr.orderCode);
      const statusRes = await repo.getOrderStatus(vietQr.orderCode);
      if (statusRes.status === 'Completed') {
        if (pollRef.current) clearInterval(pollRef.current);
        setStep('success');
        onPaymentSettled();
      }
    } catch (err: any) {
      setError(err.message || 'Webhook simulation failed.');
    } finally {
      setSimulating(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth={step === 'pending_qr' ? 'lg' : 'md'}
      title="Payment Cashier"
      description={`Paying for Commerce Order #${order.orderCode}`}
    >
      {step === 'select' && (
        <div className="space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px] flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Order Summary */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-[13px]">
            <div className="flex justify-between">
              <span className="text-slate-500">Order code</span>
              <span className="font-mono font-semibold text-slate-900">{order.orderCode}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Items</span>
              <span className="text-slate-800">{order.items.length} item(s)</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-200">
              <span className="text-slate-600 font-medium">Amount due</span>
              <span className="text-lg font-bold font-mono text-slate-900 tabular-nums">
                {CurrencyFormatter.formatVND(order.totalAmount)}
              </span>
            </div>
          </div>

          {/* Payment Method Selection */}
          <div className="space-y-2.5">
            <label className="block text-[13px] font-medium text-slate-700">
              Choose payment method
            </label>

            <button
              type="button"
              onClick={() => setMethod('InternalWallet')}
              className={`w-full text-left p-4 rounded-xl border transition flex items-start justify-between gap-3 cursor-pointer ${
                method === 'InternalWallet'
                  ? 'border-blue-700 bg-blue-50/50'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-white border border-slate-200 text-blue-700">
                  <WalletIcon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Nexpay Wallet</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Available balance:{' '}
                    <span className="font-mono font-semibold tabular-nums">
                      {CurrencyFormatter.formatVND(currentBalance)}
                    </span>
                  </p>
                  {insufficientWallet && (
                    <p className="text-xs text-amber-800 mt-1">
                      Balance is below order total. Choosing this will test Saga failure, or switch to VietQR.
                    </p>
                  )}
                </div>
              </div>
              <input
                type="radio"
                checked={method === 'InternalWallet'}
                onChange={() => setMethod('InternalWallet')}
                className="mt-1 accent-blue-700"
              />
            </button>

            <button
              type="button"
              onClick={() => setMethod('VietQR')}
              className={`w-full text-left p-4 rounded-xl border transition flex items-start justify-between gap-3 cursor-pointer ${
                method === 'VietQR'
                  ? 'border-blue-700 bg-blue-50/50'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-white border border-slate-200 text-slate-700">
                  <QrCode className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Direct Bank Transfer (VietQR)</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Pay this order directly via bank transfer without topping up your wallet first.
                  </p>
                </div>
              </div>
              <input
                type="radio"
                checked={method === 'VietQR'}
                onChange={() => setMethod('VietQR')}
                className="mt-1 accent-blue-700"
              />
            </button>

            <button
              type="button"
              onClick={() => setMethod('VNPAY')}
              className={`w-full text-left p-4 rounded-xl border transition flex items-start justify-between gap-3 cursor-pointer ${
                method === 'VNPAY'
                  ? 'border-blue-700 bg-blue-50/50'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-white border border-slate-200 text-blue-700 font-bold text-xs">
                  VN
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">VNPAY Sandbox Gateway</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Redirect to VNPAY test portal to pay with domestic NCB test card or VNPAY QR.
                  </p>
                </div>
              </div>
              <input
                type="radio"
                checked={method === 'VNPAY'}
                onChange={() => setMethod('VNPAY')}
                className="mt-1 accent-blue-700"
              />
            </button>
          </div>

          <div className="flex gap-2.5 pt-1">
            <Button variant="secondary" className="flex-1" onClick={onClose}>
              Cancel
            </Button>
            <Button
              className="flex-1"
              loading={submitting}
              onClick={handlePayNow}
              icon={<ArrowRight className="h-4 w-4" />}
            >
              Confirm &amp; pay
            </Button>
          </div>
        </div>
      )}

      {step === 'pending_wallet' && (
        <div className="py-8 text-center space-y-4">
          <RefreshCw className="h-8 w-8 text-blue-700 animate-spin mx-auto" />
          <div>
            <h4 className="text-base font-semibold text-slate-900">Processing wallet payment</h4>
            <p className="text-[13px] text-slate-600 mt-1">
              Payment Service is coordinating debit with Wallet Service via RabbitMQ…
            </p>
          </div>
        </div>
      )}

      {step === 'pending_qr' && vietQr && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] text-amber-900">
              <Clock className="h-4 w-4 text-amber-700 shrink-0" />
              <span>Awaiting bank IPN confirmation for order {order.orderCode}</span>
            </div>
            <Badge variant="warning">Pending</Badge>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col items-center">
              <img
                src={vietQr.qrCodeUrl}
                alt={`VietQR for ${vietQr.orderCode}`}
                className="w-48 h-48 object-contain rounded-lg bg-white border border-slate-200 p-2"
              />
              <span className="text-xs text-slate-500 mt-2">{vietQr.bankAccount.bankName}</span>
            </div>

            <div className="space-y-2.5 text-[13px]">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-xs text-slate-500 block">Amount</span>
                <span className="text-base font-bold font-mono text-slate-900 tabular-nums">
                  {CurrencyFormatter.formatVND(vietQr.amount)}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
                <div>
                  <span className="text-xs text-slate-500 block">Account number</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {vietQr.bankAccount.accountNumber}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('acc', vietQr.bankAccount.accountNumber)}
                  className="p-1.5 rounded-lg hover:bg-white text-slate-600 cursor-pointer"
                >
                  {copiedField === 'acc' ? <Check className="h-4 w-4 text-emerald-700" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 flex justify-between items-center">
                <div>
                  <span className="text-xs text-blue-800 block">Transfer content</span>
                  <span className="font-mono font-bold text-blue-900">
                    {vietQr.bankAccount.transferContent}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('ref', vietQr.bankAccount.transferContent)}
                  className="p-1.5 rounded-lg bg-white border border-blue-200 text-blue-700 cursor-pointer"
                >
                  {copiedField === 'ref' ? <Check className="h-4 w-4 text-emerald-700" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={() => setShowSandbox((s) => !s)}
              className="w-full flex items-center justify-between text-xs font-medium text-slate-500 hover:text-slate-800 py-1 cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <Terminal className="h-3.5 w-3.5" />
                <span>Developer Sandbox (Simulate VietQR IPN)</span>
              </span>
              <ChevronDown className={`h-4 w-4 transition-transform ${showSandbox ? 'rotate-180' : ''}`} />
            </button>
            {showSandbox && (
              <div className="mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <Button
                  size="sm"
                  variant="outline"
                  loading={simulating}
                  onClick={handleSimulateQrWebhook}
                >
                  Simulate bank IPN webhook
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {step === 'success' && (
        <div className="py-6 text-center space-y-4">
          <div className="h-12 w-12 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div>
            <h4 className="text-lg font-semibold text-slate-900">Order paid</h4>
            <p className="text-sm text-slate-600 mt-1">
              Order <strong className="font-mono text-slate-900">{order.orderCode}</strong> has been settled via {method}.
            </p>
          </div>
          <Button className="w-full" onClick={onClose}>
            Done
          </Button>
        </div>
      )}

      {step === 'failed' && (
        <div className="py-6 text-center space-y-4">
          <div className="h-12 w-12 rounded-full bg-red-50 border border-red-200 text-red-700 flex items-center justify-center mx-auto">
            <XCircle className="h-6 w-6" />
          </div>
          <div>
            <h4 className="text-lg font-semibold text-slate-900">Payment failed</h4>
            <p className="text-sm text-red-700 mt-1">{error || 'Insufficient balance or wallet unavailable.'}</p>
            <p className="text-xs text-slate-500 mt-2">
              Your order <strong>{order.orderCode}</strong> is preserved. You can top up your wallet or retry with VietQR.
            </p>
          </div>
          <div className="flex gap-2.5">
            <Button variant="secondary" className="flex-1" onClick={onClose}>
              Close
            </Button>
            <Button className="flex-1" onClick={() => setStep('select')}>
              Try another method
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
};
