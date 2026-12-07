export const CurrencyFormatter = {
  formatVND: (amount: number = 0): string => {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(amount);
  },
};

export const DateFormatter = {
  formatDateTime: (isoDateStr?: string): string => {
    if (!isoDateStr) return '';
    try {
      return new Date(isoDateStr).toLocaleString('vi-VN', {
        dateStyle: 'short',
        timeStyle: 'medium',
      });
    } catch {
      return isoDateStr;
    }
  },
  format: (isoDateStr?: string): string => {
    return DateFormatter.formatDateTime(isoDateStr);
  },
  formatRelative: (isoDateStr?: string): string => {
    if (!isoDateStr) return '';
    try {
      const diffMs = Date.now() - new Date(isoDateStr).getTime();
      const diffMins = Math.floor(diffMs / 60000);
      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours}h ago`;
      return DateFormatter.formatDateTime(isoDateStr);
    } catch {
      return isoDateStr;
    }
  },
};

