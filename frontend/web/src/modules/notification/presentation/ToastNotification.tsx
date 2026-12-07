import React from 'react';
import { X, ArrowDownLeft, ArrowUpRight, CheckCircle2, XCircle } from 'lucide-react';
import type { NotificationItem } from '../domain/NotificationItem';
import { CurrencyFormatter } from '../../../core/utils/formatters';

interface ToastNotificationProps {
  notification: NotificationItem | null;
  onDismiss: () => void;
}

export const ToastNotification: React.FC<ToastNotificationProps> = ({
  notification,
  onDismiss,
}) => {
  if (!notification) return null;

  const isSuccess =
    notification.type === 'WalletCredited' || notification.type === 'OrderCompleted';
  const isDanger = notification.type === 'OrderFailed' || notification.type === 'WalletDebited';

  const getIcon = () => {
    switch (notification.type) {
      case 'WalletCredited':
        return <ArrowDownLeft className="h-4 w-4 text-emerald-700" />;
      case 'WalletDebited':
        return <ArrowUpRight className="h-4 w-4 text-red-700" />;
      case 'OrderCompleted':
        return <CheckCircle2 className="h-4 w-4 text-blue-700" />;
      case 'OrderFailed':
        return <XCircle className="h-4 w-4 text-red-700" />;
    }
  };

  return (
    <div className="fixed top-20 right-4 sm:right-6 z-50 max-w-sm w-full">
      <div
        className={`p-4 rounded-xl bg-white border border-slate-200 shadow-lg flex items-start gap-3 border-l-4 ${
          isSuccess
            ? 'border-l-emerald-600'
            : isDanger
            ? 'border-l-red-600'
            : 'border-l-blue-700'
        }`}
      >
        <div className="p-2 rounded-lg bg-slate-100 shrink-0">{getIcon()}</div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-[13px] font-semibold text-slate-900 truncate">
              {notification.title}
            </h4>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-slate-700 p-0.5 transition cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-[13px] text-slate-600 mt-0.5 leading-snug">
            {notification.message}
          </p>
          {notification.amount !== undefined && notification.amount !== null && (
            <div className="mt-1.5 flex items-center gap-2 text-xs font-mono tabular-nums">
              <span
                className={`font-semibold ${
                  notification.type === 'WalletCredited' ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {notification.type === 'WalletCredited' ? '+' : '-'}
                {CurrencyFormatter.formatVND(notification.amount)}
              </span>
              {notification.balanceAfter !== undefined && notification.balanceAfter !== null && (
                <span className="text-slate-500">
                  • Bal: {CurrencyFormatter.formatVND(notification.balanceAfter)}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
