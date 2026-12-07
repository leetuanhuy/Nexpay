import React from 'react';
import { CheckCircle2, RefreshCw, XCircle, Clock } from 'lucide-react';
import type { PaymentOrder } from '../domain/PaymentOrder';
import { Badge } from '../../../shared/Badge';
import { CurrencyFormatter } from '../../../core/utils/formatters';

interface SagaPipelineTrackerProps {
  order: PaymentOrder;
  sagaStep: number;
  error?: string | null;
}

export const SagaPipelineTracker: React.FC<SagaPipelineTrackerProps> = ({
  order,
  sagaStep,
  error,
}) => {
  const isFailed = order.status === 'Failed' || sagaStep === 4;
  const isCompleted = order.status === 'Completed' || sagaStep === 3;

  const getBadge = () => {
    if (isCompleted) {
      return (
        <Badge variant="success" icon={<CheckCircle2 className="h-3.5 w-3.5" />}>
          Completed
        </Badge>
      );
    }
    if (isFailed) {
      return (
        <Badge variant="danger" icon={<XCircle className="h-3.5 w-3.5" />}>
          Failed
        </Badge>
      );
    }
    return (
      <Badge variant="warning" icon={<Clock className="h-3.5 w-3.5" />}>
        Pending
      </Badge>
    );
  };

  return (
    <div className="rounded-xl p-6 bg-white border border-slate-200 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-sm font-semibold text-slate-900 font-mono">
              Order #{order.orderCode}
            </span>
            {getBadge()}
          </div>
          <p className="text-[13px] text-slate-600 mt-1">
            {order.description} •{' '}
            <strong className="text-slate-900 font-mono tabular-nums">
              {CurrencyFormatter.formatVND(order.amount)}
            </strong>
          </p>
        </div>

        <span className="text-xs font-mono text-slate-500 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 self-start">
          Payment API → RabbitMQ → Wallet API
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[13px]">
        <div
          className={`p-4 rounded-xl border ${
            sagaStep >= 1
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
              : 'bg-slate-50 border-slate-200 text-slate-500'
          }`}
        >
          <div className="flex items-center gap-2 font-semibold mb-1">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            <span>1. Order Created</span>
          </div>
          <p className="text-xs text-slate-600">
            Recorded in Payment DB as Pending and published to RabbitMQ.
          </p>
        </div>

        <div
          className={`p-4 rounded-xl border ${
            sagaStep >= 2
              ? isFailed
                ? 'bg-red-50/70 border-red-200 text-red-950'
                : 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
              : 'bg-slate-50 border-slate-200 text-slate-500'
          }`}
        >
          <div className="flex items-center gap-2 font-semibold mb-1">
            {isFailed ? (
              <XCircle className="h-4 w-4 text-red-700" />
            ) : isCompleted ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            ) : (
              <RefreshCw className="h-4 w-4 text-amber-700 animate-spin" />
            )}
            <span>2. Wallet Debit</span>
          </div>
          <p className="text-xs text-slate-600">
            Wallet Service executes atomic debit with row-level lock.
          </p>
        </div>

        <div
          className={`p-4 rounded-xl border ${
            isCompleted
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
              : isFailed
              ? 'bg-red-50/70 border-red-200 text-red-950'
              : 'bg-slate-50 border-slate-200 text-slate-500'
          }`}
        >
          <div className="flex items-center gap-2 font-semibold mb-1">
            {isCompleted ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            ) : isFailed ? (
              <XCircle className="h-4 w-4 text-red-700" />
            ) : (
              <Clock className="h-4 w-4 text-slate-400" />
            )}
            <span>3. Settlement</span>
          </div>
          <p className="text-xs text-slate-600">
            {isCompleted
              ? 'Order marked Completed and real-time alert dispatched.'
              : isFailed
              ? error || order.failureReason || 'Order marked Failed (compensated).'
              : 'Awaiting settlement confirmation from Wallet Service.'}
          </p>
        </div>
      </div>
    </div>
  );
};
