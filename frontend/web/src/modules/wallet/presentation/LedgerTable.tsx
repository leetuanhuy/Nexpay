import React, { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Search,
  FileText,
  X,
} from 'lucide-react';
import type { WalletTransaction } from '../domain/WalletTransaction';
import { CurrencyFormatter, DateFormatter } from '../../../core/utils/formatters';
import { Card } from '../../../shared/Card';
import { Badge } from '../../../shared/Badge';
import { Modal } from '../../../shared/Modal';

interface LedgerTableProps {
  transactions: WalletTransaction[];
  loading: boolean;
}

const TYPE_FILTERS = ['All', 'Credit', 'Debit', 'Topup', 'Transfer_In', 'Transfer_Out', 'PaymentOrder'] as const;

export const LedgerTable: React.FC<LedgerTableProps> = ({ transactions, loading }) => {
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [selectedTx, setSelectedTx] = useState<WalletTransaction | null>(null);

  const totalCredits = transactions
    .filter((t) => t.type === 'Credit')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalDebits = transactions
    .filter((t) => t.type === 'Debit')
    .reduce((sum, t) => sum + t.amount, 0);

  const filteredTransactions = transactions.filter((t) => {
    const matchesFilter =
      typeFilter === 'All' ||
      t.type === typeFilter ||
      t.referenceType === typeFilter;

    if (!matchesFilter) return false;
    if (!searchTerm.trim()) return true;

    const term = searchTerm.toLowerCase();
    return (
      t.description.toLowerCase().includes(term) ||
      (t.referenceId?.toLowerCase().includes(term) ?? false) ||
      (t.referenceType?.toLowerCase().includes(term) ?? false) ||
      t.id.toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-4">
      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4">
          <span className="text-xs font-medium text-slate-500 block">Total Credits</span>
          <span className="text-lg font-bold text-emerald-700 font-mono tabular-nums mt-1 block">
            +{CurrencyFormatter.formatVND(totalCredits)}
          </span>
        </Card>
        <Card className="p-4">
          <span className="text-xs font-medium text-slate-500 block">Total Debits</span>
          <span className="text-lg font-bold text-red-700 font-mono tabular-nums mt-1 block">
            -{CurrencyFormatter.formatVND(totalDebits)}
          </span>
        </Card>
        <Card className="p-4">
          <span className="text-xs font-medium text-slate-500 block">Total Entries</span>
          <span className="text-lg font-bold text-slate-900 font-mono tabular-nums mt-1 block">
            {transactions.length}
          </span>
        </Card>
      </div>

      <Card className="p-0 overflow-hidden">
        {/* Search & Filter Toolbar */}
        <div className="p-5 border-b border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Wallet Ledger</h3>
              <p className="text-[13px] text-slate-500">
                Click any row to inspect reference ID and before/after balances.
              </p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search description or reference..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full h-9 pl-9 pr-8 rounded-[10px] bg-white border border-slate-300 text-[13px] text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-700"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {TYPE_FILTERS.map((f) => (
              <button
                type="button"
                key={f}
                onClick={() => setTypeFilter(f)}
                className={`px-3 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                  typeFilter === f
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {f.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        {loading && transactions.length === 0 ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="py-14 px-4 text-center">
            <FileText className="h-8 w-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-700">No ledger entries found</p>
            <p className="text-[13px] text-slate-500 mt-0.5">
              Try adjusting your search or filter criteria.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Date</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-5 text-right">Balance After</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {filteredTransactions.map((tx) => {
                  const isCredit = tx.type === 'Credit';
                  return (
                    <tr
                      key={tx.id}
                      onClick={() => setSelectedTx(tx)}
                      className="hover:bg-slate-50 transition cursor-pointer"
                    >
                      <td className="py-3.5 px-5 text-slate-600 whitespace-nowrap">
                        {DateFormatter.format(tx.createdAtUtc)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">{tx.description}</div>
                        {tx.referenceId && (
                          <div className="text-xs font-mono text-slate-500 mt-0.5">
                            Ref: {tx.referenceId}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <Badge
                          variant={isCredit ? 'success' : 'neutral'}
                          icon={
                            isCredit ? (
                              <ArrowDownLeft className="h-3 w-3" />
                            ) : (
                              <ArrowUpRight className="h-3 w-3" />
                            )
                          }
                        >
                          {tx.referenceType || tx.type}
                        </Badge>
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                          isCredit ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {isCredit ? '+' : '-'}
                        {CurrencyFormatter.formatVND(tx.amount)}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                        {CurrencyFormatter.formatVND(tx.balanceAfter)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Transaction Detail Modal */}
      <Modal
        isOpen={!!selectedTx}
        onClose={() => setSelectedTx(null)}
        maxWidth="md"
        title="Transaction details"
      >
        {selectedTx && (
          <div className="space-y-4 text-[13px]">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <span className="text-slate-600">Amount</span>
              <span
                className={`text-xl font-bold font-mono tabular-nums ${
                  selectedTx.type === 'Credit' ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {selectedTx.type === 'Credit' ? '+' : '-'}
                {CurrencyFormatter.formatVND(selectedTx.amount)}
              </span>
            </div>

            <dl className="space-y-2.5">
              <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
                <dt className="text-slate-500">Transaction ID</dt>
                <dd className="font-mono text-xs text-slate-900 break-all text-right">
                  {selectedTx.id}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
                <dt className="text-slate-500">Type</dt>
                <dd className="font-medium text-slate-900">
                  {selectedTx.type} ({selectedTx.referenceType || 'General'})
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
                <dt className="text-slate-500">Reference ID</dt>
                <dd className="font-mono text-xs text-slate-900 break-all text-right">
                  {selectedTx.referenceId || '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
                <dt className="text-slate-500">Time</dt>
                <dd className="text-slate-900">{DateFormatter.format(selectedTx.createdAtUtc)}</dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5 border-b border-slate-100">
                <dt className="text-slate-500">Balance before</dt>
                <dd className="font-mono text-slate-900 tabular-nums">
                  {CurrencyFormatter.formatVND(selectedTx.balanceBefore)}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-1.5">
                <dt className="text-slate-500">Balance after</dt>
                <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                  {CurrencyFormatter.formatVND(selectedTx.balanceAfter)}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </Modal>
    </div>
  );
};
