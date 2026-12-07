import React, { useState, useRef, useEffect } from 'react';
import {
  Bell,
  CheckCheck,
  Trash2,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import type { NotificationItem } from '../domain/NotificationItem';
import { CurrencyFormatter, DateFormatter } from '../../../core/utils/formatters';

interface NotificationBellProps {
  notifications: NotificationItem[];
  unreadCount: number;
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onClear: () => void;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({
  notifications,
  unreadCount,
  onMarkAsRead,
  onMarkAllAsRead,
  onClear,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const getIcon = (type: NotificationItem['type']) => {
    switch (type) {
      case 'WalletCredited':
        return (
          <div className="p-2 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
            <ArrowDownLeft className="h-4 w-4" />
          </div>
        );
      case 'WalletDebited':
        return (
          <div className="p-2 rounded-lg bg-red-50 text-red-700 border border-red-200">
            <ArrowUpRight className="h-4 w-4" />
          </div>
        );
      case 'OrderCompleted':
        return (
          <div className="p-2 rounded-lg bg-blue-50 text-blue-700 border border-blue-200">
            <CheckCircle2 className="h-4 w-4" />
          </div>
        );
      case 'OrderFailed':
        return (
          <div className="p-2 rounded-lg bg-red-50 text-red-700 border border-red-200">
            <XCircle className="h-4 w-4" />
          </div>
        );
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Notifications"
        className="relative h-10 w-10 rounded-[10px] bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center transition cursor-pointer"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 h-5 min-w-[20px] px-1 rounded-full bg-blue-700 text-white text-[11px] font-semibold flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-white border border-slate-200 shadow-lg z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <div>
              <h4 className="text-sm font-semibold text-slate-900">Notifications</h4>
              <p className="text-xs text-slate-500">
                Real-time balance &amp; order alerts (saved locally)
              </p>
            </div>
            {notifications.length > 0 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onMarkAllAsRead}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-white transition cursor-pointer"
                  title="Mark all as read"
                >
                  <CheckCheck className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onClear}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-red-700 hover:bg-white transition cursor-pointer"
                  title="Clear notifications"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {notifications.length === 0 ? (
              <div className="py-12 px-4 text-center">
                <Bell className="h-7 w-7 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-700">No notifications yet</p>
                <p className="text-[13px] text-slate-500 mt-0.5">
                  Balance changes and payment updates will appear here.
                </p>
              </div>
            ) : (
              notifications.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => onMarkAsRead(item.id)}
                  className={`w-full text-left p-3.5 hover:bg-slate-50 transition flex items-start gap-3 cursor-pointer ${
                    !item.isRead ? 'bg-blue-50/40' : ''
                  }`}
                >
                  <div className="shrink-0 mt-0.5">{getIcon(item.type)}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[13px] font-semibold text-slate-900 truncate">
                        {item.title}
                      </p>
                      <span className="text-xs text-slate-400 shrink-0">
                        {DateFormatter.formatRelative(item.timestamp)}
                      </span>
                    </div>
                    <p className="text-[13px] text-slate-600 mt-0.5 leading-snug">
                      {item.message}
                    </p>
                    {item.amount !== undefined && item.amount !== null && (
                      <div className="mt-1.5 flex items-center gap-2 text-xs font-mono tabular-nums">
                        <span
                          className={`font-semibold ${
                            item.type === 'WalletCredited' ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {item.type === 'WalletCredited' ? '+' : '-'}
                          {CurrencyFormatter.formatVND(item.amount)}
                        </span>
                        {item.balanceAfter !== undefined && item.balanceAfter !== null && (
                          <span className="text-slate-500">
                            • Bal: {CurrencyFormatter.formatVND(item.balanceAfter)}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  {!item.isRead && (
                    <span className="h-2 w-2 rounded-full bg-blue-700 shrink-0 mt-1.5" />
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
