const CURRENCY_MAP = {
  ARS: { locale: 'es-AR', symbol: '$' },
  USD: { locale: 'en-US', symbol: 'US$' },
  EUR: { locale: 'es-ES', symbol: '€' },
  UYU: { locale: 'es-UY', symbol: '$U' },
  CLP: { locale: 'es-CL', symbol: '$' },
  MXN: { locale: 'es-MX', symbol: 'MX$' }
};

export const ARS_FMT = new Intl.NumberFormat('es-AR');

export function getCurrencyConfig() {
  let code = 'ARS';
  try {
    const raw = localStorage.getItem('renta_settings_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.currency && CURRENCY_MAP[parsed.currency]) {
        code = parsed.currency;
      }
    }
  } catch {}
  return { code, ...CURRENCY_MAP[code] };
}

export function fmtMonto(amount) {
  const cfg = getCurrencyConfig();
  const fmt = new Intl.NumberFormat(cfg.locale);
  return cfg.symbol + fmt.format(Math.round(amount || 0));
}
