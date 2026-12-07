import React, { useState } from 'react';
import { Mail, Lock, User as UserIcon, ArrowRight, AlertCircle, ShieldAlert } from 'lucide-react';
import { Modal } from '../../../shared/Modal';
import { Button } from '../../../shared/Button';
import { useAuthViewModel } from './useAuthViewModel';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  sessionExpired?: boolean;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  sessionExpired = false,
}) => {
  const [isRegister, setIsRegister] = useState<boolean>(false);
  const [role, setRole] = useState<'Customer' | 'Merchant'>('Customer');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [fullName, setFullName] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const { login, register, loading, error, clearError } = useAuthViewModel();

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setValidationError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setValidationError('Password must be at least 6 characters.');
      return;
    }
    if (isRegister && fullName.trim().length < 2) {
      setValidationError('Please enter your full name.');
      return;
    }

    try {
      if (isRegister) {
        await register({ email: trimmedEmail, password, fullName: fullName.trim(), role });
      } else {
        await login({ email: trimmedEmail, password });
      }
      onSuccess?.();
      onClose();
    } catch {
      // Handled by useAuthViewModel
    }
  };

  const handleQuickAdmin = () => {
    setIsRegister(false);
    setEmail('admin@nexpay.vn');
    setPassword('Password123!');
    setValidationError(null);
    clearError();
  };

  const displayError = validationError || error;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="md"
      title={isRegister ? 'Create Nexpay Account' : 'Sign in to Nexpay'}
      description={
        isRegister
          ? 'A personal VND wallet is automatically provisioned on registration.'
          : 'Access your digital wallet, VietQR deposits, and transaction ledger.'
      }
    >
      <div className="space-y-4">
        {sessionExpired && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[13px] flex items-start gap-2.5">
            <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
            <span>Your authentication session has expired. Please sign in again to continue.</span>
          </div>
        )}

        <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 border border-slate-200">
          <button
            type="button"
            onClick={() => {
              setIsRegister(false);
              setValidationError(null);
              clearError();
            }}
            className={`py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
              !isRegister ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setIsRegister(true);
              setValidationError(null);
              clearError();
            }}
            className={`py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
              isRegister ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Create account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {displayError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px] flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{displayError}</span>
            </div>
          )}

          {isRegister && (
            <>
              <div>
                <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
                  Account role
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole('Customer')}
                    className={`py-2 px-3 rounded-[10px] text-xs font-semibold border transition cursor-pointer ${
                      role === 'Customer'
                        ? 'bg-blue-50 text-blue-800 border-blue-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Customer (Buyer &amp; Wallet)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('Merchant')}
                    className={`py-2 px-3 rounded-[10px] text-xs font-semibold border transition cursor-pointer ${
                      role === 'Merchant'
                        ? 'bg-blue-50 text-blue-800 border-blue-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Merchant (Seller Studio)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
                  Full name
                </label>
              <div className="relative">
                <UserIcon className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nguyen Van A"
                  className="w-full h-11 pl-10 pr-4 rounded-[10px] bg-white border border-slate-300 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15 transition"
                />
              </div>
            </div>
            </>
          )}

          <div>
            <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
              Email address
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full h-11 pl-10 pr-4 rounded-[10px] bg-white border border-slate-300 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15 transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-11 pl-10 pr-4 rounded-[10px] bg-white border border-slate-300 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15 transition"
              />
            </div>
          </div>

          <div className="pt-2 space-y-2.5">
            <Button
              type="submit"
              loading={loading}
              className="w-full"
              size="lg"
              icon={<ArrowRight className="h-4 w-4" />}
            >
              {isRegister ? 'Create account & wallet' : 'Sign in'}
            </Button>

            <button
              type="button"
              onClick={handleQuickAdmin}
              className="w-full py-2 text-[13px] text-slate-500 hover:text-blue-700 font-medium transition cursor-pointer"
            >
              Fill seeded Admin account (admin@nexpay.vn)
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
};
