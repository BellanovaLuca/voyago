export interface Currency {
  code: string;
  label: string;
  symbol: string;
}

/** Valute supportate per il budget del viaggio (ISO 4217). */
export const CURRENCIES: Currency[] = [
  { code: 'EUR', label: 'Euro', symbol: '€' },
  { code: 'USD', label: 'Dollaro USA', symbol: '$' },
  { code: 'GBP', label: 'Sterlina', symbol: '£' },
  { code: 'CHF', label: 'Franco svizzero', symbol: 'CHF' },
  { code: 'JPY', label: 'Yen', symbol: '¥' },
  { code: 'CNY', label: 'Yuan', symbol: '¥' },
  { code: 'CAD', label: 'Dollaro canadese', symbol: '$' },
  { code: 'AUD', label: 'Dollaro australiano', symbol: '$' },
  { code: 'NZD', label: 'Dollaro neozelandese', symbol: '$' },
  { code: 'SEK', label: 'Corona svedese', symbol: 'kr' },
  { code: 'NOK', label: 'Corona norvegese', symbol: 'kr' },
  { code: 'DKK', label: 'Corona danese', symbol: 'kr' },
  { code: 'PLN', label: 'Złoty', symbol: 'zł' },
  { code: 'CZK', label: 'Corona ceca', symbol: 'Kč' },
  { code: 'HUF', label: 'Fiorino', symbol: 'Ft' },
  { code: 'INR', label: 'Rupia indiana', symbol: '₹' },
  { code: 'BRL', label: 'Real', symbol: 'R$' },
  { code: 'MXN', label: 'Peso messicano', symbol: '$' },
  { code: 'ZAR', label: 'Rand', symbol: 'R' },
  { code: 'THB', label: 'Baht', symbol: '฿' },
  { code: 'AED', label: 'Dirham', symbol: 'د.إ' },
  { code: 'TRY', label: 'Lira turca', symbol: '₺' },
];

const BY_CODE = new Map(CURRENCIES.map((c) => [c.code, c]));

export function currencyMeta(code: string | null | undefined): Currency {
  return (code && BY_CODE.get(code)) || CURRENCIES[0]!;
}

export function currencySymbol(code: string | null | undefined): string {
  return currencyMeta(code).symbol;
}
