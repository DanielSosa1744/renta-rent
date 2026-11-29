const ORDINAL_UNITS = ['', 'PRIMERA', 'SEGUNDA', 'TERCERA', 'CUARTA', 'QUINTA', 'SEXTA', 'SÉPTIMA', 'OCTAVA', 'NOVENA'];
const ORDINAL_TENS = ['', 'DÉCIMA', 'VIGÉSIMA', 'TRIGÉSIMA', 'CUADRAGÉSIMA'];

export function ordinalEspanol(num1Based) {
  if (num1Based <= 0 || num1Based > 49) return `CLÁUSULA ${num1Based}°`;
  const ten = Math.floor(num1Based / 10);
  const unit = num1Based % 10;
  return (ORDINAL_TENS[ten] + (ten && unit ? ' ' : '') + ORDINAL_UNITS[unit]).trim();
}
