import React, { useState } from 'react';
import { Package, CheckCircle2, XCircle, Clock } from 'lucide-react';
import type { PaymentOrder } from '../domain/PaymentOrder';
import { CurrencyFormatter, DateFormatter } from '../../../core/utils/formatters';
import { Card } from '../../../shared/Card';
import { Badge } from '../../../shared/Badge';

interface OrdersHistoryProps {
  orders: PaymentOrder[];
  loading: boolean;
}

const ORDER_STATUS_FILTERS = ['All', 'Pending', 'Completed', 'Failed', 'Cancelled'] as const;

export const OrdersHistory: React.FC<OrdersHistoryProps> = ({ orders, loading }) => {
  const [filter, setFilter] = useState<(typeof ORDER_STATUS_FILTERS)[number]>('All');

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Completed':
        return (
          <Badge variant="success" icon={<CheckCircle2 className="h-3 w-3" />}>
            Completed
          </Badge>
        );
      case 'Failed':
        return (
          <Badge variant="danger" icon={<XCircle className="h-3 w-3" />}>
            Failed
          </Badge>
        );
      case 'Pending':
        return (
          <Badge variant="warning" icon={<Clock className="h-3 w-3" />}>
            Pending
          </Badge>
        );
      default:
        return <Badge variant="neutral">{status}</Badge>;
    }
  };

  const filteredOrders = orders.filter((o) => (filter === 'All' ? true : o.status === filter));

  return (
    <Card className="p-0 overflow-hidden">
      <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Payment Orders</h3>
          <p className="text-[13px] text-slate-500">
            VietQR top-up orders and checkout orders tracked by Payment API.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {ORDER_STATUS_FILTERS.map((status) => (
            <button
              type="button"
              key={status}
              onClick={() => setFilter(status)}
              className={`px-3 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                filter === status
                  ? 'bg-blue-700 text-white border-blue-700'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {loading && orders.length === 0 ? (
        <div className="p-6 space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-12 rounded-lg bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="py-14 px-4 text-center">
          <Package className="h-8 w-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-medium text-slate-700">No payment orders found</p>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Orders created via VietQR top-up or Checkout Simulator appear here.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {filteredOrders.map((order) => (
            <div
              key={order.id}
              className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 transition"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-mono text-[13px] font-semibold text-slate-900">
                    {order.orderCode}
                  </span>
                  {getStatusBadge(order.status)}
                  <span className="text-xs text-slate-500">
                    {order.orderType} • {order.paymentMethod}
                  </span>
                </div>
                <p className="text-[13px] text-slate-600 truncate">
                  {order.description || 'Payment order'}
                </p>
                {order.failureReason && (
                  <p className="text-xs text-red-700">Reason: {order.failureReason}</p>
                )}
              </div>

              <div className="sm:text-right shrink-0">
                <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                  {CurrencyFormatter.formatVND(order.amount)}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {DateFormatter.format(order.createdAtUtc)}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
};
