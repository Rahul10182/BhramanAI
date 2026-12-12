export const getCurrencySymbol = (currency?: string): string => {
  switch ((currency || 'INR').toUpperCase()) {
    case 'USD':
      return '$';
    case 'EUR':
      return '€';
    case 'GBP':
      return '£';
    case 'JPY':
      return '¥';
    case 'INR':
    default:
      return '₹';
  }
};

export const formatMoney = (amount?: number, currency?: string): string => {
  const sym = getCurrencySymbol(currency);
  return `${sym}${Number(amount || 0).toLocaleString()}`;
};
