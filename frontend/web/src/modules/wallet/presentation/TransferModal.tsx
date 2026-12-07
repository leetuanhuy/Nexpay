import React, { useState, useEffect, useCallback } from 'react';
import {
  Send,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  UserCheck,
  Search,
  ClipboardPaste,
} from 'lucide-react';
import { Modal } from '../../../shared/Modal';
import { Button } from '../../../shared/Button';
import { CurrencyFormatter } from '../../../core/utils/formatters';
import { useWalletViewModel } from './useWalletViewModel';
import { HttpAuthRepository } from '../../auth/infrastructure/HttpAuthRepository';
import { defaultHttpClient } from '../../../core/http/HttpClient';
import { LookupRecipientUseCase } from '../../auth/application/LookupRecipientUseCase';
import type { RecipientInfo } from '../../auth/domain/IAuthRepository';
import type { WalletTransferResult } from '../domain/IWalletRepository';

interface TransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUserId?: string;
  currentBalance?: number;
  initialRecipient?: RecipientInfo;
  initialAmount?: number;
  onSuccess?: () => void;
}

const PRESET_AMOUNTS = [50000, 100000, 200000, 500000, 1000000];
const RECENT_KEY = 'nexpay_recent_recipients';

export const TransferModal: React.FC<TransferModalProps> = ({
  isOpen,
  onClose,
  currentUserId,
  currentBalance = 0,
  initialRecipient,
  initialAmount,
  onSuccess,
}) => {
  const [step, setStep] = useState<'form' | 'confirm' | 'result'>('form');
  const [query, setQuery] = useState<string>('');
  const [recipient, setRecipient] = useState<RecipientInfo | null>(null);
  const [lookingUp, setLookingUp] = useState<boolean>(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [amount, setAmount] = useState<number>(initialAmount || 50000);
  const [description, setDescription] = useState<string>('P2P Wallet Transfer');
  const [formError, setFormError] = useState<string | null>(null);
  const [transferResult, setTransferResult] = useState<WalletTransferResult | null>(null);

  const [recentContacts, setRecentContacts] = useState<RecipientInfo[]>(() => {
    try {
      const stored = localStorage.getItem(RECENT_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const { transfer, loading, error } = useWalletViewModel();

  const lookupByQuery = useCallback(
    async (searchText: string) => {
      if (!searchText.trim()) return;
      try {
        setLookingUp(true);
        setLookupError(null);
        const authRepo = new HttpAuthRepository(defaultHttpClient);
        const useCase = new LookupRecipientUseCase(authRepo);
        const res = await useCase.execute(searchText);

        if (currentUserId && res.id.toLowerCase() === currentUserId.toLowerCase()) {
          setLookupError('You cannot transfer money to your own wallet.');
          setRecipient(null);
          return;
        }

        setRecipient(res);
      } catch (err: any) {
        setLookupError(err.message || 'Recipient not found. Check email or User ID.');
        setRecipient(null);
      } finally {
        setLookingUp(false);
      }
    },
    [currentUserId]
  );

  useEffect(() => {
    if (isOpen) {
      setStep('form');
      setFormError(null);
      setTransferResult(null);
      if (initialRecipient?.email) {
        setQuery(initialRecipient.email);
        if (!initialRecipient.id) {
          lookupByQuery(initialRecipient.email);
        } else {
          setRecipient(initialRecipient);
        }
      }
      if (initialAmount) {
        setAmount(initialAmount);
      }
    }
  }, [isOpen, initialRecipient, initialAmount, lookupByQuery]);

  if (!isOpen) return null;

  const handleLookupSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    await lookupByQuery(query);
  };

  const handleParseQrOrLink = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text || !text.trim()) return;

      let emailOrId = text.trim();
      if (text.startsWith('{') && text.includes('nexpay')) {
        try {
          const parsed = JSON.parse(text);
          emailOrId = parsed.receiverEmail || parsed.receiverId;
          if (parsed.amount) setAmount(Number(parsed.amount));
          if (parsed.note) setDescription(parsed.note);
        } catch {
          // Ignore JSON parse fallback
        }
      } else if (text.includes('transferTo=')) {
        try {
          const url = new URL(text);
          emailOrId = url.searchParams.get('transferTo') || emailOrId;
          const amt = url.searchParams.get('amount');
          if (amt) setAmount(Number(amt));
        } catch {
          // Ignore URL parse fallback
        }
      }

      setQuery(emailOrId);
      await lookupByQuery(emailOrId);
    } catch (err: any) {
      setLookupError('Unable to read clipboard: ' + (err.message || 'Permission denied.'));
    }
  };

  const handleProceedToConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!recipient || !recipient.id) {
      setFormError('Please look up and verify a valid recipient first.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError('Transfer amount must be greater than zero.');
      return;
    }
    if (amount > currentBalance) {
      setFormError('Insufficient available balance for this transfer.');
      return;
    }

    setStep('confirm');
  };

  const handleConfirmSend = async () => {
    if (!recipient) return;
    setFormError(null);
    try {
      const result = await transfer(recipient.id, amount, description.trim() || 'P2P Wallet Transfer');
      setTransferResult(result);

      const updated = [recipient, ...recentContacts.filter((c) => c.id !== recipient.id)].slice(0, 5);
      setRecentContacts(updated);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(updated));
      } catch {
        // Ignore
      }

      setStep('result');
      onSuccess?.();
    } catch {
      // Handled by useWalletViewModel
    }
  };

  const displayError = formError || error;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="md"
      title={
        step === 'confirm'
          ? 'Review & confirm transfer'
          : step === 'result'
          ? 'Transfer receipt'
          : 'Send money (P2P)'
      }
      description={
        step === 'confirm'
          ? 'Verify the recipient and amount carefully before submitting.'
          : 'Instant wallet-to-wallet transfer within Nexpay.'
      }
    >
      {step === 'result' && transferResult && recipient && (
        <div className="py-4 space-y-5">
          <div className="text-center space-y-2">
            <div className="h-12 w-12 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h4 className="text-lg font-semibold text-slate-900">Transfer completed</h4>
            <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {CurrencyFormatter.formatVND(transferResult.amount)}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-[13px]">
            <div className="flex justify-between gap-3">
              <span className="text-slate-500">Recipient</span>
              <span className="font-medium text-slate-900 text-right">{recipient.fullName}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-slate-500">Email</span>
              <span className="text-slate-700 text-right">{recipient.email}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-slate-500">Reference ID</span>
              <span className="font-mono text-xs text-slate-900 text-right break-all">
                {transferResult.senderTransactionId}
              </span>
            </div>
            <div className="flex justify-between gap-3 pt-2 border-t border-slate-200">
              <span className="text-slate-500">New balance</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {CurrencyFormatter.formatVND(transferResult.senderBalanceAfter)}
              </span>
            </div>
          </div>

          <Button className="w-full" onClick={onClose}>
            Done
          </Button>
        </div>
      )}

      {step === 'confirm' && recipient && (
        <div className="space-y-5">
          {displayError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px] flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{displayError}</span>
            </div>
          )}

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3 text-sm">
            <div>
              <span className="text-xs text-slate-500 block">Transfer amount</span>
              <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
                {CurrencyFormatter.formatVND(amount)}
              </span>
            </div>

            <div className="pt-3 border-t border-slate-200 space-y-2 text-[13px]">
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Recipient</span>
                <span className="font-semibold text-slate-900">{recipient.fullName}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Recipient email</span>
                <span className="text-slate-700">{recipient.email}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-500">Note</span>
                <span className="text-slate-800">{description || '—'}</span>
              </div>
              <div className="flex justify-between gap-3 pt-2 border-t border-slate-200">
                <span className="text-slate-500">Estimated remaining balance</span>
                <span className="font-mono font-medium text-slate-900 tabular-nums">
                  {CurrencyFormatter.formatVND(Math.max(0, currentBalance - amount))}
                </span>
              </div>
            </div>
          </div>

          <div className="flex gap-2.5">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              disabled={loading}
              onClick={() => setStep('form')}
              icon={<ArrowLeft className="h-4 w-4" />}
            >
              Back
            </Button>
            <Button
              type="button"
              className="flex-1"
              loading={loading}
              onClick={handleConfirmSend}
              icon={<Send className="h-4 w-4" />}
            >
              Confirm &amp; send
            </Button>
          </div>
        </div>
      )}

      {step === 'form' && (
        <form onSubmit={handleProceedToConfirm} className="space-y-4">
          {displayError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px] flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{displayError}</span>
            </div>
          )}

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-[13px]">
            <span className="text-slate-600">Available balance</span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {CurrencyFormatter.formatVND(currentBalance)}
            </span>
          </div>

          {/* Recipient Lookup */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[13px] font-medium text-slate-700">
                Recipient email or User ID
              </label>
              <button
                type="button"
                onClick={handleParseQrOrLink}
                className="text-xs text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 font-medium cursor-pointer"
              >
                <ClipboardPaste className="h-3.5 w-3.5" />
                <span>Paste QR / link</span>
              </button>
            </div>

            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    if (recipient && e.target.value.trim().toLowerCase() !== recipient.email.toLowerCase()) {
                      setRecipient(null);
                    }
                  }}
                  placeholder="recipient@nexpay.com"
                  className="w-full h-11 pl-10 pr-3 rounded-[10px] bg-white border border-slate-300 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15"
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                loading={lookingUp}
                onClick={() => handleLookupSubmit()}
              >
                Verify
              </Button>
            </div>

            {lookupError && (
              <p className="text-xs text-red-700 mt-1.5">{lookupError}</p>
            )}

            {recipient && recipient.id && (
              <div className="mt-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5">
                <UserCheck className="h-4 w-4 text-emerald-700 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-emerald-950 truncate">
                    {recipient.fullName}
                  </p>
                  <p className="text-xs text-emerald-800 truncate">{recipient.email}</p>
                </div>
              </div>
            )}

            {recentContacts.length > 0 && !recipient && (
              <div className="mt-2.5">
                <span className="text-xs text-slate-500 block mb-1.5">Recent recipients</span>
                <div className="flex flex-wrap gap-1.5">
                  {recentContacts.map((c) => (
                    <button
                      type="button"
                      key={c.id}
                      onClick={() => {
                        setRecipient(c);
                        setQuery(c.email);
                        setLookupError(null);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700 transition cursor-pointer"
                    >
                      {c.fullName}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Amount */}
          <div>
            <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
              Amount (VND)
            </label>
            <input
              type="number"
              min={1000}
              step={1000}
              required
              value={amount || ''}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="w-full h-11 px-4 rounded-[10px] bg-white border border-slate-300 text-base font-semibold text-slate-900 font-mono tabular-nums focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {PRESET_AMOUNTS.map((preset) => (
                <button
                  type="button"
                  key={preset}
                  onClick={() => setAmount(preset)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-medium border transition cursor-pointer ${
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

          {/* Note */}
          <div>
            <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
              Note
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Transfer note"
              className="w-full h-11 px-4 rounded-[10px] bg-white border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <Button
            type="submit"
            disabled={!recipient || !recipient.id || amount <= 0 || amount > currentBalance}
            className="w-full"
            size="lg"
            icon={<ArrowRight className="h-4 w-4" />}
          >
            Review transfer
          </Button>
        </form>
      )}
    </Modal>
  );
};
