import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Plus,
  Package,
  AlertCircle,
  CheckCircle2,
  Truck,
  Store,
  Wallet,
  Clock,
  Pencil,
  RotateCcw,
  RefreshCw,
} from 'lucide-react';
import { Button } from '../../../shared/Button';
import { Badge } from '../../../shared/Badge';
import { Modal } from '../../../shared/Modal';
import { CurrencyFormatter, DateFormatter } from '../../../core/utils/formatters';
import { useI18n } from '../../../core/i18n/I18nContext';
import { defaultHttpClient } from '../../../core/http/HttpClient';
import { HttpOrderRepository } from '../infrastructure/HttpOrderRepository';
import type { CatalogProduct, CommerceOrder } from '../domain/CommerceOrder';

interface SellerStudioViewProps {
  onCatalogChanged?: () => void;
}

export const SellerStudioView: React.FC<SellerStudioViewProps> = ({ onCatalogChanged }) => {
  const { lang } = useI18n();
  const [subTab, setSubTab] = useState<'products' | 'orders'>('orders');
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [orders, setOrders] = useState<CommerceOrder[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [isProductModalOpen, setIsProductModalOpen] = useState<boolean>(false);
  const [editingProduct, setEditingProduct] = useState<CatalogProduct | null>(null);
  const [name, setName] = useState<string>('');
  const [category, setCategory] = useState<string>('Electronics');
  const [description, setDescription] = useState<string>('');
  const [price, setPrice] = useState<number>(500000);
  const [stock, setStock] = useState<number>(20);
  const [imageUrl, setImageUrl] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  const orderRepo = useMemo(() => new HttpOrderRepository(defaultHttpClient), []);

  const loadSellerData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [prods, ords] = await Promise.all([
        orderRepo.getSellerProducts(),
        orderRepo.getSellerOrders(),
      ]);
      setProducts(prods);
      setOrders(ords);
    } catch (err: any) {
      setError(err.message || (lang === 'vi' ? 'Không thể tải dữ liệu Seller Studio.' : 'Unable to load Seller Studio data.'));
    } finally {
      setLoading(false);
    }
  }, [orderRepo, lang]);

  useEffect(() => {
    loadSellerData();
  }, [loadSellerData]);

  const kpis = useMemo(() => {
    const settledRevenue = orders
      .filter((o) => o.settlementStatus === 'Settled')
      .reduce((sum, o) => sum + Math.round(o.totalAmount * 0.95), 0);
    const pendingEscrow = orders
      .filter((o) => o.settlementStatus === 'PendingSettlement')
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const ordersToFulfill = orders.filter(
      (o) => o.status === 'Paid' && o.fulfillmentStatus !== 'Delivered'
    ).length;
    const lowStockCount = products.filter((p) => (p.stock ?? 0) < 10).length;
    const refundRequestsCount = orders.filter((o) => o.refundStatus === 'Requested').length;

    return {
      settledRevenue,
      pendingEscrow,
      ordersToFulfill,
      lowStockCount,
      refundRequestsCount,
    };
  }, [orders, products]);

  const openCreateModal = () => {
    setEditingProduct(null);
    setName('');
    setCategory('Electronics');
    setDescription('');
    setPrice(500000);
    setStock(20);
    setImageUrl('');
    setIsProductModalOpen(true);
  };

  const openEditModal = (product: CatalogProduct) => {
    setEditingProduct(product);
    setName(product.name);
    setCategory(product.category);
    setDescription(product.description);
    setPrice(product.price);
    setStock(product.stock ?? 0);
    setImageUrl(product.imageUrl || '');
    setIsProductModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (editingProduct) {
        await orderRepo.updateSellerProduct(editingProduct.id, {
          name,
          category,
          description,
          price,
          stock,
          imageUrl: imageUrl.trim() || undefined,
        });
      } else {
        await orderRepo.createSellerProduct({
          name,
          category,
          description,
          price,
          stock,
          imageUrl: imageUrl.trim() || undefined,
        });
      }
      setIsProductModalOpen(false);
      await loadSellerData();
      onCatalogChanged?.();
    } catch (err: any) {
      setError(err.message || (lang === 'vi' ? 'Không thể lưu sản phẩm.' : 'Failed to save product.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (product: CatalogProduct) => {
    try {
      await orderRepo.updateSellerProduct(product.id, { isActive: !product.isActive });
      await loadSellerData();
      onCatalogChanged?.();
    } catch (err: any) {
      setError(err.message || (lang === 'vi' ? 'Không thể cập nhật trạng thái sản phẩm.' : 'Failed to update product.'));
    }
  };

  const handleUpdateFulfillment = async (orderId: string, status: string) => {
    try {
      await orderRepo.updateOrderFulfillment(orderId, status);
      await loadSellerData();
      onCatalogChanged?.();
    } catch (err: any) {
      setError(err.message || (lang === 'vi' ? 'Không thể cập nhật giao hàng.' : 'Failed to update fulfillment.'));
    }
  };

  const handleResolveRefund = async (orderId: string, approve: boolean) => {
    try {
      await orderRepo.resolveRefund(orderId, approve);
      await loadSellerData();
      onCatalogChanged?.();
    } catch (err: any) {
      setError(err.message || (lang === 'vi' ? 'Không thể xử lý yêu cầu hoàn tiền.' : 'Failed to resolve refund request.'));
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px] flex items-start gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{lang === 'vi' ? 'Doanh thu đã giải ngân (95%)' : 'Settled Revenue (95%)'}</span>
            <Wallet className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-slate-900 tabular-nums">
            {CurrencyFormatter.formatVND(kpis.settledRevenue)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {lang === 'vi' ? 'Đã trừ 5% phí sàn khi giao hàng' : 'Net after 5% platform fee on Delivered'}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{lang === 'vi' ? 'Tiền chờ đối soát (Escrow)' : 'Pending Escrow'}</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-slate-900 tabular-nums">
            {CurrencyFormatter.formatVND(kpis.pendingEscrow)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {lang === 'vi' ? 'Giải ngân tự động khi đơn Delivered' : 'Auto-released when order is Delivered'}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{lang === 'vi' ? 'Đơn chờ giao' : 'Orders to Fulfill'}</span>
            <Truck className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-slate-900 tabular-nums">
            {kpis.ordersToFulfill}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {kpis.refundRequestsCount > 0
              ? lang === 'vi'
                ? `${kpis.refundRequestsCount} yêu cầu hoàn tiền`
                : `${kpis.refundRequestsCount} refund request(s)`
              : lang === 'vi'
                ? 'Đã thanh toán, cần xác nhận giao'
                : 'Paid orders awaiting delivery'}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{lang === 'vi' ? 'Sản phẩm & Tồn kho' : 'Products & Stock'}</span>
            <Store className="h-4 w-4 text-slate-600" />
          </div>
          <p className="mt-2 font-mono text-xl font-bold text-slate-900 tabular-nums">
            {products.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {kpis.lowStockCount > 0
              ? lang === 'vi'
                ? `${kpis.lowStockCount} sản phẩm sắp hết (<10)`
                : `${kpis.lowStockCount} low stock (<10)`
              : lang === 'vi'
                ? 'Tất cả sản phẩm đủ tồn kho'
                : 'All inventory healthy'}
          </p>
        </div>
      </div>

      {/* Tabs + Actions */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
          <button
            type="button"
            onClick={() => setSubTab('orders')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
              subTab === 'orders' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            {lang === 'vi' ? `Đơn hàng (${orders.length})` : `Incoming Orders (${orders.length})`}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('products')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
              subTab === 'products' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            {lang === 'vi' ? `Sản phẩm (${products.length})` : `Products (${products.length})`}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={loadSellerData}
            loading={loading}
            icon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            {lang === 'vi' ? 'Làm mới' : 'Refresh'}
          </Button>
          <Button size="sm" onClick={openCreateModal} icon={<Plus className="h-4 w-4" />}>
            {lang === 'vi' ? 'Thêm sản phẩm' : 'New product'}
          </Button>
        </div>
      </div>

      {subTab === 'products' ? (
        <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden bg-white">
          {loading && products.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">
              {lang === 'vi' ? 'Đang tải danh sách sản phẩm...' : 'Loading seller catalog...'}
            </div>
          ) : products.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Store className="h-8 w-8 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-700">
                {lang === 'vi' ? 'Gian hàng chưa có sản phẩm nào' : 'No products in your store yet'}
              </p>
              <p className="text-xs text-slate-500">
                {lang === 'vi'
                  ? 'Bấm "Thêm sản phẩm" để đăng bán mặt hàng đầu tiên.'
                  : 'Click "New product" to publish your first item.'}
              </p>
            </div>
          ) : (
            products.map((p) => (
              <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-slate-900">{p.name}</span>
                    <Badge variant={p.isActive ? 'success' : 'neutral'}>
                      {p.isActive ? (lang === 'vi' ? 'Đang bán' : 'Active') : (lang === 'vi' ? 'Đã ẩn' : 'Hidden')}
                    </Badge>
                    {(p.stock ?? 0) < 10 && (
                      <Badge variant="warning">
                        {lang === 'vi' ? 'Sắp hết' : 'Low stock'}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {p.category} • {lang === 'vi' ? 'Tồn kho' : 'Stock'}:{' '}
                    <strong className="text-slate-800 font-mono">{p.stock ?? 0}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums mr-1">
                    {CurrencyFormatter.formatVND(p.price)}
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => openEditModal(p)}
                    icon={<Pencil className="h-3.5 w-3.5" />}
                  >
                    {lang === 'vi' ? 'Sửa giá / kho' : 'Edit'}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => handleToggleActive(p)}>
                    {p.isActive ? (lang === 'vi' ? 'Ẩn' : 'Hide') : (lang === 'vi' ? 'Hiện' : 'Publish')}
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden bg-white">
          {orders.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Package className="h-8 w-8 text-slate-300 mx-auto" />
              <p className="text-sm font-medium text-slate-700">
                {lang === 'vi' ? 'Chưa có đơn hàng nào' : 'No orders to fulfill'}
              </p>
            </div>
          ) : (
            orders.map((o) => (
              <div key={o.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-sm font-semibold text-slate-900">{o.orderCode}</span>
                    <Badge variant={o.status === 'Paid' ? 'success' : o.status === 'Cancelled' ? 'neutral' : 'warning'}>
                      {o.status}
                    </Badge>
                    <Badge variant="info" icon={<Truck className="h-3 w-3" />}>
                      {o.fulfillmentStatus || 'Unfulfilled'}
                    </Badge>
                    {o.settlementStatus && (
                      <Badge
                        variant={
                          o.settlementStatus === 'Settled'
                            ? 'success'
                            : o.settlementStatus === 'Refunded'
                              ? 'neutral'
                              : 'warning'
                        }
                      >
                        {o.settlementStatus}
                      </Badge>
                    )}
                    {o.refundStatus && o.refundStatus !== 'None' && (
                      <Badge
                        variant={
                          o.refundStatus === 'Requested'
                            ? 'danger'
                            : o.refundStatus === 'Approved'
                              ? 'success'
                              : 'neutral'
                        }
                        icon={<RotateCcw className="h-3 w-3" />}
                      >
                        {lang === 'vi' ? `Hoàn tiền: ${o.refundStatus}` : `Refund: ${o.refundStatus}`}
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-slate-600">
                    {o.items.map((i) => `${i.productName} ×${i.quantity}`).join(', ')}
                  </p>
                  {o.refundReason && (
                    <p className="text-xs text-amber-700">
                      {lang === 'vi' ? `Lý do hoàn: ${o.refundReason}` : `Refund reason: ${o.refundReason}`}
                    </p>
                  )}
                  <p className="text-xs text-slate-400">{DateFormatter.format(o.createdAtUtc)}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  {o.refundStatus === 'Requested' && (
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        onClick={() => handleResolveRefund(o.id, true)}
                      >
                        {lang === 'vi' ? 'Duyệt hoàn tiền' : 'Approve Refund'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleResolveRefund(o.id, false)}
                      >
                        {lang === 'vi' ? 'Từ chối' : 'Reject'}
                      </Button>
                    </div>
                  )}

                  {o.status === 'Paid' && o.refundStatus !== 'Requested' && (
                    <select
                      value={o.fulfillmentStatus || 'Unfulfilled'}
                      onChange={(e) => handleUpdateFulfillment(o.id, e.target.value)}
                      className="h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-medium bg-white text-slate-800"
                    >
                      <option value="Unfulfilled">Unfulfilled</option>
                      <option value="Preparing">Preparing</option>
                      <option value="Shipping">Shipping</option>
                      <option value="Delivered">Delivered</option>
                    </select>
                  )}

                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums ml-1">
                    {CurrencyFormatter.formatVND(o.totalAmount)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Create / Edit Product Modal */}
      <Modal
        isOpen={isProductModalOpen}
        onClose={() => setIsProductModalOpen(false)}
        maxWidth="md"
        title={
          editingProduct
            ? lang === 'vi'
              ? 'Cập nhật sản phẩm & tồn kho'
              : 'Edit product & inventory'
            : lang === 'vi'
              ? 'Đăng bán sản phẩm mới'
              : 'Publish new product'
        }
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {lang === 'vi' ? 'Tên sản phẩm' : 'Product name'}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Mechanical Keyboard..."
              className="w-full h-10 px-3 rounded-[10px] border border-slate-300 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'vi' ? 'Danh mục' : 'Category'}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-10 px-3 rounded-[10px] border border-slate-300 text-sm bg-white"
              >
                <option value="Electronics">Electronics</option>
                <option value="Audio">Audio</option>
                <option value="SaaS">SaaS</option>
                <option value="Voucher">Voucher</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {lang === 'vi' ? 'Tồn kho' : 'Stock'}
              </label>
              <input
                type="number"
                min={0}
                required
                value={stock}
                onChange={(e) => setStock(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-[10px] border border-slate-300 text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {lang === 'vi' ? 'Giá bán (VND)' : 'Price (VND)'}
            </label>
            <input
              type="number"
              min={1000}
              step={1000}
              required
              value={price}
              onChange={(e) => setPrice(Number(e.target.value))}
              className="w-full h-10 px-3 rounded-[10px] border border-slate-300 text-sm font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {lang === 'vi' ? 'Mô tả ngắn' : 'Description'}
            </label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short consumer description..."
              className="w-full h-10 px-3 rounded-[10px] border border-slate-300 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {lang === 'vi' ? 'Link ảnh (tùy chọn)' : 'Image URL (optional)'}
            </label>
            <input
              type="url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://images.unsplash.com/..."
              className="w-full h-10 px-3 rounded-[10px] border border-slate-300 text-sm"
            />
          </div>

          <Button type="submit" className="w-full" loading={submitting} icon={<CheckCircle2 className="h-4 w-4" />}>
            {editingProduct
              ? lang === 'vi'
                ? 'Lưu thay đổi'
                : 'Save changes'
              : lang === 'vi'
                ? 'Đăng lên Nexpay Shop'
                : 'Publish to Nexpay Shop'}
          </Button>
        </form>
      </Modal>
    </div>
  );
};
