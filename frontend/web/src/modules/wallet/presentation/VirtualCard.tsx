import React, { useState } from 'react';
import {
  Plus,
  Send,
  QrCode,
  RefreshCw,
  Copy,
  Check,
  CheckCircle2,
  Lock,
  AlertTriangle,
} from 'lucide-react';
import type { Wallet } from '../domain/Wallet';
import { CurrencyFormatter } from '../../../core/utils/formatters';
import { Button } from '../../../shared/Button';
import { Badge } from '../../../shared/Badge';

interface VirtualCardProps {
  wallet: Wallet | null;
  cardholderName?: string;
  loading: boolean;
  onTopUp: () => void;
  onTransfer: () => void;
  onShowQr: () => void;
  onRefresh: () => void;
}

export const VirtualCard: React.FC<VirtualCardProps> = ({
  wallet,
  cardholderName,
  loading,
  onTopUp,
  onTransfer,
  onShowQr,
  onRefresh,
}) => {
  const [copiedId, setCopiedId] = useState(false);

  const handleCopyWalletId = () => {
    if (!wallet?.id) return;
    navigator.clipboard.writeText(wallet.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1800);
  };

  const statusBadge = () => {
    const status = wallet?.status || 'Active';
    if (status === 'Active') {
      return (
        <Badge variant="success" icon={<CheckCircle2 className="h-3.5 w-3.5" />}>
          Active
        </Badge>
      );
    }
    if (status === 'Suspended' || status === 'Closed') {
      return (
        <Badge variant="danger" icon={<Lock className="h-3.5 w-3.5" />}>
          {status}
        </Badge>
      );
    }
    return (
      <Badge variant="warning" icon={<AlertTriangle className="h-3.5 w-3.5" />}>
        {status}
      </Badge>
    );
  };

  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        {/* Left: Available Balance & Wallet Meta */}
        <div className="space-y-3">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-[13px] font-medium text-slate-500">
              Available wallet balance
            </span>
            {statusBadge()}
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              aria-label="Refresh wallet balance"
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-blue-700 transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {loading && !wallet ? (
            <div className="h-11 w-56 rounded-lg bg-slate-100 animate-pulse" />
          ) : (
            <div className="flex items-baseline gap-2.5">
              <p className="text-3xl sm:text-4xl font-bold text-slate-900 font-mono tabular-nums tracking-tight">
                {CurrencyFormatter.formatVND(wallet?.balance)}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-slate-500">
            {cardholderName && (
              <span>
                Account holder: <strong className="font-medium text-slate-800">{cardholderName}</strong>
              </span>
            )}
            {wallet?.id && (
              <button
                type="button"
                onClick={handleCopyWalletId}
                className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                title="Copy full Wallet ID"
              >
                <span>Wallet: {wallet.id.slice(0, 8)}…{wallet.id.slice(-4)}</span>
                {copiedId ? (
                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Right: Quick Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            onClick={onTopUp}
            disabled={wallet?.status !== 'Active' && !!wallet}
            icon={<Plus className="h-4 w-4" />}
          >
            Top up (VietQR)
          </Button>
          <Button
            variant="secondary"
            onClick={onTransfer}
            disabled={wallet?.status !== 'Active' && !!wallet}
            icon={<Send className="h-4 w-4" />}
          >
            Send money
          </Button>
          <Button
            variant="secondary"
            onClick={onShowQr}
            icon={<QrCode className="h-4 w-4" />}
          >
            My QR
          </Button>
        </div>
      </div>
    </div>
  );
};
