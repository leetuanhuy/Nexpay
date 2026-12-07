// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { I18nProvider } from '../../../core/i18n/I18nContext';
import { WithdrawModal } from './WithdrawModal';

const { mockGet, mockPost } = vi.hoisted(() => ({
  mockGet: vi.fn(),
  mockPost: vi.fn(),
}));

vi.mock('../../../core/http/HttpClient', () => ({
  defaultHttpClient: {
    get: mockGet,
    post: mockPost,
  },
}));

describe('WithdrawModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem('nexpay_lang', 'en');
    mockGet.mockResolvedValue([]);
    mockPost.mockResolvedValue({
      id: 'w-1',
      amount: 200_000,
      bankName: 'Vietcombank',
      accountNumber: '0123456789',
      accountHolder: 'NGUYEN VAN A',
      status: 'Pending',
      createdAtUtc: new Date().toISOString(),
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('validates insufficient balance before submitting', async () => {
    const { container } = render(
      <I18nProvider>
        <WithdrawModal
          isOpen={true}
          onClose={vi.fn()}
          currentBalance={100_000}
          onSuccess={vi.fn()}
        />
      </I18nProvider>
    );

    const amountInput = container.querySelector('input[type="number"]') as HTMLInputElement;
    fireEvent.change(amountInput, { target: { value: '500000' } });
    fireEvent.change(screen.getByPlaceholderText('0123456789'), { target: { value: '0123456789' } });
    fireEvent.change(screen.getByPlaceholderText('NGUYEN VAN A'), { target: { value: 'TEST USER' } });
    const submitBtn = screen.getByRole('button', { name: /Submit Withdrawal Request/i });
    expect(submitBtn).toBeDisabled();

    fireEvent.submit(container.querySelector('form') as HTMLFormElement);
    expect(await screen.findByText(/Insufficient wallet balance/i)).toBeInTheDocument();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('submits valid withdrawal request and shows success banner', async () => {
    const onSuccess = vi.fn();
    const { container } = render(
      <I18nProvider>
        <WithdrawModal
          isOpen={true}
          onClose={vi.fn()}
          currentBalance={1_000_000}
          onSuccess={onSuccess}
        />
      </I18nProvider>
    );

    const amountInput = container.querySelector('input[type="number"]') as HTMLInputElement;
    fireEvent.change(amountInput, { target: { value: '200000' } });
    fireEvent.change(screen.getByPlaceholderText('0123456789'), { target: { value: '0123456789' } });
    fireEvent.change(screen.getByPlaceholderText('NGUYEN VAN A'), { target: { value: 'NGUYEN VAN A' } });
    fireEvent.click(screen.getByRole('button', { name: /Submit Withdrawal Request/i }));

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith('/api/wallets/withdrawals', expect.objectContaining({
        amount: 200000,
        accountNumber: '0123456789',
        accountHolder: 'NGUYEN VAN A',
      }));
      expect(onSuccess).toHaveBeenCalled();
    });
    expect(await screen.findByText('Withdrawal request submitted')).toBeInTheDocument();
  });

  it('switches to History tab and renders existing requests', async () => {
    mockGet.mockResolvedValue([
      {
        id: 'w-99',
        amount: 300_000,
        bankName: 'Techcombank',
        accountNumber: '1903999888',
        accountHolder: 'TEST USER',
        status: 'Approved',
        createdAtUtc: new Date().toISOString(),
      },
    ]);

    render(
      <I18nProvider>
        <WithdrawModal
          isOpen={true}
          onClose={vi.fn()}
          currentBalance={1_000_000}
          onSuccess={vi.fn()}
        />
      </I18nProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/History \(1\)/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText(/History \(1\)/i));
    expect(await screen.findByText(/Techcombank/i)).toBeInTheDocument();
    expect(screen.getByText('Approved')).toBeInTheDocument();
  });
});
