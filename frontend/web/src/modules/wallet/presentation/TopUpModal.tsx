import React, { useState, useEffect, useRef } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Copy,
  Check,
  Clock,
  ChevronDown,
  Terminal,
  RefreshCw,
} from 'lucide-react';
import { Modal } from '../../../shared/Modal';
import { Button } from '../../../shared/Button';
import { Badge } from '../../../shared/Badge';
import { CurrencyFormatter } from '../../../core/utils/formatters';
import { HttpPaymentRepository } from '../../payment/infrastructure/HttpPaymentRepository';
import { CreateTopUpOrderUseCase } from '../../payment/application/CreateTopUpOrderUseCase';
import { SimulatePaymentWebhookUseCase } from '../../payment/application/SimulatePaymentWebhookUseCase';
import { defaultHttpClient } from '../../../core/http/HttpClient';
import type { TopUpOrderResponse } from '../../payment/domain/PaymentOrder';

interface TopUpModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const PRESET_AMOUNTS = [50000, 100000, 200000, 500000, 1000000, 2000000];

export const TopUpModal: React.FC<TopUpModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [step, setStep] = useState<'form' | 'vietqr' | 'success' | 'expired'>('form');
  const [channel, setChannel] = useState<'VietQR' | 'VNPAY'>('VietQR');
  const [amount, setAmount] = useState<number>(100000);
  const [description, setDescription] = useState<string>('Wallet Top-Up');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [topUpData, setTopUpData] = useState<TopUpOrderResponse | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [simulating, setSimulating] = useState<boolean>(false);
  const [showSandbox, setShowSandbox] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(900);

  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const paymentRepo = new HttpPaymentRepository(defaultHttpClient);
  const createTopUpUseCase = new CreateTopUpOrderUseCase(paymentRepo);
  const simulateWebhookUseCase = new SimulatePaymentWebhookUseCase(paymentRepo);

  useEffect(() => {
    if (isOpen) {
      setStep('form');
      setTopUpData(null);
      setActionError(null);
      setTimeLeft(900);
      setShowSandbox(false);
      setSubmitting(false);
      setSimulating(false);
    } else if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
    }
  }, [isOpen]);

  useEffect(() => {
    if (step !== 'vietqr') return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setStep('expired');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [step]);

  useEffect(() => {
    if (step !== 'vietqr' || !topUpData) return;

    const checkStatus = async () => {
      try {
        const res = await paymentRepo.getOrderStatus(topUpData.orderCode);
        if (res.status === 'Completed') {
          if (pollTimerRef.current) clearInterval(pollTimerRef.current);
          setStep('success');
          onSuccess?.();
        } else if (res.status === 'Failed' || res.status === 'Cancelled') {
          if (pollTimerRef.current) clearInterval(pollTimerRef.current);
          setActionError(`Top-up order ${res.orderCode} ended with status: ${res.status}.`);
        }
      } catch {
        // Keep polling on transient read errors
      }
    };

    pollTimerRef.current = setInterval(checkStatus, 3000);
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, [step, topUpData, onSuccess]);

  if (!isOpen) return null;

  const handleCopy = (field: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);

    if (!Number.isFinite(amount) || amount < 10000) {
      setActionError('Minimum top-up amount is 10,000 VND.');
      return;
    }

    try {
      setSubmitting(true);
      if (channel === 'VNPAY') {
        const res = await defaultHttpClient.post<{ paymentUrl: string }>('/api/payments/vnpay/create-url', {
          amount,
          orderType: 'TopUp',
          description: description.trim() || 'VNPAY Sandbox Wallet Top-Up',
          returnUrl: `${window.location.origin}/vnpay-return`,
        });
        window.location.href = res.paymentUrl;
        return;
      }

      const res = await createTopUpUseCase.execute(amount, 'VietQR', description.trim() || undefined);
      setTopUpData(res);
      setStep('vietqr');
    } catch (err: any) {
      setActionError(err.message || 'Failed to create top-up order.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualStatusCheck = async () => {
    if (!topUpData) return;
    setActionError(null);
    try {
      const res = await paymentRepo.getOrderStatus(topUpData.orderCode);
      if (res.status === 'Completed') {
        if (pollTimerRef.current) clearInterval(pollTimerRef.current);
        setStep('success');
        onSuccess?.();
      } else {
        setActionError(`Current status from server: ${res.status}. Waiting for bank IPN confirmation.`);
      }
    } catch (err: any) {
      setActionError(err.message || 'Could not verify order status.');
    }
  };

  const handleSimulateWebhook = async () => {
    if (!topUpData) return;
    setSimulating(true);
    setActionError(null);
    try {
      await simulateWebhookUseCase.execute(topUpData.orderCode);
      // Verify actual backend settlement instead of assuming success via timeout
      const statusRes = await paymentRepo.getOrderStatus(topUpData.orderCode);
      if (statusRes.status === 'Completed') {
        if (pollTimerRef.current) clearInterval(pollTimerRef.current);
        setStep('success');
        onSuccess?.();
      }
    } catch (err: any) {
      setActionError(err.message || 'Webhook simulation failed.');
    } finally {
      setSimulating(false);
    }
  };

  const formatMinutes = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth={step === 'vietqr' ? 'lg' : 'md'}
      title="Top up wallet via VietQR"
      description={
        step === 'vietqr'
          ? 'Transfer the exact amount and reference code. Balance updates after bank IPN confirmation.'
          : 'Create a VietQR deposit order to fund your Nexpay wallet.'
      }
    >
      {step === 'success' && topUpData && (
        <div className="py-6 text-center space-y-4">
          <div className="h-12 w-12 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div>
            <h4 className="text-lg font-semibold text-slate-900">Top-up confirmed</h4>
            <p className="text-sm text-slate-600 mt-1">
              <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                +{CurrencyFormatter.formatVND(topUpData.amount)}
              </span>{' '}
              has been settled to your wallet.
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex justify-between">
            <span>Order reference</span>
            <span className="font-mono font-semibold text-slate-900">{topUpData.orderCode}</span>
          </div>
          <Button className="w-full" onClick={onClose}>
            Done
          </Button>
        </div>
      )}

      {step === 'expired' && (
        <div className="py-6 text-center space-y-4">
          <div className="h-12 w-12 rounded-full bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
            <Clock className="h-6 w-6" />
          </div>
          <div>
            <h4 className="text-lg font-semibold text-slate-900">QR session expired</h4>
            <p className="text-sm text-slate-600 mt-1">
              Please generate a new VietQR code to continue. If you already transferred funds, check Payment Orders for settlement status.
            </p>
          </div>
          <div className="flex gap-2.5">
            <Button variant="secondary" className="flex-1" onClick={onClose}>
              Close
            </Button>
            <Button className="flex-1" onClick={() => setStep('form')}>
              Create new order
            </Button>
          </div>
        </div>
      )}

      {step === 'form' && (
        <form onSubmit={handleFormSubmit} className="space-y-5">
          {actionError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px] flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{actionError}</span>
            </div>
          )}

          <div>
            <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
              Payment channel
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setChannel('VietQR')}
                className={`py-2.5 px-3 rounded-[10px] text-xs font-semibold border transition cursor-pointer ${
                  channel === 'VietQR'
                    ? 'bg-blue-50 text-blue-800 border-blue-700'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                VietQR (Napas 247)
              </button>
              <button
                type="button"
                onClick={() => setChannel('VNPAY')}
                className={`py-2.5 px-3 rounded-[10px] text-xs font-semibold border transition cursor-pointer ${
                  channel === 'VNPAY'
                    ? 'bg-blue-50 text-blue-800 border-blue-700'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                VNPAY Sandbox
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
              Amount (VND)
            </label>
            <input
              type="number"
              min={10000}
              step={1000}
              required
              value={amount || ''}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="w-full h-12 px-4 rounded-[10px] bg-white border border-slate-300 text-lg font-semibold text-slate-900 font-mono tabular-nums focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15"
            />
            <div className="grid grid-cols-3 gap-2 mt-2.5">
              {PRESET_AMOUNTS.map((preset) => (
                <button
                  type="button"
                  key={preset}
                  onClick={() => setAmount(preset)}
                  className={`py-2 rounded-lg text-xs font-mono font-medium border transition cursor-pointer ${
                    amount === preset
                      ? 'bg-blue-50 text-blue-800 border-blue-300'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {CurrencyFormatter.formatVND(preset)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
              Note (optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Wallet Top-Up"
              className="w-full h-11 px-4 rounded-[10px] bg-white border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <Button
            type="submit"
            loading={submitting}
            className="w-full"
            size="lg"
            icon={<ArrowRight className="h-4 w-4" />}
          >
            {channel === 'VNPAY' ? 'Continue to VNPAY Sandbox' : 'Generate VietQR'}
          </Button>
        </form>
      )}

      {step === 'vietqr' && topUpData && (
        <div className="space-y-5">
          {/* Pending Status Header */}
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Clock className="h-4 w-4 text-amber-700 shrink-0" />
              <div className="text-[13px]">
                <span className="font-semibold text-amber-900">Pending bank confirmation</span>
                <p className="text-amber-800 text-xs">
                  Checking automatically every 3 seconds via Payment API &amp; SignalR.
                </p>
              </div>
            </div>
            <Badge variant="warning" icon={<Clock className="h-3 w-3" />}>
              {formatMinutes(timeLeft)}
            </Badge>
          </div>

          {actionError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px] flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{actionError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
            {/* QR Code */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col items-center">
              <img
                src={topUpData.qrCodeUrl}
                alt={`VietQR for ${topUpData.orderCode}`}
                className="w-52 h-52 object-contain rounded-lg bg-white border border-slate-200 p-2"
              />
              <span className="text-xs text-slate-500 mt-2.5">
                Napas 247 • {topUpData.bankAccount.bankName}
              </span>
            </div>

            {/* Bank Details */}
            <div className="space-y-3 text-sm">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-xs text-slate-500 block">Amount to transfer</span>
                <span className="text-lg font-bold text-slate-900 font-mono tabular-nums">
                  {CurrencyFormatter.formatVND(topUpData.amount)}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs text-slate-500 block">Account number</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {topUpData.bankAccount.accountNumber}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('acc', topUpData.bankAccount.accountNumber)}
                  className="p-2 rounded-lg hover:bg-white border border-transparent hover:border-slate-200 text-slate-600 cursor-pointer"
                >
                  {copiedField === 'acc' ? (
                    <Check className="h-4 w-4 text-emerald-700" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-xs text-slate-500 block">Account name</span>
                <span className="font-medium text-slate-900">
                  {topUpData.bankAccount.accountName}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs text-blue-800 font-medium block">
                    Exact transfer content (Required)
                  </span>
                  <span className="font-mono font-bold text-blue-900">
                    {topUpData.bankAccount.transferContent}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('content', topUpData.bankAccount.transferContent)}
                  className="p-2 rounded-lg bg-white border border-blue-200 text-blue-700 hover:bg-blue-100 cursor-pointer"
                >
                  {copiedField === 'content' ? (
                    <Check className="h-4 w-4 text-emerald-700" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleManualStatusCheck}
              icon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Check status now
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              Close &amp; check later
            </Button>
          </div>

          {/* Collapsible Dev Sandbox */}
          <div className="border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={() => setShowSandbox((s) => !s)}
              className="w-full flex items-center justify-between text-xs font-medium text-slate-500 hover:text-slate-800 py-1 cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <Terminal className="h-3.5 w-3.5" />
                <span>Developer Sandbox (IPN Webhook Simulator)</span>
              </span>
              <ChevronDown
                className={`h-4 w-4 transition-transform ${showSandbox ? 'rotate-180' : ''}`}
              />
            </button>

            {showSandbox && (
              <div className="mt-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <p className="text-xs text-slate-600">
                  Dev-only helper: signs an HMAC-SHA256 payload and invokes{' '}
                  <code className="font-mono text-slate-800">/api/payments/webhook/simulate</code>, then
                  waits for backend order confirmation.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  loading={simulating}
                  onClick={handleSimulateWebhook}
                >
                  Simulate bank IPN webhook
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
};
