import React from 'react';
import { ShieldCheck, Mail, User as UserIcon, KeyRound, LogOut, CheckCircle2 } from 'lucide-react';
import type { User } from '../domain/User';
import { Card } from '../../../shared/Card';
import { Badge } from '../../../shared/Badge';
import { Button } from '../../../shared/Button';

interface AccountViewProps {
  user: User | null;
  onLogout: () => void;
  onOpenAuth: () => void;
}

export const AccountView: React.FC<AccountViewProps> = ({ user, onLogout, onOpenAuth }) => {
  if (!user) {
    return (
      <Card className="text-center py-12 space-y-4">
        <UserIcon className="h-10 w-10 text-slate-300 mx-auto" />
        <div>
          <h3 className="text-base font-semibold text-slate-900">Not signed in</h3>
          <p className="text-sm text-slate-500 mt-1">
            Sign in to view your account profile and security status.
          </p>
        </div>
        <Button onClick={onOpenAuth}>Sign in</Button>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center font-semibold text-lg">
              {user.fullName?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{user.fullName}</h2>
              <p className="text-sm text-slate-500">{user.email}</p>
            </div>
          </div>

          <Badge
            variant={(user.status || 'Active') === 'Active' ? 'success' : 'warning'}
            icon={<CheckCircle2 className="h-3.5 w-3.5" />}
          >
            Account {user.status || 'Active'}
          </Badge>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-5 text-sm">
          <div>
            <dt className="text-[13px] font-medium text-slate-500 flex items-center gap-1.5">
              <UserIcon className="h-3.5 w-3.5" />
              <span>User ID</span>
            </dt>
            <dd className="mt-1 font-mono text-[13px] text-slate-900 break-all">{user.id}</dd>
          </div>

          <div>
            <dt className="text-[13px] font-medium text-slate-500 flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5" />
              <span>Email</span>
            </dt>
            <dd className="mt-1 text-slate-900">{user.email}</dd>
          </div>

          <div>
            <dt className="text-[13px] font-medium text-slate-500 flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Role</span>
            </dt>
            <dd className="mt-1 text-slate-900">{user.role || 'User'}</dd>
          </div>

          <div>
            <dt className="text-[13px] font-medium text-slate-500 flex items-center gap-1.5">
              <KeyRound className="h-3.5 w-3.5" />
              <span>Session Authentication</span>
            </dt>
            <dd className="mt-1 text-slate-900">JWT Bearer + Automatic Refresh Token Rotation</dd>
          </div>
        </dl>
      </Card>

      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Sign out of this session</h3>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Clears your access and refresh tokens from this browser.
          </p>
        </div>
        <Button
          variant="danger"
          onClick={onLogout}
          icon={<LogOut className="h-4 w-4" />}
        >
          Sign out
        </Button>
      </Card>
    </div>
  );
};
