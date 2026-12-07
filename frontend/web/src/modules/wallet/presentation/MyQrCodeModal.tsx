import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { QrCode, Copy, Check, Download, Link as LinkIcon, Lock } from 'lucide-react';
import { Modal } from '../../../shared/Modal';
import { Button } from '../../../shared/Button';
import { CurrencyFormatter } from '../../../core/utils/formatters';
import type { User } from '../../auth/domain/User';

interface MyQrCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  walletId?: string;
  onOpenAuth?: () => void;
}

export const MyQrCodeModal: React.FC<MyQrCodeModalProps> = ({
  isOpen,
  onClose,
  user,
  walletId,
  onOpenAuth,
}) => {
  const [amount, setAmount] = useState<number | ''>('');
  const [note, setNote] = useState<string>('');
  const [qrSvg, setQrSvg] = useState<string>('');
  const [copiedType, setCopiedType] = useState<'email' | 'link' | null>(null);

  useEffect(() => {
    if (!isOpen || !user) return;

    const payload = JSON.stringify({
      scheme: 'nexpay',
      type: 'p2p_transfer',
      receiverId: user.id,
      receiverName: user.fullName,
      receiverEmail: user.email,
      walletId: walletId || '',
      amount: amount || undefined,
      note: note || undefined,
    });

    const qrLib: any = (QRCode as any).default || QRCode;

    qrLib
      .toString(payload, {
        type: 'svg',
        width: 260,
        margin: 2,
        color: {
          dark: '#0f172a',
          light: '#ffffff',
        },
      })
      .then((svgString: string) => setQrSvg(svgString))
      .catch(() => setQrSvg(''));
  }, [isOpen, user, walletId, amount, note]);

  if (!isOpen) return null;

  const deepLink = user
    ? `${window.location.origin}/?transferTo=${encodeURIComponent(user.email)}${
        amount ? `&amount=${amount}` : ''
      }`
    : '';

  const handleCopy = (type: 'email' | 'link', text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 1800);
  };

  const handleDownloadSvg = () => {
    if (!qrSvg) return;
    const blob = new Blob([qrSvg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexpay-qr-${user?.email || 'wallet'}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="md"
      title="My receive QR code"
      description="Share this QR or link to receive P2P wallet transfers."
    >
      {!user ? (
        <div className="py-8 text-center space-y-4">
          <Lock className="h-8 w-8 text-slate-400 mx-auto" />
          <p className="text-sm text-slate-600">Sign in to generate your personal receive QR.</p>
          {onOpenAuth && (
            <Button
              onClick={() => {
                onClose();
                onOpenAuth();
              }}
            >
              Sign in
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col items-center">
            {qrSvg ? (
              <div
                className="rounded-lg bg-white p-2 border border-slate-200"
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
            ) : (
              <div className="w-56 h-56 flex items-center justify-center text-slate-400">
                <QrCode className="h-10 w-10" />
              </div>
            )}
            <p className="text-sm font-semibold text-slate-900 mt-3">{user.fullName}</p>
            <p className="text-xs text-slate-500">{user.email}</p>
            {amount ? (
              <p className="text-xs font-mono font-semibold text-blue-700 mt-1 tabular-nums">
                Requested: {CurrencyFormatter.formatVND(Number(amount))}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Requested amount (optional)
              </label>
              <input
                type="number"
                min={0}
                step={1000}
                value={amount}
                onChange={(e) => setAmount(e.target.value ? Number(e.target.value) : '')}
                placeholder="Any amount"
                className="w-full h-10 px-3 rounded-[10px] bg-white border border-slate-300 text-sm font-mono text-slate-900 focus:outline-none focus:border-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Default note (optional)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Lunch split..."
                className="w-full h-10 px-3 rounded-[10px] bg-white border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-blue-700"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="flex-1"
              onClick={() => handleCopy('email', user.email)}
              icon={copiedType === 'email' ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
            >
              {copiedType === 'email' ? 'Copied email' : 'Copy email'}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="flex-1"
              onClick={() => handleCopy('link', deepLink)}
              icon={copiedType === 'link' ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <LinkIcon className="h-3.5 w-3.5" />}
            >
              {copiedType === 'link' ? 'Copied link' : 'Copy link'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadSvg}
              icon={<Download className="h-3.5 w-3.5" />}
            >
              SVG
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
};
