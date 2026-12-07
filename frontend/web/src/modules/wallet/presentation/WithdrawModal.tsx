import React, { useState, useEffect, useCallback } from 'react';
import {
  Landmark,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Clock,
  XCircle,
} from 'lucide-react';
import { Modal } from '../../../shared/Modal';
import { Button } from '../../../shared/Button';
import { Badge } from '../../../shared/Badge';
import { CurrencyFormatter, DateFormatter } from '../../../core/utils/formatters';
import { defaultHttpClient } from '../../../core/http/HttpClient';

interface WithdrawalModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentBalance?: number;
  onSuccess?: () => void;
}

interface WithdrawalItem {
  id: string;
  amount: number;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  adminNote?: string;
  createdAtUtc: string;
}

const PRESET_AMOUNTS = [50000, 100000, 200000, 500000, 1000000, 2000000];
const BANKS = ['MBBank', 'Vietcombank', 'Techcombank', 'ACB', 'VPBank', 'BIDV'];

export const WithdrawModal: React.FC<WithdrawalModalProps> = ({
  isOpen,
  onClose,
  currentBalance = 0,
  onSuccess,
}) => {
  const [tab, setTab] = useState<'form' | 'history'>('form');
  const [amount, setAmount] = useState<number>(100000);
  const [bankName, setBankName] = useState<string>('MBBank');
  const [accountNumber, setAccountNumber] = useState<string>('');
  const [accountHolder, setAccountHolder] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<boolean>(false);
  const [history, setHistory] = useState<WithdrawalItem[]>([]);

  const loadHistory = useCallback(async () => {
    try {
      const items = await defaultHttpClient.get<WithdrawalItem[]>('/api/wallets/withdrawals/my');
      setHistory(items);
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      setSuccess(false);
      setError(null);
      setTab('form');
      loadHistory();
    }
  }, [isOpen, loadHistory]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (amount < 10000) {
      setError('Minimum withdrawal is 10,000 VND.');
      return;
    }
    if (amount > currentBalance) {
      setError('Insufficient wallet balance.');
      return;
    }

    try {
      setSubmitting(true);
      await defaultHttpClient.post('/api/wallets/withdrawals', {
        amount,
        bankName,
        accountNumber,
        accountHolder,
      });
      setSuccess(true);
      await loadHistory();
      onSuccess?.();
    } catch (err: any) {
      setError(err.message || 'Unable to submit withdrawal request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="md"
      title="Withdraw funds to bank"
      description="Funds are held immediately and settled upon Admin approval."
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 border border-slate-200">
          <button
            type="button"
            onClick={() => setTab('form')}
            className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'form' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            New request
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('history');
              loadHistory();
            }}
            className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'history' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            History ({history.length})
          </button>
        </div>

        {tab === 'history' ? (
          <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {history.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500">
                No withdrawal requests yet.
              </p>
            ) : (
              history.map((w) => (
                <div key={w.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {w.bankName} • {w.accountNumber}
                      </span>
                      <Badge
                        variant={
                          w.status === 'Approved'
                            ? 'success'
                            : w.status === 'Rejected'
                            ? 'danger'
                            : 'warning'
                        }
                        icon={
                          w.status === 'Approved' ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : w.status === 'Rejected' ? (
                            <XCircle className="h-3 w-3" />
                          ) : (
                            <Clock className="h-3 w-3" />
                          )
                        }
                      >
                        {w.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {w.accountHolder} • {DateFormatter.format(w.createdAtUtc)}
                    </p>
                    {w.adminNote && (
                      <p className="text-xs text-slate-600 mt-0.5">Note: {w.adminNote}</p>
                    )}
                  </div>
                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {CurrencyFormatter.formatVND(w.amount)}
                  </span>
                </div>
              ))
            )}
          </div>
        ) : success ? (
          <div className="py-6 text-center space-y-4">
            <div className="h-12 w-12 rounded-full bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
              <Clock className="h-6 w-6" />
            </div>
            <div>
              <h4 className="text-base font-semibold text-slate-900">Withdrawal request submitted</h4>
              <p className="text-sm text-slate-600 mt-1">
                <strong className="font-mono">{CurrencyFormatter.formatVND(amount)}</strong> is held and pending Admin payout approval.
              </p>
            </div>
            <Button className="w-full" onClick={onClose}>
              Done
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px] flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-between text-[13px]">
              <span className="text-slate-600">Available balance</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {CurrencyFormatter.formatVND(currentBalance)}
              </span>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Amount (VND)</label>
              <input
                type="number"
                min={10000}
                step={1000}
                required
                value={amount || ''}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="w-full h-11 px-3 rounded-[10px] border border-slate-300 text-base font-mono font-semibold"
              />
              <div className="grid grid-cols-3 gap-1.5 mt-2">
                {PRESET_AMOUNTS.map((p) => (
                  <button
                    type="button"
                    key={p}
                    onClick={() => setAmount(p)}
                    className={`py-1.5 rounded-lg text-xs font-mono border cursor-pointer ${
                      amount === p
                        ? 'bg-blue-50 text-blue-800 border-blue-300'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {CurrencyFormatter.formatVND(p)}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Bank</label>
                <select
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full h-10 px-3 rounded-[10px] border border-slate-300 text-sm bg-white"
                >
                  {BANKS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Account number</label>
                <input
                  type="text"
                  required
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="0123456789"
                  className="w-full h-10 px-3 rounded-[10px] border border-slate-300 text-sm font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Account holder name</label>
              <input
                type="text"
                required
                value={accountHolder}
                onChange={(e) => setAccountHolder(e.target.value.toUpperCase())}
                placeholder="NGUYEN VAN A"
                className="w-full h-10 px-3 rounded-[10px] border border-slate-300 text-sm"
              />
            </div>

            <Button
              type="submit"
              loading={submitting}
              disabled={amount <= 0 || amount > currentBalance}
              className="w-full"
              size="lg"
              icon={<ArrowRight className="h-4 w-4" />}
            >
              <span className="inline-flex items-center gap-1.5">
                <Landmark className="h-4 w-4" />
                <span>Submit withdrawal request</span>
              </span>
            </Button>
          </form>
        )}
      </div>
    </Modal>
  );
};
