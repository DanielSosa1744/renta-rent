export const ARS_FMT = new Intl.NumberFormat('es-AR');

export function fmtMonto(amount) {
  return '$' + ARS_FMT.format(Math.round(amount || 0));
}
