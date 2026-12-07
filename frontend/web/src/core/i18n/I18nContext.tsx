import React, { createContext, useContext, useState, useCallback } from 'react';

export type Language = 'vi' | 'en';

const STORAGE_KEY = 'nexpay_lang';

const TRANSLATIONS = {
  vi: {
    navShop: 'Cửa hàng',
    navWallet: 'Ví của tôi',
    navSeller: 'Kênh người bán',
    navAdmin: 'Quản trị',
    navAdminFull: 'Quản trị hệ thống',
    signIn: 'Đăng nhập',
    account: 'Tài khoản',
    orders: 'Đơn hàng',
    cart: 'Giỏ hàng',
    searchProducts: 'Tìm điện thoại, tai nghe, gói dịch vụ...',
    searchProductsShort: 'Tìm sản phẩm...',
    featuredRelease: 'Sản phẩm nổi bật',
    shopHeroTitle: 'Mua sắm công nghệ & dịch vụ số, thanh toán trong vài giây.',
    shopHeroDesc:
      'Đặt hàng trực tuyến và chọn thanh toán linh hoạt bằng Ví Nexpay, chuyển khoản VietQR hoặc cổng VNPAY.',
    buyNow: 'Mua ngay',
    catalogTitle: 'Danh mục sản phẩm',
    productsCount: (n: number) => `Hiện có ${n} sản phẩm`,
    allCategories: 'Tất cả',
    noProducts: 'Không tìm thấy sản phẩm phù hợp.',
    addToCart: 'Thêm vào giỏ',
    soldOut: 'Hết hàng',
    cartTitle: (n: number) => `Giỏ hàng (${n})`,
    cartEmpty: 'Giỏ hàng đang trống',
    cartEmptyHint: 'Thêm sản phẩm từ cửa hàng để đặt đơn.',
    subtotal: 'Tạm tính',
    placeOrderPay: 'Đặt hàng & Thanh toán',
    myOrdersTitle: 'Đơn hàng của tôi',
    myOrdersDesc: 'Theo dõi đơn đã đặt và thanh toán lại các đơn chưa hoàn tất.',
    noOrders: 'Bạn chưa có đơn hàng nào.',
    payNow: 'Thanh toán',
    retryPay: 'Thanh toán lại',
    cancel: 'Hủy',
    welcomeTitle: (name: string) => `Chào mừng ${name}! Bắt đầu chỉ với 3 bước:`,
    welcomeDesc:
      '1. Nạp tiền vào ví qua VietQR hoặc VNPAY → 2. Mua sắm tại Cửa hàng hoặc Chuyển tiền P2P → 3. Theo dõi biến động số dư ngay bên dưới.',
    topUpNow: 'Nạp tiền ngay',
    browseShop: 'Xem Cửa hàng',
    availableBalance: 'Số dư khả dụng',
    statusActive: 'Đang hoạt động',
    statusSuspended: 'Tạm khóa',
    statusClosed: 'Đã đóng',
    refresh: 'Làm mới',
    topUp: 'Nạp tiền',
    send: 'Chuyển tiền',
    receiveQr: 'Nhận tiền QR',
    withdraw: 'Rút tiền',
    totalInflow: 'Tổng tiền vào',
    totalOutflow: 'Tổng tiền ra',
    activityTab: (n: number) => `Lịch sử giao dịch (${n})`,
    paymentOrdersTab: (n: number) => `Lệnh nạp & thanh toán (${n})`,
    searchTxPlaceholder: 'Tìm theo nội dung hoặc mã giao dịch...',
    filterAll: 'Tất cả',
    filterCredit: 'Tiền vào',
    filterDebit: 'Tiền ra',
    filterTopup: 'Nạp ví',
    filterTransferIn: 'Nhận P2P',
    filterTransferOut: 'Chuyển P2P',
    filterPaymentOrder: 'Thanh toán đơn',
    groupToday: 'Hôm nay',
    groupYesterday: 'Hôm qua',
    groupEarlier: 'Trước đó',
    noTxTitle: 'Chưa có giao dịch nào',
    noTxHint: 'Hãy nạp tiền qua VietQR hoặc VNPAY để bắt đầu trải nghiệm.',
    topUpWalletBtn: 'Nạp tiền vào ví',
    quickSendTitle: 'Chuyển tiền nhanh',
    quickSendDesc: 'Chuyển tức thì qua Email hoặc mã QR',
    newTransfer: 'Chuyển mới',
    quickSendEmpty: 'Người nhận gần đây sẽ xuất hiện sau lần chuyển P2P đầu tiên.',
    walletDetails: 'Thông tin ví',
    accountHolder: 'Chủ tài khoản',
    roleLabel: 'Vai trò',
    currencyLabel: 'Loại tiền',
    walletIdLabel: 'Mã ví (Wallet ID)',
    recentAlerts: 'Thông báo gần đây',
    recentAlertsEmpty: 'Biến động số dư và kết quả thanh toán sẽ hiển thị tức thì tại đây.',
    back: 'Quay lại',
    txType: 'Loại giao dịch',
    txCredit: 'Tiền vào',
    txDebit: 'Tiền ra',
    txRef: 'Mã tham chiếu',
    txTime: 'Thời gian',
    txBalBefore: 'Số dư trước',
    txBalAfter: 'Số dư sau',
    networkError: 'Không thể kết nối tới máy chủ Nexpay. Vui lòng thử lại.',
    retry: 'Thử lại',
    devTools: 'Công cụ lập trình viên',
    footerTagline: 'Nexpay • Ví điện tử & Thương mại',
    sellerStudioTitle: 'Kênh người bán',
    sellerStudioDesc: 'Quản lý sản phẩm, tồn kho và xử lý giao hàng.',
    adminConsoleTitle: 'Quản trị hệ thống',
    adminConsoleDesc: 'Quản lý vai trò người dùng, duyệt người bán và kiểm soát rủi ro ví.',
    accountTitle: 'Tài khoản & Bảo mật',
  },
  en: {
    navShop: 'Shop',
    navWallet: 'Wallet',
    navSeller: 'Seller Studio',
    navAdmin: 'Admin',
    navAdminFull: 'Admin Console',
    signIn: 'Sign in',
    account: 'Account',
    orders: 'My Orders',
    cart: 'Cart',
    searchProducts: 'Search phones, headphones, plans...',
    searchProductsShort: 'Search products...',
    featuredRelease: 'Featured Release',
    shopHeroTitle: 'Curated tech & digital essentials, paid in seconds.',
    shopHeroDesc:
      'Order online and pay flexibly with Nexpay Wallet, VietQR bank transfer, or VNPAY.',
    buyNow: 'Buy',
    catalogTitle: 'Browse catalog',
    productsCount: (n: number) => `${n} product(s) available`,
    allCategories: 'All',
    noProducts: 'No matching products found.',
    addToCart: 'Add to cart',
    soldOut: 'Sold out',
    cartTitle: (n: number) => `Shopping Cart (${n})`,
    cartEmpty: 'Your cart is empty',
    cartEmptyHint: 'Add items from the catalog to place an order.',
    subtotal: 'Subtotal',
    placeOrderPay: 'Place order & checkout',
    myOrdersTitle: 'My Orders',
    myOrdersDesc: 'Track your purchases and retry or complete unpaid orders.',
    noOrders: 'You have not placed any orders yet.',
    payNow: 'Pay now',
    retryPay: 'Retry payment',
    cancel: 'Cancel',
    welcomeTitle: (name: string) => `Welcome, ${name}! Get started in 3 steps:`,
    welcomeDesc:
      '1. Top up via VietQR or VNPAY → 2. Shop in Store or Send P2P → 3. Track real-time balance updates below.',
    topUpNow: 'Top up now',
    browseShop: 'Browse Shop',
    availableBalance: 'Available balance',
    statusActive: 'Active',
    statusSuspended: 'Suspended',
    statusClosed: 'Closed',
    refresh: 'Refresh',
    topUp: 'Top up',
    send: 'Send',
    receiveQr: 'Receive QR',
    withdraw: 'Withdraw',
    totalInflow: 'Total inflow',
    totalOutflow: 'Total outflow',
    activityTab: (n: number) => `Activity (${n})`,
    paymentOrdersTab: (n: number) => `Payment Orders (${n})`,
    searchTxPlaceholder: 'Search by description or reference...',
    filterAll: 'All',
    filterCredit: 'Credit',
    filterDebit: 'Debit',
    filterTopup: 'Top up',
    filterTransferIn: 'Transfer In',
    filterTransferOut: 'Transfer Out',
    filterPaymentOrder: 'Order Payment',
    groupToday: 'Today',
    groupYesterday: 'Yesterday',
    groupEarlier: 'Earlier',
    noTxTitle: 'No transactions yet',
    noTxHint: 'Top up via VietQR or VNPAY to get started.',
    topUpWalletBtn: 'Top up your wallet',
    quickSendTitle: 'Quick send',
    quickSendDesc: 'Instant P2P transfer via email or QR',
    newTransfer: 'New transfer',
    quickSendEmpty: 'Recent recipients appear here after your first P2P transfer.',
    walletDetails: 'Wallet details',
    accountHolder: 'Account holder',
    roleLabel: 'Role',
    currencyLabel: 'Currency',
    walletIdLabel: 'Wallet ID',
    recentAlerts: 'Recent alerts',
    recentAlertsEmpty: 'Real-time balance and payment updates appear here.',
    back: 'Back',
    txType: 'Type',
    txCredit: 'Credit',
    txDebit: 'Debit',
    txRef: 'Reference',
    txTime: 'Time',
    txBalBefore: 'Balance before',
    txBalAfter: 'Balance after',
    networkError: 'Unable to connect to Nexpay services. Please try again.',
    retry: 'Retry',
    devTools: 'Developer Tools',
    footerTagline: 'Nexpay • Digital Wallet & Commerce',
    sellerStudioTitle: 'Seller Studio',
    sellerStudioDesc: 'Manage your store catalog, stock, and order fulfillment.',
    adminConsoleTitle: 'Operations Admin Console',
    adminConsoleDesc: 'Manage user roles, merchant approvals, and wallet risk status.',
    accountTitle: 'Account & Security',
  },
} as const;

interface I18nContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (typeof TRANSLATIONS)['vi'] | (typeof TRANSLATIONS)['en'];
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'en' ? 'en' : 'vi';
    } catch {
      return 'vi';
    }
  });

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }, []);

  return (
    <I18nContext.Provider value={{ lang, setLang, t: TRANSLATIONS[lang] }}>
      {children}
    </I18nContext.Provider>
  );
};

export const useI18n = () => {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
};
