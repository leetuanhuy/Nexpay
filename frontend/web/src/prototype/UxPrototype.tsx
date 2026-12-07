import { useState } from 'react';
import {
  Search,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  X,
  ArrowUpRight,
  ArrowDownLeft,
  Send,
  QrCode,
  Bell,
  CheckCircle2,
  Clock,
  ChevronRight,
  SlidersHorizontal,
  Store,
  Wallet as WalletIcon,
  Wrench,
  ShieldCheck,
  Copy,
  Check,
  CreditCard,
  Smartphone,
  ArrowLeft,
} from 'lucide-react';
import { CurrencyFormatter } from '../core/utils/formatters';

type Experience = 'shop' | 'wallet';

interface PrototypeProduct {
  id: string;
  name: string;
  category: 'Electronics' | 'Audio' | 'SaaS' | 'Voucher';
  tagline: string;
  price: number;
  image: string;
  badge?: string;
}

interface PrototypeTx {
  id: string;
  title: string;
  subtitle: string;
  group: 'Today' | 'Yesterday';
  time: string;
  type: 'Credit' | 'Debit';
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  referenceId: string;
  channel: string;
}

const PRODUCTS: PrototypeProduct[] = [
  {
    id: 'prod-iphone-16',
    name: 'Apple iPhone 16 Pro Max 256GB',
    category: 'Electronics',
    tagline: 'Grade 5 titanium design, A18 Pro chip, and 48MP Fusion camera.',
    price: 34990000,
    image:
      'https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=900&q=80',
    badge: 'Featured',
  },
  {
    id: 'prod-sony-wh1000xm5',
    name: 'Sony WH-1000XM5 Wireless',
    category: 'Audio',
    tagline: 'Industry-leading noise cancellation with 30-hour battery life.',
    price: 7490000,
    image:
      'https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=900&q=80',
    badge: 'Popular',
  },
  {
    id: 'prod-cloud-pro',
    name: 'Nexpay Business Plan (1 Month)',
    category: 'SaaS',
    tagline: 'Multi-user invoicing, payment links, and automated ledger exports.',
    price: 490000,
    image:
      'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 'prod-coffee-voucher',
    name: 'Partner Coffee Gift Voucher',
    category: 'Voucher',
    tagline: 'Redeemable at 120+ specialty coffee shops nationwide.',
    price: 55000,
    image:
      'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=900&q=80',
  },
];

const SAMPLE_TRANSACTIONS: PrototypeTx[] = [
  {
    id: 'tx-1001',
    title: 'Top-up via VietQR',
    subtitle: 'MBBank • Napas 247',
    group: 'Today',
    time: '14:32',
    type: 'Credit',
    amount: 5000000,
    balanceBefore: 7450000,
    balanceAfter: 12450000,
    referenceId: 'TOPUP-261207-9F3A12',
    channel: 'VietQR IPN',
  },
  {
    id: 'tx-1002',
    title: 'Transfer to Nguyen Thu Huong',
    subtitle: 'huong@nexpay.vn • Lunch split',
    group: 'Today',
    time: '12:15',
    type: 'Debit',
    amount: 185000,
    balanceBefore: 7635000,
    balanceAfter: 7450000,
    referenceId: 'TX-P2P-8812C0',
    channel: 'P2P Transfer',
  },
  {
    id: 'tx-1003',
    title: 'Sony WH-1000XM5 Wireless',
    subtitle: 'Order #SHOP-261206-A4B1',
    group: 'Yesterday',
    time: '19:40',
    type: 'Debit',
    amount: 7490000,
    balanceBefore: 15125000,
    balanceAfter: 7635000,
    referenceId: 'PAY-261206-7721E9',
    channel: 'Nexpay Wallet',
  },
  {
    id: 'tx-1004',
    title: 'Received from Tran Minh',
    subtitle: 'minh.tran@nexpay.vn',
    group: 'Yesterday',
    time: '09:10',
    type: 'Credit',
    amount: 1200000,
    balanceBefore: 13925000,
    balanceAfter: 15125000,
    referenceId: 'TX-P2P-4410D1',
    channel: 'P2P Transfer',
  },
];

const RECENT_CONTACTS = [
  { name: 'Thu Huong', email: 'huong@nexpay.vn', initials: 'TH' },
  { name: 'Tran Minh', email: 'minh.tran@nexpay.vn', initials: 'TM' },
  { name: 'Alice Nguyen', email: 'alice@nexpay.vn', initials: 'AN' },
  { name: 'Bob Tran', email: 'bob@nexpay.vn', initials: 'BT' },
];

export function UxPrototype() {
  const [experience, setExperience] = useState<Experience>('shop');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [cart, setCart] = useState<{ product: PrototypeProduct; qty: number }[]>([
    { product: PRODUCTS[1], qty: 1 },
  ]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isOrdersOpen, setIsOrdersOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [checkoutMethod, setCheckoutMethod] = useState<'wallet' | 'vietqr' | 'vnpay'>('wallet');
  const [selectedProduct, setSelectedProduct] = useState<PrototypeProduct | null>(null);

  // Wallet states
  const [walletBalance] = useState<number>(12450000);
  const [selectedTx, setSelectedTx] = useState<PrototypeTx | null>(null);
  const [walletAction, setWalletAction] = useState<'topup' | 'send' | 'qr' | null>(null);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isDevToolsOpen, setIsDevToolsOpen] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);

  const filteredProducts = PRODUCTS.filter((p) => {
    const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
    const matchesQuery =
      !search.trim() ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.tagline.toLowerCase().includes(search.toLowerCase());
    return matchesCat && matchesQuery;
  });

  const cartCount = cart.reduce((s, c) => s + c.qty, 0);
  const cartTotal = cart.reduce((s, c) => s + c.product.price * c.qty, 0);

  const addToCart = (product: PrototypeProduct) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [...prev, { product, qty: 1 }];
    });
    setIsCartOpen(true);
  };

  const updateCartQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.product.id === id ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    );
  };

  const copyText = (txt: string) => {
    navigator.clipboard.writeText(txt);
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 1500);
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a] flex flex-col">
      {/* Prototype Preview Banner (for review only) */}
      <div className="bg-slate-900 text-slate-200 px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-blue-600 text-white font-semibold">
            UX PROTOTYPE
          </span>
          <span>
            Switch between <strong>Nexpay Shop</strong> (Consumer Storefront) and{' '}
            <strong>Nexpay Wallet</strong> (Personal Finance).
          </span>
        </div>
        <div className="flex items-center gap-3">
          <a href="/" className="underline text-slate-300 hover:text-white">
            Back to current app
          </a>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* EXPERIENCE A: E-COMMERCE STOREFRONT (Consumer Shopping Navigation)     */}
      {/* ===================================================================== */}
      {experience === 'shop' && (
        <>
          <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
              {/* Brand + Domain Switcher */}
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <div className="h-9 w-9 rounded-[10px] bg-blue-700 text-white flex items-center justify-center">
                    <Store className="h-4 w-4" />
                  </div>
                  <span className="text-lg font-bold tracking-tight text-slate-900">
                    Nexpay <span className="font-normal text-slate-500">Shop</span>
                  </span>
                </div>

                {/* Clean Domain Switcher */}
                <div className="hidden md:inline-flex p-1 rounded-full bg-slate-100 border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setExperience('shop')}
                    className="px-3.5 py-1 rounded-full text-xs font-semibold bg-white text-slate-900 shadow-sm cursor-pointer"
                  >
                    Shop
                  </button>
                  <button
                    type="button"
                    onClick={() => setExperience('wallet')}
                    className="px-3.5 py-1 rounded-full text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Wallet
                  </button>
                </div>
              </div>

              {/* Consumer Search Bar */}
              <div className="hidden sm:block flex-1 max-w-md relative">
                <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search phones, headphones, plans..."
                  className="w-full h-10 pl-10 pr-4 rounded-full bg-slate-100 border border-transparent focus:bg-white focus:border-blue-700 text-sm text-slate-900 placeholder-slate-500 focus:outline-none transition"
                />
              </div>

              {/* Consumer Actions: Orders + Cart */}
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsOrdersOpen(true)}
                  className="h-10 px-3.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-[13px] font-medium text-slate-700 cursor-pointer"
                >
                  My Orders
                </button>
                <button
                  type="button"
                  onClick={() => setIsCartOpen(true)}
                  className="h-10 px-4 rounded-full bg-blue-700 hover:bg-blue-800 text-white text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer transition"
                >
                  <ShoppingBag className="h-4 w-4" />
                  <span>Cart</span>
                  {cartCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-white text-blue-800 text-[11px] font-bold leading-none">
                      {cartCount}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Mobile Domain Switcher + Search */}
            <div className="sm:hidden px-4 pb-3 flex items-center gap-2">
              <div className="inline-flex p-0.5 rounded-full bg-slate-100 border border-slate-200 shrink-0">
                <button
                  type="button"
                  onClick={() => setExperience('shop')}
                  className="px-3 py-1 rounded-full text-xs font-semibold bg-white text-slate-900 shadow-sm"
                >
                  Shop
                </button>
                <button
                  type="button"
                  onClick={() => setExperience('wallet')}
                  className="px-3 py-1 rounded-full text-xs font-medium text-slate-600"
                >
                  Wallet
                </button>
              </div>
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search products..."
                  className="w-full h-9 pl-8 pr-3 rounded-full bg-slate-100 text-xs text-slate-900 focus:outline-none"
                />
              </div>
            </div>
          </header>

          <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-8 space-y-10">
            {/* Editorial Storefront Hero */}
            <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-7 p-8 sm:p-12 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <span className="inline-block text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-3 py-1 rounded-full">
                    Flagship Release
                  </span>
                  <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight">
                    Curated tech &amp; digital essentials, paid in seconds.
                  </h1>
                  <p className="text-base text-slate-600 max-w-xl leading-relaxed">
                    Order electronics, audio gear, and business plans. Pay seamlessly with your Nexpay Wallet, VietQR, or VNPAY.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => addToCart(PRODUCTS[0])}
                    className="h-11 px-6 rounded-[10px] bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition"
                  >
                    <span>Buy iPhone 16 Pro Max</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </button>
                  <span className="text-sm font-mono font-semibold text-slate-900 tabular-nums px-2">
                    {CurrencyFormatter.formatVND(PRODUCTS[0].price)}
                  </span>
                </div>
              </div>

              <div className="lg:col-span-5 bg-slate-100 min-h-[260px] lg:min-h-[340px]">
                <img
                  src={PRODUCTS[0].image}
                  alt={PRODUCTS[0].name}
                  className="w-full h-full object-cover"
                />
              </div>
            </section>

            {/* Category Filter Bar */}
            <section className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">Browse catalog</h2>
                  <p className="text-sm text-slate-500">
                    {filteredProducts.length} product(s) available
                  </p>
                </div>

                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {['All', 'Electronics', 'Audio', 'SaaS', 'Voucher'].map((cat) => (
                    <button
                      type="button"
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-4 py-2 rounded-full text-[13px] font-medium border whitespace-nowrap transition cursor-pointer ${
                        selectedCategory === cat
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Product Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {filteredProducts.map((product) => (
                  <article
                    key={product.id}
                    className="group rounded-2xl bg-white border border-slate-200 overflow-hidden flex flex-col justify-between hover:-translate-y-0.5 transition-transform"
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => setSelectedProduct(product)}
                        className="w-full aspect-[4/3] bg-slate-100 overflow-hidden block cursor-pointer"
                      >
                        <img
                          src={product.image}
                          alt={product.name}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      </button>

                      <div className="p-5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-500">
                            {product.category}
                          </span>
                          {product.badge && (
                            <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">
                              {product.badge}
                            </span>
                          )}
                        </div>
                        <h3
                          onClick={() => setSelectedProduct(product)}
                          className="text-base font-semibold text-slate-900 leading-snug cursor-pointer hover:text-blue-700"
                        >
                          {product.name}
                        </h3>
                        <p className="text-[13px] text-slate-600 line-clamp-2">
                          {product.tagline}
                        </p>
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                      <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                        {CurrencyFormatter.formatVND(product.price)}
                      </span>
                      <button
                        type="button"
                        onClick={() => addToCart(product)}
                        className="h-9 px-3.5 rounded-[10px] bg-slate-900 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </main>
        </>
      )}

      {/* ===================================================================== */}
      {/* EXPERIENCE B: NEXPAY WALLET (Focused Personal Finance Canvas)         */}
      {/* ===================================================================== */}
      {experience === 'wallet' && (
        <>
          <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
            <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-[10px] bg-blue-700 text-white flex items-center justify-center">
                  <WalletIcon className="h-4 w-4" />
                </div>
                <span className="text-lg font-bold tracking-tight text-slate-900">
                  Nexpay <span className="font-normal text-slate-500">Wallet</span>
                </span>
              </div>

              <div className="inline-flex p-1 rounded-full bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setExperience('shop')}
                  className="px-3.5 py-1 rounded-full text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Shop
                </button>
                <button
                  type="button"
                  onClick={() => setExperience('wallet')}
                  className="px-3.5 py-1 rounded-full text-xs font-semibold bg-white text-slate-900 shadow-sm cursor-pointer"
                >
                  Wallet
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsNotifOpen((o) => !o)}
                  className="relative h-10 w-10 rounded-full border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 cursor-pointer"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  <span className="absolute top-2 right-2.5 h-2 w-2 rounded-full bg-blue-700" />
                </button>
              </div>
            </div>
          </header>

          <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
            {/* Notification Popover Inline Preview */}
            {isNotifOpen && (
              <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">Live Alerts</span>
                  <button
                    type="button"
                    onClick={() => setIsNotifOpen(false)}
                    className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[13px] text-emerald-950 flex items-center justify-between gap-2">
                  <span>+5,000,000 VND credited via VietQR (TOPUP-261207-9F3A12)</span>
                  <span className="text-xs text-emerald-700 shrink-0">Just now</span>
                </div>
              </div>
            )}

            {/* Focused Balance & Action Surface */}
            <section className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-medium text-slate-500">Available balance</span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Active</span>
                    </span>
                  </div>
                  <p className="text-4xl sm:text-5xl font-bold text-slate-900 font-mono tabular-nums tracking-tight mt-2">
                    {CurrencyFormatter.formatVND(walletBalance)}
                  </p>
                </div>
              </div>

              {/* 4-Action Wallet Dock */}
              <div className="grid grid-cols-3 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setWalletAction('topup')}
                  className="h-12 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  <Plus className="h-4 w-4" />
                  <span>Top up</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWalletAction('send')}
                  className="h-12 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  <Send className="h-4 w-4" />
                  <span>Send</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWalletAction('qr')}
                  className="h-12 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  <QrCode className="h-4 w-4" />
                  <span>Receive</span>
                </button>
              </div>
            </section>

            {/* Quick Send Strip */}
            <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">Quick send</h2>
                <button
                  type="button"
                  onClick={() => setWalletAction('send')}
                  className="text-xs font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
                >
                  Find recipient
                </button>
              </div>
              <div className="grid grid-cols-4 gap-3">
                {RECENT_CONTACTS.map((c) => (
                  <button
                    type="button"
                    key={c.email}
                    onClick={() => setWalletAction('send')}
                    className="p-2.5 rounded-xl hover:bg-slate-50 flex flex-col items-center gap-1.5 text-center cursor-pointer transition"
                  >
                    <div className="h-11 w-11 rounded-full bg-blue-50 border border-blue-200 text-blue-800 font-semibold text-sm flex items-center justify-center">
                      {c.initials}
                    </div>
                    <span className="text-xs font-medium text-slate-800 truncate w-full">
                      {c.name}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {/* Activity Feed Grouped by Date */}
            <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">Activity</h2>
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Tap any entry for receipt</span>
                </span>
              </div>

              {(['Today', 'Yesterday'] as const).map((group) => (
                <div key={group}>
                  <div className="px-6 py-2 bg-slate-50 border-b border-slate-100 text-xs font-semibold text-slate-500">
                    {group}
                  </div>
                  <div className="divide-y divide-slate-100">
                    {SAMPLE_TRANSACTIONS.filter((t) => t.group === group).map((tx) => {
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
                                {tx.title}
                              </p>
                              <p className="text-xs text-slate-500 truncate">
                                {tx.time} • {tx.subtitle}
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
            </section>
          </main>
        </>
      )}

      {/* Quiet Footer with Developer Tools */}
      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>Nexpay Consumer Prototype • Shared Design Tokens</span>
          <button
            type="button"
            onClick={() => setIsDevToolsOpen(true)}
            className="inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-900 font-medium cursor-pointer"
          >
            <Wrench className="h-3.5 w-3.5" />
            <span>Developer Tools</span>
          </button>
        </div>
      </footer>

      {/* ===================================================================== */}
      {/* SLIDE-OVER CART DRAWER (E-commerce)                                   */}
      {/* ===================================================================== */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
          <div className="fixed inset-0" onClick={() => setIsCartOpen(false)} />
          <div className="relative w-full max-w-md bg-white h-full shadow-xl z-10 flex flex-col justify-between p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                Shopping Cart ({cartCount})
              </h3>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 divide-y divide-slate-100">
              {cart.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-12">Your cart is empty.</p>
              ) : (
                cart.map((item) => (
                  <div key={item.product.id} className="py-4 flex gap-3.5">
                    <img
                      src={item.product.image}
                      alt={item.product.name}
                      className="h-16 w-16 rounded-xl object-cover bg-slate-100 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between gap-2">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {item.product.name}
                        </p>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.product.id, -item.qty)}
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="text-xs font-mono text-slate-600 mt-0.5 tabular-nums">
                        {CurrencyFormatter.formatVND(item.product.price)}
                      </p>
                      <div className="mt-2 inline-flex items-center border border-slate-200 rounded-lg">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.product.id, -1)}
                          className="p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-3 text-xs font-mono">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.product.id, 1)}
                          className="p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-600">Subtotal</span>
                  <span className="text-lg font-bold font-mono text-slate-900 tabular-nums">
                    {CurrencyFormatter.formatVND(cartTotal)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsCartOpen(false);
                    setIsCheckoutOpen(true);
                  }}
                  className="w-full h-12 rounded-[10px] bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer transition"
                >
                  Proceed to checkout
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PRODUCT DETAIL MODAL                                                  */}
      {/* ===================================================================== */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
          <div className="fixed inset-0" onClick={() => setSelectedProduct(null)} />
          <div className="relative w-full max-w-lg rounded-2xl bg-white border border-slate-200 overflow-hidden z-10 shadow-xl">
            <img
              src={selectedProduct.image}
              alt={selectedProduct.name}
              className="w-full h-60 object-cover bg-slate-100"
            />
            <div className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-medium text-slate-500">
                    {selectedProduct.category}
                  </span>
                  <h3 className="text-lg font-semibold text-slate-900 mt-0.5">
                    {selectedProduct.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedProduct(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <p className="text-sm text-slate-600">{selectedProduct.tagline}</p>
              <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xl font-bold font-mono text-slate-900 tabular-nums">
                  {CurrencyFormatter.formatVND(selectedProduct.price)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const p = selectedProduct;
                    setSelectedProduct(null);
                    addToCart(p);
                  }}
                  className="h-11 px-5 rounded-[10px] bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
                >
                  Add to cart
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* CHECKOUT / CASHIER PREVIEW MODAL                                      */}
      {/* ===================================================================== */}
      {isCheckoutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
          <div className="fixed inset-0" onClick={() => setIsCheckoutOpen(false)} />
          <div className="relative w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 space-y-5 z-10 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Checkout</h3>
                <p className="text-xs text-slate-500">Select how you would like to pay</p>
              </div>
              <button
                type="button"
                onClick={() => setIsCheckoutOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-center">
              <span className="text-sm text-slate-600">Order total</span>
              <span className="text-lg font-bold font-mono text-slate-900 tabular-nums">
                {CurrencyFormatter.formatVND(cartTotal)}
              </span>
            </div>

            <div className="space-y-2.5 text-sm">
              {[
                {
                  id: 'wallet' as const,
                  title: 'Nexpay Wallet',
                  desc: `Available: ${CurrencyFormatter.formatVND(walletBalance)}`,
                  icon: WalletIcon,
                },
                {
                  id: 'vietqr' as const,
                  title: 'VietQR Bank Transfer',
                  desc: 'Scan QR with any Vietnamese banking app',
                  icon: QrCode,
                },
                {
                  id: 'vnpay' as const,
                  title: 'VNPAY Sandbox',
                  desc: 'Pay with NCB test card or VNPAY QR',
                  icon: CreditCard,
                },
              ].map((opt) => {
                const Icon = opt.icon;
                return (
                  <button
                    type="button"
                    key={opt.id}
                    onClick={() => setCheckoutMethod(opt.id)}
                    className={`w-full p-3.5 rounded-xl border text-left flex items-center justify-between gap-3 cursor-pointer ${
                      checkoutMethod === opt.id
                        ? 'border-blue-700 bg-blue-50/50'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="h-4 w-4 text-blue-700" />
                      <div>
                        <p className="font-semibold text-slate-900">{opt.title}</p>
                        <p className="text-xs text-slate-500">{opt.desc}</p>
                      </div>
                    </div>
                    <input
                      type="radio"
                      checked={checkoutMethod === opt.id}
                      onChange={() => setCheckoutMethod(opt.id)}
                      className="accent-blue-700"
                    />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setIsCheckoutOpen(false);
                setIsOrdersOpen(true);
              }}
              className="w-full h-11 rounded-[10px] bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer"
            >
              Confirm &amp; pay (Prototype)
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MY ORDERS CONSUMER MODAL                                              */}
      {/* ===================================================================== */}
      {isOrdersOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
          <div className="fixed inset-0" onClick={() => setIsOrdersOpen(false)} />
          <div className="relative w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 space-y-4 z-10 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">My Orders</h3>
              <button
                type="button"
                onClick={() => setIsOrdersOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <div className="p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-slate-900">SHOP-261207-A11C</span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200">
                      <Clock className="h-3 w-3" /> Awaiting Payment
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">Sony WH-1000XM5 Wireless ×1</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsOrdersOpen(false);
                    setIsCheckoutOpen(true);
                  }}
                  className="h-9 px-3.5 rounded-[10px] bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Pay now
                </button>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-slate-900">SHOP-261206-991E</span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                      <CheckCircle2 className="h-3 w-3" /> Paid
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">Partner Coffee Gift Voucher ×2</p>
                </div>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {CurrencyFormatter.formatVND(110000)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TRANSACTION DETAIL SHEET (Wallet)                                     */}
      {/* ===================================================================== */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
          <div className="fixed inset-0" onClick={() => setSelectedTx(null)} />
          <div className="relative w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 space-y-5 z-10 shadow-xl">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back to activity</span>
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
              <p className="text-sm font-medium text-slate-500">{selectedTx.title}</p>
              <p
                className={`text-3xl font-bold font-mono tabular-nums mt-1 ${
                  selectedTx.type === 'Credit' ? 'text-emerald-700' : 'text-slate-900'
                }`}
              >
                {selectedTx.type === 'Credit' ? '+' : '-'}
                {CurrencyFormatter.formatVND(selectedTx.amount)}
              </p>
              <span className="inline-flex items-center gap-1 mt-2 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                <CheckCircle2 className="h-3 w-3" /> Settled
              </span>
            </div>

            <dl className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-[13px]">
              <div className="flex justify-between">
                <dt className="text-slate-500">Channel</dt>
                <dd className="font-medium text-slate-900">{selectedTx.channel}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Reference</dt>
                <dd className="font-mono text-slate-900 flex items-center gap-1.5">
                  <span>{selectedTx.referenceId}</span>
                  <button
                    type="button"
                    onClick={() => copyText(selectedTx.referenceId)}
                    className="text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {copiedRef ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </dd>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200">
                <dt className="text-slate-500">Balance before</dt>
                <dd className="font-mono text-slate-900 tabular-nums">
                  {CurrencyFormatter.formatVND(selectedTx.balanceBefore)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Balance after</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {CurrencyFormatter.formatVND(selectedTx.balanceAfter)}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* WALLET ACTION PREVIEW (Topup / Send / QR)                             */}
      {/* ===================================================================== */}
      {walletAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
          <div className="fixed inset-0" onClick={() => setWalletAction(null)} />
          <div className="relative w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 space-y-4 z-10 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                {walletAction === 'topup'
                  ? 'Top up wallet'
                  : walletAction === 'send'
                  ? 'Send money (P2P)'
                  : 'My Receive QR'}
              </h3>
              <button
                type="button"
                onClick={() => setWalletAction(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-600 flex items-start gap-3">
              <Smartphone className="h-5 w-5 text-blue-700 shrink-0 mt-0.5" />
              <p>
                Interactive flow preview: in production, this opens the full{' '}
                <strong>
                  {walletAction === 'topup'
                    ? 'VietQR / VNPAY Top-up'
                    : walletAction === 'send'
                    ? 'P2P Lookup + Review & Confirm'
                    : 'Personal QR Generator'}
                </strong>{' '}
                bound to the existing backend endpoints.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setWalletAction(null)}
              className="w-full h-11 rounded-[10px] bg-blue-700 text-white text-sm font-semibold cursor-pointer"
            >
              Close preview
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* DEVELOPER TOOLS DRAWER (Separated from Consumer UX)                   */}
      {/* ===================================================================== */}
      {isDevToolsOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
          <div className="fixed inset-0" onClick={() => setIsDevToolsOpen(false)} />
          <div className="relative w-full max-w-md bg-white h-full shadow-xl z-10 p-6 space-y-5 overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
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
            <p className="text-[13px] text-slate-600">
              Technical diagnostics, Gateway health, Microservices topology, and IPN webhook simulators live here — completely isolated from normal consumer screens.
            </p>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs font-mono text-slate-700">
              <div>Gateway: http://localhost:5000</div>
              <div>Identity: 5248 • Wallet: 5249</div>
              <div>Notification: 5250 • Payment: 5251 • Order: 5252</div>
              <div>RabbitMQ: 15672 • Seq: 5341</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
