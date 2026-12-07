// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { AuthModal } from './AuthModal';

const mockLogin = vi.fn();
const mockRegister = vi.fn();
const mockClearError = vi.fn();

vi.mock('./useAuthViewModel', () => ({
  useAuthViewModel: () => ({
    login: mockLogin,
    register: mockRegister,
    loading: false,
    error: null,
    clearError: mockClearError,
  }),
}));

describe('AuthModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLogin.mockResolvedValue(undefined);
    mockRegister.mockResolvedValue(undefined);
  });

  afterEach(() => {
    cleanup();
  });

  it('validates short password before calling login', async () => {
    const { container } = render(
      <AuthModal isOpen={true} onClose={vi.fn()} onSuccess={vi.fn()} />
    );

    const emailInput = container.querySelector('input[type="email"]') as HTMLInputElement;
    const passwordInput = container.querySelector('input[type="password"]') as HTMLInputElement;

    fireEvent.change(emailInput, { target: { value: 'customer@nexpay.vn' } });
    fireEvent.change(passwordInput, { target: { value: '123' } });
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);

    expect(await screen.findByText(/Password must be at least 6 characters/i)).toBeInTheDocument();
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('submits valid login credentials and triggers onSuccess and onClose', async () => {
    const onClose = vi.fn();
    const onSuccess = vi.fn();
    const { container } = render(
      <AuthModal isOpen={true} onClose={onClose} onSuccess={onSuccess} />
    );

    const emailInput = container.querySelector('input[type="email"]') as HTMLInputElement;
    const passwordInput = container.querySelector('input[type="password"]') as HTMLInputElement;

    fireEvent.change(emailInput, { target: { value: 'customer@nexpay.vn' } });
    fireEvent.change(passwordInput, { target: { value: 'Password123!' } });
    fireEvent.submit(container.querySelector('form') as HTMLFormElement);

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith({
        email: 'customer@nexpay.vn',
        password: 'Password123!',
      });
      expect(onSuccess).toHaveBeenCalled();
      expect(onClose).toHaveBeenCalled();
    });
  });
});
