import React from 'react';
import { Wifi, WifiOff, User as UserIcon, Menu } from 'lucide-react';
import type { User } from '../modules/auth/domain/User';
import type { NotificationItem } from '../modules/notification/domain/NotificationItem';
import { NotificationBell } from '../modules/notification/presentation/NotificationBell';
import { Button } from './Button';

interface NavbarProps {
  title: string;
  user: User | null;
  gatewayConnected: boolean;
  unreadCount?: number;
  notifications?: NotificationItem[];
  onMarkAsRead?: (id: string) => void;
  onMarkAllAsRead?: () => void;
  onClearNotifications?: () => void;
  onOpenAccount?: () => void;
  onOpenAuth: () => void;
  onOpenMobileNav?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  title,
  user,
  gatewayConnected,
  unreadCount = 0,
  notifications = [],
  onMarkAsRead = () => {},
  onMarkAllAsRead = () => {},
  onClearNotifications = () => {},
  onOpenAccount,
  onOpenAuth,
  onOpenMobileNav,
}) => {
  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between">
      <div className="flex items-center gap-3">
        {onOpenMobileNav && (
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open navigation"
            className="lg:hidden h-10 w-10 rounded-[10px] border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>
        )}
        <h1 className="text-base sm:text-lg font-semibold text-slate-900">{title}</h1>
      </div>

      <div className="flex items-center gap-3">
        <div
          className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
            gatewayConnected
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-red-50 text-red-700 border-red-200'
          }`}
        >
          {gatewayConnected ? (
            <Wifi className="h-3.5 w-3.5 text-emerald-700" />
          ) : (
            <WifiOff className="h-3.5 w-3.5 text-red-700" />
          )}
          <span>{gatewayConnected ? 'Gateway online' : 'Gateway offline'}</span>
        </div>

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
              className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-[10px] border border-slate-200 bg-white hover:bg-slate-50 transition cursor-pointer"
            >
              <div className="h-7 w-7 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center text-xs font-semibold">
                {user.fullName?.charAt(0).toUpperCase() || <UserIcon className="h-3.5 w-3.5" />}
              </div>
              <span className="hidden md:inline text-[13px] font-medium text-slate-800 max-w-[140px] truncate">
                {user.fullName}
              </span>
            </button>
          </>
        ) : (
          <Button size="sm" onClick={onOpenAuth}>
            Sign in
          </Button>
        )}
      </div>
    </header>
  );
};
