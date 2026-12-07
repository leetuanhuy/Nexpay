import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Search,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  X,
  ArrowUpRight,
  Store,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  RotateCcw,
  CreditCard,
  User as UserIcon,
} from 'lucide-react';
import { CurrencyFormatter, DateFormatter } from '../../../core/utils/formatters';
import { useI18n } from '../../../core/i18n/I18nContext';
import { defaultHttpClient } from '../../../core/http/HttpClient';
import { HttpOrderRepository } from '../infrastructure/HttpOrderRepository';
import type { CatalogProduct, CommerceOrder } from '../domain/CommerceOrder';
import type { User } from '../../auth/domain/User';
import { Button } from '../../../shared/Button';
import { Badge } from '../../../shared/Badge';
import { Modal } from '../../../shared/Modal';
import { LanguageToggle } from '../../../shared/LanguageToggle';

interface ShopExperienceProps {
  user: User | null;
  onSwitchToWallet: () => void;
  onPayOrder: (order: CommerceOrder) => void;
  onOpenAccount: () => void;
  onOpenAuth: () => void;
  onOpenSeller?: () => void;
  onOpenAdmin?: () => void;
  refreshTrigger?: number;
}

interface CartItem {
  product: CatalogProduct;
  quantity: number;
}

const PRODUCT_VISUALS: Record<string, { image: string; consumerCopy: string; badge?: string }> = {
  'prod-iphone-16': {
    image:
      'https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=900&q=80',
    consumerCopy: 'Grade 5 titanium design, A18 Pro chip, and 48MP Fusion camera.',
    badge: 'Featured',
  },
  'prod-macbook-air-m3': {
    image:
      'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=900&q=80',
    consumerCopy: 'Featherlight aluminum laptop powered by Apple M3 with all-day battery.',
    badge: 'New',
  },
  'prod-sony-wh1000xm5': {
    image:
      'https://images.unsplash.com/photo-1546435770-a3e426bf472b?auto=format&fit=crop&w=900&q=80',
    consumerCopy: 'Industry-leading noise cancellation with 30-hour battery life.',
    badge: 'Popular',
  },
  'prod-airpods-pro-2': {
    image:
      'https://images.unsplash.com/photo-1600294037681-c80b4cb5b434?auto=format&fit=crop&w=900&q=80',
    consumerCopy: 'Adaptive Audio, active noise cancellation, and MagSafe charging case.',
  },
  'prod-keychron-q1': {
    image:
      'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=900&q=80',
    consumerCopy: 'CNC aluminum wireless mechanical keyboard with hot-swappable switches.',
  },
  'prod-cloud-pro': {
    image:
      'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=900&q=80',
    consumerCopy: 'Multi-user invoicing, payment links, and automated ledger exports.',
  },
  'prod-team-workspace': {
    image:
      'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=900&q=80',
    consumerCopy: 'Unlimited team seats, role-based approvals, and priority settlement.',
    badge: 'Best Value',
  },
  'prod-coffee-voucher': {
    image:
      'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=900&q=80',
    consumerCopy: 'Redeemable at 120+ specialty coffee shops nationwide.',
  },
};

const DEFAULT_PRODUCT_IMAGE =
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80';

export const ShopExperience: React.FC<ShopExperienceProps> = ({
  user,
  onSwitchToWallet,
  onPayOrder,
  onOpenAccount,
  onOpenAuth,
  onOpenSeller,
  onOpenAdmin,
  refreshTrigger = 0,
}) => {
  const { t, lang } = useI18n();
  const [catalog, setCatalog] = useState<CatalogProduct[]>([]);
  const [orders, setOrders] = useState<CommerceOrder[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [loading, setLoading] = useState<boolean>(false);
  const [placingOrder, setPlacingOrder] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isOrdersOpen, setIsOrdersOpen] = useState<boolean>(false);
  const [selectedProduct, setSelectedProduct] = useState<CatalogProduct | null>(null);

  const orderRepo = useMemo(() => new HttpOrderRepository(defaultHttpClient), []);

  const loadShopData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const cat = await orderRepo.getCatalog();
      setCatalog(cat);
      if (user) {
        const myOrders = await orderRepo.getMyOrders();
        setOrders(myOrders);
      } else {
        setOrders([]);
      }
    } catch (err: any) {
      setError(err.message || 'Unable to load storefront catalog.');
    } finally {
      setLoading(false);
    }
  }, [orderRepo, user]);

  useEffect(() => {
    loadShopData();
  }, [loadShopData, refreshTrigger]);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(catalog.map((p) => p.category)));
    return ['All', ...cats];
  }, [catalog]);

  const filteredProducts = catalog.filter((p) => {
    const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
    const visual = PRODUCT_VISUALS[p.id];
    const desc = visual?.consumerCopy || p.description;
    const matchesQuery =
      !search.trim() ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      desc.toLowerCase().includes(search.toLowerCase());
    return matchesCat && matchesQuery;
  });

  const cartCount = cart.reduce((s, c) => s + c.quantity, 0);
  const cartTotal = cart.reduce((s, c) => s + c.product.price * c.quantity, 0);

  const addToCart = (product: CatalogProduct) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    setIsCartOpen(true);
  };

  const updateCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) =>
          i.product.id === productId ? { ...i, quantity: i.quantity + delta } : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const handlePlaceOrder = async () => {
    if (cart.length === 0) return;
    if (!user) {
      onOpenAuth();
      return;
    }
    setError(null);
    setPlacingOrder(true);
    try {
      const created = await orderRepo.createOrder(
        cart.map((c) => ({ productId: c.product.id, quantity: c.quantity }))
      );
      setCart([]);
      setIsCartOpen(false);
      await loadShopData();
      onPayOrder(created);
    } catch (err: any) {
      setError(err.message || 'Unable to place order.');
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    setError(null);
    try {
      await orderRepo.cancelOrder(orderId);
      await loadShopData();
    } catch (err: any) {
      setError(err.message || 'Unable to cancel order.');
    }
  };

  const handleRequestRefund = async (orderId: string) => {
    const promptMsg =
      lang === 'vi'
        ? 'Nhập lý do yêu cầu hoàn tiền (tùy chọn):'
        : 'Enter refund reason (optional):';
    const reason = window.prompt(promptMsg, '') ?? '';
    setError(null);
    try {
      await orderRepo.requestRefund(orderId, reason.trim() || 'Customer requested refund');
      await loadShopData();
    } catch (err: any) {
      setError(err.message || (lang === 'vi' ? 'Không thể gửi yêu cầu hoàn tiền.' : 'Unable to request refund.'));
    }
  };

  const getOrderBadge = (status: CommerceOrder['status']) => {
    switch (status) {
      case 'Paid':
        return (
          <Badge variant="success" icon={<CheckCircle2 className="h-3 w-3" />}>
            Paid
          </Badge>
        );
      case 'AwaitingPayment':
        return (
          <Badge variant="warning" icon={<Clock className="h-3 w-3" />}>
            Awaiting Payment
          </Badge>
        );
      case 'PaymentFailed':
        return (
          <Badge variant="danger" icon={<XCircle className="h-3 w-3" />}>
            Payment Failed
          </Badge>
        );
      case 'Cancelled':
        return <Badge variant="neutral">Cancelled</Badge>;
    }
  };

  const featuredProduct = catalog[0];

  return (
    <div className="flex-1 flex flex-col">
      {/* Consumer Storefront Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-[10px] bg-blue-700 text-white flex items-center justify-center">
                <Store className="h-4 w-4" />
              </div>
              <span className="text-lg font-bold tracking-tight text-slate-900">
                Nexpay
              </span>
            </div>

            <div className="inline-flex p-1 rounded-full bg-slate-100 border border-slate-200">
              <button
                type="button"
                className="px-3.5 py-1 rounded-full text-xs font-semibold bg-white text-slate-900 shadow-sm cursor-pointer"
              >
                {t.navShop}
              </button>
              <button
                type="button"
                onClick={onSwitchToWallet}
                className="px-3.5 py-1 rounded-full text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                {t.navWallet}
              </button>
            </div>

            <div className="hidden lg:flex items-center gap-1.5">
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
                  {t.navAdmin}
                </button>
              )}
            </div>
          </div>

          {/* Search Bar */}
          <div className="hidden sm:block flex-1 max-w-sm relative">
            <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchProducts}
              className="w-full h-10 pl-10 pr-4 rounded-full bg-slate-100 border border-transparent focus:bg-white focus:border-blue-700 text-sm text-slate-900 placeholder-slate-500 focus:outline-none transition"
            />
          </div>

          <div className="flex items-center gap-2">
            <LanguageToggle />
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  onOpenAuth();
                } else {
                  loadShopData();
                  setIsOrdersOpen(true);
                }
              }}
              className="h-10 px-3.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-[13px] font-medium text-slate-700 cursor-pointer whitespace-nowrap"
            >
              {t.orders}{orders.length > 0 ? ` (${orders.length})` : ''}
            </button>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="h-10 px-4 rounded-full bg-blue-700 hover:bg-blue-800 text-white text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer transition whitespace-nowrap"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">{t.cart}</span>
              {cartCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-white text-blue-800 text-[11px] font-bold leading-none">
                  {cartCount}
                </span>
              )}
            </button>

            {user ? (
              <button
                type="button"
                onClick={onOpenAccount}
                aria-label={t.account}
                className="h-10 w-10 rounded-full border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-xs font-semibold text-blue-700 cursor-pointer"
              >
                {user.fullName?.charAt(0).toUpperCase() || <UserIcon className="h-4 w-4" />}
              </button>
            ) : (
              <Button size="sm" variant="secondary" onClick={onOpenAuth}>
                {t.signIn}
              </Button>
            )}
          </div>
        </div>

        {/* Mobile search */}
        <div className="sm:hidden px-4 pb-3">
          <div className="relative">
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

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-8 space-y-10">
        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px] flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Editorial Hero Banner */}
        {featuredProduct && (
          <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-7 p-8 sm:p-12 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <span className="inline-block text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-3 py-1 rounded-full">
                  {t.featuredRelease}
                </span>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight">
                  {t.shopHeroTitle}
                </h1>
                <p className="text-base text-slate-600 max-w-xl leading-relaxed">
                  {t.shopHeroDesc}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  size="lg"
                  onClick={() => addToCart(featuredProduct)}
                  icon={<ArrowUpRight className="h-4 w-4" />}
                >
                  {t.buyNow} {featuredProduct.name}
                </Button>
                <span className="text-sm font-mono font-semibold text-slate-900 tabular-nums px-2">
                  {CurrencyFormatter.formatVND(featuredProduct.price)}
                </span>
              </div>
            </div>

            <div className="lg:col-span-5 bg-slate-100 min-h-[240px] lg:min-h-[320px]">
              <img
                src={PRODUCT_VISUALS[featuredProduct.id]?.image || DEFAULT_PRODUCT_IMAGE}
                alt={featuredProduct.name}
                className="w-full h-full object-cover"
              />
            </div>
          </section>
        )}

        {/* Catalog Grid */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">{t.catalogTitle}</h2>
              <p className="text-sm text-slate-500">
                {t.productsCount(filteredProducts.length)}
              </p>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {categories.map((cat) => (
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

          {loading && catalog.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-80 rounded-2xl bg-slate-200/70 animate-pulse" />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-16 text-center rounded-2xl bg-white border border-slate-200">
              <p className="text-sm font-medium text-slate-700">No matching products found.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {filteredProducts.map((product) => {
                const visual = PRODUCT_VISUALS[product.id];
                const imageUrl = product.imageUrl || visual?.image || DEFAULT_PRODUCT_IMAGE;
                const copy = visual?.consumerCopy || product.description;
                const outOfStock = product.stock !== undefined && product.stock <= 0;

                return (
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
                          src={imageUrl}
                          alt={product.name}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      </button>

                      <div className="p-5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-500">
                            {product.category}
                          </span>
                          {visual?.badge && (
                            <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">
                              {visual.badge}
                            </span>
                          )}
                        </div>
                        <h3
                          onClick={() => setSelectedProduct(product)}
                          className="text-base font-semibold text-slate-900 leading-snug cursor-pointer hover:text-blue-700"
                        >
                          {product.name}
                        </h3>
                        <p className="text-[13px] text-slate-600 line-clamp-2">{copy}</p>
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                      <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                        {CurrencyFormatter.formatVND(product.price)}
                      </span>
                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => addToCart(product)}
                        className="h-9 px-3.5 rounded-[10px] bg-slate-900 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>{outOfStock ? t.soldOut : t.addToCart}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Slide-over Cart Drawer */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
          <div className="fixed inset-0" onClick={() => setIsCartOpen(false)} />
          <div className="relative w-full max-w-md bg-white h-full shadow-xl z-10 flex flex-col justify-between p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                {t.cartTitle(cartCount)}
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
                <div className="py-14 text-center space-y-2">
                  <ShoppingBag className="h-8 w-8 text-slate-300 mx-auto" />
                  <p className="text-sm font-medium text-slate-700">Your cart is empty</p>
                  <p className="text-xs text-slate-500">Add items from the catalog to place an order.</p>
                </div>
              ) : (
                cart.map((item) => {
                  const img = PRODUCT_VISUALS[item.product.id]?.image || DEFAULT_PRODUCT_IMAGE;
                  return (
                    <div key={item.product.id} className="py-4 flex gap-3.5">
                      <img
                        src={img}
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
                            onClick={() => updateCartQty(item.product.id, -item.quantity)}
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
                          <span className="px-3 text-xs font-mono">{item.quantity}</span>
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
                  );
                })
              )}
            </div>

            {cart.length > 0 && (
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-slate-600">{t.subtotal}</span>
                  <span className="text-lg font-bold font-mono text-slate-900 tabular-nums">
                    {CurrencyFormatter.formatVND(cartTotal)}
                  </span>
                </div>
                <Button
                  className="w-full"
                  size="lg"
                  loading={placingOrder}
                  onClick={handlePlaceOrder}
                  icon={<CreditCard className="h-4 w-4" />}
                >
                  {t.placeOrderPay}
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Product Detail Modal */}
      <Modal
        isOpen={!!selectedProduct}
        onClose={() => setSelectedProduct(null)}
        maxWidth="lg"
      >
        {selectedProduct && (
          <div className="space-y-4">
            <img
              src={PRODUCT_VISUALS[selectedProduct.id]?.image || DEFAULT_PRODUCT_IMAGE}
              alt={selectedProduct.name}
              className="w-full h-56 object-cover rounded-xl bg-slate-100"
            />
            <div>
              <span className="text-xs font-medium text-slate-500">
                {selectedProduct.category}
              </span>
              <h3 className="text-lg font-semibold text-slate-900 mt-0.5">
                {selectedProduct.name}
              </h3>
              <p className="text-sm text-slate-600 mt-2">
                {PRODUCT_VISUALS[selectedProduct.id]?.consumerCopy || selectedProduct.description}
              </p>
            </div>
            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xl font-bold font-mono text-slate-900 tabular-nums">
                {CurrencyFormatter.formatVND(selectedProduct.price)}
              </span>
              <Button
                onClick={() => {
                  const p = selectedProduct;
                  setSelectedProduct(null);
                  addToCart(p);
                }}
              >
                Add to cart
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* My Orders Modal */}
      <Modal
        isOpen={isOrdersOpen}
        onClose={() => setIsOrdersOpen(false)}
        maxWidth="xl"
        title="My Orders"
        description="Track your purchases and retry or complete unpaid orders."
      >
        {orders.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            You have not placed any orders yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 max-h-[60vh] overflow-y-auto">
            {orders.map((order) => {
              const canPay =
                order.status === 'AwaitingPayment' || order.status === 'PaymentFailed';
              const canRequestRefund =
                order.status === 'Paid' &&
                order.settlementStatus !== 'Settled' &&
                (!order.refundStatus ||
                  order.refundStatus === 'None' ||
                  order.refundStatus === 'Rejected');
              return (
                <div
                  key={order.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-sm font-semibold text-slate-900">
                        {order.orderCode}
                      </span>
                      {getOrderBadge(order.status)}
                      {order.fulfillmentStatus && (
                        <Badge variant="neutral">{order.fulfillmentStatus}</Badge>
                      )}
                      {order.refundStatus && order.refundStatus !== 'None' && (
                        <Badge
                          variant={
                            order.refundStatus === 'Approved'
                              ? 'success'
                              : order.refundStatus === 'Rejected'
                                ? 'danger'
                                : 'warning'
                          }
                        >
                          {lang === 'vi' ? `Hoàn tiền: ${order.refundStatus}` : `Refund: ${order.refundStatus}`}
                        </Badge>
                      )}
                      {order.paymentMethod && (
                        <span className="text-xs text-slate-500">via {order.paymentMethod}</span>
                      )}
                    </div>
                    <p className="text-[13px] text-slate-600">
                      {order.items.map((i) => `${i.productName} ×${i.quantity}`).join(', ')}
                    </p>
                    {order.failureReason && (
                      <p className="text-xs text-red-700">Reason: {order.failureReason}</p>
                    )}
                    <p className="text-xs text-slate-400">
                      {DateFormatter.format(order.createdAtUtc)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0 flex-wrap justify-end">
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {CurrencyFormatter.formatVND(order.totalAmount)}
                    </span>
                    {canRequestRefund && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handleRequestRefund(order.id)}
                      >
                        {lang === 'vi' ? 'Yêu cầu hoàn tiền' : 'Request refund'}
                      </Button>
                    )}
                    {canPay && (
                      <>
                        <Button
                          size="sm"
                          onClick={() => {
                            setIsOrdersOpen(false);
                            onPayOrder(order);
                          }}
                          icon={
                            order.status === 'PaymentFailed' ? (
                              <RotateCcw className="h-3.5 w-3.5" />
                            ) : (
                              <CreditCard className="h-3.5 w-3.5" />
                            )
                          }
                        >
                          {order.status === 'PaymentFailed' ? 'Retry' : 'Pay now'}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleCancelOrder(order.id)}
                        >
                          Cancel
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Modal>
    </div>
  );
};
