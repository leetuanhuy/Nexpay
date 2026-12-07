import React from 'react';
import { ArrowDownLeft, ArrowUpRight, ArrowRight, Bell, FileText } from 'lucide-react';
import type { Wallet } from '../domain/Wallet';
import type { WalletTransaction } from '../domain/WalletTransaction';
import type { NotificationItem } from '../../notification/domain/NotificationItem';
import { VirtualCard } from './VirtualCard';
import { Card } from '../../../shared/Card';
import { Button } from '../../../shared/Button';
import { CurrencyFormatter, DateFormatter } from '../../../core/utils/formatters';

interface WalletOverviewProps {
  wallet: Wallet | null;
  cardholderName?: string;
  walletLoading: boolean;
  transactions: WalletTransaction[];
  transactionsLoading: boolean;
  notifications: NotificationItem[];
  onTopUp: () => void;
  onTransfer: () => void;
  onShowQr: () => void;
  onRefreshWallet: () => void;
  onViewAllTransactions: () => void;
}

export const WalletOverview: React.FC<WalletOverviewProps> = ({
  wallet,
  cardholderName,
  walletLoading,
  transactions,
  transactionsLoading,
  notifications,
  onTopUp,
  onTransfer,
  onShowQr,
  onRefreshWallet,
  onViewAllTransactions,
}) => {
  const recentTransactions = transactions.slice(0, 5);
  const recentNotifications = notifications.slice(0, 4);

  return (
    <div className="space-y-6">
      <VirtualCard
        wallet={wallet}
        cardholderName={cardholderName}
        loading={walletLoading}
        onTopUp={onTopUp}
        onTransfer={onTransfer}
        onShowQr={onShowQr}
        onRefresh={onRefreshWallet}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Transactions */}
        <Card className="lg:col-span-2 p-0 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Recent transactions</h2>
            <button
              type="button"
              onClick={onViewAllTransactions}
              className="text-[13px] font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {transactionsLoading && recentTransactions.length === 0 ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-11 rounded-lg bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : recentTransactions.length === 0 ? (
            <div className="py-12 px-6 text-center space-y-3">
              <FileText className="h-8 w-8 text-slate-300 mx-auto" />
              <div>
                <p className="text-sm font-medium text-slate-700">No transactions yet</p>
                <p className="text-[13px] text-slate-500 mt-0.5">
                  Fund your wallet with VietQR to start sending or paying.
                </p>
              </div>
              <Button size="sm" onClick={onTopUp}>
                Top up with VietQR
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentTransactions.map((tx) => {
                const isCredit = tx.type === 'Credit';
                return (
                  <div
                    key={tx.id}
                    className="px-6 py-3.5 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`p-2 rounded-lg shrink-0 ${
                          isCredit
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {isCredit ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-slate-900 truncate">
                          {tx.description}
                        </p>
                        <p className="text-xs text-slate-500">
                          {DateFormatter.format(tx.createdAtUtc)}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span
                        className={`font-mono text-[13px] font-semibold tabular-nums ${
                          isCredit ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {isCredit ? '+' : '-'}
                        {CurrencyFormatter.formatVND(tx.amount)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Recent Alerts */}
        <Card className="p-0 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Recent alerts</h2>
            <Bell className="h-4 w-4 text-slate-400" />
          </div>

          {recentNotifications.length === 0 ? (
            <div className="py-12 px-6 text-center">
              <p className="text-sm font-medium text-slate-700">All caught up</p>
              <p className="text-[13px] text-slate-500 mt-0.5">
                SignalR balance and order alerts appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentNotifications.map((n) => (
                <div key={n.id} className="px-5 py-3.5 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-slate-900 truncate">
                      {n.title}
                    </span>
                    <span className="text-xs text-slate-400 shrink-0">
                      {DateFormatter.formatRelative(n.timestamp)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
