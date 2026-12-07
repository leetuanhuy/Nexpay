import React, { useState, useEffect, useCallback } from 'react';
import { Users, Wallet as WalletIcon, AlertCircle, ShieldAlert, CheckCircle2, Landmark } from 'lucide-react';
import { defaultHttpClient } from '../../../core/http/HttpClient';
import { CurrencyFormatter, DateFormatter } from '../../../core/utils/formatters';
import { Badge } from '../../../shared/Badge';
import { Button } from '../../../shared/Button';

interface AdminUserItem {
  id: string;
  email: string;
  fullName: string;
  role: string;
  status: string;
  createdAtUtc: string;
}

interface AdminWalletItem {
  id: string;
  userId: string;
  balance: number;
  currency: string;
  status: string;
  createdAtUtc: string;
}

interface AdminWithdrawalItem {
  id: string;
  userId: string;
  amount: number;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  status: string;
  adminNote?: string;
  createdAtUtc: string;
}

interface AdminConsoleViewProps {
  onWalletUpdated?: () => void;
}

export const AdminConsoleView: React.FC<AdminConsoleViewProps> = ({ onWalletUpdated }) => {
  const [subTab, setSubTab] = useState<'users' | 'wallets' | 'withdrawals'>('users');
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [wallets, setWallets] = useState<AdminWalletItem[]>([]);
  const [withdrawals, setWithdrawals] = useState<AdminWithdrawalItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadAdminData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [u, w, wd] = await Promise.all([
        defaultHttpClient.get<AdminUserItem[]>('/api/auth/admin/users'),
        defaultHttpClient.get<AdminWalletItem[]>('/api/wallets/admin/all'),
        defaultHttpClient.get<AdminWithdrawalItem[]>('/api/wallets/admin/withdrawals'),
      ]);
      setUsers(u);
      setWallets(w);
      setWithdrawals(wd);
    } catch (err: any) {
      setError(err.message || 'Unable to load Admin Console data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleUpdateUser = async (userId: string, payload: { role?: string; status?: string }) => {
    setError(null);
    try {
      await defaultHttpClient.put(`/api/auth/admin/users/${userId}`, payload);
      await loadAdminData();
    } catch (err: any) {
      setError(err.message || 'Failed to update user.');
    }
  };

  const handleUpdateWalletStatus = async (walletId: string, status: string) => {
    setError(null);
    try {
      await defaultHttpClient.put(`/api/wallets/admin/${walletId}/status`, { status });
      await loadAdminData();
      onWalletUpdated?.();
    } catch (err: any) {
      setError(err.message || 'Failed to update wallet status.');
    }
  };

  const handleResolveWithdrawal = async (id: string, approve: boolean) => {
    setError(null);
    try {
      await defaultHttpClient.put(`/api/wallets/admin/withdrawals/${id}`, {
        approve,
        note: approve ? 'Payout disbursed' : 'Rejected by operations admin',
      });
      await loadAdminData();
      onWalletUpdated?.();
    } catch (err: any) {
      setError(err.message || 'Failed to process withdrawal.');
    }
  };

  const pendingWdCount = withdrawals.filter((w) => w.status === 'Pending').length;

  return (
    <div className="space-y-5">
      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px] flex items-start gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 flex-wrap">
          <button
            type="button"
            onClick={() => setSubTab('users')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === 'users' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Users ({users.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('wallets')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === 'wallets' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <WalletIcon className="h-3.5 w-3.5" />
            <span>Wallets ({wallets.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('withdrawals')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === 'withdrawals' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <Landmark className="h-3.5 w-3.5" />
            <span>Withdrawals ({pendingWdCount} pending)</span>
          </button>
        </div>

        <Button size="sm" variant="secondary" onClick={loadAdminData} loading={loading}>
          Refresh
        </Button>
      </div>

      {subTab === 'users' && (
        <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden bg-white">
          {users.map((u) => (
            <div key={u.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-slate-900">{u.fullName}</span>
                  <Badge variant={u.status === 'Active' ? 'success' : 'danger'}>{u.status}</Badge>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {u.email} • Joined {DateFormatter.format(u.createdAtUtc)}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <select
                  value={u.role}
                  onChange={(e) => handleUpdateUser(u.id, { role: e.target.value })}
                  className="h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-medium bg-white"
                >
                  <option value="Customer">Customer</option>
                  <option value="Merchant">Merchant</option>
                  <option value="Partner">Partner</option>
                  <option value="Admin">Admin</option>
                </select>
                <Button
                  size="sm"
                  variant={u.status === 'Active' ? 'danger' : 'secondary'}
                  onClick={() =>
                    handleUpdateUser(u.id, {
                      status: u.status === 'Active' ? 'Suspended' : 'Active',
                    })
                  }
                >
                  {u.status === 'Active' ? 'Suspend' : 'Activate'}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {subTab === 'wallets' && (
        <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden bg-white">
          {wallets.map((w) => {
            const owner = users.find((u) => u.id === w.userId);
            return (
              <div key={w.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-slate-900">
                      {owner ? `${owner.fullName} (${owner.email})` : w.userId.slice(0, 8)}
                    </span>
                    <Badge
                      variant={w.status === 'Active' ? 'success' : 'danger'}
                      icon={
                        w.status === 'Active' ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <ShieldAlert className="h-3 w-3" />
                        )
                      }
                    >
                      {w.status}
                    </Badge>
                  </div>
                  <p className="text-xs font-mono text-slate-500 mt-0.5">Wallet: {w.id}</p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {CurrencyFormatter.formatVND(w.balance)}
                  </span>
                  <select
                    value={w.status}
                    onChange={(e) => handleUpdateWalletStatus(w.id, e.target.value)}
                    className="h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-medium bg-white"
                  >
                    <option value="Active">Active</option>
                    <option value="Suspended">Suspended (Lock)</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {subTab === 'withdrawals' && (
        <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden bg-white">
          {withdrawals.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No withdrawal requests submitted yet.
            </div>
          ) : (
            withdrawals.map((wd) => {
              const owner = users.find((u) => u.id === wd.userId);
              return (
                <div key={wd.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-slate-900">
                        {wd.bankName} • {wd.accountNumber} ({wd.accountHolder})
                      </span>
                      <Badge
                        variant={
                          wd.status === 'Approved'
                            ? 'success'
                            : wd.status === 'Rejected'
                            ? 'danger'
                            : 'warning'
                        }
                      >
                        {wd.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Requester: {owner ? owner.email : wd.userId} • {DateFormatter.format(wd.createdAtUtc)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums mr-1">
                      {CurrencyFormatter.formatVND(wd.amount)}
                    </span>
                    {wd.status === 'Pending' && (
                      <>
                        <Button size="sm" onClick={() => handleResolveWithdrawal(wd.id, true)}>
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => handleResolveWithdrawal(wd.id, false)}
                        >
                          Reject &amp; Refund
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
