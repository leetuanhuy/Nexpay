import React, { useState } from 'react';
import {
  Wallet as WalletIcon,
  Plus,
  Send,
  QrCode,
  RefreshCw,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Search,
  ShieldCheck,
  Lock,
  AlertTriangle,
  Copy,
  Check,
  ArrowLeft,
  User as UserIcon,
  X,
  TrendingUp,
  TrendingDown,
  Bell,
  Sparkles,
  ShoppingBag,
} from 'lucide-react';
import type { Wallet } from '../domain/Wallet';
import type { WalletTransaction } from '../domain/WalletTransaction';
import type { PaymentOrder } from '../../payment/domain/PaymentOrder';
import type { User } from '../../auth/domain/User';
import type { NotificationItem } from '../../notification/domain/NotificationItem';
import type { RecipientInfo } from '../../auth/domain/IAuthRepository';
import { CurrencyFormatter, DateFormatter } from '../../../core/utils/formatters';
import { useI18n } from '../../../core/i18n/I18nContext';
import { Badge } from '../../../shared/Badge';
import { Button } from '../../../shared/Button';
import { Modal } from '../../../shared/Modal';
import { LanguageToggle } from '../../../shared/LanguageToggle';
import { NotificationBell } from '../../notification/presentation/NotificationBell';
import { OrdersHistory } from '../../payment/presentation/OrdersHistory';

interface WalletExperienceProps {
  user: User | null;
  wallet: Wallet | null;
  walletLoading: boolean;
  transactions: WalletTransaction[];
  transactionsLoading: boolean;
  paymentOrders: PaymentOrder[];
  paymentOrdersLoading: boolean;
  notifications: NotificationItem[];
  unreadCount: number;
  onSwitchToShop: () => void;
  onTopUp: () => void;
  onTransfer: (recipient?: RecipientInfo) => void;
  onShowQr: () => void;
  onWithdraw: () => void;
  onRefresh: () => void;
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onClearNotifications: () => void;
  onOpenAccount: () => void;
  onOpenAuth: () => void;
  onOpenSeller?: () => void;
  onOpenAdmin?: () => void;
}

export const WalletExperience: React.FC<WalletExperienceProps> = ({
  user,
  wallet,
  walletLoading,
  transactions,
  transactionsLoading,
  paymentOrders,
  paymentOrdersLoading,
  notifications,
  unreadCount,
  onSwitchToShop,
  onTopUp,
  onTransfer,
  onShowQr,
  onWithdraw,
  onRefresh,
  onMarkAsRead,
  onMarkAllAsRead,
  onClearNotifications,
  onOpenAccount,
  onOpenAuth,
  onOpenSeller,
  onOpenAdmin,
}) => {
  const { t } = useI18n();
  const [viewMode, setViewMode] = useState<'activity' | 'orders'>('activity');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [selectedTx, setSelectedTx] = useState<WalletTransaction | null>(null);
  const [copiedKey, setCopiedKey] = useState<'tx' | 'wallet' | null>(null);

  const typeFilters = [
    { key: 'All', label: t.filterAll },
    { key: 'Credit', label: t.filterCredit },
    { key: 'Debit', label: t.filterDebit },
    { key: 'Topup', label: t.filterTopup },
    { key: 'Transfer_In', label: t.filterTransferIn },
    { key: 'Transfer_Out', label: t.filterTransferOut },
    { key: 'PaymentOrder', label: t.filterPaymentOrder },
  ];

  const recentContacts: RecipientInfo[] = (() => {
    try {
      const stored = localStorage.getItem('nexpay_recent_recipients');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  })();

  const totalInflow = transactions
    .filter((tx) => tx.type === 'Credit')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const totalOutflow = transactions
    .filter((tx) => tx.type === 'Debit')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const filteredTransactions = transactions.filter((tx) => {
    const matchesFilter =
      typeFilter === 'All' || tx.type === typeFilter || tx.referenceType === typeFilter;
    if (!matchesFilter) return false;
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      tx.description.toLowerCase().includes(q) ||
      (tx.referenceId?.toLowerCase().includes(q) ?? false) ||
      tx.id.toLowerCase().includes(q)
    );
  });

  const getDateGroup = (iso: string): 'today' | 'yesterday' | 'earlier' => {
    const d = new Date(iso);
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfDay = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const diffDays = Math.round((startOfToday - startOfDay) / 86400000);
    if (diffDays === 0) return 'today';
    if (diffDays === 1) return 'yesterday';
    return 'earlier';
  };

  const groupLabels = {
    today: t.groupToday,
    yesterday: t.groupYesterday,
    earlier: t.groupEarlier,
  };

  const groupedTransactions = (['today', 'yesterday', 'earlier'] as const)
    .map((key) => ({
      key,
      label: groupLabels[key],
      items: filteredTransactions.filter((tx) => getDateGroup(tx.createdAtUtc) === key),
    }))
    .filter((g) => g.items.length > 0);

  const copyText = (key: 'tx' | 'wallet', text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const statusBadge = () => {
    const status = wallet?.status || 'Active';
    if (status === 'Active') {
      return (
        <Badge variant="success" icon={<ShieldCheck className="h-3.5 w-3.5" />}>
          {t.statusActive}
        </Badge>
      );
    }
    if (status === 'Suspended' || status === 'Closed') {
      return (
        <Badge variant="danger" icon={<Lock className="h-3.5 w-3.5" />}>
          {status === 'Suspended' ? t.statusSuspended : t.statusClosed}
        </Badge>
      );
    }
    return (
      <Badge variant="warning" icon={<AlertTriangle className="h-3.5 w-3.5" />}>
        {status}
      </Badge>
    );
  };

  const isNewUser = (wallet?.balance ?? 0) === 0 && transactions.length === 0;

  return (
    <div className="flex-1 flex flex-col">
      {/* Unified Header Anchor */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-[10px] bg-blue-700 text-white flex items-center justify-center">
                <WalletIcon className="h-4 w-4" />
              </div>
              <span className="text-lg font-bold tracking-tight text-slate-900">Nexpay</span>
            </div>

            <div className="inline-flex p-1 rounded-full bg-slate-100 border border-slate-200">
              <button
                type="button"
                onClick={onSwitchToShop}
                className="px-3.5 py-1 rounded-full text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                {t.navShop}
              </button>
              <button
                type="button"
                className="px-3.5 py-1 rounded-full text-xs font-semibold bg-white text-slate-900 shadow-sm cursor-pointer"
              >
                {t.navWallet}
              </button>
            </div>

            <div className="hidden md:flex items-center gap-1.5">
              {onOpenSeller && (
                <button
                  type="button"
                  onClick={onOpenSeller}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 cursor-pointer transition"
                >
                  {t.navSeller}
                </button>
              )}
              {onOpenAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 cursor-pointer transition"
                >
                  {t.navAdminFull}
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <LanguageToggle />
            {user ? (
              <>
                <NotificationBell
                  notifications={notifications}
                  unreadCount={unreadCount}
                  onMarkAsRead={onMarkAsRead}
                  onMarkAllAsRead={onMarkAllAsRead}
                  onClear={onClearNotifications}
                />
                <button
                  type="button"
                  onClick={onOpenAccount}
                  aria-label={t.account}
                  className="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer transition"
                >
                  <div className="h-7 w-7 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center text-xs font-semibold text-blue-700">
                    {user.fullName?.charAt(0).toUpperCase() || <UserIcon className="h-3.5 w-3.5" />}
                  </div>
                  <span className="hidden sm:inline text-[13px] font-medium text-slate-800 max-w-[140px] truncate">
                    {user.fullName}
                  </span>
                </button>
              </>
            ) : (
              <Button size="sm" onClick={onOpenAuth}>
                {t.signIn}
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-8 space-y-6">
        {user && isNewUser && (
          <section className="rounded-2xl bg-blue-50/70 border border-blue-200 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-blue-900 font-semibold text-sm">
                <Sparkles className="h-4 w-4 text-blue-700" />
                <span>{t.welcomeTitle(user.fullName)}</span>
              </div>
              <p className="text-[13px] text-blue-800">{t.welcomeDesc}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button size="sm" onClick={onTopUp} icon={<Plus className="h-3.5 w-3.5" />}>
                {t.topUpNow}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={onSwitchToShop}
                icon={<ShoppingBag className="h-3.5 w-3.5" />}
              >
                {t.browseShop}
              </Button>
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN (7/12) */}
          <div className="lg:col-span-7 space-y-6">
            <section className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-7 space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-[13px] font-medium text-slate-500">
                      {t.availableBalance}
                    </span>
                    {statusBadge()}
                  </div>

                  {walletLoading && !wallet ? (
                    <div className="h-12 w-60 rounded-lg bg-slate-100 animate-pulse mt-2" />
                  ) : (
                    <p className="text-3xl sm:text-4xl font-bold text-slate-900 font-mono tabular-nums tracking-tight mt-2">
                      {CurrencyFormatter.formatVND(wallet?.balance)}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={walletLoading}
                  aria-label={t.refresh}
                  className="h-9 px-3 rounded-[10px] border border-slate-200 bg-white hover:bg-slate-50 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${walletLoading ? 'animate-spin' : ''}`} />
                  <span>{t.refresh}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <Button
                  size="md"
                  onClick={onTopUp}
                  disabled={wallet?.status !== 'Active' && !!wallet}
                  icon={<Plus className="h-4 w-4" />}
                >
                  {t.topUp}
                </Button>
                <Button
                  size="md"
                  variant="secondary"
                  onClick={() => onTransfer()}
                  disabled={wallet?.status !== 'Active' && !!wallet}
                  icon={<Send className="h-4 w-4" />}
                >
                  {t.send}
                </Button>
                <Button
                  size="md"
                  variant="secondary"
                  onClick={onShowQr}
                  icon={<QrCode className="h-4 w-4" />}
                >
                  {t.receiveQr}
                </Button>
                <Button
                  size="md"
                  variant="secondary"
                  onClick={onWithdraw}
                  disabled={wallet?.status !== 'Active' && !!wallet}
                  icon={<ArrowUpRight className="h-4 w-4" />}
                >
                  {t.withdraw}
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                    <TrendingUp className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">{t.totalInflow}</span>
                    <span className="font-mono text-sm font-semibold text-emerald-700 tabular-nums">
                      +{CurrencyFormatter.formatVND(totalInflow)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                    <TrendingDown className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">{t.totalOutflow}</span>
                    <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      -{CurrencyFormatter.formatVND(totalOutflow)}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200">
                <button
                  type="button"
                  onClick={() => setViewMode('activity')}
                  className={`px-4 py-1.5 rounded-lg text-sm font-medium transition cursor-pointer ${
                    viewMode === 'activity'
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.activityTab(transactions.length)}
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('orders')}
                  className={`px-4 py-1.5 rounded-lg text-sm font-medium transition cursor-pointer ${
                    viewMode === 'orders'
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.paymentOrdersTab(paymentOrders.length)}
                </button>
              </div>
            </div>

            {viewMode === 'activity' ? (
              <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                <div className="p-5 border-b border-slate-200 space-y-3">
                  <div className="relative">
                    <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder={t.searchTxPlaceholder}
                      className="w-full h-9 pl-9 pr-8 rounded-[10px] bg-slate-50 border border-slate-200 text-[13px] text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:border-blue-700"
                    />
                    {searchTerm && (
                      <button
                        type="button"
                        onClick={() => setSearchTerm('')}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {typeFilters.map((f) => (
                      <button
                        type="button"
                        key={f.key}
                        onClick={() => setTypeFilter(f.key)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                          typeFilter === f.key
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {transactionsLoading && transactions.length === 0 ? (
                  <div className="p-6 space-y-3">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
                    ))}
                  </div>
                ) : groupedTransactions.length === 0 ? (
                  <div className="py-12 px-6 text-center space-y-3">
                    <p className="text-sm font-medium text-slate-700">{t.noTxTitle}</p>
                    <p className="text-xs text-slate-500">{t.noTxHint}</p>
                    <Button size="sm" onClick={onTopUp}>
                      {t.topUpWalletBtn}
                    </Button>
                  </div>
                ) : (
                  <div>
                    {groupedTransactions.map(({ key, label, items }) => (
                      <div key={key}>
                        <div className="px-6 py-2 bg-slate-50 border-b border-slate-100 text-xs font-semibold text-slate-500">
                          {label}
                        </div>
                        <div className="divide-y divide-slate-100">
                          {items.map((tx) => {
                            const isCredit = tx.type === 'Credit';
                            return (
                              <button
                                type="button"
                                key={tx.id}
                                onClick={() => setSelectedTx(tx)}
                                className="w-full px-6 py-4 hover:bg-slate-50 flex items-center justify-between gap-4 text-left cursor-pointer transition"
                              >
                                <div className="flex items-center gap-3.5 min-w-0">
                                  <div
                                    className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 ${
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
                                    <p className="text-sm font-medium text-slate-900 truncate">
                                      {tx.description}
                                    </p>
                                    <p className="text-xs text-slate-500 truncate">
                                      {DateFormatter.format(tx.createdAtUtc)}
                                      {tx.referenceId ? ` • ${tx.referenceId}` : ''}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  <span
                                    className={`font-mono text-sm font-semibold tabular-nums ${
                                      isCredit ? 'text-emerald-700' : 'text-slate-900'
                                    }`}
                                  >
                                    {isCredit ? '+' : '-'}
                                    {CurrencyFormatter.formatVND(tx.amount)}
                                  </span>
                                  <ChevronRight className="h-4 w-4 text-slate-400" />
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ) : (
              <OrdersHistory orders={paymentOrders} loading={paymentOrdersLoading} />
            )}
          </div>

          {/* RIGHT COLUMN (5/12) */}
          <div className="lg:col-span-5 space-y-6">
            <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">{t.quickSendTitle}</h2>
                  <p className="text-xs text-slate-500">{t.quickSendDesc}</p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => onTransfer()}>
                  {t.newTransfer}
                </Button>
              </div>

              {recentContacts.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 text-center">
                  {t.quickSendEmpty}
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2">
                  {recentContacts.map((c) => (
                    <button
                      type="button"
                      key={c.id}
                      onClick={() => onTransfer(c)}
                      className="p-2 rounded-xl hover:bg-slate-50 flex flex-col items-center gap-1.5 text-center cursor-pointer transition"
                    >
                      <div className="h-10 w-10 rounded-full bg-blue-50 border border-blue-200 text-blue-800 font-semibold text-xs flex items-center justify-center">
                        {c.fullName.slice(0, 2).toUpperCase()}
                      </div>
                      <span className="text-xs font-medium text-slate-800 truncate w-full">
                        {c.fullName}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3.5">
              <h2 className="text-sm font-semibold text-slate-900">{t.walletDetails}</h2>
              <dl className="space-y-2.5 text-[13px]">
                <div className="flex justify-between gap-3 py-1 border-b border-slate-100">
                  <dt className="text-slate-500">{t.accountHolder}</dt>
                  <dd className="font-medium text-slate-900">{user?.fullName || '—'}</dd>
                </div>
                <div className="flex justify-between gap-3 py-1 border-b border-slate-100">
                  <dt className="text-slate-500">{t.roleLabel}</dt>
                  <dd className="font-medium text-slate-900">{user?.role || 'Customer'}</dd>
                </div>
                <div className="flex justify-between gap-3 py-1 border-b border-slate-100">
                  <dt className="text-slate-500">{t.currencyLabel}</dt>
                  <dd className="font-mono font-medium text-slate-900">{wallet?.currency || 'VND'}</dd>
                </div>
                <div className="flex justify-between gap-3 py-1">
                  <dt className="text-slate-500">{t.walletIdLabel}</dt>
                  <dd className="font-mono text-xs text-slate-900 flex items-center gap-1.5">
                    <span>
                      {wallet?.id ? `${wallet.id.slice(0, 8)}…${wallet.id.slice(-4)}` : '—'}
                    </span>
                    {wallet?.id && (
                      <button
                        type="button"
                        onClick={() => copyText('wallet', wallet.id)}
                        className="text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {copiedKey === 'wallet' ? (
                          <Check className="h-3.5 w-3.5 text-emerald-700" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">{t.recentAlerts}</h2>
                <Bell className="h-4 w-4 text-slate-400" />
              </div>

              {notifications.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  {t.recentAlertsEmpty}
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {notifications.slice(0, 4).map((n) => (
                    <div key={n.id} className="px-5 py-3 space-y-0.5">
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
            </section>
          </div>
        </div>
      </main>

      <Modal
        isOpen={!!selectedTx}
        onClose={() => setSelectedTx(null)}
        maxWidth="md"
      >
        {selectedTx && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>{t.back}</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="text-center py-2">
              <p className="text-sm font-medium text-slate-500">{selectedTx.description}</p>
              <p
                className={`text-3xl font-bold font-mono tabular-nums mt-1 ${
                  selectedTx.type === 'Credit' ? 'text-emerald-700' : 'text-slate-900'
                }`}
              >
                {selectedTx.type === 'Credit' ? '+' : '-'}
                {CurrencyFormatter.formatVND(selectedTx.amount)}
              </p>
            </div>

            <dl className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-[13px]">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">{t.txType}</dt>
                <dd className="font-medium text-slate-900">
                  {selectedTx.type === 'Credit' ? t.txCredit : t.txDebit} (
                  {selectedTx.referenceType || 'General'})
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">{t.txRef}</dt>
                <dd className="font-mono text-xs text-slate-900 flex items-center gap-1.5">
                  <span>{selectedTx.referenceId || selectedTx.id.slice(0, 12)}</span>
                  <button
                    type="button"
                    onClick={() => copyText('tx', selectedTx.referenceId || selectedTx.id)}
                    className="text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {copiedKey === 'tx' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">{t.txTime}</dt>
                <dd className="text-slate-900">{DateFormatter.format(selectedTx.createdAtUtc)}</dd>
              </div>
              <div className="flex justify-between gap-3 pt-2 border-t border-slate-200">
                <dt className="text-slate-500">{t.txBalBefore}</dt>
                <dd className="font-mono text-slate-900 tabular-nums">
                  {CurrencyFormatter.formatVND(selectedTx.balanceBefore)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">{t.txBalAfter}</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {CurrencyFormatter.formatVND(selectedTx.balanceAfter)}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </Modal>
    </div>
  );
};
