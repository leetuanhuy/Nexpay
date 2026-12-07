import { useState, useEffect, useCallback } from 'react';
import {
  AlertTriangle,
  RefreshCw,
  Wrench,
  CheckCircle2,
  XCircle,
  Wifi,
  WifiOff,
  X,
  ArrowLeft,
  Store,
} from 'lucide-react';
import { Modal } from './shared/Modal';
import { Button } from './shared/Button';
import { useAuthViewModel } from './modules/auth/presentation/useAuthViewModel';
import { AuthModal } from './modules/auth/presentation/AuthModal';
import { AccountView } from './modules/auth/presentation/AccountView';
import { useWalletViewModel } from './modules/wallet/presentation/useWalletViewModel';
import { useLedgerViewModel } from './modules/wallet/presentation/useLedgerViewModel';
import { WalletExperience } from './modules/wallet/presentation/WalletExperience';
import { TopUpModal } from './modules/wallet/presentation/TopUpModal';
import { TransferModal } from './modules/wallet/presentation/TransferModal';
import { WithdrawModal } from './modules/wallet/presentation/WithdrawModal';
import { MyQrCodeModal } from './modules/wallet/presentation/MyQrCodeModal';
import { usePaymentViewModel } from './modules/payment/presentation/usePaymentViewModel';
import { CashierModal } from './modules/payment/presentation/CashierModal';
import { ShopExperience } from './modules/order/presentation/ShopExperience';
import { SellerStudioView } from './modules/order/presentation/SellerStudioView';
import { AdminConsoleView } from './modules/admin/presentation/AdminConsoleView';
import type { CommerceOrder } from './modules/order/domain/CommerceOrder';
import type { RecipientInfo } from './modules/auth/domain/IAuthRepository';
import { ArchitectureTopology } from './shared/ArchitectureTopology';
import { useNotificationViewModel } from './modules/notification/presentation/useNotificationViewModel';
import { ToastNotification } from './modules/notification/presentation/ToastNotification';
import { signalRNotificationService } from './core/realtime/SignalRNotificationService';
import { defaultHttpClient } from './core/http/HttpClient';
import { CurrencyFormatter } from './core/utils/formatters';
import { useI18n } from './core/i18n/I18nContext';
import { LanguageToggle } from './shared/LanguageToggle';

type Experience = 'wallet' | 'shop' | 'seller';

export function App() {
  const { t } = useI18n();
  const [experience, setExperience] = useState<Experience>('wallet');
  const [isAccountOpen, setIsAccountOpen] = useState<boolean>(false);
  const [isDevToolsOpen, setIsDevToolsOpen] = useState<boolean>(false);
  const [isAdminOpen, setIsAdminOpen] = useState<boolean>(false);

  const [isTopUpOpen, setIsTopUpOpen] = useState<boolean>(false);
  const [isTransferOpen, setIsTransferOpen] = useState<boolean>(false);
  const [isWithdrawOpen, setIsWithdrawOpen] = useState<boolean>(false);
  const [transferRecipient, setTransferRecipient] = useState<RecipientInfo | undefined>(undefined);
  const [qrTransferAmount, setQrTransferAmount] = useState<number | undefined>(undefined);
  const [isQrOpen, setIsQrOpen] = useState<boolean>(false);
  const [cashierOrder, setCashierOrder] = useState<CommerceOrder | null>(null);
  const [orderRefreshTick, setOrderRefreshTick] = useState<number>(0);

  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);
  const [gatewayConnected, setGatewayConnected] = useState<boolean>(true);

  const [vnPayResult, setVnPayResult] = useState<{
    success: boolean;
    orderCode?: string;
    orderType?: string;
    status?: string;
    amount?: number;
    transactionNo?: string;
    message?: string;
  } | null>(null);

  const authVM = useAuthViewModel();
  const walletVM = useWalletViewModel();
  const ledgerVM = useLedgerViewModel();

  const handleRefreshAll = useCallback(() => {
    walletVM.fetchWallet();
    ledgerVM.fetchTransactions();
  }, [walletVM, ledgerVM]);

  const paymentVM = usePaymentViewModel(handleRefreshAll);
  const notificationVM = useNotificationViewModel(handleRefreshAll);

  // Handle VNPAY Sandbox Return Callback (?vnp_TxnRef=...&vnp_SecureHash=...)
  useEffect(() => {
    const search = window.location.search;
    if (!search.includes('vnp_TxnRef=')) return;

    window.history.replaceState({}, document.title, '/');
    defaultHttpClient
      .get<{
        success: boolean;
        orderCode?: string;
        orderType?: string;
        status?: string;
        amount?: number;
        transactionNo?: string;
        message?: string;
      }>(`/api/payments/vnpay-return${search}`)
      .then((res) => {
        setVnPayResult(res);
        if (res.orderType === 'CommercePayment') {
          setExperience('shop');
        } else {
          setExperience('wallet');
        }
        handleRefreshAll();
        paymentVM.fetchOrders();
        setOrderRefreshTick((t) => t + 1);
      })
      .catch((err: any) => {
        setVnPayResult({
          success: false,
          message: err?.message || 'Unable to verify VNPAY payment callback.',
        });
      });
  }, []);

  // Check for QR deep link (?transferTo=...&amount=...)
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const transferTo = params.get('transferTo');
      const amountStr = params.get('amount');
      if (transferTo) {
        setExperience('wallet');
        setTransferRecipient({ id: '', fullName: transferTo, email: transferTo });
        setQrTransferAmount(amountStr ? parseInt(amountStr, 10) : undefined);
        setIsTransferOpen(true);
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    } catch {
      // Ignore URL parse error
    }
  }, []);

  const checkGateway = useCallback(async () => {
    try {
      const res = await defaultHttpClient.get<{ service: string; status: string }>('/');
      setGatewayConnected(res.status === 'Healthy');
    } catch {
      setGatewayConnected(false);
    }
  }, []);

  useEffect(() => {
    checkGateway();
    const interval = setInterval(checkGateway, 15000);
    return () => clearInterval(interval);
  }, [checkGateway]);

  useEffect(() => {
    if (authVM.isAuthenticated && authVM.user) {
      walletVM.fetchWallet();
      ledgerVM.fetchTransactions();
      paymentVM.fetchOrders();
      signalRNotificationService.startConnection('', authVM.user.id);
      setIsAuthOpen(false);
    } else if (!authVM.isAuthenticated) {
      signalRNotificationService.stopConnection();
      if (!authVM.loading && !authVM.user && experience === 'wallet') {
        setIsAuthOpen(true);
      }
    }
  }, [authVM.isAuthenticated, authVM.user, authVM.loading, experience]);

  const syncAllData = () => {
    walletVM.fetchWallet();
    ledgerVM.fetchTransactions();
    paymentVM.fetchOrders();
  };

  const networkError = !gatewayConnected || walletVM.error || ledgerVM.error;

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a] flex flex-col">
      <ToastNotification
        notification={notificationVM.activeToast}
        onDismiss={notificationVM.dismissToast}
      />

      {networkError && (
        <div className="bg-red-50 border-b border-red-200 px-4 sm:px-8 py-2.5">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] text-red-800">
              <AlertTriangle className="h-4 w-4 text-red-700 shrink-0" />
              <span>
                {!gatewayConnected
                  ? t.networkError
                  : walletVM.error || ledgerVM.error}
              </span>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                checkGateway();
                syncAllData();
              }}
              icon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              {t.retry}
            </Button>
          </div>
        </div>
      )}

      {experience === 'seller' ? (
        <div className="flex-1 flex flex-col">
          <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
            <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-blue-700 text-white flex items-center justify-center">
                  <Store className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="text-base font-bold text-slate-900 leading-tight">
                    {t.sellerStudioTitle}
                  </h1>
                  <p className="text-xs text-slate-500 hidden sm:block">
                    {t.sellerStudioDesc}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setExperience('wallet')}
                  icon={<ArrowLeft className="h-3.5 w-3.5" />}
                >
                  {t.navWallet}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setExperience('shop')}
                >
                  {t.navShop}
                </Button>
                <LanguageToggle />
              </div>
            </div>
          </header>

          <main className="max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 flex-1">
            <SellerStudioView onCatalogChanged={() => setOrderRefreshTick((t) => t + 1)} />
          </main>
        </div>
      ) : experience === 'shop' ? (
        <ShopExperience
          user={authVM.user}
          onSwitchToWallet={() => setExperience('wallet')}
          onPayOrder={(order) => setCashierOrder(order)}
          onOpenAccount={() => setIsAccountOpen(true)}
          onOpenAuth={() => setIsAuthOpen(true)}
          onOpenSeller={
            authVM.user?.role === 'Merchant' || authVM.user?.role === 'Admin'
              ? () => setExperience('seller')
              : undefined
          }
          onOpenAdmin={authVM.user?.role === 'Admin' ? () => setIsAdminOpen(true) : undefined}
          refreshTrigger={orderRefreshTick}
        />
      ) : (
        <WalletExperience
          user={authVM.user}
          wallet={walletVM.wallet}
          walletLoading={walletVM.loading}
          transactions={ledgerVM.transactions}
          transactionsLoading={ledgerVM.loading}
          paymentOrders={paymentVM.orders}
          paymentOrdersLoading={paymentVM.loading}
          notifications={notificationVM.notifications}
          unreadCount={notificationVM.unreadCount}
          onSwitchToShop={() => setExperience('shop')}
          onTopUp={() => setIsTopUpOpen(true)}
          onTransfer={(recipient) => {
            setTransferRecipient(recipient);
            setQrTransferAmount(undefined);
            setIsTransferOpen(true);
          }}
          onShowQr={() => setIsQrOpen(true)}
          onWithdraw={() => setIsWithdrawOpen(true)}
          onRefresh={syncAllData}
          onMarkAsRead={notificationVM.markAsRead}
          onMarkAllAsRead={notificationVM.markAllAsRead}
          onClearNotifications={notificationVM.clearNotifications}
          onOpenAccount={() => setIsAccountOpen(true)}
          onOpenAuth={() => setIsAuthOpen(true)}
          onOpenSeller={
            authVM.user?.role === 'Merchant' || authVM.user?.role === 'Admin'
              ? () => setExperience('seller')
              : undefined
          }
          onOpenAdmin={authVM.user?.role === 'Admin' ? () => setIsAdminOpen(true) : undefined}
        />
      )}

      {/* Quiet Footer with Role Portals & Developer Tools */}
      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>{t.footerTagline}</span>
          <div className="flex items-center gap-4">
            {(authVM.user?.role === 'Merchant' || authVM.user?.role === 'Admin') && (
              <button
                type="button"
                onClick={() => setExperience('seller')}
                className="text-blue-700 hover:text-blue-800 font-semibold cursor-pointer"
              >
                {t.navSeller}
              </button>
            )}
            {authVM.user?.role === 'Admin' && (
              <button
                type="button"
                onClick={() => setIsAdminOpen(true)}
                className="text-blue-700 hover:text-blue-800 font-semibold cursor-pointer"
              >
                {t.navAdminFull}
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsDevToolsOpen(true)}
              className="inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-900 font-medium cursor-pointer"
            >
              <Wrench className="h-3.5 w-3.5" />
              <span>{t.devTools}</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <TopUpModal
        isOpen={isTopUpOpen}
        onClose={() => setIsTopUpOpen(false)}
        onSuccess={syncAllData}
      />

      <TransferModal
        isOpen={isTransferOpen}
        onClose={() => {
          setIsTransferOpen(false);
          setTransferRecipient(undefined);
          setQrTransferAmount(undefined);
        }}
        currentUserId={authVM.user?.id}
        currentBalance={walletVM.wallet?.balance ?? 0}
        initialRecipient={transferRecipient}
        initialAmount={qrTransferAmount}
        onSuccess={syncAllData}
      />

      <WithdrawModal
        isOpen={isWithdrawOpen}
        onClose={() => setIsWithdrawOpen(false)}
        currentBalance={walletVM.wallet?.balance ?? 0}
        onSuccess={syncAllData}
      />

      <MyQrCodeModal
        isOpen={isQrOpen}
        onClose={() => setIsQrOpen(false)}
        user={authVM.user}
        walletId={walletVM.wallet?.id}
        onOpenAuth={() => setIsAuthOpen(true)}
      />

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onSuccess={async () => {
          await authVM.refreshUser();
          syncAllData();
        }}
        sessionExpired={authVM.sessionExpired}
      />

      <CashierModal
        isOpen={!!cashierOrder}
        order={cashierOrder}
        currentBalance={walletVM.wallet?.balance ?? 0}
        onClose={() => setCashierOrder(null)}
        onPaymentSettled={() => {
          syncAllData();
          setOrderRefreshTick((t) => t + 1);
        }}
      />

      <Modal
        isOpen={isAdminOpen}
        onClose={() => setIsAdminOpen(false)}
        maxWidth="xl"
        title={t.adminConsoleTitle}
        description={t.adminConsoleDesc}
      >
        <AdminConsoleView onWalletUpdated={syncAllData} />
      </Modal>

      <Modal
        isOpen={isAccountOpen}
        onClose={() => setIsAccountOpen(false)}
        maxWidth="lg"
        title={t.accountTitle}
      >
        <AccountView
          user={authVM.user}
          onLogout={() => {
            authVM.logout();
            setIsAccountOpen(false);
          }}
          onOpenAuth={() => {
            setIsAccountOpen(false);
            setIsAuthOpen(true);
          }}
        />
      </Modal>

      <Modal
        isOpen={!!vnPayResult}
        onClose={() => setVnPayResult(null)}
        maxWidth="md"
        title="VNPAY Sandbox Result"
      >
        {vnPayResult && (
          <div className="py-4 text-center space-y-4">
            <div
              className={`h-12 w-12 rounded-full border flex items-center justify-center mx-auto ${
                vnPayResult.success && vnPayResult.status === 'Completed'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {vnPayResult.success && vnPayResult.status === 'Completed' ? (
                <CheckCircle2 className="h-6 w-6" />
              ) : (
                <XCircle className="h-6 w-6" />
              )}
            </div>

            <div>
              <h4 className="text-lg font-semibold text-slate-900">
                {vnPayResult.success && vnPayResult.status === 'Completed'
                  ? 'VNPAY payment confirmed'
                  : 'VNPAY payment not completed'}
              </h4>
              {vnPayResult.amount !== undefined && (
                <p className="text-xl font-bold font-mono text-slate-900 tabular-nums mt-1">
                  {CurrencyFormatter.formatVND(vnPayResult.amount)}
                </p>
              )}
              <p className="text-[13px] text-slate-600 mt-1">{vnPayResult.message}</p>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2 text-[13px] text-left">
              {vnPayResult.orderCode && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Order code</span>
                  <span className="font-mono font-semibold text-slate-900">{vnPayResult.orderCode}</span>
                </div>
              )}
              {vnPayResult.transactionNo && (
                <div className="flex justify-between">
                  <span className="text-slate-500">VNPAY TxNo</span>
                  <span className="font-mono text-slate-900">{vnPayResult.transactionNo}</span>
                </div>
              )}
              {vnPayResult.status && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Status</span>
                  <span className="font-medium text-slate-900">{vnPayResult.status}</span>
                </div>
              )}
            </div>

            <Button className="w-full" onClick={() => setVnPayResult(null)}>
              Done
            </Button>
          </div>
        )}
      </Modal>

      {/* Developer Tools Slide-Over Drawer (Isolated from Consumer UX) */}
      {isDevToolsOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
          <div className="fixed inset-0" onClick={() => setIsDevToolsOpen(false)} />
          <div className="relative w-full max-w-2xl bg-white h-full shadow-xl z-10 p-6 space-y-6 overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Wrench className="h-4 w-4 text-slate-700" />
                <h3 className="text-base font-semibold text-slate-900">Developer Tools</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsDevToolsOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-sm">
                {gatewayConnected ? (
                  <Wifi className="h-4 w-4 text-emerald-700" />
                ) : (
                  <WifiOff className="h-4 w-4 text-red-700" />
                )}
                <span className="font-medium text-slate-900">
                  API Gateway ({gatewayConnected ? 'Healthy' : 'Offline'})
                </span>
              </div>
              <Button size="sm" variant="secondary" onClick={checkGateway}>
                Ping Gateway
              </Button>
            </div>

            <ArchitectureTopology />
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
