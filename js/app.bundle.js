(function () {
'use strict';

/* === src/config/constants.js === */
const STORAGE_KEYS = {
  PROPERTIES: 'renta_properties_v1',
  BOOKINGS: 'renta_bookings_v1',
  EXPENSES: 'renta_expenses_v1',
  TICKETS: 'rentarent_tickets_v1',
  TICKET_SEQ: 'rentarent_ticket_seq_v1',
  TICKET_FOOTER: 'rentarent_ticket_footer_v1',
  LOCADOR: 'rr_locador_info',
  THEME: 'rentarent_theme_v1',
  TRIAL: 'rentarent_trial_start_v1',
  LICENSE: 'rentarent_license_cr_v1',
  DEVICE: 'rentarent_device_id_v1',
  SYNC_META: 'rentarent_sync_meta_v1',
  SETTINGS: 'renta_settings_v1',
  BILLING_DOCS: 'renta_billing_v1',
  FREE_CONTRACTS: 'renta_free_contracts_v1'
};

const SUPABASE_CONFIG = {
  url: 'https://cabnygodqqqscneqziie.supabase.co',
  publishableKey: 'sb_publishable_hPE9Fr4K_F4aJ6Y6TvQszQ_PcUB3Z68'
};

const CONTRACT_SCHEMA_VERSION = '1.0.0';

const GIFTCARD_GRADIENTS = [
  'linear-gradient(135deg, #7fc0d6 0%, #4b94ad 100%)',
  'linear-gradient(135deg, #50A88E 0%, #37826c 100%)',
  'linear-gradient(135deg, #45B6C5 0%, #278a99 100%)',
  'linear-gradient(135deg, #247D94 0%, #16596b 100%)',
  'linear-gradient(135deg, #135069 0%, #0a3447 100%)',
  'linear-gradient(135deg, #3293a8 0%, #1d6375 100%)'
];

const INVENTORY_CATEGORIES_ES = {
  furniture: 'Mueble',
  appliance: 'Artefacto',
  fixture: 'Instalación',
  keys: 'Llaves',
  other: 'Otro'
};

const TRIAL_DAYS = 15;
const CHART_JS_CDN = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js';

/* === src/utils/dateUtils.js === */
function toLocalISO(dt = new Date()) {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseLocalDate(isoStr) {
  if (!isoStr || !isoStr.includes('-')) return null;
  const [y, m, d] = isoStr.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function calcularNoches(f1, f2) {
  const d1 = parseLocalDate(f1);
  const d2 = parseLocalDate(f2);
  if (!d1 || !d2) return 0;
  return Math.max(0, Math.round((d2 - d1) / 86400000));
}

const MESES_ABREV = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function formatFechaAR(isoStr) {
  if (!isoStr || !isoStr.includes('-')) return isoStr || '-- --- ----';
  const [y, m, d] = isoStr.split('-');
  const mIdx = parseInt(m, 10) - 1;
  const mesTxt = MESES_ABREV[mIdx] || m;
  return `${d} ${mesTxt} ${y}`;
}

function getRangoFechas(preset, customDesde, customHasta) {
  const hoy = new Date();
  const toISO = (dt) => toLocalISO(dt);
  const y = hoy.getFullYear();
  const m = hoy.getMonth();

  if (preset === 'hoy') {
    const s = toISO(hoy);
    return { desde: s, hasta: s, dias: 1 };
  }
  if (preset === 'semana') {
    const day = hoy.getDay() || 7;
    const ini = new Date(hoy);
    ini.setDate(hoy.getDate() - day + 1);
    const fin = new Date(ini);
    fin.setDate(ini.getDate() + 6);
    return { desde: toISO(ini), hasta: toISO(fin), dias: 7 };
  }
  if (preset === 'mes') {
    const ini = new Date(y, m, 1);
    const fin = new Date(y, m + 1, 0);
    return { desde: toISO(ini), hasta: toISO(fin), dias: fin.getDate() };
  }
  if (preset === 'mes_anterior') {
    const ini = new Date(y, m - 1, 1);
    const fin = new Date(y, m, 0);
    return { desde: toISO(ini), hasta: toISO(fin), dias: fin.getDate() };
  }
  if (preset === 'anio') {
    return { desde: `${y}-01-01`, hasta: `${y}-12-31`, dias: 365 };
  }
  if (preset === '12meses') {
    const ini = new Date(y, m - 11, 1);
    const fin = new Date(y, m + 1, 0);
    return { desde: toISO(ini), hasta: toISO(fin), dias: 365 };
  }
  if (preset === 'trimestre') {
    const qStart = Math.floor(m / 3) * 3;
    const ini = new Date(y, qStart, 1);
    const fin = new Date(y, qStart + 3, 0);
    return { desde: toISO(ini), hasta: toISO(fin), dias: 90 };
  }
  if (preset === 'semestre') {
    const sStart = m < 6 ? 0 : 6;
    const ini = new Date(y, sStart, 1);
    const fin = new Date(y, sStart + 6, 0);
    return { desde: toISO(ini), hasta: toISO(fin), dias: Math.max(1, calcularNoches(toISO(ini), toISO(fin)) + 1) };
  }
  if (preset === 'personalizado') {
    const d1 = customDesde || '1900-01-01';
    const d2 = customHasta || '2100-12-31';
    const n = Math.max(1, calcularNoches(d1, d2) + 1);
    return { desde: d1, hasta: d2, dias: n };
  }
  return { desde: '1900-01-01', hasta: '2100-12-31', dias: 365 };
}

/* === src/utils/currencyUtils.js === */
const CURRENCY_MAP = {
  ARS: { locale: 'es-AR', symbol: '$' },
  USD: { locale: 'en-US', symbol: 'US$' },
  EUR: { locale: 'es-ES', symbol: '€' },
  UYU: { locale: 'es-UY', symbol: '$U' },
  CLP: { locale: 'es-CL', symbol: '$' },
  MXN: { locale: 'es-MX', symbol: 'MX$' }
};

const ARS_FMT = new Intl.NumberFormat('es-AR');

function getCurrencyConfig() {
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

function fmtMonto(amount) {
  const cfg = getCurrencyConfig();
  const fmt = new Intl.NumberFormat(cfg.locale);
  return cfg.symbol + fmt.format(Math.round(amount || 0));
}

/* === src/utils/ordinalUtils.js === */
const ORDINAL_UNITS = ['', 'PRIMERA', 'SEGUNDA', 'TERCERA', 'CUARTA', 'QUINTA', 'SEXTA', 'SÉPTIMA', 'OCTAVA', 'NOVENA'];
const ORDINAL_TENS = ['', 'DÉCIMA', 'VIGÉSIMA', 'TRIGÉSIMA', 'CUADRAGÉSIMA'];

function ordinalEspanol(num1Based) {
  if (num1Based <= 0 || num1Based > 49) return `CLÁUSULA ${num1Based}°`;
  const ten = Math.floor(num1Based / 10);
  const unit = num1Based % 10;
  return (ORDINAL_TENS[ten] + (ten && unit ? ' ' : '') + ORDINAL_UNITS[unit]).trim();
}

/* === src/utils/domUtils.js === */
function debounce(fn, delay = 150) {
  let t;
  return function (...args) {
    clearTimeout(t);
    t = setTimeout(() => fn.apply(this, args), delay);
  };
}

function downloadBlob(content, filename, mimeType) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* === src/utils/formValidators.js === */
function normalizeText(str) {
  return String(str || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,;:/\-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function validarEmail(email) {
  const raw = String(email || '').trim().replace(/\s+/g, '');
  if (!raw) return { ok: false, message: 'Ingresá un correo electrónico.' };
  if (raw.length > 254) return { ok: false, message: 'El correo electrónico es demasiado largo.' };

  const parts = raw.split('@');
  if (parts.length !== 2) {
    return { ok: false, message: 'El correo debe contener un único "@".' };
  }
  const [local, domain] = parts;
  if (!local || local.length > 64 || local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
    return { ok: false, message: 'La parte local del correo no es válida.' };
  }
  if (!domain || domain.length > 253 || domain.includes('..') || !domain.includes('.')) {
    return { ok: false, message: 'El dominio del correo no es válido.' };
  }

  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(raw)) {
    return { ok: false, message: 'Formato de correo inválido (ej: contacto@empresa.com).' };
  }

  const labels = domain.split('.');
  const tld = labels[labels.length - 1];
  if (!/^[a-zA-Z]{2,24}$/.test(tld)) {
    return { ok: false, message: 'El TLD del dominio no es válido.' };
  }

  return { ok: true, normalized: raw.toLowerCase() };
}

function validarTelefono(tel) {
  const raw = String(tel || '').trim();
  if (!raw) return { ok: false, message: 'Ingresá un número de teléfono.' };
  if (!/^\+?[\d\s\-()]+$/.test(raw)) {
    return { ok: false, message: 'El teléfono solo puede contener dígitos, "+", espacios, guiones o paréntesis.' };
  }
  if (raw.indexOf('+', 1) !== -1) {
    return { ok: false, message: 'El prefijo "+" solo puede estar al inicio del número.' };
  }
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) {
    return { ok: false, message: 'El teléfono debe tener entre 8 y 15 dígitos.' };
  }
  if (/^0+$/.test(digits)) {
    return { ok: false, message: 'El número de teléfono no es válido.' };
  }
  return { ok: true, normalized: raw, digits };
}

function validarCuit(val) {
  const raw = String(val || '').trim();
  if (!raw) return { ok: false, message: 'Ingresá un CUIT / CUIL.' };
  if (!/^[\d\s-]+$/.test(raw)) {
    return { ok: false, message: 'El CUIT/CUIL solo puede contener números y guiones.' };
  }
  const digits = raw.replace(/\D/g, '');
  if (digits.length !== 11) {
    return { ok: false, message: 'El CUIT/CUIL debe tener exactamente 11 dígitos.' };
  }
  const prefix = digits.substring(0, 2);
  const validPrefixes = ['20', '23', '24', '27', '30', '33', '34'];
  if (!validPrefixes.includes(prefix)) {
    return { ok: false, message: 'Prefijo de CUIT/CUIL inválido (debe iniciar con 20, 23, 24, 27, 30, 33 o 34).' };
  }
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += Number(digits[i]) * weights[i];
  }
  const mod = 11 - (sum % 11);
  if (mod === 10) {
    return { ok: false, message: 'El dígito verificador del CUIT/CUIL es inválido.' };
  }
  const check = mod === 11 ? 0 : mod;
  if (check !== Number(digits[10])) {
    return { ok: false, message: 'El dígito verificador del CUIT/CUIL no coincide.' };
  }
  return {
    ok: true,
    type: 'CUIT',
    digits,
    formatted: `${digits.slice(0, 2)}-${digits.slice(2, 10)}-${digits.slice(10)}`
  };
}

function validarDni(val) {
  const raw = String(val || '').trim();
  if (!raw) return { ok: false, message: 'Ingresá un DNI.' };
  if (!/^[\d.\s]+$/.test(raw)) {
    return { ok: false, message: 'El DNI solo puede contener números y puntos.' };
  }
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 8) {
    return { ok: false, message: 'El DNI debe tener entre 7 y 8 dígitos.' };
  }
  if (/^0+$/.test(digits)) {
    return { ok: false, message: 'El DNI ingresado no es válido.' };
  }
  return { ok: true, type: 'DNI', digits };
}

function validarDniOCuit(val) {
  const raw = String(val || '').trim();
  if (!raw) return { ok: false, message: 'Ingresá un DNI o CUIT/CUIL.' };
  if (!/^[\d.\s-]+$/.test(raw)) {
    return { ok: false, message: 'El DNI/CUIT solo puede contener números, puntos o guiones.' };
  }
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 11) return validarCuit(raw);
  if (digits.length === 7 || digits.length === 8) return validarDni(raw);
  return { ok: false, message: 'Ingresá un DNI válido (7-8 dígitos) o CUIT/CUIL (11 dígitos).' };
}

function validarUnicidadPropiedad(properties, { id = '', direccion = '', unidad = '' }) {
  const dirNorm = normalizeText(direccion);
  const uniNorm = normalizeText(unidad);
  if (!dirNorm) return { ok: true };

  const dup = (Array.isArray(properties) ? properties : []).find(p => {
    if (!p || p.id === id) return false;
    if (p.estadoOperativo === 'archivado' || p.eliminado === true) return false;
    return normalizeText(p.direccion) === dirNorm && normalizeText(p.unidad || '') === uniNorm;
  });

  if (dup) {
    const unitLabel = unidad ? ` (Unidad ${unidad.trim()})` : '';
    return {
      ok: false,
      conflictProperty: dup,
      message: `Ya existe un alojamiento activo en "${direccion.trim()}"${unitLabel}: "${dup.nombre}".`
    };
  }
  return { ok: true };
}

function clearFormErrors(containerOrId) {
  const root = typeof containerOrId === 'string'
    ? document.getElementById(containerOrId)
    : (containerOrId || document);
  if (!root) return;
  root.querySelectorAll('.is-invalid').forEach(el => el.classList.remove('is-invalid'));
  root.querySelectorAll('.field-error-msg').forEach(el => el.remove());
}

function setFieldError(inputOrId, message, focusFirst = true) {
  const el = typeof inputOrId === 'string' ? document.getElementById(inputOrId) : inputOrId;
  if (!el) return;
  el.classList.add('is-invalid');
  const group = el.closest('.form-group') || el.parentElement;
  if (group) {
    const existing = group.querySelector(`.field-error-msg[data-for="${el.id || ''}"]`);
    if (existing) existing.remove();
    const msgEl = document.createElement('div');
    msgEl.className = 'field-error-msg';
    if (el.id) msgEl.dataset.for = el.id;
    msgEl.textContent = message;
    const customWrap = el.nextElementSibling && el.nextElementSibling.classList?.contains('rr-select')
      ? el.nextElementSibling
      : null;
    if (customWrap) customWrap.classList.add('is-invalid');
    const anchor = customWrap || el;
    anchor.insertAdjacentElement('afterend', msgEl);
  }
  if (focusFirst && typeof el.scrollIntoView === 'function') {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (typeof el.focus === 'function') el.focus();
  }
}

const formValidators = {
  normalizeText,
  validarEmail,
  validarTelefono,
  validarCuit,
  validarDni,
  validarDniOCuit,
  validarUnicidadPropiedad,
  clearFormErrors,
  setFieldError
};

/* === src/utils/documentGenerator.js === */
function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildInvoiceHtml(doc, settings = {}) {
  const owner = settings.owner || {};
  const fiscal = settings.fiscal || {};
  const print = settings.print || {};
  const total = Number(doc.importe || 0);
  const sena = Number(doc.sena || 0);
  const saldo = Math.max(0, total - sena);
  const esReembolso = Boolean(doc.tipoPago === 'reembolso' && doc.modalidad !== 'largo_plazo');
  const tipoBase = (doc.tipo || 'Comprobante').toUpperCase();
  const tipoLabel = esReembolso
    ? (tipoBase === 'TICKET' ? 'REEMBOLSO' : `${tipoBase} - REEMBOLSO`)
    : tipoBase;
  const letra = esReembolso ? 'R' : (tipoBase === 'FACTURA' ? 'C' : tipoBase.charAt(0));
  const estadoLabel = esReembolso && doc.estado !== 'Anulado' ? 'Reembolsado' : (doc.estado || 'Emitido');
  const montoLinea = esReembolso ? `-${fmtMonto(total)}` : fmtMonto(total);

  const mesPagoHtml = (doc.modalidad === 'largo_plazo' && doc.cuotaNumero && doc.cuotaTotal)
    ? (() => {
        const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
        const raw = String(doc.mesLabel || (String(doc.concepto || '').match(/\b(\d{4}-\d{2})\b/)?.[1]) || String(doc.fechaEmision || '').substring(0, 7)).trim();
        const m = raw.match(/^(\d{4})-(\d{2})/);
        if (!m) return raw;
        const nombre = meses[parseInt(m[2], 10) - 1];
        return nombre ? `${nombre} ${m[1]}` : `${m[2]}/${m[1]}`;
      })()
    : '';

  const stayRow = (doc.bookingId && doc.fechaEntrada && doc.fechaSalida)
    ? `<div><span>Estadía:</span> <strong>${formatFechaAR(doc.fechaEntrada)} al ${formatFechaAR(doc.fechaSalida)}</strong></div>`
    : '';

  return `
    <div style="max-width:760px; margin:0 auto; background:#fff; color:#0f172a; padding:32px; border:1px solid #cbd5e1; font-family:system-ui,-apple-system,sans-serif;">
      <div style="display:flex; justify-content:space-between; align-items:stretch; border-bottom:2px solid #1b3b5c; padding-bottom:16px; margin-bottom:18px; gap:16px;">
        <div style="flex:1;">
          <div style="font-size:1.35rem; font-weight:800; color:#1b3b5c;">${esc(owner.nombre || 'RentaRent')}</div>
          <div style="font-size:0.78rem; color:#475569; margin-top:2px;">Administración y Gestión de Inmuebles</div>
          ${owner.direccion ? `<div style="font-size:0.8rem; color:#334155; margin-top:6px;">${esc(owner.direccion)}</div>` : ''}
          ${(owner.telefono || owner.email) ? `<div style="font-size:0.8rem; color:#334155;">${esc([owner.telefono, owner.email].filter(Boolean).join(' • '))}</div>` : ''}
          ${fiscal.condicionIva ? `<div style="font-size:0.78rem; color:#475569; margin-top:4px;">Condición IVA: <strong>${esc(fiscal.condicionIva)}</strong></div>` : ''}
        </div>
        <div style="display:flex; align-items:center; justify-content:center; width:56px; border-left:1px solid #cbd5e1; border-right:1px solid #cbd5e1; font-size:1.6rem; font-weight:900; color:#1b3b5c;">
          ${esc(letra)}
        </div>
        <div style="flex:1; text-align:right;">
          <div style="font-size:1.05rem; font-weight:800; color:#1b3b5c;">${esc(tipoLabel)}</div>
          <div style="font-size:0.95rem; font-weight:700; margin-top:4px;">N° ${esc(doc.numero || '000001')}</div>
          <div style="font-size:0.82rem; color:#475569; margin-top:4px;">Fecha de Emisión: <strong>${formatFechaAR(doc.fechaEmision)}</strong></div>
          ${fiscal.cuit ? `<div style="font-size:0.78rem; color:#334155; margin-top:4px;">CUIT: ${esc(fiscal.cuit)}</div>` : ''}
          ${fiscal.ingresosBrutos ? `<div style="font-size:0.78rem; color:#334155;">IIBB: ${esc(fiscal.ingresosBrutos)}</div>` : ''}
        </div>
      </div>

      <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; padding:12px 16px; margin-bottom:20px; display:grid; grid-template-columns:1fr 1fr; gap:8px; font-size:0.85rem;">
        <div><span>${doc.modalidad === 'largo_plazo' ? 'Inquilino:' : 'Cliente / Huésped:'}</span> <strong>${esc(doc.cliente || 'Consumidor Final')}</strong>${doc.clienteDni ? ` <span style="color:#475569;">(DNI ${esc(doc.clienteDni)})</span>` : ''}</div>
        <div><span>Estado:</span> <strong>${esc(estadoLabel)}</strong></div>
        ${doc.propiedadNombre ? `<div><span>${doc.modalidad === 'largo_plazo' ? 'Inmueble:' : 'Alojamiento:'}</span> <strong>${esc(doc.propiedadNombre)}</strong></div>` : ''}
        ${mesPagoHtml ? `<div><span>Pago correspondiente a mes:</span> <strong>${esc(mesPagoHtml)}</strong></div>` : (doc.canal ? `<div><span>Canal:</span> <strong>${esc(doc.canal)}</strong></div>` : '')}
        ${stayRow}
      </div>

      <table style="width:100%; border-collapse:collapse; margin-bottom:22px; font-size:0.88rem;">
        <thead>
          <tr style="background:#1b3b5c; color:#ffffff; text-align:left;">
            <th style="padding:9px 12px;">Concepto / Descripción</th>
            <th style="padding:9px 12px; text-align:right;">Importe</th>
          </tr>
        </thead>
        <tbody>
          <tr style="border-bottom:1px solid #e2e8f0;">
            <td style="padding:12px;">${esc(doc.concepto || (doc.propiedadNombre ? `Servicio de alojamiento — ${doc.propiedadNombre}` : 'Servicio de alojamiento'))}</td>
            <td style="padding:12px; text-align:right; font-weight:700;${esReembolso ? ' color:#dc2626;' : ''}">${montoLinea}</td>
          </tr>
        </tbody>
      </table>

      <div style="display:flex; flex-direction:column; align-items:flex-end; gap:5px; font-size:0.9rem; margin-bottom:24px;">
        <div>${esReembolso ? 'Total Reembolsado:' : (doc.tipo === 'Presupuesto' ? 'Total Presupuestado:' : 'Subtotal / Total:')} <strong${esReembolso ? ' style="color:#dc2626;"' : ''}>${montoLinea}</strong></div>
        ${sena > 0 && sena < total ? `<div>${doc.tipo === 'Presupuesto' ? 'Seña / Anticipo:' : 'Pagado / Seña:'} <strong style="color:#047857;">${fmtMonto(sena)}</strong></div>` : ''}
        ${saldo > 0 && (doc.tipoPago === 'anticipo' || (doc.tipo === 'Presupuesto' && sena > 0)) ? `<div>Saldo ${doc.tipo === 'Presupuesto' ? 'restante' : 'Pendiente'}: <strong style="color:#b45309;">${fmtMonto(saldo)}</strong></div>` : ''}
        ${doc.tipo !== 'Presupuesto' && doc.tipoPago === 'anticipo' ? '<div style="font-size:0.78rem; color:#475569; margin-top:4px;">La seña es no reembolsable en caso de cancelación por parte del huésped.</div>' : ''}
        ${doc.tipo === 'Presupuesto' ? '<div style="font-size:0.78rem; color:#b45309; font-weight:600; margin-top:4px;">Documento no fiscal — Este presupuesto no implica reserva y está sujeto a disponibilidad.</div>' : ''}
      </div>

      ${(doc.pieTicket || print.defaultFooter) ? `<div style="border-top:1px solid #e2e8f0; padding-top:12px; font-size:0.8rem; color:#64748b; text-align:center;">${esc(doc.pieTicket || print.defaultFooter)}</div>` : ''}
    </div>
  `;
}

function printInvoiceMode(doc, settings = {}) {
  const body = buildInvoiceHtml(doc, settings);
  const html = `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>${esc(doc.tipo || 'Factura')} ${esc(doc.numero || '')}</title><style>body{margin:24px;background:#f1f5f9;font-family:system-ui,sans-serif}@media print{body{margin:0;background:#fff}}</style></head><body>${body}<script>window.onload=function(){setTimeout(function(){window.print();},150);};<\/script></body></html>`;
  const win = window.open('', '_blank', 'width=860,height=740');
  if (win) {
    win.document.write(html);
    win.document.close();
    return;
  }
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Factura-${doc.numero || doc.id || 'comprobante'}.html`;
  a.click();
  URL.revokeObjectURL(url);
}

/* === src/storage/storageService.js === */
const storageService = {
  save(key, value) {
    try {
      const serialized = typeof value === 'string' ? value : JSON.stringify(value);
      localStorage.setItem(key, serialized);
      return true;
    } catch (err) {
      console.error('[storageService.save]', key, err);
      return false;
    }
  },

  load(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch {
      const rawStr = localStorage.getItem(key);
      return rawStr !== null ? rawStr : fallback;
    }
  },

  loadRaw(key, fallback = null) {
    try {
      const val = localStorage.getItem(key);
      return val !== null ? val : fallback;
    } catch {
      return fallback;
    }
  },

  remove(key) {
    try {
      localStorage.removeItem(key);
      return true;
    } catch {
      return false;
    }
  },

  backup() {
    const data = {};
    Object.values(STORAGE_KEYS).forEach((k) => {
      const val = this.load(k, null);
      if (val !== null) data[k] = val;
    });
    return {
      schemaVersion: '1.0.0',
      exportedAt: new Date().toISOString(),
      data
    };
  },

  restore(snapshot) {
    if (!snapshot || typeof snapshot.data !== 'object') {
      throw new Error('Respaldo inválido');
    }
    const allowed = new Set(Object.values(STORAGE_KEYS));
    Object.entries(snapshot.data).forEach(([k, v]) => {
      if (allowed.has(k)) this.save(k, v);
    });
  }
};

/* === src/storage/migrations.js === */
function migrateProperties(props = []) {
  const nowISO = new Date().toISOString();
  const migrated = (Array.isArray(props) ? props : []).map(p => {
    const estadoOperativo = ['activo', 'mantenimiento', 'archivado'].includes(p.estadoOperativo)
      ? p.estadoOperativo
      : (p.eliminado === true ? 'archivado' : (p.activa === false ? 'mantenimiento' : 'activo'));
    const fechaCreacion = p.fechaCreacion || nowISO;
    return {
      tarifaBase: 0,
      notas: '',
      ...p,
      unidad: p.unidad || '',
      estadoOperativo,
      activa: estadoOperativo === 'activo',
      favorita: Boolean(p.favorita),
      contratosHistorial: Array.isArray(p.contratosHistorial) ? p.contratosHistorial : [],
      ajusteManual: p.ajusteManual ?? p.ajusteIndice ?? '',
      icalExportToken: p.icalExportToken || '',
      icalExportEnabled: p.icalExportEnabled !== false,
      icalFeeds: Array.isArray(p.icalFeeds) ? p.icalFeeds : [],
      giftcardColor: typeof p.giftcardColor === 'string' ? p.giftcardColor : '',
      giftcardOrder: typeof p.giftcardOrder === 'number' ? p.giftcardOrder : undefined,
      fechaCreacion,
      fechaActualizacion: p.fechaActualizacion || fechaCreacion
    };
  });

  if (migrated.some(p => typeof p.giftcardOrder === 'number')) {
    return migrated
      .map((p, idx) => ({ p, idx }))
      .sort((a, b) => {
        const oa = typeof a.p.giftcardOrder === 'number' ? a.p.giftcardOrder : 100000 + a.idx;
        const ob = typeof b.p.giftcardOrder === 'number' ? b.p.giftcardOrder : 100000 + b.idx;
        return oa - ob;
      })
      .map(entry => entry.p);
  }
  return migrated;
}

function migrateBookings(bookings = []) {
  const nowISO = new Date().toISOString();
  return (Array.isArray(bookings) ? bookings : []).map(b => {
    const fechaCreacion = b.fechaCreacion || nowISO;
    return {
      estado: 'confirmada',
      ...b,
      origen: b.origen || 'manual',
      feedId: b.feedId || null,
      externalUid: b.externalUid || '',
      externalSummary: b.externalSummary || '',
      requiereRevision: Boolean(b.requiereRevision),
      fechaCreacion,
      fechaActualizacion: b.fechaActualizacion || fechaCreacion
    };
  });
}

function migrateExpenses(expenses = []) {
  const nowISO = new Date().toISOString();
  return (Array.isArray(expenses) ? expenses : []).map(e => {
    const fechaCreacion = e.fechaCreacion || nowISO;
    return {
      ...e,
      fechaCreacion,
      fechaActualizacion: e.fechaActualizacion || fechaCreacion
    };
  });
}

function migrateSettings(rawSettings = null, legacyLocador = null, legacyTheme = null, legacyFooter = null) {
  const s = (rawSettings && typeof rawSettings === 'object') ? rawSettings : {};
  const loc = (legacyLocador && typeof legacyLocador === 'object') ? legacyLocador : {};
  return {
    theme: ['light', 'dark', 'auto'].includes(s.theme) ? s.theme : (legacyTheme === 'light' ? 'light' : 'dark'),
    currency: s.currency || 'ARS',
    owner: {
      nombre: s.owner?.nombre ?? loc.nombre ?? '',
      telefono: s.owner?.telefono ?? loc.telefono ?? '',
      email: s.owner?.email ?? loc.email ?? '',
      direccion: s.owner?.direccion ?? loc.domicilio ?? ''
    },
    fiscal: {
      cuit: s.fiscal?.cuit ?? loc.cuit ?? '',
      condicionIva: s.fiscal?.condicionIva ?? 'Monotributo',
      puntoVenta: s.fiscal?.puntoVenta ?? '0001',
      ingresosBrutos: s.fiscal?.ingresosBrutos ?? ''
    },
    print: {
      paperSize: s.print?.paperSize || 'a4',
      includeLogo: s.print?.includeLogo !== false,
      defaultFooter: s.print?.defaultFooter ?? (legacyFooter || 'Ante cualquier consulta estamos disponibles durante toda su estadía')
    },
    fechaActualizacion: s.fechaActualizacion || new Date().toISOString()
  };
}

function migrateBillingDocuments(docs = [], legacyTickets = []) {
  const nowISO = new Date().toISOString();
  const baseDocs = Array.isArray(docs) ? docs : [];
  if (baseDocs.length > 0) {
    return baseDocs.map(d => {
      const fechaCreacion = d.fechaCreacion || nowISO;
      return {
        tipo: d.tipo || 'Ticket',
        estado: d.estado || 'Emitido',
        ...d,
        fechaCreacion,
        fechaActualizacion: d.fechaActualizacion || fechaCreacion
      };
    });
  }
  if (!Array.isArray(legacyTickets) || legacyTickets.length === 0) return [];
  return legacyTickets.map((t, idx) => ({
    id: t.id || `doc_mig_${Date.now()}_${idx}`,
    numero: t.numero || String(idx + 1).padStart(6, '0'),
    tipo: 'Ticket',
    estado: 'Emitido',
    fechaEmision: toLocalISO(),
    bookingId: t.data?.bookingId || '',
    propertyId: t.data?.propertyId || '',
    propiedadNombre: t.propiedad || '',
    propiedadDireccion: t.data?.propDireccion || '',
    cliente: t.huesped || 'Sin especificar',
    cantHuespedes: Number(t.data?.cantHuespedes || 1),
    canal: t.data?.canal || 'Directo',
    fechaEntrada: t.data?.fechaEntrada || '',
    fechaSalida: t.data?.fechaSalida || '',
    concepto: `Estadía en ${t.propiedad || 'Alojamiento'}`,
    importe: Number(t.data?.total ?? 0),
    sena: Number(t.data?.senaFinal ?? 0),
    tipoPago: t.data?.tipoPago || 'total',
    pieTicket: t.data?.pieTicket || '',
    texto: t.texto || '',
    fechaCreacion: nowISO,
    fechaActualizacion: nowISO
  }));
}

function createSeedData() {
  const mesActual = toLocalISO().substring(0, 7);
  const nowISO = new Date().toISOString();

  const properties = [
    { id: 'prop_1', nombre: 'Depto Centro 2B', direccion: 'Av. Libertador 1200', unidad: '2B', tipo: 'Apartamento', activa: true, estadoOperativo: 'activo', tarifaBase: 0, notas: '', contratosHistorial: [], fechaCreacion: nowISO, fechaActualizacion: nowISO },
    { id: 'prop_2', nombre: 'Loft Palermo Soho', direccion: 'Honduras 4850', unidad: '', tipo: 'Loft', activa: true, estadoOperativo: 'activo', tarifaBase: 0, notas: '', contratosHistorial: [], fechaCreacion: nowISO, fechaActualizacion: nowISO },
    { id: 'prop_3', nombre: 'Cabaña del Lago', direccion: 'Ruta 40 Km 12', unidad: '', tipo: 'Cabaña', activa: true, estadoOperativo: 'activo', tarifaBase: 0, notas: '', contratosHistorial: [], fechaCreacion: nowISO, fechaActualizacion: nowISO },
    { id: 'prop_4', nombre: 'Studio Recoleta', direccion: 'Av. Alvear 1890', unidad: '', tipo: 'Estudio', activa: true, estadoOperativo: 'activo', tarifaBase: 0, notas: '', contratosHistorial: [], fechaCreacion: nowISO, fechaActualizacion: nowISO },
    { id: 'prop_5', nombre: 'Casa Quinta Norte', direccion: 'Los Robles 340', unidad: '', tipo: 'Casa', activa: true, estadoOperativo: 'activo', tarifaBase: 0, notas: '', contratosHistorial: [], fechaCreacion: nowISO, fechaActualizacion: nowISO },
    { id: 'prop_6', nombre: 'Dúplex Puerto Madero', direccion: 'Juana Manso 750', unidad: '', tipo: 'Dúplex', activa: true, estadoOperativo: 'activo', tarifaBase: 0, notas: '', contratosHistorial: [], fechaCreacion: nowISO, fechaActualizacion: nowISO }
  ];

  const bookings = [
    { id: 'res_1', propertyId: 'prop_1', huesped: 'Martín Gómez', fechaEntrada: `${mesActual}-05`, fechaSalida: `${mesActual}-10`, canal: 'Airbnb', importeCobrado: 450000, estado: 'confirmada', fechaCreacion: nowISO, fechaActualizacion: nowISO },
    { id: 'res_2', propertyId: 'prop_1', huesped: 'Laura Rossi', fechaEntrada: `${mesActual}-12`, fechaSalida: `${mesActual}-17`, canal: 'Booking', importeCobrado: 520000, estado: 'confirmada', fechaCreacion: nowISO, fechaActualizacion: nowISO },
    { id: 'res_3', propertyId: 'prop_2', huesped: 'Carlos Méndez', fechaEntrada: `${mesActual}-08`, fechaSalida: `${mesActual}-14`, canal: 'Directo', importeCobrado: 390000, estado: 'confirmada', fechaCreacion: nowISO, fechaActualizacion: nowISO },
    { id: 'res_4', propertyId: 'prop_3', huesped: 'Sofía Castro', fechaEntrada: `${mesActual}-18`, fechaSalida: `${mesActual}-23`, canal: 'Airbnb', importeCobrado: 610000, estado: 'confirmada', fechaCreacion: nowISO, fechaActualizacion: nowISO }
  ];

  const expenses = [
    { id: 'gas_1', propertyId: 'prop_1', bookingId: 'res_1', fecha: `${mesActual}-05`, categoria: 'Comisión Airbnb', importe: 67500, descripcion: 'Comisión de plataforma 15%', fechaCreacion: nowISO, fechaActualizacion: nowISO },
    { id: 'gas_2', propertyId: 'prop_1', bookingId: 'res_1', fecha: `${mesActual}-10`, categoria: 'Limpieza', importe: 25000, descripcion: 'Limpieza check-out', fechaCreacion: nowISO, fechaActualizacion: nowISO },
    { id: 'gas_3', propertyId: 'prop_1', bookingId: 'res_2', fecha: `${mesActual}-12`, categoria: 'Comisión Booking', importe: 93600, descripcion: 'Comisión de plataforma 18%', fechaCreacion: nowISO, fechaActualizacion: nowISO },
    { id: 'gas_4', propertyId: 'prop_1', bookingId: '', fecha: `${mesActual}-01`, categoria: 'Servicios', importe: 35000, descripcion: 'Wifi & Luz departamento', fechaCreacion: nowISO, fechaActualizacion: nowISO }
  ];

  return { properties, bookings, expenses };
}

const DEMO_PROP_NAMES = {
  prop_1: 'Depto Centro 2B',
  prop_2: 'Loft Palermo Soho',
  prop_3: 'Cabaña del Lago',
  prop_4: 'Studio Recoleta',
  prop_5: 'Casa Quinta Norte',
  prop_6: 'Dúplex Puerto Madero'
};

const DEMO_BOOKING_GUESTS = {
  res_1: 'Martín Gómez',
  res_2: 'Laura Rossi',
  res_3: 'Carlos Méndez',
  res_4: 'Sofía Castro'
};

const DEMO_EXPENSE_DESCS = {
  gas_1: 'Comisión de plataforma 15%',
  gas_2: 'Limpieza check-out',
  gas_3: 'Comisión de plataforma 18%',
  gas_4: 'Wifi & Luz departamento'
};

function isDemoSeedProperty(p) {
  if (!p || !DEMO_PROP_NAMES[p.id]) return false;
  if (p.nombre !== DEMO_PROP_NAMES[p.id]) return false;
  if (p.modalidad === 'largo_plazo' || Number(p.tarifaBase) > 0) return false;
  if (p.inquilinoNombre || p.fechaInicioContrato) return false;
  if (Array.isArray(p.icalFeeds) && p.icalFeeds.length > 0) return false;
  if (Array.isArray(p.pagosMensuales) && p.pagosMensuales.length > 0) return false;
  return true;
}

function isDemoSeedBooking(b) {
  if (!b || !DEMO_BOOKING_GUESTS[b.id]) return false;
  return b.huesped === DEMO_BOOKING_GUESTS[b.id] && b.origen !== 'ical';
}

function isDemoSeedExpense(e) {
  if (!e || !DEMO_EXPENSE_DESCS[e.id]) return false;
  return e.descripcion === DEMO_EXPENSE_DESCS[e.id];
}

/* === src/state/appState.js === */
const AppState = {
  properties: [],
  bookings: [],
  expenses: [],
  tickets: [],
  billingDocuments: [],
  freeContracts: [],
  settings: null,

  filters: {
    periodoFiltro: 'mes',
    estadisticasFilter: {
      preset: 'anio',
      desde: '',
      hasta: ''
    },
    globalFilter: {
      preset: 'mes',
      desde: '',
      hasta: '',
      propertyId: ''
    },
    excelSortCol: 'fecha',
    excelSortDir: 'desc'
  },

  ui: {
    activeTab: 'dashboard',
    propDetalleActualId: null,
    calFechaActual: new Date(),
    highlightedBookingId: null,
    contratoPropIdActual: null,
    editingArchivedContractId: null,
    resCalFecha: new Date(),
    resSelectStep: 0,
    tipoPagoReserva: 'total',
    tipoPagoTicket: 'total',
    currentTicketData: null,
    currentTicketId: null,
    chartDashInstance: null,
    chartInstances: {},
    lastTicketCanvas: null,
    dataVersion: 1,
    tabRenderedVersion: {}
  },

  _subscribers: new Set(),

  get rentals() {
    return this.bookings;
  },

  get contracts() {
    return this.properties.filter(p => p.contractDocument).map(p => p.contractDocument);
  },

  get inventory() {
    return this.properties.flatMap(p =>
      (p.contractDocument?.inventory?.items || []).map(it => ({ ...it, propertyId: p.id }))
    );
  },

  subscribe(fn) {
    this._subscribers.add(fn);
    return () => this._subscribers.delete(fn);
  },

  commit(slice = '*') {
    this.ui.dataVersion++;
    this._subscribers.forEach(fn => {
      try { fn(this, slice); } catch (e) { console.error('[AppState subscriber]', e); }
    });
  },

  loadAll() {
    const props = storageService.load(STORAGE_KEYS.PROPERTIES, []);
    const books = storageService.load(STORAGE_KEYS.BOOKINGS, []);
    const exps = storageService.load(STORAGE_KEYS.EXPENSES, []);

    this.properties = migrateProperties(Array.isArray(props) ? props : []);
    this.bookings = migrateBookings(Array.isArray(books) ? books : []);
    this.expenses = migrateExpenses(Array.isArray(exps) ? exps : []);
    this.tickets = storageService.load(STORAGE_KEYS.TICKETS, []) || [];
    const rawFreeContracts = storageService.load(STORAGE_KEYS.FREE_CONTRACTS, []);
    this.freeContracts = Array.isArray(rawFreeContracts) ? rawFreeContracts : [];
    const rawSettings = storageService.load(STORAGE_KEYS.SETTINGS, null);
    const legacyLocador = storageService.load(STORAGE_KEYS.LOCADOR, null);
    const legacyTheme = storageService.loadRaw(STORAGE_KEYS.THEME, null);
    const legacyFooter = storageService.loadRaw(STORAGE_KEYS.TICKET_FOOTER, null);
    this.settings = migrateSettings(rawSettings, legacyLocador, legacyTheme, legacyFooter);
    if (!rawSettings) storageService.save(STORAGE_KEYS.SETTINGS, this.settings);

    const rawBilling = storageService.load(STORAGE_KEYS.BILLING_DOCS, []);
    this.billingDocuments = migrateBillingDocuments(rawBilling, this.tickets);
    if ((!Array.isArray(rawBilling) || rawBilling.length === 0) && this.billingDocuments.length > 0) {
      storageService.save(STORAGE_KEYS.BILLING_DOCS, this.billingDocuments);
    }

    if (this._isUntouchedLegacySeed()) {
      this.properties = [];
      this.bookings = [];
      this.expenses = [];
      this.saveCore();
    } else {
      const cleanProps = this.properties.filter(p => !isDemoSeedProperty(p));
      const cleanBooks = this.bookings.filter(b => !isDemoSeedBooking(b));
      const cleanExps = this.expenses.filter(e => !isDemoSeedExpense(e));
      if (
        cleanProps.length !== this.properties.length ||
        cleanBooks.length !== this.bookings.length ||
        cleanExps.length !== this.expenses.length
      ) {
        this.properties = cleanProps;
        this.bookings = cleanBooks;
        this.expenses = cleanExps;
        this.saveCore();
      }
    }
  },

  _isUntouchedLegacySeed() {
    if (this.properties.length === 0) return false;
    const seedPropIds = new Set(['prop_1', 'prop_2', 'prop_3', 'prop_4', 'prop_5', 'prop_6']);
    const seedBookIds = new Set(['res_1', 'res_2', 'res_3', 'res_4']);
    const seedExpIds = new Set(['gas_1', 'gas_2', 'gas_3', 'gas_4']);
    const onlySeedProps = this.properties.every(
      p => seedPropIds.has(p.id) && p.fechaActualizacion === p.fechaCreacion && p.modalidad !== 'largo_plazo'
    );
    const onlySeedBooks = this.bookings.every(
      b => seedBookIds.has(b.id) && b.fechaActualizacion === b.fechaCreacion
    );
    const onlySeedExps = this.expenses.every(
      e => seedExpIds.has(e.id) && e.fechaActualizacion === e.fechaCreacion
    );
    return onlySeedProps && onlySeedBooks && onlySeedExps;
  },

  saveSettings(newSettings) {
    this.settings = {
      ...(this.settings || {}),
      ...newSettings,
      fechaActualizacion: new Date().toISOString()
    };
    storageService.save(STORAGE_KEYS.SETTINGS, this.settings);
    this.commit('settings');
  },

  saveBilling() {
    storageService.save(STORAGE_KEYS.BILLING_DOCS, this.billingDocuments);
    this.commit('billing');
  },

  saveFreeContracts() {
    storageService.save(STORAGE_KEYS.FREE_CONTRACTS, this.freeContracts);
    this.commit('freeContracts');
  },

  saveCore() {
    this.ui.dataVersion++;
    storageService.save(STORAGE_KEYS.PROPERTIES, this.properties);
    storageService.save(STORAGE_KEYS.BOOKINGS, this.bookings);
    storageService.save(STORAGE_KEYS.EXPENSES, this.expenses);
    this._subscribers.forEach(fn => {
      try { fn(this, 'core'); } catch (e) {}
    });
  },

  saveCoreDebounced: debounce(function () {
    AppState.saveCore();
  }, 250)
};

/* === src/cloud/cloudSyncService.js === */
let _client = null;
let _currentUser = null;
let _isSyncing = false;
let _syncPromise = null;
let _applyingRemote = false;
let _listeners = new Set();

function notifyStatus(extra = {}) {
  const status = {
    configured: isConfigured(),
    user: _currentUser,
    online: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
    syncing: _isSyncing,
    meta: loadMeta(),
    ...extra
  };
  _listeners.forEach(fn => {
    try { fn(status); } catch (_) {}
  });
}

function loadMeta() {
  return storageService.load(STORAGE_KEYS.SYNC_META, {
    everSynced: false,
    lastSyncAt: null,
    deletedBookingIds: [],
    deletedExpenseIds: []
  }) || {
    everSynced: false,
    lastSyncAt: null,
    deletedBookingIds: [],
    deletedExpenseIds: []
  };
}

function saveMeta(meta) {
  storageService.save(STORAGE_KEYS.SYNC_META, meta);
}

function isConfigured() {
  return Boolean(
    SUPABASE_CONFIG.url &&
    SUPABASE_CONFIG.publishableKey &&
    typeof window !== 'undefined' &&
    window.supabase &&
    typeof window.supabase.createClient === 'function'
  );
}

function getClient() {
  if (!isConfigured()) return null;
  if (!_client) {
    _client = window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
  }
  return _client;
}

function toTimestamp(iso) {
  const t = iso ? Date.parse(iso) : 0;
  return Number.isNaN(t) ? 0 : t;
}

function generateIcalToken() {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  }
  return Array.from({ length: 48 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
}

function propertyToRow(p, userId) {
  const contractData = {
    mesesContrato: p.mesesContrato || 24,
    aniosContrato: p.aniosContrato || 2,
    valorMensual: p.valorMensual || 0,
    fechaInicioContrato: p.fechaInicioContrato || '',
    fechaFinContrato: p.fechaFinContrato || '',
    ajusteFrecuencia: p.ajusteFrecuencia || 'Semestral',
    ajusteManual: p.ajusteManual ?? p.ajusteIndice ?? '',
    ajusteIndice: p.ajusteIndice || '',
    depositoGarantia: p.depositoGarantia || 0,
    inquilinoNombre: p.inquilinoNombre || '',
    inquilinoDni: p.inquilinoDni || '',
    inquilinoTel: p.inquilinoTel || '',
    inquilinoEmail: p.inquilinoEmail || '',
    ingresoPotencial: p.ingresoPotencial || 0,
    pagosMensuales: Array.isArray(p.pagosMensuales) ? p.pagosMensuales : [],
    contratosHistorial: Array.isArray(p.contratosHistorial) ? p.contratosHistorial : [],
    contratosArchivados: Array.isArray(p.contratosArchivados) ? p.contratosArchivados : [],
    contractDocument: p.contractDocument || null,
    fechaEliminacion: p.fechaEliminacion || null,
    giftcardColor: typeof p.giftcardColor === 'string' ? p.giftcardColor : '',
    giftcardOrder: typeof p.giftcardOrder === 'number' ? p.giftcardOrder : undefined
  };

  const row = {
    user_id: userId,
    id: p.id,
    nombre: p.nombre || 'Alojamiento',
    direccion: p.direccion || '',
    unidad: p.unidad || '',
    tipo: p.tipo || 'Apartamento',
    estado_operativo: p.estadoOperativo || 'activo',
    modalidad: p.modalidad === 'largo_plazo' ? 'largo_plazo' : 'temporario',
    tarifa_base: Number(p.tarifaBase) || 0,
    notas: p.notas || '',
    contract_data: contractData,
    ical_export_token: p.icalExportToken || generateIcalToken(),
    ical_export_enabled: p.icalExportEnabled !== false,
    created_at: p.fechaCreacion || new Date().toISOString(),
    updated_at: p.fechaActualizacion || p.fechaCreacion || new Date().toISOString()
  };

  return row;
}

function rowToProperty(row, feeds = []) {
  const cd = row.contract_data || {};
  const estadoOperativo = ['activo', 'mantenimiento', 'archivado'].includes(row.estado_operativo)
    ? row.estado_operativo
    : 'activo';

  return {
    id: row.id,
    nombre: row.nombre,
    direccion: row.direccion || '',
    unidad: row.unidad || '',
    tipo: row.tipo || 'Apartamento',
    estadoOperativo,
    activa: estadoOperativo === 'activo',
    modalidad: row.modalidad || 'temporario',
    tarifaBase: Number(row.tarifa_base) || 0,
    notas: row.notas || '',
    mesesContrato: cd.mesesContrato || 24,
    aniosContrato: cd.aniosContrato || 2,
    valorMensual: cd.valorMensual || 0,
    fechaInicioContrato: cd.fechaInicioContrato || '',
    fechaFinContrato: cd.fechaFinContrato || '',
    ajusteFrecuencia: cd.ajusteFrecuencia || 'Semestral',
    ajusteManual: cd.ajusteManual ?? cd.ajusteIndice ?? '',
    ajusteIndice: cd.ajusteIndice || '',
    depositoGarantia: cd.depositoGarantia || 0,
    inquilinoNombre: cd.inquilinoNombre || '',
    inquilinoDni: cd.inquilinoDni || '',
    inquilinoTel: cd.inquilinoTel || '',
    inquilinoEmail: cd.inquilinoEmail || '',
    ingresoPotencial: cd.ingresoPotencial || 0,
    pagosMensuales: Array.isArray(cd.pagosMensuales) ? cd.pagosMensuales : [],
    contratosHistorial: Array.isArray(cd.contratosHistorial) ? cd.contratosHistorial : [],
    contratosArchivados: Array.isArray(cd.contratosArchivados) ? cd.contratosArchivados : [],
    contractDocument: cd.contractDocument || null,
    fechaEliminacion: cd.fechaEliminacion || null,
    giftcardColor: typeof cd.giftcardColor === 'string' ? cd.giftcardColor : '',
    giftcardOrder: typeof cd.giftcardOrder === 'number' ? cd.giftcardOrder : undefined,
    icalExportToken: row.ical_export_token || '',
    icalExportEnabled: row.ical_export_enabled !== false,
    icalFeeds: feeds.filter(f => f.property_id === row.id),
    fechaCreacion: row.created_at,
    fechaActualizacion: row.updated_at
  };
}

function bookingToRow(b, userId) {
  return {
    user_id: userId,
    id: b.id,
    property_id: b.propertyId,
    huesped: b.huesped || '',
    cant_huespedes: Math.max(1, parseInt(b.cantHuespedes, 10) || 1),
    fecha_entrada: b.fechaEntrada,
    fecha_salida: b.fechaSalida,
    canal: b.canal || 'Directo',
    costo_total: Number(b.costoTotal) || 0,
    importe_cobrado: Number(b.importeCobrado) || 0,
    estado: b.estado === 'cancelado' ? 'cancelado' : 'confirmada',
    origen: b.origen === 'ical' ? 'ical' : 'manual',
    feed_id: b.feedId || null,
    external_uid: b.externalUid || null,
    external_summary: b.externalSummary || null,
    requiere_revision: Boolean(b.requiereRevision),
    created_at: b.fechaCreacion || new Date().toISOString(),
    updated_at: b.fechaActualizacion || b.fechaCreacion || new Date().toISOString()
  };
}

function rowToBooking(row) {
  return {
    id: row.id,
    propertyId: row.property_id,
    huesped: row.huesped || '',
    cantHuespedes: row.cant_huespedes || 1,
    fechaEntrada: row.fecha_entrada,
    fechaSalida: row.fecha_salida,
    canal: row.canal || 'Directo',
    costoTotal: Number(row.costo_total) || 0,
    importeCobrado: Number(row.importe_cobrado) || 0,
    estado: row.estado || 'confirmada',
    origen: row.origen || 'manual',
    feedId: row.feed_id || null,
    externalUid: row.external_uid || '',
    externalSummary: row.external_summary || '',
    requiereRevision: Boolean(row.requiere_revision),
    fechaCreacion: row.created_at,
    fechaActualizacion: row.updated_at
  };
}

function expenseToRow(e, userId) {
  return {
    user_id: userId,
    id: e.id,
    property_id: e.propertyId,
    booking_id: e.bookingId || '',
    categoria: e.categoria || 'Otros',
    importe: Number(e.importe) || 0,
    fecha: e.fecha,
    descripcion: e.descripcion || '',
    created_at: e.fechaCreacion || new Date().toISOString(),
    updated_at: e.fechaActualizacion || e.fechaCreacion || new Date().toISOString()
  };
}

function rowToExpense(row) {
  return {
    id: row.id,
    propertyId: row.property_id,
    bookingId: row.booking_id || '',
    categoria: row.categoria || 'Otros',
    importe: Number(row.importe) || 0,
    fecha: row.fecha,
    descripcion: row.descripcion || '',
    fechaCreacion: row.created_at,
    fechaActualizacion: row.updated_at
  };
}

function isUntouchedSeedData() {
  const seedPropIds = new Set(['prop_1', 'prop_2', 'prop_3', 'prop_4', 'prop_5', 'prop_6']);
  const seedBookIds = new Set(['res_1', 'res_2', 'res_3', 'res_4']);
  const seedExpIds = new Set(['gas_1', 'gas_2', 'gas_3', 'gas_4']);
  const onlySeedProps = AppState.properties.every(p => seedPropIds.has(p.id) && p.fechaActualizacion === p.fechaCreacion && p.modalidad !== 'largo_plazo');
  const onlySeedBooks = AppState.bookings.every(b => seedBookIds.has(b.id) && b.fechaActualizacion === b.fechaCreacion);
  const onlySeedExps = AppState.expenses.every(e => seedExpIds.has(e.id) && e.fechaActualizacion === e.fechaCreacion);
  return onlySeedProps && onlySeedBooks && onlySeedExps;
}

function mergeByTimestamp(localList, remoteList, toLocalFn, deletedIds = new Set()) {
  const map = new Map();
  remoteList.forEach(r => {
    const item = toLocalFn(r);
    if (!deletedIds.has(item.id)) map.set(item.id, item);
  });
  const toPush = [];
  localList.forEach(loc => {
    if (deletedIds.has(loc.id)) return;
    const rem = map.get(loc.id);
    if (!rem) {
      map.set(loc.id, loc);
      toPush.push(loc);
    } else if (toTimestamp(loc.fechaActualizacion) > toTimestamp(rem.fechaActualizacion)) {
      map.set(loc.id, {
        ...rem,
        ...loc,
        icalExportToken: loc.icalExportToken || rem.icalExportToken || '',
        icalFeeds: Array.isArray(rem.icalFeeds) && rem.icalFeeds.length > 0 ? rem.icalFeeds : (loc.icalFeeds || [])
      });
      toPush.push(map.get(loc.id));
    }
  });
  return { merged: Array.from(map.values()), toPush };
}

function hasOwnerOrFiscalData(s) {
  if (!s || typeof s !== 'object') return false;
  const o = s.owner || {};
  const f = s.fiscal || {};
  return Boolean(
    String(o.nombre || '').trim() ||
    String(o.telefono || '').trim() ||
    String(o.email || '').trim() ||
    String(o.direccion || '').trim() ||
    String(f.cuit || '').trim() ||
    String(f.ingresosBrutos || '').trim()
  );
}

function applyRemoteSettings(remoteSettings) {
  const migrated = migrateSettings(remoteSettings);
  _applyingRemote = true;
  AppState.settings = migrated;
  storageService.save(STORAGE_KEYS.SETTINGS, migrated);
  storageService.save(STORAGE_KEYS.TICKET_FOOTER, migrated.print?.defaultFooter || '');
  storageService.save(STORAGE_KEYS.LOCADOR, {
    nombre: migrated.owner?.nombre || '',
    telefono: migrated.owner?.telefono || '',
    email: migrated.owner?.email || '',
    domicilio: migrated.owner?.direccion || '',
    cuit: migrated.fiscal?.cuit || ''
  });
  AppState.commit('settings');
  _applyingRemote = false;
}

async function syncUserSettings(sb) {
  if (!sb || !_currentUser) return;
  try {
    let remoteUser = _currentUser;
    try {
      const { data: userRes } = await sb.auth.getUser();
      if (userRes?.user) {
        remoteUser = userRes.user;
        _currentUser = remoteUser;
      }
    } catch (_) {}

    const remoteSettings = remoteUser?.user_metadata?.rentarent_settings || null;
    const localSettings = AppState.settings || null;
    const remoteHasData = hasOwnerOrFiscalData(remoteSettings);
    const localHasData = hasOwnerOrFiscalData(localSettings);

    if (remoteSettings && (!localHasData && remoteHasData)) {
      applyRemoteSettings(remoteSettings);
      return;
    }
    if (localSettings && (localHasData && !remoteHasData)) {
      const { data: upRes } = await sb.auth.updateUser({ data: { rentarent_settings: localSettings } });
      if (upRes?.user) _currentUser = upRes.user;
      return;
    }
    if (remoteSettings && localSettings) {
      const remoteTs = toTimestamp(remoteSettings.fechaActualizacion);
      const localTs = toTimestamp(localSettings.fechaActualizacion);
      if (remoteTs > localTs) {
        applyRemoteSettings(remoteSettings);
      } else if (localTs > remoteTs) {
        const { data: upRes } = await sb.auth.updateUser({ data: { rentarent_settings: localSettings } });
        if (upRes?.user) _currentUser = upRes.user;
      }
      return;
    }
    if (!remoteSettings && localSettings && localHasData) {
      const { data: upRes } = await sb.auth.updateUser({ data: { rentarent_settings: localSettings } });
      if (upRes?.user) _currentUser = upRes.user;
    }
  } catch (_) {}
}

async function upsertBookingsWithFallback(sb, rows) {
  if (!rows || rows.length === 0) return { error: null, rejectedIds: [] };
  const { error } = await sb.from('bookings').upsert(rows, { onConflict: 'user_id,id' });
  if (!error) return { error: null, rejectedIds: [] };
  if (error.code === '23P01' || (error.message && error.message.includes('superponen'))) {
    const rejectedIds = [];
    for (const row of rows) {
      const { error: singleErr } = await sb.from('bookings').upsert(row, { onConflict: 'user_id,id' });
      if (singleErr) rejectedIds.push({ id: row.id, message: singleErr.message, code: singleErr.code });
    }
    return { error: null, rejectedIds };
  }
  return { error, rejectedIds: [] };
}

const cloudSyncService = {
  isConfigured,
  getClient,
  getUser() {
    return _currentUser;
  },
  getMeta: loadMeta,

  subscribe(fn) {
    _listeners.add(fn);
    return () => _listeners.delete(fn);
  },

  async init() {
    const sb = getClient();
    if (!sb) {
      notifyStatus();
      return null;
    }

    try {
      const { data } = await sb.auth.getSession();
      _currentUser = data?.session?.user || null;
    } catch (_) {
      _currentUser = null;
    }

    sb.auth.onAuthStateChange((_event, session) => {
      _currentUser = session?.user || null;
      notifyStatus();
    });

    AppState.subscribe((_state, slice) => {
      if (_applyingRemote) return;
      if (slice === 'core' && _currentUser) this.pushChangesDebounced();
      if (slice === 'settings' && _currentUser) this.pushSettingsDebounced();
    });

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('online', () => {
        notifyStatus();
        if (_currentUser) this.syncAll().catch(() => {});
      });
      window.addEventListener('offline', () => notifyStatus());

      const syncOnResume = () => {
        if (!_currentUser || _isSyncing) return;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
        const meta = loadMeta();
        if (Date.now() - toTimestamp(meta.lastSyncAt) < 10000) return;
        this.syncAll().catch(() => {});
      };

      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') syncOnResume();
        });
      }
      window.addEventListener('focus', syncOnResume);
      setInterval(() => {
        if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
        syncOnResume();
      }, 3 * 60 * 1000);
    }

    notifyStatus();
    if (_currentUser && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      this.syncAll().catch(() => {});
    }
    return _currentUser;
  },

  async signIn(email, password) {
    const sb = getClient();
    if (!sb) return { ok: false, message: 'SDK de Supabase no disponible offline.' };
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return { ok: false, message: error.message };
    _currentUser = data.user;
    notifyStatus();
    const syncRes = await this.syncAll();
    return { ok: true, user: data.user, syncRes };
  },

  async signUp(email, password) {
    const sb = getClient();
    if (!sb) return { ok: false, message: 'SDK de Supabase no disponible offline.' };
    const { data, error } = await sb.auth.signUp({ email, password });
    if (error) return { ok: false, message: error.message };
    if (data.session && data.user) {
      _currentUser = data.user;
      notifyStatus();
      await this.syncAll();
      return { ok: true, user: data.user, requiresConfirmation: false };
    }
    return { ok: true, user: data.user, requiresConfirmation: true };
  },

  async signOut() {
    const sb = getClient();
    if (sb) {
      try { await sb.auth.signOut(); } catch (_) {}
    }
    _currentUser = null;
    const meta = loadMeta();
    meta.everSynced = false;
    meta.lastSyncAt = null;
    saveMeta(meta);
    notifyStatus();
  },

  async syncAll(onAfterApply = null, { waitIfBusy = false } = {}) {
    const sb = getClient();
    if (!sb || !_currentUser) return { ok: false, reason: 'unauthenticated' };
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ok: false, offline: true };
    if (_isSyncing) {
      if (!waitIfBusy || !_syncPromise) return { ok: false, reason: 'busy' };
      try { await _syncPromise; } catch (_) {}
      if (_isSyncing) return { ok: false, reason: 'busy' };
    }

    _isSyncing = true;
    notifyStatus();

    const run = (async () => {
      try {
      const userId = _currentUser.id;
      const meta = loadMeta();

      // 1. Flush pending deletions first
      if (meta.deletedBookingIds?.length) {
        await sb.from('bookings').delete().eq('user_id', userId).in('id', meta.deletedBookingIds);
        meta.deletedBookingIds = [];
      }
      if (meta.deletedExpenseIds?.length) {
        await sb.from('expenses').delete().eq('user_id', userId).in('id', meta.deletedExpenseIds);
        meta.deletedExpenseIds = [];
      }

      // 2. Fetch remote snapshot
      const [propsRes, booksRes, expsRes, feedsRes] = await Promise.all([
        sb.from('properties').select('*').eq('user_id', userId),
        sb.from('bookings').select('*').eq('user_id', userId),
        sb.from('expenses').select('*').eq('user_id', userId),
        sb.from('ical_feeds').select('*').eq('user_id', userId).order('created_at', { ascending: true })
      ]);

      if (propsRes.error) throw propsRes.error;
      if (booksRes.error) throw booksRes.error;
      if (expsRes.error) throw expsRes.error;
      if (feedsRes.error) throw feedsRes.error;

      const remoteFeeds = feedsRes.data || [];
      const rawRemoteProps = propsRes.data || [];
      const rawRemoteBooks = booksRes.data || [];
      const rawRemoteExps = expsRes.data || [];

      const demoExpIds = rawRemoteExps.filter(r => isDemoSeedExpense(rowToExpense(r))).map(r => r.id);
      const demoBookIds = rawRemoteBooks.filter(r => isDemoSeedBooking(rowToBooking(r))).map(r => r.id);
      const demoPropIds = rawRemoteProps.filter(r => isDemoSeedProperty(rowToProperty(r, remoteFeeds))).map(r => r.id);

      if (demoExpIds.length > 0) {
        await sb.from('expenses').delete().eq('user_id', userId).in('id', demoExpIds);
      }
      if (demoBookIds.length > 0) {
        await sb.from('bookings').delete().eq('user_id', userId).in('id', demoBookIds);
      }
      if (demoPropIds.length > 0) {
        await sb.from('properties').delete().eq('user_id', userId).in('id', demoPropIds);
      }

      const demoExpSet = new Set(demoExpIds);
      const demoBookSet = new Set(demoBookIds);
      const demoPropSet = new Set(demoPropIds);

      const remoteProps = rawRemoteProps.filter(r => !demoPropSet.has(r.id));
      const remoteBooks = rawRemoteBooks.filter(r => !demoBookSet.has(r.id) && !demoPropSet.has(r.property_id));
      const remoteExps = rawRemoteExps.filter(r => !demoExpSet.has(r.id) && !demoPropSet.has(r.property_id));

      const localCleanProps = AppState.properties.filter(p => !isDemoSeedProperty(p));
      const localCleanBooks = AppState.bookings.filter(b => !isDemoSeedBooking(b));
      const localCleanExps = AppState.expenses.filter(e => !isDemoSeedExpense(e));

      const replaceSeedWithCloud = !meta.everSynced && remoteProps.length > 0 && isUntouchedSeedData();

      let finalProps, finalBooks, finalExps;

      if (replaceSeedWithCloud) {
        finalProps = remoteProps.map(r => rowToProperty(r, remoteFeeds));
        finalBooks = remoteBooks.map(rowToBooking);
        finalExps = remoteExps.map(rowToExpense);
      } else {
        const pMerge = mergeByTimestamp(localCleanProps, remoteProps, r => rowToProperty(r, remoteFeeds));
        const bMerge = mergeByTimestamp(localCleanBooks, remoteBooks, rowToBooking, new Set(meta.deletedBookingIds));
        const eMerge = mergeByTimestamp(localCleanExps, remoteExps, rowToExpense, new Set(meta.deletedExpenseIds));

        if (pMerge.toPush.length > 0) {
          const { data: upProps, error: upPErr } = await sb
            .from('properties')
            .upsert(pMerge.toPush.map(p => propertyToRow(p, userId)), { onConflict: 'user_id,id' })
            .select('*');
          if (upPErr) throw upPErr;
          (upProps || []).forEach(r => {
            const idx = pMerge.merged.findIndex(x => x.id === r.id);
            if (idx !== -1) {
              pMerge.merged[idx].icalExportToken = r.ical_export_token || pMerge.merged[idx].icalExportToken;
            }
          });
        }

        if (bMerge.toPush.length > 0) {
          const validPropIds = new Set(pMerge.merged.map(p => p.id));
          const rows = bMerge.toPush.filter(b => validPropIds.has(b.propertyId)).map(b => bookingToRow(b, userId));
          const { error: upBErr } = await upsertBookingsWithFallback(sb, rows);
          if (upBErr) throw upBErr;
        }

        if (eMerge.toPush.length > 0) {
          const validPropIds = new Set(pMerge.merged.map(p => p.id));
          const rows = eMerge.toPush.filter(e => validPropIds.has(e.propertyId)).map(e => expenseToRow(e, userId));
          if (rows.length > 0) {
            const { error: upEErr } = await sb.from('expenses').upsert(rows, { onConflict: 'user_id,id' });
            if (upEErr) throw upEErr;
          }
        }

        finalProps = pMerge.merged;
        finalBooks = bMerge.merged;
        finalExps = eMerge.merged;
      }

      _applyingRemote = true;
      AppState.properties = migrateProperties(finalProps);
      AppState.bookings = migrateBookings(finalBooks);
      AppState.expenses = migrateExpenses(finalExps);
      AppState.saveCore();
      _applyingRemote = false;

      await syncUserSettings(sb);

      meta.everSynced = true;
      meta.lastSyncAt = new Date().toISOString();
      saveMeta(meta);

      if (typeof onAfterApply === 'function') onAfterApply();
      if (typeof window !== 'undefined' && typeof window.onCloudDataApplied === 'function') {
        window.onCloudDataApplied();
      }

      return { ok: true, properties: finalProps.length, bookings: finalBooks.length, expenses: finalExps.length };
      } catch (err) {
        _applyingRemote = false;
        return { ok: false, message: err instanceof Error ? err.message : String(err) };
      } finally {
        _isSyncing = false;
        _syncPromise = null;
        notifyStatus();
      }
    })();
    _syncPromise = run;
    return run;
  },

  pushChangesDebounced: debounce(function () {
    cloudSyncService.pushLocalSnapshot().catch(() => {});
  }, 1400),

  pushSettingsDebounced: debounce(function () {
    cloudSyncService.pushSettings().catch(() => {});
  }, 800),

  async pushSettings() {
    const sb = getClient();
    if (!sb || !_currentUser) return { ok: false };
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ok: false, offline: true };
    if (!AppState.settings) return { ok: false };
    try {
      const { data, error } = await sb.auth.updateUser({
        data: { rentarent_settings: AppState.settings }
      });
      if (error) return { ok: false, message: error.message };
      if (data?.user) _currentUser = data.user;
      return { ok: true };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : String(err) };
    }
  },

  async pushLocalSnapshot() {
    const sb = getClient();
    if (!sb || !_currentUser || _isSyncing) return { ok: false };
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ok: false, offline: true };

    const userId = _currentUser.id;
    const validPropIds = new Set(AppState.properties.map(p => p.id));

    if (AppState.properties.length > 0) {
      const { data: upProps, error: pErr } = await sb
        .from('properties')
        .upsert(AppState.properties.map(p => propertyToRow(p, userId)), { onConflict: 'user_id,id' })
        .select('id, ical_export_token');
      if (pErr) return { ok: false, message: pErr.message };
      if (upProps) {
        _applyingRemote = true;
        let changed = false;
        upProps.forEach(r => {
          const p = AppState.properties.find(x => x.id === r.id);
          if (p && !p.icalExportToken && r.ical_export_token) {
            p.icalExportToken = r.ical_export_token;
            changed = true;
          }
        });
        if (changed) AppState.saveCore();
        _applyingRemote = false;
      }
    }

    const bookingRows = AppState.bookings.filter(b => validPropIds.has(b.propertyId)).map(b => bookingToRow(b, userId));
    await upsertBookingsWithFallback(sb, bookingRows);

    const expenseRows = AppState.expenses.filter(e => validPropIds.has(e.propertyId)).map(e => expenseToRow(e, userId));
    if (expenseRows.length > 0) {
      await sb.from('expenses').upsert(expenseRows, { onConflict: 'user_id,id' });
    }

    const meta = loadMeta();
    meta.lastSyncAt = new Date().toISOString();
    meta.everSynced = true;
    saveMeta(meta);
    notifyStatus();
    return { ok: true };
  },

  async pushDeleteBooking(id) {
    const meta = loadMeta();
    const sb = getClient();
    if (sb && _currentUser && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      const { error } = await sb.from('bookings').delete().eq('user_id', _currentUser.id).eq('id', id);
      if (!error) return { ok: true };
    }
    if (!meta.deletedBookingIds.includes(id)) meta.deletedBookingIds.push(id);
    saveMeta(meta);
    return { ok: true, queued: true };
  },

  async pushDeleteExpense(id) {
    const meta = loadMeta();
    const sb = getClient();
    if (sb && _currentUser && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      const { error } = await sb.from('expenses').delete().eq('user_id', _currentUser.id).eq('id', id);
      if (!error) return { ok: true };
    }
    if (!meta.deletedExpenseIds.includes(id)) meta.deletedExpenseIds.push(id);
    saveMeta(meta);
    return { ok: true, queued: true };
  },

  getExportUrl(prop) {
    if (!prop || !prop.icalExportToken) return '';
    return `${SUPABASE_CONFIG.url}/functions/v1/ical-export/${prop.icalExportToken}.ics`;
  },

  async ensurePropertyToken(propId) {
    await this.pushLocalSnapshot();
    const p = AppState.properties.find(x => x.id === propId);
    if (p && p.icalExportToken) return p.icalExportToken;
    const sb = getClient();
    if (!sb || !_currentUser) return '';
    const { data } = await sb
      .from('properties')
      .select('ical_export_token')
      .eq('user_id', _currentUser.id)
      .eq('id', propId)
      .maybeSingle();
    if (data?.ical_export_token && p) {
      _applyingRemote = true;
      p.icalExportToken = data.ical_export_token;
      AppState.saveCore();
      _applyingRemote = false;
      return data.ical_export_token;
    }
    return '';
  },

  async addIcalFeed(propertyId, canal, nombre, icalUrl) {
    const sb = getClient();
    if (!sb || !_currentUser) return { ok: false, message: 'Iniciá sesión en la nube para vincular calendarios externos.' };
    await this.ensurePropertyToken(propertyId);

    const { data, error } = await sb
      .from('ical_feeds')
      .insert({
        user_id: _currentUser.id,
        property_id: propertyId,
        canal,
        nombre: nombre || canal,
        ical_url: icalUrl
      })
      .select('*')
      .single();

    if (error) return { ok: false, message: error.message };

    const p = AppState.properties.find(x => x.id === propertyId);
    if (p) {
      _applyingRemote = true;
      if (!Array.isArray(p.icalFeeds)) p.icalFeeds = [];
      p.icalFeeds.push(data);
      AppState.saveCore();
      _applyingRemote = false;
    }

    const syncRes = await this.triggerIcalSync(propertyId, data.id);
    return { ok: true, feed: data, syncRes };
  },

  async removeIcalFeed(feedId, propertyId) {
    const sb = getClient();
    if (!sb || !_currentUser) return { ok: false, message: 'Iniciá sesión en la nube para administrar calendarios.' };
    await sb
      .from('bookings')
      .delete()
      .eq('user_id', _currentUser.id)
      .eq('feed_id', feedId)
      .eq('origen', 'ical')
      .eq('requiere_revision', true);

    const { error } = await sb
      .from('ical_feeds')
      .delete()
      .eq('user_id', _currentUser.id)
      .eq('id', feedId);
    if (error) return { ok: false, message: error.message };

    _applyingRemote = true;
    const p = AppState.properties.find(x => x.id === propertyId);
    if (p && Array.isArray(p.icalFeeds)) {
      p.icalFeeds = p.icalFeeds.filter(f => f.id !== feedId);
    }
    AppState.bookings = AppState.bookings.filter(
      b => !(b.feedId === feedId && b.origen === 'ical' && b.requiereRevision === true)
    );
    AppState.saveCore();
    _applyingRemote = false;
    return { ok: true };
  },

  async triggerIcalSync(propertyId = null, feedId = null) {
    const sb = getClient();
    if (!sb || !_currentUser) return { ok: false, message: 'Iniciá sesión en la nube primero.' };
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { ok: false, message: 'Sin conexión a internet. Se sincronizará automáticamente al reconectar.' };
    }

    const { data: sessData } = await sb.auth.getSession();
    const token = sessData?.session?.access_token;
    if (!token) return { ok: false, message: 'Sesión expirada. Volvé a iniciar sesión.' };

    const res = await fetch(`${SUPABASE_CONFIG.url}/functions/v1/ical-sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        'apikey': SUPABASE_CONFIG.publishableKey
      },
      body: JSON.stringify({ propertyId, feedId })
    });

    const payload = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
    if (!res.ok || !payload.ok) {
      return { ok: false, message: payload.error || `Error HTTP ${res.status}` };
    }

    await this.syncAll(null, { waitIfBusy: true });
    return { ok: true, ...payload };
  }
};

/* === src/inventory/inventoryService.js === */
const inventoryService = {
  getCategoryLabel(category) {
    return INVENTORY_CATEGORIES_ES[category] || category;
  },

  normalizeItem(raw = {}, idx = 0) {
    return {
      itemId: raw.itemId || `inv_${idx + 1}`,
      name: (raw.name || '').trim(),
      category: raw.category || 'furniture',
      quantity: Math.max(1, parseInt(raw.quantity, 10) || 1),
      condition: raw.condition || 'Muy bueno',
      loaned: Boolean(raw.loaned),
      returnNoticeDays: Math.max(1, parseInt(raw.returnNoticeDays, 10) || 10)
    };
  },

  getLoanedItems(items = []) {
    return items.filter(x => x.loaned);
  },

  formatAnnexText(items = []) {
    if (!items || items.length === 0) return '';
    return '\n\nANEXO I — INVENTARIO DEL INMUEBLE Y BIENES EN COMODATO:\n' + items.map((it, i) =>
      `  ${i + 1}. ${it.name} (${this.getCategoryLabel(it.category)}) — Estado: ${it.condition}${it.loaned ? ' [COMODATO - restitución ' + it.returnNoticeDays + ' días]' : ''}`
    ).join('\n');
  },

  formatActInventoryText(items = []) {
    if (!items || items.length === 0) return '  (Sin ítems registrados en inventario)';
    return items.map((it, i) =>
      `  ${i + 1}. ${it.name} (${this.getCategoryLabel(it.category)}) — Estado: ${it.condition}${it.loaned ? ' [EN COMODATO - restitución ' + it.returnNoticeDays + 'd]' : ''}`
    ).join('\n');
  }
};

/* === src/contracts/templates/contractTemplates.js === */
const LEASE_BASE_CLAUSES = [
  'OBJECT_USE',
  'TERM',
  'RENT_PRICE',
  'RENT_ADJUSTMENT',
  'PAYMENT_METHOD',
  'LATE_INTEREST',
  'PROHIBITIONS',
  'TAXES_UTILITIES',
  'PROPERTY_CONDITION',
  'BREACH',
  'NON_PAYMENT',
  'KEY_RETURN',
  'EARLY_TERMINATION',
  'DOMICILES',
  'JURISDICTION'
];

const CONTRACT_TEMPLATES = {
  LEASE_RESIDENTIAL: {
    templateId: 'tpl_ar_lease_residential',
    version: '2.1.0',
    legalFramework: 'CCYCN_DNU_70_2023',
    title: 'CONTRATO DE LOCACIÓN DE VIVIENDA — CCyCN / DNU N.° 70/2023',
    baseClauses: LEASE_BASE_CLAUSES,
    isAct: false
  },
  LEASE_COMMERCIAL: {
    templateId: 'tpl_ar_lease_commercial',
    version: '2.1.0',
    legalFramework: 'CCYCN_DNU_70_2023',
    title: 'CONTRATO DE LOCACIÓN COMERCIAL — CCyCN / DNU N.° 70/2023',
    baseClauses: LEASE_BASE_CLAUSES,
    isAct: false
  },
  LEASE_TEMPORARY: {
    templateId: 'tpl_ar_lease_temporary',
    version: '2.1.0',
    legalFramework: 'CCYCN_TEMP',
    title: 'CONTRATO DE LOCACIÓN TEMPORARIA — CCyCN',
    baseClauses: LEASE_BASE_CLAUSES,
    isAct: false
  },
  HANDOVER_ACT: {
    templateId: 'tpl_ar_handover_act',
    version: '1.0.0',
    legalFramework: 'CCYCN',
    title: 'ACTA DE ENTREGA DE INMUEBLE E INVENTARIO',
    baseClauses: [],
    isAct: true
  },
  RETURN_ACT: {
    templateId: 'tpl_ar_return_act',
    version: '1.0.0',
    legalFramework: 'CCYCN',
    title: 'ACTA DE DEVOLUCIÓN DE INMUEBLE Y LLAVES',
    baseClauses: [],
    isAct: true
  }
};

/* === src/contracts/clauses/baseClauses.js === */
const BASE_CLAUSES = {
  OBJECT_USE: {
    render: (doc) => ({
      titulo: 'OBJETO / DESTINO',
      body: `El/La "LOCADOR/A" cede en locación al "LOCATARIO/A", quien acepta ocupar en tal carácter, el inmueble ubicado en ${doc.property.address.street} ("${doc.property.name}"). El/La LOCATARIO/A se obliga a destinar el inmueble locado exclusivamente para ${doc.contractConfig.permittedUse}, no pudiendo ello ser modificado, ni aún en forma temporaria, sin el consentimiento expreso y por escrito del/la "LOCADOR/A".`
    })
  },
  TERM: {
    render: (doc, ctx) => ({
      titulo: 'PLAZO',
      body: `Las partes acuerdan que el plazo de vigencia de la locación será de ${doc.contractConfig.term.durationMonths} meses, a contar desde el día ${ctx.fIni}, por lo que su vencimiento se producirá de pleno derecho e indefectiblemente el día ${ctx.fFin}.`
    })
  },
  RENT_PRICE: {
    render: (doc, ctx) => ({
      titulo: 'PRECIO',
      body: `Las partes convienen un canon locativo de ${ctx.canon} mensuales, pagaderos por mes entero y adelantado entre el día ${ctx.pw.fromDay} y el día ${ctx.pw.toDay} de cada mes.`
    })
  },
  RENT_ADJUSTMENT: {
    render: (doc) => ({
      titulo: 'AJUSTE',
      body: `El canon locativo se actualizará de forma ${doc.financials.adjustment.frequency} conforme el criterio acordado manualmente entre las partes (${doc.financials.adjustment.index}), en los términos de la normativa vigente (DNU N.° 70/2023 y CCyCN). En caso de haberse pactado un índice oficial de referencia (como ICL del BCRA o IPC del INDEC), las partes verificarán manualmente su publicación oficial correspondiente al período inmediato anterior al ajuste, dejándose constancia escrita del nuevo monto resultante.`
    })
  },
  PAYMENT_METHOD: {
    render: (doc, ctx) => ({
      titulo: 'FECHA Y LUGAR DE PAGO',
      body: `El/La LOCATARIO/A se obliga a abonar el alquiler convenido por mes entero, entre el día ${ctx.pw.fromDay} y el día ${ctx.pw.toDay} de cada mes. El pago se efectuará por transferencia electrónica a la cuenta de titularidad del/la LOCADOR/A: ${ctx.pm.bankName}, CUIT ${ctx.pm.holderTaxId}, CBU/CVU/Alias ${ctx.pm.cbuOrCvu}. El/La LOCATARIO/A deberá enviar el comprobante de transferencia al correo electrónico declarado en el presente por el/la LOCADOR/A (${ctx.pm.receiptEmail}). En contrapartida, el/la LOCADOR/A extenderá el comprobante o factura electrónica correspondiente dentro de las 72 hs. (Res. N° 4004-E AFIP).`
    })
  },
  LATE_INTEREST: {
    render: (doc, ctx) => {
      const li = ctx.li;
      const pw = ctx.pw;
      let body = '';
      if (li.type === 'NONE') {
        body = `La mora en el pago de los alquileres se producirá de forma automática por el mero transcurso del tiempo a partir del día ${pw.toDay + 1} de cada mes y sin necesidad de interpelación previa. Las partes acuerdan expresamente que no se aplicarán intereses moratorios ni punitorios adicionales por atraso en el pago.`;
      } else if (li.type === 'DAILY_05' || li.type === 'DAILY_1') {
        const pctTxt = li.type === 'DAILY_05' ? 'cero coma cinco por ciento (0,5%)' : 'uno por ciento (1%)';
        body = `La mora en el pago de los alquileres se producirá de forma automática por el mero transcurso del tiempo y sin necesidad de interpelación ni gestión previa de ninguna naturaleza. Producida la mora, el/la LOCATARIO/A abonará los alquileres adeudados con más un interés punitorio equivalente al ${pctTxt} diario sobre el saldo adeudado, calculado desde el día 1° del mes en mora por cada día de atraso. Se otorga un plazo de gracia hasta el día ${pw.toDay} del mes en mora. El/La LOCADOR/A podrá rehusar el cobro del alquiler en mora sin el pago conjunto de este interés (Arts. 768, 790 y cc. CCyCN).`;
      } else {
        body = `La mora en el pago de los alquileres se producirá de forma automática por el mero transcurso del tiempo y sin necesidad de interpelación ni gestión previa de ninguna naturaleza. Producida la mora, el/la LOCATARIO/A abonará los alquileres adeudados con más un interés moratorio equivalente a la tasa activa para préstamos del Banco de la Nación Argentina, calculado desde el día 1° del mes en mora por cada día de atraso. Se otorga un plazo de gracia hasta el día ${pw.toDay} del mes en mora. El/La LOCADOR/A podrá rehusar el cobro del alquiler en mora sin el pago conjunto de este interés (Arts. 768, 790 y cc. CCyCN).`;
      }
      return { titulo: 'INTERESES', body };
    }
  },
  PROHIBITIONS: {
    render: () => ({
      titulo: 'PROHIBICIONES / INTRANSFERIBILIDAD',
      body: `El presente contrato de locación es intransferible. Le queda prohibido al LOCATARIO/A cederlo o subarrendarlo total o parcialmente, sin consentimiento del/la LOCADOR/A, ya sea en forma gratuita u onerosa, ni se podrá dar el inmueble en préstamo de uso, aunque sea gratuito, ni permitir su ocupación por terceros en ningún carácter —dicha restricción no alcanza a las modificaciones en la conformación del grupo familiar del/la LOCATARIO/A que pudieran suceder durante la relación locativa—. Asimismo, queda estrictamente prohibido usarlo indebidamente contrariando las leyes, ni darle otro destino que el establecido en los términos del artículo 1194 del Código Civil y Comercial de la Nación sin el consentimiento expreso del/la LOCADOR/A.`
    })
  },
  TAXES_UTILITIES: {
    render: (doc, ctx) => ({
      titulo: ctx.hasCondo ? 'IMPUESTOS / SERVICIOS / EXPENSAS' : 'IMPUESTOS Y SERVICIOS',
      body: ctx.hasCondo
        ? `Son obligaciones del/la LOCATARIO/A: a) El pago de los servicios públicos (luz, gas, agua, internet); b) Las expensas ordinarias; c) Transferir la titularidad de los servicios a su nombre dentro de los sesenta (60) días corridos desde la firma, y abonarlos hasta la fecha de entrega del inmueble. Son obligaciones del/la LOCADOR/A: a) Las expensas extraordinarias; b) El impuesto inmobiliario y tasas municipales que graven la propiedad; c) Las reparaciones necesarias para el normal uso del inmueble, salvo las ocasionadas por culpa del LOCATARIO/A; d) Notificar al LOCATARIO/A, con al menos 72 hs. de antelación, cualquier visita que quiera realizar al inmueble.`
        : `Son obligaciones del/la LOCATARIO/A: a) El pago de los servicios públicos (luz, gas, agua, internet); b) Transferir la titularidad de los servicios a su nombre dentro de los sesenta (60) días corridos desde la firma, y abonarlos hasta la fecha de entrega del inmueble. Son obligaciones del/la LOCADOR/A: a) El impuesto inmobiliario y cualquier otro tributo que grave la propiedad; b) Las reparaciones necesarias para el normal uso del inmueble, salvo las ocasionadas por culpa del LOCATARIO/A; c) Notificar al LOCATARIO/A, con al menos 72 hs. de antelación, cualquier visita que quiera realizar al inmueble.`
    })
  },
  PROPERTY_CONDITION: {
    render: (doc, ctx) => ({
      titulo: 'ESTADO DEL INMUEBLE',
      body: `El/La LOCATARIO/A declara que ha visitado el inmueble y comprobado que el mismo se encuentra desocupado y en buen estado de conservación. El/La LOCATARIO/A se obliga a preservar el inmueble y a restituirlo en iguales condiciones a las de recepción, salvo por el desgaste que se produzca por el normal uso de la cosa, en concordancia con los Arts. 1206 y 1207 del CCyCN. Serán a exclusivo cargo del/la LOCATARIO/A todas las reparaciones, reconstrucciones y/o refacciones que fueran menester realizar por su culpa o uso indebido, salvo las ocasionadas por fuerza mayor, hechos de terceros, vicios redhibitorios o por el normal uso de la cosa, que estarán a cargo del/la LOCADOR/A.${ctx.hasCondo ? ' El/La LOCATARIO/A declara conocer y aceptar el reglamento de copropiedad y su falta de cumplimiento será causal de rescisión.' : ''}`
    })
  },
  BREACH: {
    render: () => ({
      titulo: 'INCUMPLIMIENTO',
      body: `La violación por parte del/la LOCATARIO/A de cualquiera de las obligaciones que asume en el presente dará derecho al/la LOCADOR/A para optar entre exigir su cabal cumplimiento o dar por resuelto el presente contrato y exigir el inmediato desalojo del inmueble con el pago de los daños y perjuicios pertinentes.`
    })
  },
  NON_PAYMENT: {
    render: () => ({
      titulo: 'FALTA DE PAGO',
      body: `La falta de pago de dos (2) meses de alquiler consecutivos dará derecho al/la LOCADOR/A a considerar irrevocablemente rescindido el presente contrato de locación, pudiendo pedir el desalojo del bien y con derecho a reclamar las pérdidas e intereses que ocasione el incumplimiento.`
    })
  },
  KEY_RETURN: {
    render: () => ({
      titulo: 'ENTREGA DE LLAVES',
      body: `Al vencimiento del contrato, el/la LOCATARIO/A deberá devolver las llaves al/la LOCADOR/A. La recepción por parte del/la LOCADOR/A del inmueble locado, aún sin reserva alguna de su parte, no importará conformidad con el estado del inmueble, por lo que el/la LOCATARIO/A deberá requerir comprobante escrito de recepción en el que conste expresamente dicha circunstancia para su liberación.`
    })
  },
  EARLY_TERMINATION: {
    render: () => ({
      titulo: 'RESOLUCIÓN ANTICIPADA',
      body: `De acuerdo a lo establecido en el art. 1220 del Código Civil y Comercial de la Nación, el/la LOCATARIO/A puede resolver el contrato en cualquier momento, sin costo alguno de su parte, si el/la LOCADOR/A incumple la obligación de conservar el inmueble con aptitud para el uso y goce convenido, salvo cuando el daño haya sido ocasionado directa o indirectamente por el locatario; o por la garantía de evicción o la de vicios redhibitorios. Asimismo, el/la LOCATARIO/A podrá resolver la contratación en cualquier momento, mediante notificación fehaciente al/la LOCADOR/A, abonando en concepto de indemnización el equivalente al diez por ciento (10%) del saldo del canon locativo futuro, calculado desde la fecha de la notificación de la rescisión hasta la fecha de finalización pactada en el presente contrato (art. 1221 CCyCN, texto según DNU N.° 70/2023).`
    })
  },
  DOMICILES: {
    render: (doc, ctx) => ({
      titulo: 'DOMICILIOS DE LAS PARTES',
      body: `Las partes establecen los siguientes domicilios para todo lo relativo al presente contrato: a) LOCADOR/A — ${ctx.loc.legalAddress}; correo electrónico: ${ctx.loc.email}; b) LOCATARIO/A — en el inmueble locado; correo electrónico: ${ctx.inq.email}. Asimismo, LAS PARTES acuerdan habilitar las notificaciones por correo electrónico con acuse de recibo dirigido a las casillas declaradas, reconociéndoles plena validez cuando el remitente conserve constancia de envío y recepción.`
    })
  },
  JURISDICTION: {
    render: (doc, ctx) => ({
      titulo: 'JURISDICCIÓN',
      body: `Las partes se someten a la jurisdicción y competencia de los Tribunales Ordinarios con asiento en la jurisdicción del inmueble locado (${ctx.ciudad}), con expresa renuncia a cualquier otro fuero y/o jurisdicción que pudiera corresponderles.`
    })
  }
};

/* === src/contracts/clauses/clauseLibrary.js === */
const CLAUSE_LIBRARY = {
  SECURITY_DEPOSIT: {
    priority: 100,
    render: (doc, v) => ({
      titulo: 'DEPÓSITO EN GARANTÍA',
      body: `En garantía de las obligaciones contraídas mediante este contrato, el/la LOCATARIO/A da en depósito al/la LOCADOR/A la suma equivalente a ${fmtMonto(v.amount || 0)}, la cual será restituida al finalizar la locación previa verificación del estado del inmueble, cancelación de los servicios públicos y cumplimiento de todas las obligaciones a su cargo.`
    })
  },
  MAX_OCCUPANTS: {
    priority: 110,
    render: (doc, v) => ({
      titulo: 'OCUPANTES',
      body: `El inmueble será habitado únicamente por el/la LOCATARIO/A y su grupo familiar conviviente, hasta un máximo de ${v.maxOccupants || 3} ocupantes. Cualquier cambio en la composición del grupo conviviente deberá ser notificado fehacientemente al/la LOCADOR/A.`
    })
  },
  AUTO_RENEWAL: {
    priority: 120,
    render: (doc, v) => ({
      titulo: 'PRÓRROGA',
      body: `Si al vencimiento ninguna de las partes hubiere notificado fehacientemente su voluntad de no renovar con ${v.nonRenewalNoticeDays || 60} días de anticipación como mínimo, el contrato podrá prorrogarse de común acuerdo por escrito bajo las mismas condiciones, salvo el precio, que se actualizará conforme a la pauta pactada entre las partes.`
    })
  },
  CONDOMINIUM_RULES: {
    priority: 125,
    affectsBase: true
  },
  INVENTORY: {
    priority: 130,
    render: () => ({
      titulo: 'INVENTARIO',
      body: `Como Anexo I del presente contrato se adjunta inventario detallado del estado del inmueble y bienes muebles incluidos en la locación, el cual forma parte integrante del presente instrumento y es suscripto por ambas partes. El/La LOCATARIO/A se obliga a devolver el inmueble y los bienes en el estado consignado en dicho inventario, salvo el deterioro propio del uso normal y el transcurso del tiempo.`
    })
  },
  COMMODITY_LOAN: {
    priority: 140,
    render: (doc, v) => {
      const loanedNames = doc.inventory.items.filter(x => x.loaned).map(x => x.name).join(', ') || 'los bienes detallados como comodato en el Anexo I';
      return {
        titulo: 'BIENES ENTREGADOS EN PRÉSTAMO DE USO (COMODATO)',
        body: `Las partes dejan expresa constancia de que ${loanedNames} son entregados por el/la LOCADOR/A en carácter de préstamo de uso gratuito o comodato, manteniendo éste en todo momento su exclusiva propiedad. El/La LOCADOR/A podrá requerir su restitución durante la vigencia del contrato mediante notificación fehaciente, debiendo el/la LOCATARIO/A entregarlos dentro de los ${v.defaultReturnNoticeDays || 10} días corridos de recibida la comunicación.`
      };
    }
  },
  PROPERTY_FOR_SALE: {
    priority: 150,
    render: (doc, v) => ({
      titulo: 'INMUEBLE OFRECIDO EN VENTA',
      body: `El/La LOCATARIO/A declara conocer y aceptar que el inmueble se encuentra actualmente ofrecido en venta. En caso de concretarse una operación de compraventa durante la vigencia del presente contrato, las partes acuerdan expresamente que la locación quedará resuelta, obligándose el/la LOCATARIO/A a restituir el inmueble libre de ocupantes y efectos personales dentro del plazo de ${v.noticeDays || 60} días corridos de recibida la notificación fehaciente correspondiente.`
    })
  },
  PRECARIOUS_PARKING: {
    priority: 160,
    render: (doc, v) => ({
      titulo: 'USO DE ESPACIO PARA ESTACIONAMIENTO',
      body: `Las partes dejan expresa constancia de que el inmueble locado no posee cochera propia ni derecho alguno de uso exclusivo sobre espacio destinado a estacionamiento. No obstante ello, el/la LOCADOR/A autoriza al/la LOCATARIO/A, en carácter de préstamo gratuito y precario, el uso de un espacio lindante al inmueble. Dicho permiso no integra el objeto de la locación ni constituye derecho adquirido alguno, pudiendo el/la LOCADOR/A revocarlo en cualquier momento mediante simple notificación, debiendo liberarse el espacio dentro del plazo máximo de ${v.revokeHours || 48} horas de recibida la comunicación.`
    })
  },
  PETS_ALLOWED: {
    priority: 170,
    render: () => ({
      titulo: 'TENENCIA DE MASCOTAS',
      body: `El/La LOCADOR/A autoriza expresamente la tenencia de mascota doméstica en el inmueble locado, asumiendo el/la LOCATARIO/A total y exclusiva responsabilidad por cualquier daño material en el inmueble, higiene, olores o ruidos molestos hacia vecinos o consorcistas.`
    })
  },
  PETS_PROHIBITED: {
    priority: 171,
    render: () => ({
      titulo: 'PROHIBICIÓN DE MASCOTAS',
      body: `Queda expresamente prohibida la tenencia permanente o transitoria de todo tipo de mascotas o animales en el inmueble locado, siendo su incumplimiento causal suficiente de resolución contractual por culpa del/la LOCATARIO/A.`
    })
  },
  NO_SMOKING: {
    priority: 180,
    render: () => ({
      titulo: 'PROHIBICIÓN DE FUMAR',
      body: `Queda estrictamente prohibido fumar tabaco o sustancias similares dentro de los ambientes cerrados del inmueble locado, obligándose el/la LOCATARIO/A a responder por los daños en paredes, cortinados o mobiliario derivados de su incumplimiento.`
    })
  },
  POOL_MAINTENANCE: {
    priority: 190,
    render: () => ({
      titulo: 'MANTENIMIENTO DE PISCINA',
      body: `Durante toda la vigencia de la locación, el mantenimiento químico, filtrado y limpieza periódica de la piscina correrá por exclusiva cuenta y cargo del/la LOCATARIO/A, debiendo mantener el agua en condiciones óptimas y evitar daños en el sistema de bombeo.`
    })
  },
  GARDEN_MAINTENANCE: {
    priority: 195,
    render: () => ({
      titulo: 'MANTENIMIENTO DE JARDÍN',
      body: `El cuidado, riego y corte periódico de césped del jardín, parque y espacios verdes del inmueble estará a exclusivo cargo del/la LOCATARIO/A durante toda la vigencia contractual.`
    })
  },
  GUARANTOR_PERSON: {
    priority: 200,
    render: (doc) => {
      const g = doc.parties.guarantors[0];
      return {
        titulo: 'FIADOR PERSONAL',
        body: `Se constituye en fiador solidario, liso, llano y principal pagador de todas las obligaciones emergentes del presente contrato ${g ? g.fullName + ' (DNI ' + (g.taxIds[0]?.value || '') + ', con domicilio en ' + g.legalAddress + ')' : '[NOMBRE Y DNI DEL FIADOR]'}, con expresa renuncia a los beneficios de excusión, división e interpelación previa, subsistiendo su fianza aún después de vencido el plazo hasta la efectiva restitución del inmueble.`
      };
    }
  },
  GUARANTY_PROPERTY: {
    priority: 210,
    render: (doc) => {
      const g = doc.parties.guarantors[0];
      return {
        titulo: 'GARANTÍA PROPIETARIA',
        body: `En respaldo del fiel cumplimiento de todas las obligaciones locativas, el garante afecta el inmueble de su propiedad sito en ${g?.legalAddress || '[DIRECCIÓN / MATRÍCULA CATASTRAL EN GARANTÍA]'}, obligándose a no enajenarlo, gravarlo ni disminuir su solvencia patrimonial durante la vigencia del contrato y hasta la total restitución del bien locado.`
      };
    }
  },
  ELECTRONIC_SIGNATURE: {
    priority: 220,
    render: (doc, v) => ({
      titulo: 'FIRMA ELECTRÓNICA Y DOMICILIO ELECTRÓNICO',
      body: `Las Partes reconocen y aceptan expresamente que el presente contrato queda perfeccionado mediante firma electrónica, en los términos de los ${v.ccycnRef || 'artículos 286 y 288 del Código Civil y Comercial de la Nación'} y de la ${v.lawRef || 'Ley N.° 25.506 (art. 5)'}. A todos los efectos del presente contrato —incluidas notificaciones, intimaciones y comunicaciones fehacientes—, se tiene por constituido el domicilio electrónico de cada Parte en las direcciones de correo electrónico declaradas, reputándose válidas y subsistentes mientras no se notifique fehacientemente su modificación.`
    })
  },
  CUSTOM_CLAUSE: {
    priority: 300,
    render: (doc, v) => ({
      titulo: (v?.title || 'CLÁUSULA ADICIONAL').toUpperCase(),
      body: v?.body || '[COMPLETAR]'
    })
  }
};

/* === src/contracts/generators/contractBuilder.js === */
function buildContractDocument(p, formInput) {
  const docType = formInput.docType || 'LEASE_RESIDENTIAL';
  const tpl = CONTRACT_TEMPLATES[docType] || CONTRACT_TEMPLATES.LEASE_RESIDENTIAL;
  const loc = formInput.locador || {};
  const inq = formInput.inquilino || {};
  const fiador = formInput.fiador || {};
  const pagoDesde = Math.max(1, parseInt(formInput.pagoDesde, 10) || 1);
  const pagoHasta = Math.max(pagoDesde, parseInt(formInput.pagoHasta, 10) || 10);
  const ocupantes = Math.max(1, parseInt(formInput.ocupantes, 10) || 3);
  const tipoIntereses = formInput.tipoIntereses || 'BNA_ACTIVE_RATE';
  const invItems = Array.isArray(formInput.inventoryItems) ? formInput.inventoryItems : [];
  const checkboxClauses = Array.isArray(formInput.checkboxClauses) ? formInput.checkboxClauses : [];
  const customClauses = Array.isArray(formInput.customClauses) ? formInput.customClauses : [];

  const hasCondo = checkboxClauses.find(c => c.clauseId === 'CONDOMINIUM_RULES')?.enabled ?? true;
  const hasInvClause = checkboxClauses.find(c => c.clauseId === 'INVENTORY')?.enabled || invItems.length > 0;
  const hasElecSig = checkboxClauses.find(c => c.clauseId === 'ELECTRONIC_SIGNATURE')?.enabled || false;
  const prevVer = p.contractDocument?.metadata?.version || 0;

  return {
    schemaVersion: CONTRACT_SCHEMA_VERSION,
    metadata: {
      documentId: p.contractDocument?.metadata?.documentId || ('doc_' + p.id),
      documentType: docType,
      documentName: formInput.documentName || p.contractDocument?.metadata?.documentName || '',
      documentNumber: 'RR-' + new Date().getFullYear() + '-' + String(p.id).replace(/[^0-9]/g, '').slice(-4).padStart(4, '0'),
      version: prevVer + 1,
      status: 'DRAFT',
      templateRef: {
        templateId: tpl.templateId,
        templateVersion: tpl.version,
        legalFramework: tpl.legalFramework
      },
      jurisdiction: {
        country: 'AR',
        province: '',
        city: loc.ciudad || '[CIUDAD / JURISDICCIÓN]'
      },
      createdAt: p.contractDocument?.metadata?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      documentHash: null
    },
    parties: {
      landlords: [{
        partyId: 'pty_loc_1',
        personType: 'INDIVIDUAL',
        fullName: loc.nombre || '[NOMBRE Y APELLIDO DEL LOCADOR/A]',
        taxIds: [
          { type: 'DNI', value: loc.dni || '[DNI LOCADOR]' },
          { type: 'CUIT', value: loc.cuit || '[CUIT/CUIL LOCADOR]' }
        ],
        legalAddress: loc.domicilio || '[DOMICILIO LEGAL LOCADOR]',
        email: loc.email || '[EMAIL LOCADOR]'
      }],
      tenants: [{
        partyId: 'pty_inq_1',
        personType: 'INDIVIDUAL',
        fullName: p.inquilinoNombre || '[NOMBRE Y APELLIDO DEL LOCATARIO/A]',
        taxIds: [
          { type: 'DNI', value: p.inquilinoDni || '[DNI LOCATARIO]' },
          { type: 'CUIT', value: inq.cuit || '[CUIT/CUIL LOCATARIO]' }
        ],
        legalAddress: 'Inmueble locado',
        email: inq.email || p.inquilinoEmail || '[EMAIL LOCATARIO]'
      }],
      guarantors: fiador.nombre ? [{
        partyId: 'pty_fia_1',
        personType: 'INDIVIDUAL',
        fullName: fiador.nombre,
        taxIds: [{ type: 'DNI', value: fiador.dni || '[DNI FIADOR]' }],
        legalAddress: fiador.domicilio || '[DOMICILIO / INMUEBLE EN GARANTÍA]',
        email: '',
        guarantyType: checkboxClauses.find(c => c.clauseId === 'GUARANTY_PROPERTY')?.enabled ? 'REAL_ESTATE' : 'PERSONAL_SURETY'
      }] : []
    },
    property: {
      propertyId: p.id,
      name: p.nombre,
      type: p.tipo || 'Apartamento',
      address: { street: p.direccion || '[DIRECCIÓN DEL INMUEBLE]', number: '', city: loc.ciudad || '', province: '', country: 'AR' },
      hasCondominium: hasCondo
    },
    financials: {
      currency: 'ARS',
      monthlyRent: p.valorMensual || 0,
      paymentWindow: { fromDay: pagoDesde, toDay: pagoHasta },
      paymentMethod: {
        type: 'BANK_TRANSFER',
        bankName: loc.banco || '[BANCO / BILLETERA]',
        holderTaxId: loc.cuit || '[CUIT LOCADOR]',
        cbuOrCvu: loc.cbu || '[CBU / CVU / ALIAS]',
        receiptEmail: loc.email || '[EMAIL LOCADOR]'
      },
      adjustment: {
        enabled: true,
        frequency: (p.ajusteFrecuencia || 'Semestral').toLowerCase(),
        index: p.ajusteManual || p.ajusteIndice || 'Criterio pactado manualmente entre las partes'
      },
      lateInterest: {
        type: tipoIntereses,
        ratePct: tipoIntereses === 'DAILY_05' ? 0.5 : (tipoIntereses === 'DAILY_1' ? 1 : null),
        graceDaysUntil: pagoHasta
      }
    },
    contractConfig: {
      term: {
        startDate: p.fechaInicioContrato || '',
        endDate: p.fechaFinContrato || '',
        durationMonths: p.mesesContrato || ((p.aniosContrato || 2) * 12)
      },
      permittedUse: docType === 'LEASE_COMMERCIAL' ? 'uso comercial o profesional' : (docType === 'LEASE_TEMPORARY' ? 'alojamiento temporario turístico' : 'vivienda familiar'),
      maxOccupants: ocupantes,
      earlyTermination: { enabled: true, penaltyPctRemaining: 10, legalBasis: 'ART_1221_CCYCN_DNU_70_2023' },
      breachDefaultMonths: 2,
      landlordInspectionNoticeHours: 72,
      electronicNotifications: true
    },
    inventory: {
      enabled: hasInvClause,
      generalCondition: 'Bueno',
      items: invItems,
      photos: []
    },
    clauses: [...checkboxClauses, ...customClauses],
    attachments: Array.isArray(formInput.attachments)
      ? formInput.attachments
      : (Array.isArray(p.contractDocument?.attachments) ? p.contractDocument.attachments : []),
    annexes: hasInvClause ? [{ annexId: 'anx_1', type: 'INVENTORY', title: 'Anexo I — Inventario y Bienes en Comodato', included: true }] : [],
    signatures: {
      mode: hasElecSig ? 'ELECTRONIC' : 'HANDWRITTEN',
      status: 'PENDING',
      signers: [
        { signerId: 'sig_1', partyId: 'pty_loc_1', role: 'LANDLORD', fullName: loc.nombre || '[LOCADOR/A]', taxId: loc.dni || '[DNI]', signatureStatus: 'PENDING' },
        { signerId: 'sig_2', partyId: 'pty_inq_1', role: 'TENANT', fullName: p.inquilinoNombre || '[LOCATARIO/A]', taxId: p.inquilinoDni || '[DNI]', signatureStatus: 'PENDING' }
      ]
    }
  };
}

/* === src/contracts/generators/documentRenderer.js === */
const DOCUMENT_RENDERER = {
  renderAct(doc, tpl, ctx) {
    const isReturn = doc.metadata.documentType === 'RETURN_ACT';
    const invTxt = inventoryService.formatActInventoryText(doc.inventory.items);
    return `${tpl.title}
Doc. N° ${doc.metadata.documentNumber} (v${doc.metadata.version})

En la Ciudad de ${ctx.ciudad}, a los ${ctx.diaHoy} días del mes de ${ctx.mesHoy} del año ${ctx.anioHoy}, entre ${ctx.loc.fullName}, DNI N° ${ctx.locDni}, CUIT/CUIL ${ctx.locCuit}, con domicilio en ${ctx.loc.legalAddress}, en lo sucesivo denominado/a "LOCADOR/A", y ${ctx.inq.fullName}, DNI N° ${ctx.inqDni}, CUIT/CUIL ${ctx.inqCuit}, en adelante denominado/a "LOCATARIO/A", respecto del inmueble sito en ${doc.property.address.street} ("${doc.property.name}"), dejan formal constancia de la ${isReturn ? 'RESTITUCIÓN DEL INMUEBLE Y ENTREGA DE LLAVES' : 'ENTREGA DE POSESIÓN Y LLAVES'} en estado general "${doc.inventory.generalCondition}".

DETALLE DE INVENTARIO Y ESTADO VERIFICADO:
${invTxt}

${isReturn
  ? 'La recepción del inmueble y sus llaves por parte del/la LOCADOR/A no importará conformidad definitiva hasta tanto se verifiquen los consumos de servicios públicos pendientes de facturación y el funcionamiento integral de las instalaciones.'
  : 'El/La LOCATARIO/A declara haber verificado el estado del inmueble, sus instalaciones y los bienes detallados precedentemente, recibiéndolos de plena conformidad y obligándose a restituirlos en iguales condiciones al finalizar la locación, salvo el desgaste normal por el buen uso y el transcurso del tiempo.'}

En prueba de conformidad, se firman dos (2) ejemplares de un mismo tenor y a un solo efecto.

LOCADOR/A: ${ctx.loc.fullName} — DNI ${ctx.locDni}
Firma: ______________________________

LOCATARIO/A: ${ctx.inq.fullName} — DNI ${ctx.inqDni}
Firma: ______________________________`;
  },

  render(doc) {
    const loc = doc.parties.landlords[0];
    const inq = doc.parties.tenants[0];
    const hoy = new Date();
    const ctx = {
      loc,
      inq,
      locDni: loc.taxIds.find(t => t.type === 'DNI')?.value || '',
      locCuit: loc.taxIds.find(t => t.type === 'CUIT')?.value || '',
      inqDni: inq.taxIds.find(t => t.type === 'DNI')?.value || '',
      inqCuit: inq.taxIds.find(t => t.type === 'CUIT')?.value || '',
      ciudad: doc.metadata.jurisdiction.city,
      fIni: doc.contractConfig.term.startDate ? formatFechaAR(doc.contractConfig.term.startDate) : '[FECHA INICIO]',
      fFin: doc.contractConfig.term.endDate ? formatFechaAR(doc.contractConfig.term.endDate) : '[FECHA FIN]',
      canon: doc.financials.monthlyRent ? fmtMonto(doc.financials.monthlyRent) : '$ [VALOR MENSUAL]',
      pw: doc.financials.paymentWindow,
      pm: doc.financials.paymentMethod,
      li: doc.financials.lateInterest,
      hasCondo: doc.property.hasCondominium,
      diaHoy: hoy.getDate(),
      mesHoy: hoy.toLocaleDateString('es-AR', { month: 'long' }),
      anioHoy: hoy.getFullYear()
    };

    const tpl = CONTRACT_TEMPLATES[doc.metadata.documentType] || CONTRACT_TEMPLATES.LEASE_RESIDENTIAL;
    if (tpl.isAct) return this.renderAct(doc, tpl, ctx);

    const clausulas = tpl.baseClauses.map(id => BASE_CLAUSES[id].render(doc, ctx));

    doc.clauses.forEach(c => {
      if (!c.enabled) return;
      const def = CLAUSE_LIBRARY[c.clauseId];
      if (!def || def.affectsBase) return;
      if (c.clauseId === 'CUSTOM_CLAUSE' && !c.variables?.title && !c.variables?.body) return;
      clausulas.push(def.render(doc, c.variables || {}));
    });

    const bodyNumerado = clausulas
      .map((cl, idx) => `${ordinalEspanol(idx + 1)} (${cl.titulo}): ${cl.body}`)
      .join('\n\n');

    const anexoTxt = inventoryService.formatAnnexText(doc.inventory.items);

    return `${tpl.title}
Doc. N° ${doc.metadata.documentNumber} (v${doc.metadata.version})

En la Ciudad de ${ctx.ciudad}, a los ${ctx.diaHoy} días del mes de ${ctx.mesHoy} del año ${ctx.anioHoy}, entre ${loc.fullName}, DNI N° ${ctx.locDni}, CUIT/CUIL ${ctx.locCuit}, con domicilio en ${loc.legalAddress}, correo electrónico ${loc.email}, en lo sucesivo denominado/a como "LOCADOR/A" por una parte, y por la otra ${inq.fullName}, DNI N° ${ctx.inqDni}, CUIT/CUIL ${ctx.inqCuit}, con domicilio en el inmueble locado, correo electrónico ${inq.email}, en adelante denominado/a como "LOCATARIO/A", convienen en celebrar el presente contrato de LOCACIÓN, sujeto a las siguientes cláusulas y a las disposiciones del Código Civil y Comercial de la Nación:

${bodyNumerado}${anexoTxt}

En prueba de conformidad, previa lectura y ratificación, se firman ejemplares de un mismo tenor y a un solo efecto, en ${ctx.ciudad} a los ${ctx.diaHoy} días del mes de ${ctx.mesHoy} del año ${ctx.anioHoy}.

LOCADOR/A: ${loc.fullName} — DNI ${ctx.locDni} — CUIT/CUIL ${ctx.locCuit}
Firma: ______________________________

LOCATARIO/A: ${inq.fullName} — DNI ${ctx.inqDni} — CUIT/CUIL ${ctx.inqCuit}
Firma: ______________________________`;
  }
};

/* === src/contracts/generators/pdfExporter.js === */
const pdfExporter = {
  copyText(text, onSuccess, fallbackFn) {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        if (onSuccess) onSuccess();
      }).catch(() => {
        if (fallbackFn) fallbackFn();
      });
    } else if (fallbackFn) {
      fallbackFn();
    }
  },

  downloadTxt(text, propName) {
    const safeName = (propName || 'Alquiler').replace(/[^a-zA-Z0-9_-]/g, '_');
    downloadBlob(text, `Contrato_${safeName}.txt`, 'text/plain;charset=utf-8');
  },

  downloadJson(doc, propName) {
    const safeName = (propName || 'RentaRent').replace(/[^a-zA-Z0-9_-]/g, '_');
    downloadBlob(JSON.stringify(doc, null, 2), `Contrato_${safeName}_v${doc.metadata.version}.json`, 'application/json;charset=utf-8');
  },

  printPdf(text) {
    const w = window.open('', '_blank', 'width=800,height=900');
    if (!w) return;
    const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const styles = `
      @page {
        size: A4;
        margin: 20mm 20mm 22mm 20mm;
        @bottom-right {
          content: "Página " counter(page) " de " counter(pages);
          font-family: Georgia, serif;
          font-size: 10px;
          color: #555;
        }
      }
      body {
        font-family: Georgia, serif;
        line-height: 1.55;
        font-size: 13px;
        color: #111;
        white-space: pre-wrap;
        margin: 0;
      }
      @media screen {
        body {
          max-width: 740px;
          margin: 0 auto;
          padding: 36px;
        }
      }
    `;
    w.document.write(`<!DOCTYPE html><html><head><title>Contrato de Alquiler</title><style>${styles}</style></head><body>${escaped}<script>window.onload=function(){window.print();}<\/script></body></html>`);
    w.document.close();
  }
};

/* === src/properties/propertyValidations.js === */
function diaEnContratoLargoPlazo(propId, dateStr) {
  if (!propId || !dateStr) return null;
  const p = AppState.properties.find(x => x.id === propId);
  if (!p || p.estadoOperativo === 'archivado' || p.modalidad !== 'largo_plazo') return null;
  const ini = p.fechaInicioContrato || '0000-01-01';
  const fin = p.fechaFinContrato || '9999-12-31';
  return (dateStr >= ini && dateStr <= fin) ? p : null;
}

function conflictoLargoPlazo(propId, fechaEntrada, fechaSalida) {
  if (!propId || !fechaEntrada || !fechaSalida) return null;
  const p = AppState.properties.find(x => x.id === propId);
  if (!p || p.estadoOperativo === 'archivado' || p.modalidad !== 'largo_plazo') return null;
  const ini = p.fechaInicioContrato || '0000-01-01';
  const fin = p.fechaFinContrato || '9999-12-31';
  if (fechaEntrada <= fin && fechaSalida > ini) {
    return { property: p, ini: p.fechaInicioContrato || '', fin: p.fechaFinContrato || '' };
  }
  return null;
}

function conflictoReservasEnContrato(propId, fIni, fFin) {
  if (!propId) return [];
  const ini = fIni || '0000-01-01';
  const fin = fFin || '9999-12-31';
  return AppState.bookings.filter(b =>
    b.propertyId === propId &&
    b.estado !== 'cancelado' &&
    b.fechaEntrada <= fin &&
    b.fechaSalida > ini
  );
}

function validarFechasContratoLP(modalidad, fIni, fFin) {
  if (modalidad === 'largo_plazo' && fIni && fFin && fFin <= fIni) {
    return false;
  }
  return true;
}

/* === src/properties/propertyService.js === */
const propertyService = {
  getById(id) {
    return AppState.properties.find(x => x.id === id) || null;
  },

  getVisibleProperties() {
    return AppState.properties.filter(p => p.estadoOperativo !== 'archivado');
  },

  getActiveProperties() {
    return AppState.properties.filter(p => p.estadoOperativo === 'activo');
  },

  getTemporarioAptProperties() {
    return AppState.properties.filter(p => p.estadoOperativo === 'activo' && p.modalidad !== 'largo_plazo');
  },

  getFeaturedProperties() {
    const visibles = this.getVisibleProperties();
    const favoritas = visibles.filter(p => Boolean(p.favorita));
    if (favoritas.length > 0) return favoritas;
    const activas = visibles.filter(p => p.estadoOperativo === 'activo');
    return activas.length > 0 ? activas : visibles;
  },

  toggleFavorite(id) {
    const p = this.getById(id);
    if (!p) return null;
    p.favorita = !Boolean(p.favorita);
    p.fechaActualizacion = new Date().toISOString();
    AppState.saveCore();
    return p;
  },

  upsert(data) {
    const nowISO = new Date().toISOString();
    const idx = AppState.properties.findIndex(p => p.id === data.id);
    if (idx !== -1) {
      const prev = AppState.properties[idx];
      const estadoOperativo = data.estadoOperativo || prev.estadoOperativo || 'activo';
      AppState.properties[idx] = {
        ...prev,
        ...data,
        estadoOperativo,
        activa: estadoOperativo === 'activo',
        fechaCreacion: prev.fechaCreacion || data.fechaCreacion || nowISO,
        fechaActualizacion: nowISO
      };
    } else {
      const estadoOperativo = data.estadoOperativo || 'activo';
      AppState.properties.push({
        ...data,
        estadoOperativo,
        activa: estadoOperativo === 'activo',
        contratosHistorial: Array.isArray(data.contratosHistorial) ? data.contratosHistorial : [],
        fechaCreacion: data.fechaCreacion || nowISO,
        fechaActualizacion: nowISO
      });
    }
    AppState.saveCore();
  },

  archive(id) {
    const p = this.getById(id);
    if (!p) return null;
    p.estadoOperativo = 'archivado';
    p.activa = false;
    p.fechaEliminacion = toLocalISO();
    p.fechaActualizacion = new Date().toISOString();
    AppState.saveCore();
    return p;
  },

  setEstadoOperativo(id, estado) {
    const p = this.getById(id);
    if (!p || !['activo', 'mantenimiento', 'archivado'].includes(estado)) return null;
    p.estadoOperativo = estado;
    p.activa = (estado === 'activo');
    p.fechaActualizacion = new Date().toISOString();
    if (estado === 'archivado') p.fechaEliminacion = toLocalISO();
    AppState.saveCore();
    return p;
  },

  toggleActive(id) {
    const p = this.getById(id);
    if (!p || p.estadoOperativo === 'archivado') return null;
    const next = p.estadoOperativo === 'activo' ? 'mantenimiento' : 'activo';
    return this.setEstadoOperativo(id, next);
  },

  setBaseRate(id, val) {
    const p = this.getById(id);
    if (!p) return null;
    p.tarifaBase = Math.max(0, parseFloat(val) || 0);
    p.fechaActualizacion = new Date().toISOString();
    AppState.saveCore();
    return p;
  },

  addMonthlyPayment(propId, mes, monto, nota) {
    const p = this.getById(propId);
    if (!p) return null;
    if (!Array.isArray(p.pagosMensuales)) p.pagosMensuales = [];
    const nowISO = new Date().toISOString();
    const payment = {
      id: 'pago_' + Date.now(),
      mes,
      monto,
      nota,
      fechaPago: toLocalISO(),
      fechaCreacion: nowISO,
      fechaActualizacion: nowISO
    };
    p.pagosMensuales.push(payment);
    p.fechaActualizacion = nowISO;
    AppState.saveCore();
    return p;
  },

  removeMonthlyPayment(propId, pagoId) {
    const p = this.getById(propId);
    if (!p || !Array.isArray(p.pagosMensuales)) return null;
    p.pagosMensuales = p.pagosMensuales.filter(pg => pg.id !== pagoId);
    p.fechaActualizacion = new Date().toISOString();
    AppState.saveCore();
    return p;
  },

  getAllMonthlyPayments(prop) {
    if (!prop) return [];
    const current = Array.isArray(prop.pagosMensuales) ? prop.pagosMensuales : [];
    const historical = Array.isArray(prop.contratosHistorial)
      ? prop.contratosHistorial.flatMap(c => (Array.isArray(c.pagosMensuales) ? c.pagosMensuales : []))
      : [];
    return [...historical, ...current];
  },

  rescindirContrato(propId, { fechaRescision, motivo, nota } = {}) {
    const p = this.getById(propId);
    if (!p || p.modalidad !== 'largo_plazo') return null;
    const nowISO = new Date().toISOString();
    if (!Array.isArray(p.contratosHistorial)) p.contratosHistorial = [];

    const snapshot = {
      id: 'con_' + Date.now(),
      propertyId: p.id,
      propertyNombre: p.nombre,
      inquilinoNombre: p.inquilinoNombre || '',
      inquilinoDni: p.inquilinoDni || '',
      inquilinoTel: p.inquilinoTel || '',
      inquilinoEmail: p.inquilinoEmail || '',
      valorMensual: p.valorMensual || 0,
      depositoGarantia: p.depositoGarantia || 0,
      ajusteFrecuencia: p.ajusteFrecuencia || 'Semestral',
      ajusteManual: p.ajusteManual || p.ajusteIndice || '',
      fechaInicioContrato: p.fechaInicioContrato || '',
      fechaFinContrato: p.fechaFinContrato || '',
      fechaRescision: fechaRescision || toLocalISO(),
      motivo: motivo || 'Acuerdo mutuo',
      nota: (nota || '').trim(),
      estado: 'rescindido',
      pagosMensuales: Array.isArray(p.pagosMensuales) ? p.pagosMensuales.map(pg => ({ ...pg })) : [],
      contractDocument: p.contractDocument ? JSON.parse(JSON.stringify(p.contractDocument)) : null,
      fechaCreacion: p.contractDocument?.metadata?.createdAt || p.fechaCreacion || nowISO,
      fechaActualizacion: nowISO
    };

    p.contratosHistorial.push(snapshot);
    p.modalidad = 'temporario';
    p.mesesContrato = 24;
    p.aniosContrato = 2;
    p.valorMensual = 0;
    p.fechaInicioContrato = '';
    p.fechaFinContrato = '';
    p.depositoGarantia = 0;
    p.ajusteManual = '';
    p.ajusteIndice = '';
    p.inquilinoNombre = '';
    p.inquilinoDni = '';
    p.inquilinoTel = '';
    p.inquilinoEmail = '';
    p.ingresoPotencial = 0;
    p.pagosMensuales = [];
    p.contractDocument = null;
    p.fechaActualizacion = nowISO;

    AppState.saveCore();
    return snapshot;
  },

  setGiftcardColor(id, color) {
    const p = this.getById(id);
    if (!p) return null;
    p.giftcardColor = typeof color === 'string' ? color.trim() : '';
    p.fechaActualizacion = new Date().toISOString();
    AppState.saveCore();
    return p;
  },

  reorderProperties(sourceId, targetId, mode = 'move') {
    if (!sourceId || !targetId || sourceId === targetId) return false;
    const fromIdx = AppState.properties.findIndex(p => p.id === sourceId);
    const toIdx = AppState.properties.findIndex(p => p.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return false;

    if (mode === 'swap') {
      const tmp = AppState.properties[fromIdx];
      AppState.properties[fromIdx] = AppState.properties[toIdx];
      AppState.properties[toIdx] = tmp;
    } else {
      const [moved] = AppState.properties.splice(fromIdx, 1);
      AppState.properties.splice(toIdx, 0, moved);
    }

    const nowISO = new Date().toISOString();
    AppState.properties.forEach((p, idx) => {
      p.giftcardOrder = idx;
      p.fechaActualizacion = nowISO;
    });
    AppState.saveCore();
    return true;
  }
};

/* === src/rentals/calendarEngine.js === */
const calendarEngine = {
  getBookingColorClass(booking) {
    if (!booking) return 'booked-particular';
    const ch = (booking.canal || '').toLowerCase();
    const isExternal =
      booking.origen === 'ical' ||
      ch.includes('airbnb') ||
      ch.includes('booking') ||
      ch.includes('vrbo') ||
      ch.includes('ical');
    return isExternal ? 'booked-ical' : 'booked-particular';
  },

  buildMonthGrid(gridEl, labelEl, fechaRef, buildDayCellFn) {
    if (!gridEl) return;
    const year = fechaRef.getFullYear();
    const month = fechaRef.getMonth();
    if (labelEl) {
      labelEl.textContent = fechaRef.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
    }

    const firstDay = new Date(year, month, 1).getDay();
    const offset = (firstDay === 0 ? 6 : firstDay - 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const hoyStr = toLocalISO();

    const frag = document.createDocumentFragment();
    for (let i = 0; i < offset; i++) {
      const empty = document.createElement('div');
      empty.className = 'cal-day empty';
      frag.appendChild(empty);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      frag.appendChild(buildDayCellFn(d, dateStr, hoyStr));
    }

    gridEl.innerHTML = '';
    gridEl.appendChild(frag);
  }
};

/* === src/rentals/rentalService.js === */
const rentalService = {
  getActiveBookingsForProperty(propertyId, excludeId = '') {
    return AppState.bookings.filter(
      b => b.propertyId === propertyId &&
        b.id !== excludeId &&
        b.estado !== 'cancelado'
    );
  },

  getOccupyingBookingOnDate(propertyId, dateStr, excludeId = '') {
    if (!propertyId || !dateStr) return null;
    return this.getActiveBookingsForProperty(propertyId, excludeId).find(
      b => dateStr >= b.fechaEntrada && dateStr < b.fechaSalida
    ) || null;
  },

  isNightOccupied(propertyId, dateStr, excludeId = '') {
    return Boolean(this.getOccupyingBookingOnDate(propertyId, dateStr, excludeId));
  },

  getConflictingBooking(propertyId, fechaEntrada, fechaSalida, excludeId = '') {
    if (!propertyId || !fechaEntrada || !fechaSalida) return null;
    return this.getActiveBookingsForProperty(propertyId, excludeId).find(
      b => fechaEntrada < b.fechaSalida && fechaSalida > b.fechaEntrada
    ) || null;
  },

  getMaxCheckoutDate(propertyId, fechaEntrada, excludeId = '') {
    if (!propertyId || !fechaEntrada) return null;
    const futureStarts = this.getActiveBookingsForProperty(propertyId, excludeId)
      .filter(b => b.fechaEntrada > fechaEntrada)
      .map(b => b.fechaEntrada)
      .sort();
    return futureStarts.length > 0 ? futureStarts[0] : null;
  },

  hasOverlap(propertyId, fechaEntrada, fechaSalida, excludeId = '') {
    return Boolean(this.getConflictingBooking(propertyId, fechaEntrada, fechaSalida, excludeId));
  },

  validateBooking(propertyId, fechaEntrada, fechaSalida, excludeId = '') {
    const p = AppState.properties.find(x => x.id === propertyId);
    if (!p) {
      return { ok: false, title: 'Alojamiento requerido', message: 'Seleccioná un alojamiento válido para la reserva.' };
    }
    if (p.estadoOperativo === 'archivado') {
      return { ok: false, title: 'Alojamiento archivado', message: 'No se pueden crear ni modificar reservas en un alojamiento archivado.' };
    }
    if (p.estadoOperativo === 'mantenimiento') {
      return { ok: false, title: 'Alojamiento en mantenimiento', message: 'Este alojamiento se encuentra en mantenimiento y no puede recibir reservas.' };
    }
    if (p.modalidad === 'largo_plazo') {
      return { ok: false, title: 'Alojamiento con contrato', message: 'No se pueden dar de alta reservas temporarias en un alojamiento que tiene un contrato vigente.' };
    }
    if (!fechaEntrada || !fechaSalida || fechaSalida <= fechaEntrada) {
      return { ok: false, title: 'Fechas inválidas', message: 'La fecha de salida debe ser posterior a la fecha de entrada.' };
    }
    if (conflictoLargoPlazo(propertyId, fechaEntrada, fechaSalida)) {
      return {
        ok: false,
        title: 'Alojamiento alquilado',
        message: 'No se puede crear una reserva temporaria porque el alojamiento tiene un contrato de largo plazo vigente en esas fechas.'
      };
    }
    const existing = excludeId ? AppState.bookings.find(x => x.id === excludeId) : null;
    const sameDatesAndProp = existing && existing.propertyId === propertyId && existing.fechaEntrada === fechaEntrada && existing.fechaSalida === fechaSalida;
    if (!sameDatesAndProp) {
      const conflict = this.getConflictingBooking(propertyId, fechaEntrada, fechaSalida, excludeId);
      if (conflict) {
        const label = conflict.huesped || conflict.canal || 'Otra reserva';
        return {
          ok: false,
          title: 'Fechas ocupadas',
          message: `Las fechas seleccionadas se superponen con una reserva activa (${label}: ${formatFechaAR(conflict.fechaEntrada)} al ${formatFechaAR(conflict.fechaSalida)}).`
        };
      }
    }
    return { ok: true };
  },

  upsert(data) {
    const nowISO = new Date().toISOString();
    const idx = AppState.bookings.findIndex(b => b.id === data.id);
    if (idx !== -1) {
      const prev = AppState.bookings[idx];
      AppState.bookings[idx] = {
        ...prev,
        ...data,
        estado: data.estado || prev.estado || 'confirmada',
        fechaCreacion: prev.fechaCreacion || data.fechaCreacion || nowISO,
        fechaActualizacion: nowISO
      };
    } else {
      AppState.bookings.push({
        estado: 'confirmada',
        ...data,
        fechaCreacion: data.fechaCreacion || nowISO,
        fechaActualizacion: nowISO
      });
    }
    AppState.saveCore();
  },

  cancel(id) {
    const b = AppState.bookings.find(x => x.id === id);
    if (!b) return null;
    b.estado = 'cancelado';
    b.fechaActualizacion = new Date().toISOString();
    AppState.saveCore();
    return b;
  },

  remove(id) {
    AppState.bookings = AppState.bookings.filter(b => b.id !== id);
    AppState.expenses.forEach(e => {
      if (e.bookingId === id) {
        e.bookingId = '';
        e.fechaActualizacion = new Date().toISOString();
      }
    });
    AppState.saveCore();
  },

  getStatus(booking, hoyStr) {
    if (!booking) return { key: 'proximo', label: 'Próximo', badgeClass: 'status-proximo' };
    if (booking.estado === 'cancelado') {
      return { key: 'cancelado', label: 'Cancelado', badgeClass: 'status-cancelado' };
    }
    const hoy = hoyStr || '';
    if (hoy < booking.fechaEntrada) {
      return { key: 'proximo', label: 'Próximo', badgeClass: 'status-proximo' };
    }
    if (booking.fechaEntrada <= hoy && hoy < booking.fechaSalida) {
      return { key: 'en_curso', label: 'En Curso', badgeClass: 'status-encurso' };
    }
    return { key: 'finalizado', label: 'Finalizado', badgeClass: 'status-finalizado' };
  }
};

/* === src/rentals/ticketService.js === */
const DEFAULT_TICKET_FOOTER = 'Ante cualquier consulta estamos disponibles durante toda su estadía';

const ticketService = {
  obtenerPieTicket() {
    const raw = storageService.loadRaw(STORAGE_KEYS.TICKET_FOOTER, null);
    return raw !== null ? raw : DEFAULT_TICKET_FOOTER;
  },

  guardarPieTicket(texto) {
    storageService.save(STORAGE_KEYS.TICKET_FOOTER, String(texto ?? ''));
  },

  obtenerArchivoTickets() {
    const data = storageService.load(STORAGE_KEYS.TICKETS, []);
    return Array.isArray(data) ? data : [];
  },

  guardarTicketEnArchivo(numero, propiedad, huesped, fechaEntrada, texto, data = null) {
    const lista = this.obtenerArchivoTickets();
    const id = 'tkt_' + Date.now();
    lista.unshift({
      id,
      numero,
      propiedad,
      huesped: huesped || 'Sin especificar',
      fechaEntrada: formatFechaAR(fechaEntrada),
      fechaCreacion: new Date().toLocaleDateString('es-AR'),
      texto,
      data
    });
    storageService.save(STORAGE_KEYS.TICKETS, lista);
    return id;
  },

  actualizarTicketEnArchivo(id, texto, data = null) {
    if (!id) return;
    const lista = this.obtenerArchivoTickets();
    const idx = lista.findIndex(x => x.id === id);
    if (idx === -1) return;
    lista[idx].texto = texto;
    if (data !== null) lista[idx].data = data;
    storageService.save(STORAGE_KEYS.TICKETS, lista);
  },

  eliminarTicketArchivo(id) {
    const lista = this.obtenerArchivoTickets().filter(x => x.id !== id);
    storageService.save(STORAGE_KEYS.TICKETS, lista);
    return lista;
  },

  obtenerSiguienteNroTicket() {
    const current = parseInt(storageService.loadRaw(STORAGE_KEYS.TICKET_SEQ, '0'), 10) || 0;
    const seq = current + 1;
    storageService.save(STORAGE_KEYS.TICKET_SEQ, String(seq));
    return String(seq).padStart(6, '0');
  },

  obtenerFechaHoraTicket() {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}-${mm}-${yyyy} ${hh}:${min}`;
  },

  obtenerLineasAdminTicket() {
    const owner = (typeof AppState !== 'undefined' && AppState.settings?.owner) ? AppState.settings.owner : {};
    const fiscal = (typeof AppState !== 'undefined' && AppState.settings?.fiscal) ? AppState.settings.fiscal : {};
    const nombre = String(owner.nombre || '').trim();
    const cuit = String(fiscal.cuit || '').trim();
    const telefono = String(owner.telefono || '').trim();
    const email = String(owner.email || '').trim();
    const lines = [
      nombre ? `Nombre: ${nombre}` : null,
      cuit ? `CUIT: ${cuit}` : null,
      telefono ? `Teléfono: ${telefono}` : null,
      email ? `Email: ${email}` : null
    ].filter(Boolean);
    if (!lines.length) return [];
    return [
      `----------------------------------------`,
      ...lines,
      `----------------------------------------`
    ];
  },

  buildTicketText({ compNum, fechaHora, propNombre, propDireccion, huesped, cantHuespedes, noches, fechaEntrada, fechaSalida, canal, total, senaFinal, tipoPago, pieTicket }) {
    const modo = tipoPago || (total > 0 && senaFinal < total ? 'anticipo' : 'total');
    let pagoLines = [];
    if (modo === 'reembolso') {
      const devuelto = Math.max(0, total || 0);
      pagoLines = [
        `Monto reembolsado: -${fmtMonto(devuelto)}`,
        `REEMBOLSADO`
      ];
    } else if (modo === 'anticipo') {
      const anticipo = total > 0 ? Math.max(0, Math.min(total, senaFinal || 0)) : Math.max(0, senaFinal || 0);
      const restaFinal = Math.max(0, total - anticipo);
      pagoLines = [
        `Costo Total: ${fmtMonto(total)}`,
        `Seña / Anticipo: ${fmtMonto(anticipo)}`,
        `PAGADO`,
        ``,
        `Resta pagar: ${fmtMonto(restaFinal)}`,
        `PENDIENTE DE PAGO`
      ];
    } else if (modo === 'saldo') {
      const anticipoPrevio = (total > 0 && senaFinal > 0 && senaFinal < total) ? senaFinal : 0;
      const saldoRestante = Math.max(0, total - anticipoPrevio);
      pagoLines = [
        `Costo Total: ${fmtMonto(total)}`,
        anticipoPrevio > 0 ? `Anticipo previo: ${fmtMonto(anticipoPrevio)}` : null,
        `Saldo restante: ${fmtMonto(saldoRestante)}`,
        `PAGADO`
      ];
    } else {
      pagoLines = [
        `Pago Total: ${fmtMonto(total)}`,
        `PAGADO`
      ];
    }

    const pie = (pieTicket !== undefined && pieTicket !== null ? String(pieTicket) : this.obtenerPieTicket()).trim();
    const notaSena = modo === 'anticipo' ? 'La seña es no reembolsable en caso de cancelación por parte del huésped.' : '';
    const footerLines = [notaSena, pie, 'Documento no fiscal'].filter(Boolean);

    const adminLines = this.obtenerLineasAdminTicket();
    const docTitle = modo === 'reembolso' ? `COMPROBANTE DE REEMBOLSO #${compNum}` : `COMPROBANTE DE RESERVA #${compNum}`;
    const docStatus = modo === 'reembolso' ? `Estado: Reembolsado` : `Estado: Confirmado`;

    return [
      `*RentaRent*`,
      ...(adminLines.length ? adminLines : [``]),
      `Alojamiento: ${propNombre || 'Propiedad'}`,
      propDireccion ? `Dirección: ${propDireccion}` : null,
      `----------------------------------------`,
      docTitle,
      `${fechaHora}`,
      docStatus,
      `----------------------------------------`,
      `Huésped: ${huesped || 'Sin especificar'}`,
      `Ocupación: ${cantHuespedes || 1} pers.`,
      `Noches: ${noches} ${noches === 1 ? 'noche' : 'noches'}`,
      ``,
      `Check-in: ${formatFechaAR(fechaEntrada)}`,
      `Check-out: ${formatFechaAR(fechaSalida)}`,
      `Canal: ${canal}`,
      `----------------------------------------`,
      ...pagoLines,
      footerLines.length ? `----------------------------------------` : null,
      ...footerLines
    ].filter(v => v !== null).join('\n');
  },

  renderTicketCanvas(texto) {
    const rawLines = texto.split('\n');
    const w = 420;
    const lineH = 24;
    const zigH = 12;

    const adminPrefixes = ['Nombre:', 'CUIT:', 'Teléfono:', 'Email:'];
    const adminLines = [];
    let propNombre = '';
    let propDireccion = '';
    const bodyLines = [];
    let skippedFirstSep = false;
    let inHeaderArea = true;

    rawLines.forEach((ln) => {
      const clean = ln.replace(/\*/g, '').trim();
      if (clean === 'RentaRent') return;

      if (inHeaderArea) {
        if (!clean && adminLines.length === 0 && !propNombre && !propDireccion) return;
        const matchedAdmin = adminPrefixes.find(p => clean.startsWith(p));
        if (matchedAdmin) {
          adminLines.push({
            label: matchedAdmin,
            value: clean.substring(matchedAdmin.length).trim()
          });
          return;
        }
        if (clean.startsWith('----')) {
          if ((adminLines.length === 0 || adminLines.length > 0) && !propNombre && !propDireccion) {
            return;
          }
        }
        if (clean.startsWith('Alojamiento:')) {
          propNombre = clean.substring('Alojamiento:'.length).trim();
          return;
        }
        if (clean.startsWith('Dirección:')) {
          propDireccion = clean.substring('Dirección:'.length).trim();
          return;
        }
        if (!skippedFirstSep && clean.startsWith('----') && (propNombre || propDireccion)) {
          skippedFirstSep = true;
          inHeaderArea = false;
          return;
        }
        inHeaderArea = false;
      }

      if (bodyLines.length === 0 && !clean) return;
      bodyLines.push(clean);
    });

    const wrapText = (ctx, str, maxWidth) => {
      const words = str.split(/\s+/);
      const out = [];
      let line = '';
      words.forEach((word) => {
        const test = line ? line + ' ' + word : word;
        if (ctx.measureText(test).width > maxWidth && line) {
          out.push(line);
          line = word;
        } else {
          line = test;
        }
      });
      if (line) out.push(line);
      return out;
    };

    const hasAdminBlock = adminLines.length > 0;
    const adminStartY = 82;
    const adminSepY = hasAdminBlock ? adminStartY + adminLines.length * 18 - 4 : 64;

    const hasPropBlock = Boolean(propNombre || propDireccion);
    const propBoxY = hasAdminBlock ? adminSepY + 14 : 78;
    const propBoxH = propDireccion ? 54 : 36;
    const startY = hasPropBlock ? propBoxY + propBoxH + 26 : (hasAdminBlock ? propBoxY + 14 : 94);

    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d');
    mCtx.font = '12.5px sans-serif';

    let calcY = startY;
    let sepCount = 0;
    bodyLines.forEach((clean) => {
      if (!clean) { calcY += 10; return; }
      if (clean.startsWith('----')) {
        sepCount++;
        calcY += 14;
        return;
      }
      if (sepCount >= 3) {
        const wrapped = wrapText(mCtx, clean, w - 56);
        calcY += wrapped.length * 18;
      } else {
        mCtx.font = 'bold 15px monospace';
        const colonIdx = clean.indexOf(':');
        if (colonIdx > 0 && !clean.match(/^\d{2}-\d{2}-\d{4}/)) {
          const k = clean.substring(0, colonIdx + 1);
          const v = clean.substring(colonIdx + 1).trim();
          if (mCtx.measureText(k).width + 12 + mCtx.measureText(v).width > w - 52) {
            const wrappedVal = wrapText(mCtx, clean, w - 52);
            calcY += wrappedVal.length * lineH;
          } else {
            calcY += lineH;
          }
        } else {
          calcY += lineH;
        }
      }
    });

    const h = Math.max(440, calcY + 24 + zigH);

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, w, h);

    // Fondo 5% gris sin bordes
    ctx.fillStyle = '#f2f2f2';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h - zigH);
    const step = 14;
    for (let x = w; x > 0; x -= step) {
      ctx.lineTo(x - step / 2, h);
      ctx.lineTo(x - step, h - zigH);
    }
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.028)';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    for (let y = 140; y < h - 30; y += 140) {
      ctx.save();
      ctx.translate(w / 2, y);
      ctx.rotate(-0.35);
      ctx.fillText('RentaRent', 0, 0);
      ctx.restore();
    }
    ctx.restore();

    // Header: nuevo logo geométrico con fondo transparente a la izquierda en línea con RentaRent centrado
    ctx.save();
    ctx.translate(22, 13);
    ctx.scale(0.36, 0.36);
    // Chimenea + lado izquierdo (azul acero)
    ctx.fillStyle = '#4A7FA7';
    ctx.fillRect(20, 16, 11, 22);
    ctx.beginPath();
    ctx.moveTo(4, 50); ctx.lineTo(50, 10); ctx.lineTo(50, 24); ctx.lineTo(20, 50);
    ctx.lineTo(20, 78); ctx.lineTo(34, 78); ctx.lineTo(34, 90); ctx.lineTo(8, 90);
    ctx.lineTo(8, 50); ctx.closePath(); ctx.fill();
    // Lado derecho techo + pared (azul marino para contraste sobre fondo gris)
    ctx.fillStyle = '#1b3b5c';
    ctx.beginPath();
    ctx.moveTo(50, 10); ctx.lineTo(96, 50); ctx.lineTo(80, 50); ctx.lineTo(50, 24);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(80, 50); ctx.lineTo(92, 50); ctx.lineTo(92, 90); ctx.lineTo(40, 90);
    ctx.lineTo(40, 66); ctx.lineTo(52, 56); ctx.lineTo(52, 78); ctx.lineTo(80, 78);
    ctx.closePath(); ctx.fill();
    // Trazo verde esmeralda central
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.moveTo(30, 90); ctx.lineTo(30, 50); ctx.lineTo(50, 33); ctx.lineTo(66, 46);
    ctx.lineTo(40, 68); ctx.lineTo(40, 90); ctx.closePath(); ctx.fill();
    // Ventana dorada
    ctx.fillStyle = '#FFC64F';
    ctx.fillRect(60, 55, 14, 14);
    ctx.restore();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 21px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RentaRent', w / 2 + 8, 35);
    ctx.font = '9.5px sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText('ADMINISTRACIÓN Y GESTIÓN DE INMUEBLES', w / 2 + 8, 50);

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(24, 64);
    ctx.lineTo(w - 24, 64);
    ctx.stroke();

    if (hasAdminBlock) {
      let adminY = adminStartY;
      adminLines.forEach((item) => {
        ctx.font = '12.5px sans-serif';
        ctx.fillStyle = '#475569';
        ctx.textAlign = 'left';
        ctx.fillText(item.label, 26, adminY);

        ctx.font = 'bold 12.5px sans-serif';
        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'right';
        ctx.fillText(item.value, w - 26, adminY);
        adminY += 18;
      });
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(24, adminSepY);
      ctx.lineTo(w - 24, adminSepY);
      ctx.stroke();
    }

    // Bloque destacado de propiedad y dirección (sin bordes)
    if (hasPropBlock) {
      const boxX = 24;
      const boxW = w - 48;
      const r = 8;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(boxX + r, propBoxY);
      ctx.lineTo(boxX + boxW - r, propBoxY);
      ctx.quadraticCurveTo(boxX + boxW, propBoxY, boxX + boxW, propBoxY + r);
      ctx.lineTo(boxX + boxW, propBoxY + propBoxH - r);
      ctx.quadraticCurveTo(boxX + boxW, propBoxY + propBoxH, boxX + boxW - r, propBoxY + propBoxH);
      ctx.lineTo(boxX + r, propBoxY + propBoxH);
      ctx.quadraticCurveTo(boxX, propBoxY + propBoxH, boxX, propBoxY + propBoxH - r);
      ctx.lineTo(boxX, propBoxY + r);
      ctx.quadraticCurveTo(boxX, propBoxY, boxX + r, propBoxY);
      ctx.closePath();
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(propNombre || 'Propiedad', w / 2, propBoxY + 23);
      if (propDireccion) {
        ctx.fillStyle = '#475569';
        ctx.font = '12.5px sans-serif';
        ctx.fillText(propDireccion, w / 2, propBoxY + 42);
      }
    }

    let yPos = startY;
    let renderSepCount = 0;
    bodyLines.forEach((clean) => {
      if (!clean) { yPos += 10; return; }
      if (clean.startsWith('----')) {
        renderSepCount++;
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(24, yPos - 6);
        ctx.lineTo(w - 24, yPos - 6);
        ctx.stroke();
        yPos += 14;
        return;
      }

      if (renderSepCount >= 3) {
        ctx.fillStyle = '#475569';
        ctx.font = '12.5px sans-serif';
        ctx.textAlign = 'center';
        const wrapped = wrapText(ctx, clean, w - 56);
        wrapped.forEach((wLine) => {
          ctx.fillText(wLine, w / 2, yPos);
          yPos += 18;
        });
        return;
      }

      const isBold = clean.startsWith('COMPROBANTE') || clean.startsWith('PRESUPUESTO') || clean.startsWith('FACTURA') || clean.startsWith('RECIBO') || clean.startsWith('Estado:') || clean.startsWith('Costo Total') || clean.startsWith('Total Presupuestado') || clean.startsWith('Pago Total') || clean.startsWith('Anticipo') || clean.startsWith('Seña') || clean.startsWith('Saldo restante') || clean === 'PAGADO' || clean.startsWith('Resta Pagar') || clean.startsWith('Resta pagar') || clean === 'PENDIENTE DE PAGO' || clean === 'DOCUMENTO NO FISCAL' || clean === 'NO IMPLICA RESERVA';
      ctx.font = (isBold ? 'bold ' : '') + '15px monospace';
      ctx.fillStyle = (clean === 'PAGADO' || clean.startsWith('Estado:'))
        ? '#047857'
        : ((clean === 'PENDIENTE DE PAGO' || clean === 'NO IMPLICA RESERVA') ? '#b45309' : (clean === 'DOCUMENTO NO FISCAL' ? '#475569' : '#0f172a'));

      const colonIdx = clean.indexOf(':');
      if (colonIdx > 0 && !clean.match(/^\d{2}-\d{2}-\d{4}/)) {
        const k = clean.substring(0, colonIdx + 1);
        const v = clean.substring(colonIdx + 1).trim();
        if (ctx.measureText(k).width + 12 + ctx.measureText(v).width > w - 52) {
          const wrappedVal = wrapText(ctx, clean, w - 52);
          ctx.textAlign = 'left';
          wrappedVal.forEach((wLine) => {
            ctx.fillText(wLine, 26, yPos);
            yPos += lineH;
          });
          return;
        }
        ctx.textAlign = 'left';
        ctx.fillText(k, 26, yPos);
        ctx.textAlign = 'right';
        ctx.fillText(v, w - 26, yPos);
      } else {
        ctx.textAlign = 'center';
        ctx.fillText(clean, w / 2, yPos);
      }
      yPos += lineH;
    });

    return canvas;
  }
};

/* === src/shared/sharedSpaceService.js === */
const SHARED_POLICY_PRESETS = {
  flexible: {
    label: 'Flexible',
    short: 'Devolución 100% hasta 7 días antes',
    text: 'Con más de 7 días de anticipación se devuelve el 100% de la seña o se reprograma sin costo. Con menos de 7 días se puede reprogramar según disponibilidad; en caso de no presentado no corresponde devolución.'
  },
  moderada: {
    label: 'Moderada',
    short: 'Devolución 100% hasta 15 días antes',
    text: 'Con más de 15 días de anticipación se devuelve el 100% de la seña o se reprograma sin costo. Con menos de 15 días se puede ceder o reprogramar según disponibilidad; en caso de no presentado no corresponde devolución.'
  },
  estricta: {
    label: 'Solo reprogramación',
    short: 'Seña no reembolsable, reprogramable',
    text: 'La seña bloquea las fechas de forma exclusiva. Si el huésped cancela con aviso previo puede reprogramar según disponibilidad; en caso de no presentado no corresponde devolución.'
  }
};

const DEFAULT_HOST_COMMITMENT =
  'Entregar el alojamiento en las condiciones y horarios pactados. Si ocurriera un imprevisto grave de fuerza mayor, se devuelve el 100% de la seña de inmediato y se asiste en reubicación.';

function sanitizeFileName(name) {
  return String(name || 'archivo')
    .replace(/[/\\]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 72) || 'archivo';
}

function generateDailyVerificationCode() {
  const digits = String(Math.floor(1000 + Math.random() * 9000));
  return `RENTARENT-${digits}`;
}

function generateSpaceCode() {
  const year = new Date().getFullYear();
  const num = String(Math.floor(1000 + Math.random() * 9000));
  return `RR-${year}-${num}`;
}

function getAuthenticatedContext() {
  const sb = cloudSyncService.getClient();
  const user = cloudSyncService.getUser();
  if (!sb || !user) {
    return {
      ok: false,
      message: 'Iniciá sesión en la nube para usar el Espacio Compartido.'
    };
  }
  return { ok: true, sb, user };
}

const sharedSpaceService = {
  generateDailyVerificationCode,

  buildShareUrl(shareToken) {
    try {
      const base = new URL('espacio.html', window.location.href);
      base.searchParams.set('token', shareToken);
      return base.toString();
    } catch (_) {
      return `espacio.html?token=${encodeURIComponent(shareToken)}`;
    }
  },

  buildWhatsAppShareUrl(space, propName, guestName = '') {
    const link = this.buildShareUrl(space.share_token);
    const saludo = guestName ? `¡Hola ${guestName}!` : '¡Hola!';
    const text =
      `${saludo} Te comparto el Espacio Compartido de nuestra reserva en ${propName} (${space.code}). ` +
      `Ahí podés ver mis datos verificados, fechas bloqueadas, reglas claras y cargar tu comprobante de seña: ${link}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  },

  async checkIsAdmin() {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok) return false;
    const { data, error } = await ctx.sb
      .from('admin_users')
      .select('user_id')
      .eq('user_id', ctx.user.id)
      .maybeSingle();
    return !error && Boolean(data);
  },

  async getMyPlan() {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok) {
      return { plan: 'free', maxProperties: 1, expiresAt: null, isAdmin: false, email: '' };
    }
    const isAdmin = await this.checkIsAdmin();
    if (isAdmin) {
      return { plan: 'ilimitado', maxProperties: 999, expiresAt: null, isAdmin: true, email: ctx.user.email || '' };
    }
    const { data, error } = await ctx.sb
      .from('user_plans')
      .select('plan, max_properties, expires_at')
      .eq('user_id', ctx.user.id)
      .maybeSingle();

    if (error || !data) {
      return { plan: 'free', maxProperties: 1, expiresAt: null, isAdmin: false, email: ctx.user.email || '' };
    }
    const isExpired = Boolean(data.expires_at) && new Date(data.expires_at).getTime() < Date.now();
    if (isExpired) {
      return { plan: 'free', maxProperties: 1, expiresAt: data.expires_at, expired: true, isAdmin: false, email: ctx.user.email || '' };
    }
    return {
      plan: data.plan || 'free',
      maxProperties: Number(data.max_properties) || 1,
      expiresAt: data.expires_at || null,
      isAdmin: false,
      email: ctx.user.email || ''
    };
  },

  async getPropertyVerification(propertyId) {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok) return { ok: false, message: ctx.message };

    const { data, error } = await ctx.sb
      .from('property_verifications')
      .select('*')
      .eq('user_id', ctx.user.id)
      .eq('property_id', propertyId)
      .maybeSingle();

    if (error) return { ok: false, message: error.message };
    return { ok: true, verification: data || null };
  },

  async listPropertyVerifications() {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok) return { ok: false, message: ctx.message, items: [] };

    const { data, error } = await ctx.sb
      .from('property_verifications')
      .select('*')
      .eq('user_id', ctx.user.id);

    if (error) return { ok: false, message: error.message, items: [] };
    return { ok: true, items: data || [] };
  },

  async uploadVerificationVideo(propertyId, file) {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok) return { ok: false, message: ctx.message };
    if (!file) return { ok: false, message: 'Seleccioná o grabá un video primero.' };
    if (file.size > 50 * 1024 * 1024) {
      return { ok: false, message: 'El video supera los 50 MB. Grabá un video corto de hasta 20 segundos.' };
    }

    const path = `${ctx.user.id}/${propertyId}/${Date.now()}_${sanitizeFileName(file.name || 'verificacion.mp4')}`;
    const { error } = await ctx.sb.storage
      .from('verification-videos')
      .upload(path, file, { upsert: true, contentType: file.type || 'video/mp4' });

    if (error) return { ok: false, message: `No se pudo subir el video: ${error.message}` };
    return { ok: true, path };
  },

  async submitPropertyVerification(propertyId, payload) {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok) return { ok: false, message: ctx.message };

    // Ensure property exists in Supabase before inserting FK row
    await cloudSyncService.syncAll(null, { waitIfBusy: true });

    const nowISO = new Date().toISOString();
    const row = {
      user_id: ctx.user.id,
      property_id: propertyId,
      status: 'pending',
      owner_full_name: String(payload.ownerFullName || '').trim(),
      owner_cuit: String(payload.ownerCuit || '').trim(),
      owner_whatsapp: String(payload.ownerWhatsapp || '').trim(),
      bank_name: String(payload.bankName || '').trim(),
      bank_alias_or_cbu: String(payload.bankAliasOrCbu || '').trim(),
      public_location_label: String(payload.publicLocationLabel || '').trim(),
      show_exact_address_after_confirm: payload.showExactAddressAfterConfirm !== false,
      google_maps_url: String(payload.googleMapsUrl || '').trim(),
      social_handle: String(payload.socialHandle || '').trim(),
      default_deposit_pct: Number(payload.defaultDepositPct) || 30,
      default_policy_preset: payload.defaultPolicyPreset || 'moderada',
      default_cancellation_policy: String(payload.defaultCancellationPolicy || '').trim(),
      default_included_items: Array.isArray(payload.defaultIncludedItems) ? payload.defaultIncludedItems : [],
      default_excluded_items: Array.isArray(payload.defaultExcludedItems) ? payload.defaultExcludedItems : [],
      verification_code: String(payload.verificationCode || '').trim(),
      verification_video_path: payload.verificationVideoPath || null,
      policy_accepted_at: payload.policyAcceptedAt || nowISO,
      submitted_at: nowISO
    };

    const { data, error } = await ctx.sb
      .from('property_verifications')
      .upsert(row, { onConflict: 'user_id,property_id' })
      .select('*')
      .single();

    if (error) return { ok: false, message: error.message };
    return { ok: true, verification: data };
  },

  async getSharedSpaceByBooking(bookingId) {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok) return { ok: false, message: ctx.message };

    const { data, error } = await ctx.sb
      .from('booking_shared_spaces')
      .select('*')
      .eq('user_id', ctx.user.id)
      .eq('booking_id', bookingId)
      .maybeSingle();

    if (error) return { ok: false, message: error.message };
    return { ok: true, space: data || null };
  },

  async createSharedSpace(booking, options) {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok) return { ok: false, message: ctx.message };

    // Ensure booking is synced in Supabase before creating shared space
    await cloudSyncService.syncAll(null, { waitIfBusy: true });

    const nowISO = new Date().toISOString();
    const hoursLock = Number(options.lockHours) || 24;
    const expiresAt = new Date(Date.now() + hoursLock * 3600 * 1000).toISOString();
    const total = Number(options.totalAmount ?? booking.costoTotal ?? 0) || 0;
    const deposit = Number(options.depositAmount ?? 0) || 0;
    const balance = Math.max(0, total - deposit);

    const row = {
      user_id: ctx.user.id,
      property_id: booking.propertyId,
      booking_id: booking.id,
      code: generateSpaceCode(),
      status: 'propuesta',
      expires_at: expiresAt,
      guest_name: String(options.guestName || booking.huesped || '').trim(),
      guest_count: Number(options.guestCount || booking.cantHuespedes || 1) || 1,
      checkin_time: String(options.checkInTime || '15:00').trim(),
      checkout_time: String(options.checkOutTime || '10:00').trim(),
      currency: options.currency === 'USD' ? 'USD' : 'ARS',
      total_amount: total,
      deposit_amount: deposit,
      balance_amount: balance,
      cancellation_policy: String(options.cancellationPolicy || SHARED_POLICY_PRESETS.moderada.text).trim(),
      host_commitment: String(options.hostCommitment || DEFAULT_HOST_COMMITMENT).trim(),
      included_items: Array.isArray(options.includedItems) ? options.includedItems : [],
      excluded_items: Array.isArray(options.excludedItems) ? options.excludedItems : [],
      events: [
        {
          at: nowISO,
          actor: 'owner',
          action: 'created',
          label: `Espacio Compartido creado. Fechas bloqueadas por ${hoursLock} hs para confirmación.`
        }
      ]
    };

    const { data, error } = await ctx.sb
      .from('booking_shared_spaces')
      .insert(row)
      .select('*')
      .single();

    if (error) return { ok: false, message: error.message };
    return { ok: true, space: data };
  },

  async getProofSignedUrl(proofPath) {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok || !proofPath) return null;
    const { data } = await ctx.sb.storage
      .from('deposit-proofs')
      .createSignedUrl(proofPath, 300);
    return data?.signedUrl || null;
  },

  async confirmDepositReceived(space, booking) {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok) return { ok: false, message: ctx.message };

    const nowISO = new Date().toISOString();
    const events = Array.isArray(space.events) ? [...space.events] : [];
    events.push({
      at: nowISO,
      actor: 'owner',
      action: 'deposit_confirmed',
      label: `El anfitrión confirmó la acreditación bancaria de la seña (${space.currency} ${Number(space.deposit_amount || 0).toLocaleString('es-AR')}). Reserva confirmada.`
    });

    const { data, error } = await ctx.sb
      .from('booking_shared_spaces')
      .update({
        status: 'confirmada',
        deposit_confirmed_at: nowISO,
        events
      })
      .eq('id', space.id)
      .eq('user_id', ctx.user.id)
      .select('*')
      .single();

    if (error) return { ok: false, message: error.message };

    // Reflect accredited deposit in booking accounting without duplicating if already recorded
    if (booking) {
      const currentPaid = Number(booking.importeCobrado || 0);
      const depAmount = Number(space.deposit_amount || 0);
      if (depAmount > currentPaid) {
        rentalService.upsert({
          ...booking,
          importeCobrado: depAmount,
          costoTotal: Number(booking.costoTotal || space.total_amount || 0)
        });
        await cloudSyncService.syncAll(null, { waitIfBusy: true });
      }
    }

    return { ok: true, space: data };
  },

  async rejectDepositProof(space, reason = '') {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok) return { ok: false, message: ctx.message };

    const nowISO = new Date().toISOString();
    const events = Array.isArray(space.events) ? [...space.events] : [];
    const note = String(reason || '').trim();
    events.push({
      at: nowISO,
      actor: 'owner',
      action: 'deposit_not_received',
      label: note
        ? `El anfitrión indicó que la transferencia no se acreditó (${note}). Pendiente de nueva verificación.`
        : 'El anfitrión indicó que la transferencia aún no se acreditó en su banco. Pendiente de verificación.'
    });

    const { data, error } = await ctx.sb
      .from('booking_shared_spaces')
      .update({
        status: 'acordado',
        proof_storage_path: null,
        proof_filename: '',
        proof_uploaded_at: null,
        events
      })
      .eq('id', space.id)
      .eq('user_id', ctx.user.id)
      .select('*')
      .single();

    if (error) return { ok: false, message: error.message };
    return { ok: true, space: data };
  },

  async revokeSharedSpace(spaceId) {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok) return { ok: false, message: ctx.message };

    const { error } = await ctx.sb
      .from('booking_shared_spaces')
      .update({
        status: 'cancelada',
        revoked_at: new Date().toISOString()
      })
      .eq('id', spaceId)
      .eq('user_id', ctx.user.id);

    if (error) return { ok: false, message: error.message };
    return { ok: true };
  },

  getEdgeFunctionBaseUrl() {
    return `${SUPABASE_CONFIG.url}/functions/v1/shared-space`;
  }
};

/* === src/services/billingService.js === */
const DOCUMENT_TYPES = ['Ticket', 'Presupuesto', 'Factura', 'Recibo', 'Comprobante interno'];
const DOCUMENT_STATES = ['Emitido', 'Pagado', 'Pendiente', 'Anulado'];

const MESES_NOMBRES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
];

function formatMesAnio(mesStr) {
  const s = String(mesStr || '').trim();
  const m = s.match(/^(\d{4})-(\d{2})/);
  if (m) {
    const idx = parseInt(m[2], 10) - 1;
    const nombre = MESES_NOMBRES[idx];
    if (nombre) return `${nombre} ${m[1]}`;
    return `${m[2]}/${m[1]}`;
  }
  return s;
}

const billingService = {
  getAll() {
    return Array.isArray(AppState.billingDocuments) ? AppState.billingDocuments : [];
  },

  getById(id) {
    return this.getAll().find(d => d.id === id) || null;
  },

  isRefund(doc) {
    return Boolean(doc && doc.tipoPago === 'reembolso' && doc.modalidad !== 'largo_plazo');
  },

  getRefundAmount(doc) {
    if (!this.isRefund(doc) || doc.estado === 'Anulado') return 0;
    return Math.max(0, Number(doc.importe || 0));
  },

  peekNextNumber(tipo = 'Ticket') {
    if (tipo === 'Ticket') {
      const seqRaw = parseInt(storageService.loadRaw(STORAGE_KEYS.TICKET_SEQ, '0'), 10) || 0;
      let maxDoc = 0;
      this.getAll().filter(d => d.tipo === 'Ticket').forEach(d => {
        const m = String(d.numero || '').match(/(\d+)$/);
        if (m) {
          const n = parseInt(m[1], 10);
          if (n > maxDoc) maxDoc = n;
        }
      });
      return String(Math.max(seqRaw, maxDoc) + 1).padStart(6, '0');
    }
    const pv = (AppState.settings?.fiscal?.puntoVenta || '0001').toString().padStart(4, '0');
    const sameType = this.getAll().filter(d => d.tipo === tipo);
    let maxSeq = 0;
    sameType.forEach(d => {
      const m = String(d.numero || '').match(/(\d+)$/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxSeq) maxSeq = n;
      }
    });
    return `${pv}-${String(maxSeq + 1).padStart(8, '0')}`;
  },

  getNextNumber(tipo = 'Ticket') {
    if (tipo === 'Ticket') {
      const nextNum = this.peekNextNumber('Ticket');
      storageService.save(STORAGE_KEYS.TICKET_SEQ, String(parseInt(nextNum, 10)));
      return nextNum;
    }
    return this.peekNextNumber(tipo);
  },

  buildDraftFromBooking(bookingId) {
    const b = AppState.bookings.find(x => x.id === bookingId);
    if (!b) return null;
    const p = AppState.properties.find(x => x.id === b.propertyId);
    const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);
    const total = Number(b.costoTotal || b.importeCobrado || 0);
    const sena = Number(b.importeCobrado || 0);
    const tipoPago = total > 0 && sena < total ? 'anticipo' : 'total';
    const estado = total > 0 && sena >= total ? 'Pagado' : (sena > 0 ? 'Pendiente' : 'Emitido');

    return {
      tipo: 'Ticket',
      estado,
      fechaEmision: toLocalISO(),
      bookingId: b.id,
      propertyId: b.propertyId || '',
      propiedadNombre: p ? p.nombre : 'Alojamiento',
      propiedadDireccion: p ? (p.unidad ? `${p.direccion || ''}, ${p.unidad}` : (p.direccion || '')) : '',
      cliente: b.huesped || 'Huésped',
      cantHuespedes: Number(b.cantHuespedes || 1),
      canal: b.canal || 'Directo',
      fechaEntrada: b.fechaEntrada || '',
      fechaSalida: b.fechaSalida || '',
      concepto: `Estadía ${noches} noche${noches === 1 ? '' : 's'} en ${p ? p.nombre : 'Alojamiento'} (${formatFechaAR(b.fechaEntrada)} al ${formatFechaAR(b.fechaSalida)})`,
      importe: total,
      sena,
      tipoPago,
      pieTicket: ticketService.obtenerPieTicket()
    };
  },

  isLongTermMonthlyPayment(pg, prop) {
    if (!pg) return false;
    const nota = String(pg.nota || '').trim();
    if (/^(Depósito|Deposito|Adicional|Anticipo|Seña|Sena)/i.test(nota)) {
      return false;
    }
    const valorMensual = Number(prop?.valorMensual || 0);
    if (valorMensual > 0) {
      const monto = Number(pg.monto || 0);
      if (Math.abs(monto - valorMensual) > 0.01) {
        return false;
      }
    }
    return true;
  },

  countLongTermMonthlyPayments(prop) {
    const pagos = Array.isArray(prop?.pagosMensuales) ? prop.pagosMensuales : [];
    return pagos.filter(pg => this.isLongTermMonthlyPayment(pg, prop)).length;
  },

  buildDraftFromLongTerm(propId, pagoId = null) {
    const p = AppState.properties.find(x => x.id === propId);
    if (!p) return null;

    const cuotaTotal = Math.max(1, Number(p.mesesContrato || ((p.aniosContrato || 2) * 12) || 24));
    const pagos = Array.isArray(p.pagosMensuales) ? [...p.pagosMensuales] : [];
    const sortedAsc = pagos.sort((a, b) => (a.mes || '').localeCompare(b.mes || ''));
    const pagosMensualesValidos = sortedAsc.filter(pg => this.isLongTermMonthlyPayment(pg, p));

    let cuotaNumero = Math.min(cuotaTotal, pagosMensualesValidos.length + 1);
    let importe = Number(p.valorMensual || 0);
    let mesLabel = toLocalISO().substring(0, 7);
    let estado = 'Emitido';
    let concepto = `Alquiler ${cuotaNumero}/${cuotaTotal}`;

    if (pagoId) {
      const pg = sortedAsc.find(x => x.id === pagoId);
      if (pg) {
        importe = Number(pg.monto || p.valorMensual || 0);
        mesLabel = pg.mes || mesLabel;
        estado = 'Pagado';
        const esNotaNoMensual = Boolean(pg.nota && /^(Depósito|Deposito|Adicional|Anticipo|Seña|Sena)/i.test(pg.nota.trim()));
        if (this.isLongTermMonthlyPayment(pg, p)) {
          const idxMensual = pagosMensualesValidos.findIndex(x => x.id === pagoId);
          cuotaNumero = Math.min(cuotaTotal, (idxMensual !== -1 ? idxMensual : pagosMensualesValidos.length) + 1);
          concepto = `Alquiler ${cuotaNumero}/${cuotaTotal}`;
        } else {
          cuotaNumero = 0;
          concepto = esNotaNoMensual ? pg.nota : `Alquiler ${mesLabel}`;
        }
      }
    }

    const propDir = p.unidad ? `${p.direccion || ''}, ${p.unidad}`.replace(/^,\s*/, '') : (p.direccion || '');
    return {
      tipo: 'Ticket',
      estado,
      fechaEmision: toLocalISO(),
      bookingId: '',
      propertyId: p.id,
      modalidad: 'largo_plazo',
      cuotaNumero,
      cuotaTotal,
      depositoGarantia: Number(p.depositoGarantia || 0),
      valorMensual: Number(p.valorMensual || 0),
      mesLabel,
      clienteDni: p.inquilinoDni || '',
      propiedadNombre: p.nombre || 'Inmueble',
      propiedadDireccion: propDir,
      cliente: p.inquilinoNombre || 'Inquilino',
      cantHuespedes: 1,
      canal: 'Contrato Largo Plazo',
      fechaEntrada: '',
      fechaSalida: '',
      concepto,
      importe,
      sena: 0,
      tipoPago: 'total',
      pieTicket: ticketService.obtenerPieTicket()
    };
  },

  buildDocumentText(doc) {
    const isPresupuesto = doc.tipo === 'Presupuesto';

    if (!doc.bookingId) {
      const total = Number(doc.importe || 0);
      const senaFinal = Number(doc.sena || 0);
      const modo = doc.tipoPago || 'total';
      let pagoLines = [];
      if (isPresupuesto) {
        if (senaFinal > 0) {
          const anticipo = total > 0 ? Math.max(0, Math.min(total, senaFinal)) : Math.max(0, senaFinal);
          const resta = Math.max(0, total - anticipo);
          pagoLines = [
            `Total Presupuestado: ${fmtMonto(total)}`,
            `Seña / Anticipo: ${fmtMonto(anticipo)}`,
            `Saldo restante: ${fmtMonto(resta)}`,
            `DOCUMENTO NO FISCAL`,
            `NO IMPLICA RESERVA`
          ];
        } else {
          pagoLines = [
            `Total Presupuestado: ${fmtMonto(total)}`,
            `DOCUMENTO NO FISCAL`,
            `NO IMPLICA RESERVA`
          ];
        }
      } else if (modo === 'reembolso' && doc.modalidad !== 'largo_plazo') {
        const devuelto = Math.max(0, total);
        pagoLines = [
          `Monto reembolsado: -${fmtMonto(devuelto)}`,
          `REEMBOLSADO`
        ];
      } else if (modo === 'anticipo') {
        const anticipo = total > 0 ? Math.max(0, Math.min(total, senaFinal)) : Math.max(0, senaFinal);
        const resta = Math.max(0, total - anticipo);
        pagoLines = [
          `Costo Total: ${fmtMonto(total)}`,
          `Seña / Anticipo: ${fmtMonto(anticipo)}`,
          `PAGADO`,
          ``,
          `Resta pagar: ${fmtMonto(resta)}`,
          `PENDIENTE DE PAGO`
        ];
      } else if (modo === 'saldo') {
        const anticipoPrevio = (total > 0 && senaFinal > 0 && senaFinal < total) ? senaFinal : 0;
        const saldo = Math.max(0, total - anticipoPrevio);
        pagoLines = [
          `Costo Total: ${fmtMonto(total)}`,
          anticipoPrevio > 0 ? `Anticipo previo: ${fmtMonto(anticipoPrevio)}` : null,
          `Saldo restante: ${fmtMonto(saldo)}`,
          `PAGADO`
        ].filter(Boolean);
      } else {
        pagoLines = [
          `Pago Total: ${fmtMonto(total)}`,
          `PAGADO`
        ];
      }

      const pie = (doc.pieTicket !== undefined ? String(doc.pieTicket) : ticketService.obtenerPieTicket()).trim();
      const notaSena = (!isPresupuesto && modo === 'anticipo')
        ? 'La seña es no reembolsable en caso de cancelación por parte del huésped.'
        : '';
      const leyendaNoFiscal = (!isPresupuesto && doc.tipo !== 'Factura') ? 'Documento no fiscal' : '';
      const footerLines = [notaSena, pie, leyendaNoFiscal].filter(Boolean);
      const tituloBase = (doc.tipo || 'Comprobante').toUpperCase();
      const esReembolso = modo === 'reembolso' && doc.modalidad !== 'largo_plazo';
      const titulo = esReembolso
        ? (tituloBase === 'TICKET' ? 'COMPROBANTE DE REEMBOLSO' : `${tituloBase} - REEMBOLSO`)
        : tituloBase;
      const esLP = doc.modalidad === 'largo_plazo';
      const mesPagoRaw = doc.mesLabel || (String(doc.concepto || '').match(/\b(\d{4}-\d{2})\b/)?.[1]) || String(doc.fechaEmision || '').substring(0, 7);
      const mesPagoFmt = (esLP && doc.cuotaNumero && doc.cuotaTotal) ? formatMesAnio(mesPagoRaw) : '';
      const cuotaLine = mesPagoFmt ? `Pago correspondiente a mes: ${mesPagoFmt}` : null;
      const adminLines = ticketService.obtenerLineasAdminTicket();
      const estadoLine = esReembolso && doc.estado !== 'Anulado' ? 'Reembolsado' : (doc.estado || 'Emitido');
      return [
        `*RentaRent*`,
        ...(adminLines.length ? adminLines : [``]),
        doc.propiedadNombre ? `Alojamiento: ${doc.propiedadNombre}` : null,
        doc.propiedadDireccion ? `Dirección: ${doc.propiedadDireccion}` : null,
        `----------------------------------------`,
        `${titulo} #${doc.numero || '000001'}`,
        `${doc.fechaHora || ticketService.obtenerFechaHoraTicket()}`,
        `Estado: ${estadoLine}`,
        `----------------------------------------`,
        `${esLP ? 'Inquilino' : 'Cliente'}: ${doc.cliente || 'Consumidor Final'}`,
        doc.clienteDni ? `DNI: ${doc.clienteDni}` : null,
        cuotaLine,
        doc.concepto ? `Concepto: ${doc.concepto}` : null,
        `----------------------------------------`,
        ...pagoLines,
        footerLines.length ? `----------------------------------------` : null,
        ...footerLines
      ].filter(v => v !== null).join('\n');
    }

    const noches = (doc.fechaEntrada && doc.fechaSalida)
      ? Math.max(1, calcularNoches(doc.fechaEntrada, doc.fechaSalida))
      : 1;

    if (isPresupuesto) {
      const total = Number(doc.importe || 0);
      const senaFinal = Number(doc.sena || 0);
      const pie = (doc.pieTicket !== undefined ? String(doc.pieTicket) : ticketService.obtenerPieTicket()).trim();
      let pagoLines = [`Total Presupuestado: ${fmtMonto(total)}`];
      if (senaFinal > 0) {
        const anticipo = total > 0 ? Math.max(0, Math.min(total, senaFinal)) : Math.max(0, senaFinal);
        const resta = Math.max(0, total - anticipo);
        pagoLines.push(`Seña / Anticipo: ${fmtMonto(anticipo)}`, `Saldo restante: ${fmtMonto(resta)}`);
      }
      pagoLines.push(`DOCUMENTO NO FISCAL`, `NO IMPLICA RESERVA`);

      const adminLines = ticketService.obtenerLineasAdminTicket();

      return [
        `*RentaRent*`,
        ...(adminLines.length ? adminLines : [``]),
        `Alojamiento: ${doc.propiedadNombre || (AppState.settings?.owner?.nombre || 'RentaRent')}`,
        doc.propiedadDireccion ? `Dirección: ${doc.propiedadDireccion}` : null,
        `----------------------------------------`,
        `PRESUPUESTO #${doc.numero || '000001'}`,
        `${doc.fechaHora || ticketService.obtenerFechaHoraTicket()}`,
        `Estado: ${doc.estado || 'Emitido'}`,
        `----------------------------------------`,
        `Huésped: ${doc.cliente || 'Sin especificar'}`,
        `Ocupación: ${doc.cantHuespedes || 1} pers.`,
        `Noches: ${noches} ${noches === 1 ? 'noche' : 'noches'}`,
        ``,
        `Check-in: ${formatFechaAR(doc.fechaEntrada || doc.fechaEmision || toLocalISO())}`,
        `Check-out: ${formatFechaAR(doc.fechaSalida || doc.fechaEmision || toLocalISO())}`,
        `Canal: ${doc.canal || 'Directo'}`,
        `----------------------------------------`,
        ...pagoLines,
        pie ? `----------------------------------------` : null,
        pie || null
      ].filter(v => v !== null).join('\n');
    }

    const baseText = ticketService.buildTicketText({
      compNum: doc.numero || '000001',
      fechaHora: doc.fechaHora || ticketService.obtenerFechaHoraTicket(),
      propNombre: doc.propiedadNombre || (AppState.settings?.owner?.nombre || 'RentaRent'),
      propDireccion: doc.propiedadDireccion || (AppState.settings?.owner?.direccion || ''),
      huesped: doc.cliente || 'Sin especificar',
      cantHuespedes: doc.cantHuespedes || 1,
      noches,
      fechaEntrada: doc.fechaEntrada || doc.fechaEmision || toLocalISO(),
      fechaSalida: doc.fechaSalida || doc.fechaEmision || toLocalISO(),
      canal: doc.canal || 'Directo',
      total: Number(doc.importe || 0),
      senaFinal: Number(doc.sena || 0),
      tipoPago: doc.tipoPago || 'total',
      pieTicket: doc.pieTicket !== undefined ? doc.pieTicket : ticketService.obtenerPieTicket()
    });
    if (doc.tipo && doc.tipo !== 'Ticket') {
      if (this.isRefund(doc)) {
        return baseText.replace('COMPROBANTE DE REEMBOLSO', `${doc.tipo.toUpperCase()} - REEMBOLSO`);
      }
      return baseText.replace('COMPROBANTE DE RESERVA', `${doc.tipo.toUpperCase()}`);
    }
    return baseText;
  },

  upsert(data) {
    const nowISO = new Date().toISOString();
    const list = this.getAll();
    const idx = data.id ? list.findIndex(d => d.id === data.id) : -1;

    if (idx !== -1) {
      const prev = list[idx];
      const nextModalidad = data.modalidad !== undefined ? data.modalidad : (prev.modalidad || '');
      const rawTipoPago = data.tipoPago || prev.tipoPago || 'total';
      const safeTipoPago = (nextModalidad === 'largo_plazo' && rawTipoPago === 'reembolso') ? 'total' : rawTipoPago;
      const merged = {
        ...prev,
        ...data,
        tipoPago: safeTipoPago,
        contabilizarIngreso: (data.tipo || prev.tipo) !== 'Presupuesto' && !(data.bookingId ?? prev.bookingId),
        fechaCreacion: prev.fechaCreacion || nowISO,
        fechaActualizacion: nowISO
      };
      merged.texto = data.texto || this.buildDocumentText(merged);
      list[idx] = merged;
      AppState.saveBilling();
      this.syncBookingPayment(merged);
      return list[idx];
    }

    const tipo = DOCUMENT_TYPES.includes(data.tipo) ? data.tipo : 'Ticket';
    const modalidad = data.modalidad || '';
    const rawTipoPago = data.tipoPago || 'total';
    const tipoPago = (modalidad === 'largo_plazo' && rawTipoPago === 'reembolso') ? 'total' : rawTipoPago;
    const numero = data.numero || this.getNextNumber(tipo);
    const created = {
      id: data.id || `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      numero,
      fechaHora: data.fechaHora || ticketService.obtenerFechaHoraTicket(),
      tipo,
      estado: DOCUMENT_STATES.includes(data.estado) ? data.estado : 'Emitido',
      fechaEmision: data.fechaEmision || toLocalISO(),
      bookingId: data.bookingId || '',
      propertyId: data.propertyId || '',
      modalidad,
      cuotaNumero: Number(data.cuotaNumero || 0),
      cuotaTotal: Number(data.cuotaTotal || 0),
      mesLabel: data.mesLabel || '',
      clienteDni: data.clienteDni || '',
      propiedadNombre: data.propiedadNombre || '',
      propiedadDireccion: data.propiedadDireccion || '',
      cliente: data.cliente || 'Consumidor Final',
      cantHuespedes: Number(data.cantHuespedes || 1),
      canal: data.canal || 'Directo',
      fechaEntrada: data.fechaEntrada || '',
      fechaSalida: data.fechaSalida || '',
      concepto: data.concepto || '',
      importe: Number(data.importe || 0),
      sena: Number(data.sena || 0),
      tipoPago,
      pieTicket: data.pieTicket !== undefined ? data.pieTicket : ticketService.obtenerPieTicket(),
      contabilizarIngreso: tipo !== 'Presupuesto' && !data.bookingId,
      fechaCreacion: nowISO,
      fechaActualizacion: nowISO
    };
    created.texto = data.texto || this.buildDocumentText(created);
    AppState.billingDocuments.unshift(created);
    AppState.saveBilling();
    this.syncBookingPayment(created);
    return created;
  },

  syncBookingPayment(doc) {
    if (!doc || !doc.bookingId || doc.estado === 'Anulado' || doc.tipo === 'Presupuesto' || this.isRefund(doc)) return;
    const b = AppState.bookings.find(x => x.id === doc.bookingId);
    if (!b) return;

    const total = Math.max(0, Number(b.costoTotal || doc.importe || b.importeCobrado || 0));
    let nuevoCobrado = Number(b.importeCobrado || 0);

    if (doc.tipoPago === 'total' || doc.tipoPago === 'saldo') {
      nuevoCobrado = total;
    } else if (doc.tipoPago === 'anticipo') {
      const sena = Math.max(0, Number(doc.sena || 0));
      nuevoCobrado = total > 0 ? Math.min(total, sena) : sena;
    }

    if (nuevoCobrado !== b.importeCobrado || total !== b.costoTotal || b.requiereRevision) {
      rentalService.upsert({
        id: b.id,
        costoTotal: total,
        importeCobrado: nuevoCobrado,
        requiereRevision: false
      });
    }
  },

  duplicate(id) {
    const orig = this.getById(id);
    if (!orig) return null;
    const copy = {
      ...orig,
      id: undefined,
      numero: this.getNextNumber(orig.tipo),
      fechaHora: ticketService.obtenerFechaHoraTicket(),
      fechaEmision: toLocalISO(),
      estado: 'Emitido',
      texto: undefined
    };
    return this.upsert(copy);
  },

  remove(id) {
    AppState.billingDocuments = this.getAll().filter(d => d.id !== id);
    AppState.saveBilling();
  }
};

/* === src/guests/guestService.js === */
const guestService = {
  listAll() {
    const map = new Map();
    AppState.bookings.forEach(b => {
      const name = (b.huesped || '').trim();
      if (!name) return;
      if (!map.has(name.toLowerCase())) {
        map.set(name.toLowerCase(), { name, type: 'TEMPORARY_GUEST', email: '', dni: '' });
      }
    });
    AppState.properties.forEach(p => {
      const name = (p.inquilinoNombre || '').trim();
      if (!name) return;
      map.set(name.toLowerCase(), {
        name,
        type: 'LONG_TERM_TENANT',
        dni: p.inquilinoDni || '',
        email: p.inquilinoEmail || '',
        phone: p.inquilinoTel || ''
      });
    });
    return Array.from(map.values());
  }
};

/* === src/dashboard/financeEngine.js === */
function calcularRentabilidadReserva(reservaId, bookingMap, expByBookingMap) {
  const b = bookingMap ? bookingMap.get(reservaId) : AppState.bookings.find(x => x.id === reservaId);
  if (!b) return { bruto: 0, comisiones: 0, limpieza: 0, otrosGastos: 0, totalGastos: 0, neto: 0, margen: 0 };

  const bruto = b.estado === 'cancelado' ? 0 : (b.importeCobrado || 0);
  const relExpenses = expByBookingMap
    ? (expByBookingMap.get(reservaId) || [])
    : AppState.expenses.filter(e => e.bookingId === reservaId);

  let comisiones = 0, limpieza = 0, otrosGastos = 0;
  relExpenses.forEach(e => {
    const cat = (e.categoria || '').toLowerCase();
    if (cat.includes('comis')) comisiones += e.importe;
    else if (cat.includes('limp')) limpieza += e.importe;
    else otrosGastos += e.importe;
  });

  const totalGastos = comisiones + limpieza + otrosGastos;
  const neto = bruto - totalGastos;
  const margen = bruto > 0 ? Math.round((neto / bruto) * 100) : 0;
  return { bruto, comisiones, limpieza, otrosGastos, totalGastos, neto, margen };
}

function calcularResumenPropiedad(propId, desde, hasta, diasPeriodo = 30) {
  const res = AppState.bookings.filter(
    b => b.propertyId === propId &&
      b.estado !== 'cancelado' &&
      b.fechaEntrada >= desde &&
      b.fechaEntrada <= hasta
  );
  const gas = AppState.expenses.filter(e => e.propertyId === propId && e.fecha >= desde && e.fecha <= hasta);

  let nochesOcupadas = 0;
  let ingresosTemporarios = 0;
  let comisiones = 0;
  res.forEach(b => {
    nochesOcupadas += calcularNoches(b.fechaEntrada, b.fechaSalida);
    ingresosTemporarios += (b.importeCobrado || 0);
  });
  (AppState.billingDocuments || []).forEach(d => {
    if (
      d.propertyId === propId &&
      billingService.isRefund(d) &&
      d.estado !== 'Anulado' &&
      (!desde || (d.fechaEmision || '') >= desde) &&
      (!hasta || (d.fechaEmision || '') <= hasta)
    ) {
      ingresosTemporarios -= billingService.getRefundAmount(d);
    }
  });

  const prop = propertyService.getById(propId);
  const ymDesde = (desde || '').substring(0, 7);
  const ymHasta = (hasta || '').substring(0, 7);
  const pagosLP = propertyService.getAllMonthlyPayments(prop).filter(pg => {
    const mes = pg.mes || (pg.fechaPago ? pg.fechaPago.substring(0, 7) : '');
    if (!mes) return false;
    return (!ymDesde || mes >= ymDesde) && (!ymHasta || mes <= ymHasta);
  });
  const ingresosContractuales = pagosLP.reduce((s, pg) => s + (pg.monto || 0), 0);
  const ingresosBrutos = ingresosTemporarios + ingresosContractuales;

  const gastosPorCategoria = {};
  let gastosTotales = 0;
  gas.forEach(e => {
    const imp = e.importe || 0;
    gastosTotales += imp;
    if ((e.categoria || '').toLowerCase().includes('comis')) comisiones += imp;
    gastosPorCategoria[e.categoria] = (gastosPorCategoria[e.categoria] || 0) + imp;
  });

  const ingresosNetos = ingresosBrutos - comisiones;
  const balanceNeto = ingresosBrutos - gastosTotales;
  const cantidadReservas = res.length;
  const promedioEstadia = cantidadReservas > 0 ? +(nochesOcupadas / cantidadReservas).toFixed(1) : 0;
  const ocupacionPct = diasPeriodo > 0 ? Math.min(100, Math.round((nochesOcupadas / diasPeriodo) * 100)) : 0;
  const rentabilidadPct = ingresosBrutos > 0 ? Math.round((balanceNeto / ingresosBrutos) * 100) : 0;

  return {
    cantidadReservas, nochesOcupadas, promedioEstadia, ocupacionPct,
    ingresosBrutos, ingresosTemporarios, ingresosContractuales, cobrosContractuales: pagosLP.length,
    comisiones, ingresosNetos,
    gastosTotales, gastosPorCategoria,
    balanceNeto, rentabilidadPct
  };
}

function exportarExcelCSVData(propFiltro = '', canalFiltro = '') {
  const gf = AppState.filters.globalFilter;
  const rango = getRangoFechas(gf.preset, gf.desde, gf.hasta);
  const propMap = new Map(AppState.properties.map(x => [x.id, x]));
  const bookMap = new Map();
  const expByBooking = new Map();
  AppState.expenses.forEach(e => {
    if (!e.bookingId) return;
    let arr = expByBooking.get(e.bookingId);
    if (!arr) { arr = []; expByBooking.set(e.bookingId, arr); }
    arr.push(e);
  });

  const rows = AppState.bookings
    .filter(b => b.fechaEntrada >= rango.desde && b.fechaEntrada <= rango.hasta)
    .filter(b => !propFiltro || b.propertyId === propFiltro)
    .filter(b => !canalFiltro || b.canal === canalFiltro);

  let csv = '\uFEFFFecha;Propiedad;Huésped;Canal;Check-in;Check-out;Noches;Ingreso;Gasto;Resultado;Estado\r\n';
  rows.forEach(b => {
    bookMap.set(b.id, b);
    const p = propMap.get(b.propertyId);
    const esCancelada = b.estado === 'cancelado';
    const rent = calcularRentabilidadReserva(b.id, bookMap, expByBooking);
    const noches = esCancelada ? 0 : calcularNoches(b.fechaEntrada, b.fechaSalida);
    const total = b.costoTotal || b.importeCobrado || 0;
    const pagado = esCancelada ? 0 : (b.importeCobrado || 0);
    const estado = esCancelada ? 'Cancelado' : ((total > 0 && pagado < total) ? 'Seña' : 'Pagado');
    const propLabel = p ? (p.estadoOperativo === 'archivado' ? `${p.nombre} (Archivado)` : p.nombre) : 'Propiedad';
    csv += `${formatFechaAR(b.fechaEntrada)};"${propLabel}";"${b.huesped || 'Sin nombre'}";${b.canal};${formatFechaAR(b.fechaEntrada)};${formatFechaAR(b.fechaSalida)};${noches};${pagado};${rent.totalGastos};${pagado - rent.totalGastos};${estado}\r\n`;
  });

  downloadBlob(csv, `Planilla_Finanzas_RentaRent_${toLocalISO()}.csv`, 'text/csv;charset=utf-8;');
}

/* === src/dashboard/reportService.js === */
let _chartJsLoadPromise = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

function cargarChartJS() {
  if (typeof window.Chart !== 'undefined') return Promise.resolve();
  if (_chartJsLoadPromise) return _chartJsLoadPromise;
  _chartJsLoadPromise = loadScript('js/vendor/chart.umd.min.js')
    .catch(() => loadScript(CHART_JS_CDN))
    .catch((err) => {
      _chartJsLoadPromise = null;
      throw err;
    });
  return _chartJsLoadPromise;
}

function exportarReporteCSV() {
  const propMap = new Map(AppState.properties.map(x => [x.id, x]));
  let csv = '\uFEFFTipo;ID;Propiedad;FechaEntrada/Fecha;FechaSalida/Cat;Canal/Detalle;Importe\r\n';
  AppState.bookings
    .filter(b => b.estado !== 'cancelado')
    .forEach(b => {
      const p = propMap.get(b.propertyId);
      csv += 'Reserva;' + b.id + ';"' + (p ? p.nombre : '') + '";' + formatFechaAR(b.fechaEntrada) + ';' + formatFechaAR(b.fechaSalida) + ';' + b.canal + ';' + b.importeCobrado + '\r\n';
    });
  AppState.expenses.forEach(e => {
    const p = propMap.get(e.propertyId);
    csv += 'Gasto;' + e.id + ';"' + (p ? p.nombre : '') + '";' + formatFechaAR(e.fecha) + ';"' + e.categoria + '";"' + (e.descripcion || '') + '";' + e.importe + '\r\n';
  });
  downloadBlob(csv, 'Reporte_RentaRent_' + toLocalISO() + '.csv', 'text/csv;charset=utf-8;');
}

function exportarPDF() {
  window.print();
}

/* === src/modules/expenses/expenseService.js === */
const expenseService = {
  upsert(data) {
    const nowISO = new Date().toISOString();
    const idx = AppState.expenses.findIndex(x => x.id === data.id);
    if (idx !== -1) {
      const prev = AppState.expenses[idx];
      AppState.expenses[idx] = {
        ...prev,
        ...data,
        fechaCreacion: prev.fechaCreacion || data.fechaCreacion || nowISO,
        fechaActualizacion: nowISO
      };
    } else {
      AppState.expenses.push({
        ...data,
        fechaCreacion: data.fechaCreacion || nowISO,
        fechaActualizacion: nowISO
      });
    }
    AppState.saveCore();
  },

  remove(id) {
    AppState.expenses = AppState.expenses.filter(e => e.id !== id);
    AppState.saveCore();
  }
};

/* === src/modules/licensing/licenseService.js === */
const PWA_DISMISSED_KEY = 'rentarent_pwa_prompt_dismissed_v1';
const PWA_INSTALLED_KEY = 'rentarent_pwa_installed_v1';

let deferredInstallPrompt = null;
let pwaPromptScheduled = false;

function isNativeOrLocalFile() {
  return (
    window.location.protocol === 'file:' ||
    window.location.protocol === 'capacitor:' ||
    typeof window.AndroidBridge !== 'undefined' ||
    typeof window.Capacitor !== 'undefined'
  );
}

function isPwaInstalled() {
  const displayModes = ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'];
  const inDisplayMode = Boolean(
    window.matchMedia &&
    displayModes.some((mode) => window.matchMedia(`(display-mode: ${mode})`).matches)
  );
  return (
    inDisplayMode ||
    window.navigator.standalone === true ||
    document.referrer.includes('android-app://') ||
    isNativeOrLocalFile() ||
    storageService.loadRaw(PWA_INSTALLED_KEY) === '1'
  );
}

function isPwaPromptDismissed() {
  if (storageService.loadRaw(PWA_DISMISSED_KEY) === '1') return true;
  try {
    return sessionStorage.getItem('rr_pwa_prompt_dismissed') === '1';
  } catch (_) {
    return false;
  }
}

function markPwaInstalled() {
  storageService.save(PWA_INSTALLED_KEY, '1');
  const btn = document.getElementById('install-pwa-btn');
  if (btn) btn.style.display = 'none';
  const overlay = document.getElementById('pwa-install-prompt-overlay');
  if (overlay) overlay.remove();
}

function dismissPwaPrompt() {
  storageService.save(PWA_DISMISSED_KEY, '1');
  try { sessionStorage.setItem('rr_pwa_prompt_dismissed', '1'); } catch (_) {}
  const existing = document.getElementById('pwa-install-prompt-overlay');
  if (existing) existing.remove();
}

function mostrarPromptInstalacionPWA() {
  if (isPwaInstalled() || isPwaPromptDismissed()) return;
  const evt = deferredInstallPrompt || window.__deferredInstallPrompt;
  if (!evt) return;
  if (document.getElementById('cr-license-overlay')) return;
  if (document.getElementById('pwa-install-prompt-overlay')) return;

  const overlay = document.createElement('div');
  overlay.id = 'pwa-install-prompt-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:99990;background:rgba(10,25,49,0.78);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:20px;';

  overlay.innerHTML = `
    <div style="background:#1A3D63;border:1px solid rgba(179,207,229,0.24);border-radius:20px;padding:24px 22px;max-width:340px;width:100%;text-align:center;box-shadow:0 18px 40px rgba(0,0,0,0.5);">
      <img src="./icon-192.png" alt="RentaRent" style="width:56px;height:56px;border-radius:14px;margin:0 auto 12px;display:block;box-shadow:0 6px 16px rgba(0,0,0,0.35);" />
      <h2 style="color:#F6FAFD;font-size:1.15rem;margin:0 0 8px;font-weight:800;">RentaRent</h2>
      <p id="pwa-prompt-msg" style="color:#B3CFE5;font-size:0.92rem;line-height:1.4;margin-bottom:18px;">
        ¿Deseás agregar RentaRent a la pantalla de inicio?
      </p>
      <button type="button" id="pwa-prompt-install-btn" style="width:100%;padding:12px 16px;border-radius:12px;border:none;background:#10b981;color:#fff;font-size:0.95rem;font-weight:700;cursor:pointer;margin-bottom:8px;">Sí, agregar</button>
      <button type="button" id="pwa-prompt-later-btn" style="width:100%;padding:10px 16px;border-radius:12px;border:1px solid rgba(179,207,229,0.25);background:transparent;color:#B3CFE5;font-size:0.85rem;cursor:pointer;">No, gracias</button>
    </div>
  `;

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) dismissPwaPrompt();
  });

  document.body.appendChild(overlay);

  const laterBtn = document.getElementById('pwa-prompt-later-btn');
  if (laterBtn) laterBtn.addEventListener('click', dismissPwaPrompt);

  const installBtn = document.getElementById('pwa-prompt-install-btn');
  if (installBtn) {
    installBtn.addEventListener('click', () => {
      const evt = deferredInstallPrompt || window.__deferredInstallPrompt;
      if (evt) {
        evt.prompt();
        evt.userChoice.then((choice) => {
          deferredInstallPrompt = null;
          window.__deferredInstallPrompt = null;
          if (choice && choice.outcome === 'accepted') {
            markPwaInstalled();
          } else {
            dismissPwaPrompt();
          }
        }).catch(() => {
          dismissPwaPrompt();
        });
      } else {
        const msg = document.getElementById('pwa-prompt-msg');
        if (msg) msg.textContent = 'Este navegador no permite agregarlo automáticamente. Abrilo desde Chrome para agregarlo con un toque.';
        installBtn.style.display = 'none';
        if (laterBtn) laterBtn.textContent = 'Cerrar';
      }
    });
  }
}

function scheduleDefaultPwaPrompt(customDelay) {
  if (pwaPromptScheduled || isPwaInstalled() || isPwaPromptDismissed()) return;
  pwaPromptScheduled = true;
  const delay = typeof customDelay === 'number'
    ? customDelay
    : (document.getElementById('app-intro-overlay') ? 900 : 250);
  setTimeout(() => {
    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', mostrarPromptInstalacionPWA, { once: true });
    } else {
      mostrarPromptInstalacionPWA();
    }
  }, delay);
}

function mostrarModalLicencia(bloqueado, remainingDays, deviceId) {
  if (document.getElementById('cr-license-overlay')) return;
  const overlay = document.createElement('div');
  overlay.id = 'cr-license-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(10,25,49,0.96);display:flex;align-items:center;justify-content:center;padding:20px;';
  overlay.innerHTML = `
    <div style="background:#1A3D63;border:1px solid rgba(179,207,229,0.22);border-radius:20px;padding:28px 24px;max-width:380px;width:100%;text-align:center;box-shadow:0 16px 36px rgba(0,0,0,0.55);">
      <h2 style="color:#F6FAFD;font-size:1.25rem;margin-bottom:8px;font-weight:800;">Activación RentaRent</h2>
      <p style="color:#B3CFE5;font-size:0.88rem;margin-bottom:14px;">
        ${bloqueado ? 'El período de prueba de 15 días ha finalizado. Ingresa tu clave CR para continuar.' : `Te quedan ${remainingDays} días de prueba. Ingresa tu clave CR para activar.`}
      </p>
      <div style="background:#0A1931;border:1px solid rgba(179,207,229,0.2);border-radius:12px;padding:10px 12px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <div style="text-align:left;">
          <div style="font-size:0.7rem;color:#B3CFE5;text-transform:uppercase;">Nº de Equipo</div>
          <div id="cr-device-id" style="font-family:monospace;font-size:0.95rem;font-weight:800;color:#F6FAFD;">${deviceId}</div>
        </div>
        <button type="button" id="cr-copy-device" style="padding:6px 10px;border-radius:8px;border:1px solid rgba(179,207,229,0.25);background:#1A3D63;color:#F6FAFD;font-size:0.78rem;font-weight:600;cursor:pointer;">Copiar</button>
      </div>
      <input id="cr-key-input" type="text" placeholder="Clave CR (ej. CR-XXXXXX)" style="width:100%;padding:12px 14px;border-radius:12px;border:1px solid rgba(179,207,229,0.25);background:#0A1931;color:#F6FAFD;font-size:1rem;margin-bottom:10px;outline:none;box-sizing:border-box;text-transform:uppercase;" />
      <div id="cr-key-error" style="color:#f87171;font-size:0.82rem;margin-bottom:10px;display:none;">Ingresa una clave CR válida (mínimo 6 caracteres, iniciando con CR).</div>
      <button id="cr-key-btn" style="width:100%;padding:12px;border-radius:12px;border:none;background:#10b981;color:#fff;font-size:0.95rem;font-weight:700;cursor:pointer;">Activar Licencia</button>
      ${bloqueado ? '' : '<button id="cr-key-later" style="width:100%;margin-top:8px;padding:10px;border-radius:12px;border:1px solid rgba(179,207,229,0.25);background:transparent;color:#B3CFE5;font-size:0.85rem;cursor:pointer;">Continuar en prueba</button>'}
    </div>
  `;
  document.body.appendChild(overlay);

  const inp = document.getElementById('cr-key-input');
  const btn = document.getElementById('cr-key-btn');
  const err = document.getElementById('cr-key-error');
  const later = document.getElementById('cr-key-later');
  const copyDevBtn = document.getElementById('cr-copy-device');
  if (copyDevBtn) {
    copyDevBtn.addEventListener('click', () => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(deviceId).then(() => { copyDevBtn.textContent = 'Copiado'; });
      }
    });
  }

  function validar() {
    const val = (inp.value || '').trim().toUpperCase();
    if (val.startsWith('CR') && val.length >= 6) {
      storageService.save(STORAGE_KEYS.LICENSE, val);
      overlay.remove();
      const badge = document.getElementById('trial-badge-btn');
      if (badge) badge.remove();
    } else {
      err.style.display = 'block';
      inp.focus();
    }
  }

  btn.addEventListener('click', validar);
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') validar(); });
  if (later) later.addEventListener('click', () => overlay.remove());
  setTimeout(() => inp.focus(), 100);
}

function initLicenciaAndPWA() {
  if ('serviceWorker' in navigator && !isNativeOrLocalFile()) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  if (isPwaInstalled() && storageService.loadRaw(PWA_INSTALLED_KEY) !== '1') {
    markPwaInstalled();
  }

  const showInstallBtn = () => {
    const btn = document.getElementById('install-pwa-btn');
    const themeBtn = document.getElementById('theme-toggle-btn');
    if (btn) {
      btn.style.display = 'inline-flex';
      if (themeBtn) themeBtn.style.marginLeft = '0';
    }
  };

  if (navigator.getInstalledRelatedApps) {
    navigator.getInstalledRelatedApps()
      .then((apps) => {
        if (Array.isArray(apps) && apps.length > 0) {
          markPwaInstalled();
        }
      })
      .catch(() => {});
  }

  if (window.__deferredInstallPrompt) {
    deferredInstallPrompt = window.__deferredInstallPrompt;
    if (!isPwaInstalled()) {
      showInstallBtn();
      scheduleDefaultPwaPrompt(950);
    }
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    window.__deferredInstallPrompt = e;
    if (!isPwaInstalled()) {
      showInstallBtn();
      scheduleDefaultPwaPrompt(950);
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    window.__deferredInstallPrompt = null;
    markPwaInstalled();
  });

  if (storageService.loadRaw(STORAGE_KEYS.LICENSE)) return;

  let deviceId = storageService.loadRaw(STORAGE_KEYS.DEVICE);
  if (!deviceId) {
    deviceId = 'RR-' + Math.random().toString(36).substring(2, 6).toUpperCase() + '-' + Math.random().toString(36).substring(2, 6).toUpperCase();
    storageService.save(STORAGE_KEYS.DEVICE, deviceId);
  }

  let start = parseInt(storageService.loadRaw(STORAGE_KEYS.TRIAL), 10);
  if (!start || isNaN(start)) {
    start = Date.now();
    storageService.save(STORAGE_KEYS.TRIAL, String(start));
  }

  const elapsedDays = Math.floor((Date.now() - start) / 86400000);
  const remainingDays = Math.max(0, TRIAL_DAYS - elapsedDays);

  if (remainingDays <= 0) {
    mostrarModalLicencia(true, remainingDays, deviceId);
  } else {
    const themeBtn = document.getElementById('theme-toggle-btn');
    const header = themeBtn ? themeBtn.parentElement : document.querySelector('.app-header');
    if (header) {
      const badge = document.createElement('button');
      badge.id = 'trial-badge-btn';
      badge.className = 'btn btn-secondary btn-sm';
      badge.style.cssText = 'font-size:0.75rem; padding:0.35rem 0.65rem; margin-left:0.4rem; white-space:nowrap;';
      badge.textContent = `Prueba: ${remainingDays}d`;
      badge.title = 'Activar con clave CR';
      badge.onclick = () => mostrarModalLicencia(false, remainingDays, deviceId);
      header.appendChild(badge);
    }
  }
}

function instalarPWA() {
  const evt = deferredInstallPrompt || window.__deferredInstallPrompt;
  if (evt) {
    evt.prompt();
    evt.userChoice.then((choice) => {
      deferredInstallPrompt = null;
      window.__deferredInstallPrompt = null;
      if (choice && choice.outcome === 'accepted') {
        markPwaInstalled();
      } else {
        const btn = document.getElementById('install-pwa-btn');
        if (btn) btn.style.display = 'none';
      }
    }).catch(() => {});
  } else {
    alert('Este navegador no permite agregarlo automáticamente. Abrilo desde Chrome para agregarlo.');
  }
}

/* === src/ui/components/modalManager.js === */
function cerrarModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('open');
}

function mostrarAlerta(mensaje, titulo = 'Aviso') {
  document.getElementById('app-dialog-title').textContent = titulo;
  document.getElementById('app-dialog-msg').textContent = mensaje;
  document.getElementById('app-dialog-cancel').style.display = 'none';
  const okBtn = document.getElementById('app-dialog-ok');
  okBtn.className = 'btn btn-primary';
  okBtn.textContent = 'Aceptar';
  okBtn.onclick = () => cerrarModal('modal-app-dialog');
  document.getElementById('modal-app-dialog').classList.add('open');
}

function mostrarConfirmacion(mensaje, onConfirm, titulo = 'Confirmar acción') {
  document.getElementById('app-dialog-title').textContent = titulo;
  document.getElementById('app-dialog-msg').textContent = mensaje;
  document.getElementById('app-dialog-cancel').style.display = 'inline-flex';
  const okBtn = document.getElementById('app-dialog-ok');
  okBtn.className = 'btn btn-danger';
  okBtn.textContent = 'Confirmar';
  okBtn.onclick = () => {
    cerrarModal('modal-app-dialog');
    if (onConfirm) onConfirm();
  };
  document.getElementById('modal-app-dialog').classList.add('open');
}

function toggleTheme() {
  const isLight = document.body.classList.toggle('light-mode');
  storageService.save(STORAGE_KEYS.THEME, isLight ? 'light' : 'dark');
  const btn = document.getElementById('theme-toggle-btn');
  if (btn) btn.textContent = isLight ? '🌙 Modo Oscuro' : '☀️ Modo Claro';
  const cfgTheme = document.getElementById('cfg-theme');
  if (cfgTheme) cfgTheme.value = isLight ? 'light' : 'dark';
  const grafTab = document.getElementById('tab-graficos');
  if (grafTab && grafTab.classList.contains('active') && typeof window.renderGraficoDashboard === 'function') {
    window.renderGraficoDashboard();
  }
}

function initThemeAndDatePickers() {
  if (storageService.loadRaw(STORAGE_KEYS.THEME) === 'light') {
    document.body.classList.add('light-mode');
    const btn = document.getElementById('theme-toggle-btn');
    if (btn) btn.textContent = '🌙';
  }
  document.querySelectorAll('input[type="date"]').forEach(inp => {
    const openCal = () => {
      if (typeof inp.showPicker === 'function') {
        try { inp.showPicker(); } catch (e) {}
      }
    };
    inp.addEventListener('click', openCal);
    inp.addEventListener('focus', openCal);
  });
}

function initBackHandler(onSwitchDashboard) {
  history.replaceState({ root: true }, '');
  history.pushState({ app: true }, '');
  document.addEventListener('click', (e) => {
    if (e.target.closest('.giftcard') || e.target.closest('[onclick*="abrirModal"]') || e.target.closest('[onclick*="abrirHistorial"]')) {
      history.pushState({ modal: true }, '');
    }
  });
  window.addEventListener('popstate', () => {
    const openModals = Array.from(document.querySelectorAll('.modal-overlay.open'));
    if (openModals.length > 0) {
      openModals[openModals.length - 1].classList.remove('open');
      history.pushState({ app: true }, '');
      return;
    }
    const activeTab = document.querySelector('.tab-content.active');
    if (activeTab && activeTab.id !== 'tab-dashboard') {
      if (typeof onSwitchDashboard === 'function') onSwitchDashboard();
      history.pushState({ app: true }, '');
      return;
    }
    history.pushState({ app: true }, '');
  });
}

function initWheelGuard() {
  const handleWheel = (e) => {
    const active = document.activeElement;
    if (active && active.tagName === 'INPUT' && active.type === 'number') {
      active.blur();
    }
    const targetNum = e.target && e.target.closest ? e.target.closest('input[type="number"]') : null;
    if (targetNum || (active && active.tagName === 'INPUT' && active.type === 'number')) {
      e.preventDefault();
    }
  };
  document.addEventListener('wheel', handleWheel, { passive: false, capture: true });
}

/* === src/ui/components/customSelect.js === */
const _selectRegistry = new Map();
let _activeSelect = null;
let _listenersBound = false;

function getPortal() {
  let portal = document.getElementById('rr-select-portal');
  if (!portal) {
    portal = document.createElement('div');
    portal.id = 'rr-select-portal';
    document.body.appendChild(portal);
  }
  return portal;
}

function closeActiveSelect() {
  if (!_activeSelect) return;
  const { wrapper, trigger, menu } = _activeSelect;
  wrapper.classList.remove('open');
  trigger.setAttribute('aria-expanded', 'false');
  menu.classList.remove('open');
  _activeSelect = null;
}

function syncSelectDisplay(entry) {
  const { select, labelEl, trigger } = entry;
  const selectedOpt = select.options[select.selectedIndex] || Array.from(select.options).find(o => o.value === select.value);
  const text = selectedOpt ? selectedOpt.textContent : 'Seleccionar...';
  const isPlaceholder = selectedOpt && selectedOpt.value === '';
  labelEl.textContent = text;
  trigger.classList.toggle('is-placeholder', Boolean(isPlaceholder));
  trigger.classList.toggle('is-disabled-select', Boolean(select.disabled));
  trigger.classList.toggle('is-invalid', select.classList.contains('is-invalid'));
}

function buildMenuOptions(entry) {
  const { select, menu } = entry;
  menu.innerHTML = '';
  Array.from(select.options).forEach(opt => {
    const item = document.createElement('div');
    item.className = 'rr-select-option';
    item.setAttribute('role', 'option');
    item.dataset.value = opt.value;
    item.textContent = opt.textContent;

    const isContract = opt.dataset.contract === 'true' || opt.textContent.includes('(Contrato)');
    const isMaint = opt.dataset.maint === 'true' || opt.textContent.includes('(Mantenimiento)');
    if (isContract) item.classList.add('is-contract');
    if (isMaint) item.classList.add('is-maint');

    if (opt.disabled) {
      item.classList.add('is-disabled');
      item.setAttribute('aria-disabled', 'true');
    } else {
      item.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (select.value !== opt.value) {
          select.value = opt.value;
          select.dispatchEvent(new Event('change', { bubbles: true }));
        }
        syncSelectDisplay(entry);
        closeActiveSelect();
      });
    }

    if (opt.value === select.value && !opt.disabled) {
      item.classList.add('is-selected');
      item.setAttribute('aria-selected', 'true');
    }
    menu.appendChild(item);
  });
}

function positionAndOpenMenu(entry) {
  const { wrapper, trigger, menu } = entry;
  if (_activeSelect && _activeSelect !== entry) {
    closeActiveSelect();
  }
  if (_activeSelect === entry) {
    closeActiveSelect();
    return;
  }

  buildMenuOptions(entry);

  const rect = trigger.getBoundingClientRect();
  const spaceBelow = window.innerHeight - rect.bottom - 12;
  const spaceAbove = rect.top - 12;
  const openUp = spaceBelow < 180 && spaceAbove > spaceBelow;
  const maxH = Math.max(120, Math.min(260, openUp ? spaceAbove : spaceBelow));

  menu.style.left = `${Math.max(8, rect.left)}px`;
  menu.style.width = `${Math.min(rect.width, window.innerWidth - 16)}px`;
  menu.style.maxHeight = `${maxH}px`;

  if (openUp) {
    menu.style.top = 'auto';
    menu.style.bottom = `${window.innerHeight - rect.top + 6}px`;
    menu.classList.add('open-up');
  } else {
    menu.style.bottom = 'auto';
    menu.style.top = `${rect.bottom + 6}px`;
    menu.classList.remove('open-up');
  }

  wrapper.classList.add('open');
  trigger.setAttribute('aria-expanded', 'true');
  _activeSelect = entry;

  requestAnimationFrame(() => {
    if (_activeSelect === entry) {
      menu.classList.add('open');
      const selEl = menu.querySelector('.rr-select-option.is-selected');
      if (selEl && typeof selEl.scrollIntoView === 'function') {
        selEl.scrollIntoView({ block: 'nearest' });
      }
    }
  });
}

function bindGlobalListeners() {
  if (_listenersBound) return;
  _listenersBound = true;

  document.addEventListener('click', (e) => {
    if (!_activeSelect) return;
    if (_activeSelect.wrapper.contains(e.target) || _activeSelect.menu.contains(e.target)) return;
    closeActiveSelect();
  });

  document.addEventListener('keydown', (e) => {
    if (!_activeSelect) return;
    if (e.key === 'Escape') {
      const trig = _activeSelect.trigger;
      closeActiveSelect();
      trig.focus();
    }
  });

  window.addEventListener('resize', closeActiveSelect);
  document.addEventListener('scroll', (e) => {
    if (!_activeSelect) return;
    if (_activeSelect.menu.contains(e.target)) return;
    closeActiveSelect();
  }, true);
}

function enhanceSelect(select) {
  if (!select || _selectRegistry.has(select)) return;

  const wrapper = document.createElement('div');
  wrapper.className = 'rr-select';

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'rr-select-trigger';
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');

  const labelEl = document.createElement('span');
  labelEl.className = 'rr-select-label';

  const arrowEl = document.createElement('span');
  arrowEl.className = 'rr-select-arrow';
  arrowEl.setAttribute('aria-hidden', 'true');
  arrowEl.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>';

  trigger.appendChild(labelEl);
  trigger.appendChild(arrowEl);

  const menu = document.createElement('div');
  menu.className = 'rr-select-menu';
  menu.setAttribute('role', 'listbox');
  getPortal().appendChild(menu);

  select.parentNode.insertBefore(wrapper, select);
  wrapper.appendChild(select);
  wrapper.appendChild(trigger);
  select.classList.add('rr-native-select');

  const entry = { select, wrapper, trigger, labelEl, menu };
  _selectRegistry.set(select, entry);

  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    if (select.disabled) return;
    positionAndOpenMenu(entry);
  });

  trigger.addEventListener('keydown', (e) => {
    if (select.disabled) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (_activeSelect !== entry) positionAndOpenMenu(entry);
    }
  });

  select.addEventListener('change', () => syncSelectDisplay(entry));
  syncSelectDisplay(entry);
}

function refreshCustomSelects(root = document) {
  bindGlobalListeners();
  for (const [sel, entry] of _selectRegistry.entries()) {
    if (!document.body.contains(sel)) {
      if (_activeSelect === entry) closeActiveSelect();
      entry.menu.remove();
      _selectRegistry.delete(sel);
    }
  }
  const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
  scope.querySelectorAll('select.form-control').forEach(sel => {
    if (!_selectRegistry.has(sel)) enhanceSelect(sel);
    else syncSelectDisplay(_selectRegistry.get(sel));
  });
}

function initCustomSelects() {
  refreshCustomSelects(document);
}

/* === src/ui/components/tabRouter.js === */
let _tabRenderers = {};

function registerTabRenderers(renderersMap) {
  _tabRenderers = renderersMap || {};
}

function switchTab(tabId, btnEl) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-item, .header-nav-item').forEach(el => el.classList.remove('active'));

  const tabEl = document.getElementById('tab-' + tabId);
  if (tabEl) tabEl.classList.add('active');
  AppState.ui.activeTab = tabId;

  if (btnEl) {
    btnEl.classList.add('active');
  } else {
    document.querySelectorAll('.header-nav-item, .nav-item').forEach(btn => {
      if (btn.dataset && btn.dataset.tab === tabId) btn.classList.add('active');
    });
  }

  if (tabId !== 'billing' && AppState.ui.tabRenderedVersion[tabId] === AppState.ui.dataVersion) return;

  const fn = _tabRenderers[tabId];
  if (typeof fn === 'function') fn();
  AppState.ui.tabRenderedVersion[tabId] = AppState.ui.dataVersion;
}

function renderIfActive(tabId, fn) {
  const el = document.getElementById('tab-' + tabId);
  if (el && el.classList.contains('active') && typeof fn === 'function') {
    fn();
    AppState.ui.tabRenderedVersion[tabId] = AppState.ui.dataVersion;
  }
}

function actualizarSelectReservaGasto() {
  const propSel = document.getElementById('gas-propiedad');
  const resSel = document.getElementById('gas-reserva');
  if (!propSel || !resSel) return;
  const propId = propSel.value;
  let html = '<option value="">-- Gasto General de Propiedad --</option>';
  const propBookings = AppState.bookings.filter(b => b.propertyId === propId && b.estado !== 'cancelado');
  propBookings.forEach(b => {
    html += `<option value="${b.id}">Reserva: ${b.huesped || 'Huésped'} (${formatFechaAR(b.fechaEntrada)} a ${formatFechaAR(b.fechaSalida)})</option>`;
  });
  resSel.innerHTML = html;
  if (typeof window.refreshCustomSelects === 'function') window.refreshCustomSelects();
}

function poblarSelectsPropiedades() {
  const selects = ['res-propiedad', 'gas-propiedad', 'filtro-reserva-prop', 'filtro-gasto-prop', 'rep-prop', 'fin-prop-filtro'];
  selects.forEach(id => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const val = sel.value;
    const isFilterOrReport = id.startsWith('filtro') || id.startsWith('rep') || id.startsWith('fin');
    let html = isFilterOrReport ? '<option value="">Todas las propiedades</option>' : '';

    AppState.properties.forEach(p => {
      const esArchivado = p.estadoOperativo === 'archivado';
      const esMant = p.estadoOperativo === 'mantenimiento';
      const esContrato = p.modalidad === 'largo_plazo';

      if (id === 'res-propiedad') {
        if (esArchivado) return;
        if (esContrato) {
          html += `<option value="${p.id}" disabled data-contract="true">${p.nombre} (${p.tipo}) (Contrato)</option>`;
        } else if (esMant) {
          html += `<option value="${p.id}" disabled data-maint="true">${p.nombre} (${p.tipo}) (Mantenimiento)</option>`;
        } else {
          html += `<option value="${p.id}">${p.nombre} (${p.tipo})</option>`;
        }
      } else if (id === 'filtro-reserva-prop') {
        if (esArchivado) return;
        if (esContrato) {
          html += `<option value="${p.id}" disabled data-contract="true">${p.nombre} (${p.tipo}) (Contrato)</option>`;
        } else if (esMant) {
          html += `<option value="${p.id}">${p.nombre} (${p.tipo}) (Mantenimiento)</option>`;
        } else {
          html += `<option value="${p.id}">${p.nombre} (${p.tipo})</option>`;
        }
      } else if (id === 'gas-propiedad') {
        if (esArchivado) return;
        html += `<option value="${p.id}">${p.nombre} (${p.tipo})${esMant ? ' (Mantenimiento)' : ''}</option>`;
      } else {
        const suffix = esArchivado ? ' (Archivado)' : (esMant ? ' (Mantenimiento)' : '');
        html += `<option value="${p.id}">${p.nombre} (${p.tipo})${suffix}</option>`;
      }
    });

    sel.innerHTML = html;
    if (val && Array.from(sel.options).some(o => o.value === val && !o.disabled)) {
      sel.value = val;
    } else if (!isFilterOrReport) {
      const firstEnabled = Array.from(sel.options).find(o => !o.disabled);
      if (firstEnabled) sel.value = firstEnabled.value;
    }
  });
  actualizarSelectReservaGasto();
  if (typeof window.refreshCustomSelects === 'function') window.refreshCustomSelects();
}

function poblarSelectAnios() {
  const repSel = document.getElementById('rep-anio');
  if (!repSel) return;
  const currentYear = new Date().getFullYear();
  let maxYear = currentYear + 5;
  let minYear = currentYear - 5;
  AppState.bookings.forEach(b => {
    const y = parseInt((b.fechaEntrada || '').slice(0, 4), 10);
    if (Number.isFinite(y)) {
      if (y > maxYear) maxYear = y;
      if (y < minYear) minYear = y;
    }
  });
  let html = '';
  for (let y = maxYear; y >= minYear; y--) {
    html += `<option value="${y}" ${y === currentYear ? 'selected' : ''}>${y}</option>`;
  }
  repSel.innerHTML = html;
  if (typeof window.refreshCustomSelects === 'function') window.refreshCustomSelects();
}

function closeHeaderSearch() {
  const resEl = document.getElementById('header-search-results');
  if (resEl) resEl.classList.remove('open');
}

function onHeaderGlobalSearch(rawQuery) {
  const resEl = document.getElementById('header-search-results');
  if (!resEl) return;
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q) {
    resEl.classList.remove('open');
    resEl.innerHTML = '';
    return;
  }

  const propMatches = AppState.properties
    .filter(p => p.estadoOperativo !== 'archivado' && (
      (p.nombre || '').toLowerCase().includes(q) ||
      (p.direccion || '').toLowerCase().includes(q)
    ))
    .slice(0, 4);

  const propMap = new Map(AppState.properties.map(p => [p.id, p]));
  const bookMatches = AppState.bookings
    .filter(b => {
      const p = propMap.get(b.propertyId);
      const hay = `${b.huesped || ''} ${b.canal || ''} ${p ? p.nombre : ''}`.toLowerCase();
      return hay.includes(q);
    })
    .sort((a, b) => (b.fechaEntrada || '').localeCompare(a.fechaEntrada || ''))
    .slice(0, 6);

  if (propMatches.length === 0 && bookMatches.length === 0) {
    resEl.innerHTML = '<div class="header-search-item" style="color:var(--text-muted);cursor:default;">Sin resultados para "' + q.replace(/</g, '&lt;') + '"</div>';
    resEl.classList.add('open');
    return;
  }

  let html = '';
  propMatches.forEach(p => {
    html += `<div class="header-search-item" onclick="closeHeaderSearch(); abrirModalPropDetalle('${p.id}')"><span>🏠 <strong>${p.nombre}</strong></span><span style="font-size:0.74rem;color:var(--text-muted);">${p.tipo || 'Alojamiento'}</span></div>`;
  });
  bookMatches.forEach(b => {
    const p = propMap.get(b.propertyId);
    html += `<div class="header-search-item" onclick="closeHeaderSearch(); irAReservaDesdeDashboard('${b.id}')"><span>📅 <strong>${b.huesped || b.canal || 'Reserva'}</strong> • ${p ? p.nombre : ''}</span><span style="font-size:0.74rem;color:var(--text-muted);">${formatFechaAR(b.fechaEntrada)}</span></div>`;
  });
  resEl.innerHTML = html;
  resEl.classList.add('open');
}

/* === src/ui/components/dashboardView.js === */
const EXTRA_GIFTCARD_COLORS = [
  ...GIFTCARD_GRADIENTS,
  'linear-gradient(135deg, #6366f1 0%, #4338ca 100%)',
  'linear-gradient(135deg, #ec4899 0%, #be185d 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #b45309 100%)',
  'linear-gradient(135deg, #10b981 0%, #047857 100%)',
  'linear-gradient(135deg, #334155 0%, #0f172a 100%)',
  'linear-gradient(135deg, #8b5cf6 0%, #5b21b6 100%)',
  '#1e3a8a',
  '#065f46',
  '#7c2d12',
  '#4c1d95',
  '#1f2937',
  '#f8fafc'
];

let giftcardsCustomizeMode = false;
let giftcardSwapSourceId = null;
let draggedGiftcardId = null;
let colorEditPropId = null;
let colorEditValue = '';
let colorEditMode = 'solid';

function isLightBackground(bg) {
  if (!bg) return false;
  const hexes = bg.match(/#[0-9a-fA-F]{6}/g);
  if (!hexes || hexes.length === 0) return false;
  let totalLum = 0;
  hexes.forEach(hex => {
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;
    totalLum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
  });
  return (totalLum / hexes.length) > 0.62;
}

function updateCustomizeHeaderUI() {
  const btn = document.getElementById('giftcards-customize-btn');
  const hint = document.getElementById('giftcards-customize-hint');
  if (btn) {
    btn.textContent = giftcardsCustomizeMode ? '✓ Listo' : '🎨 Personalizar';
    btn.className = giftcardsCustomizeMode ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm';
  }
  if (hint) {
    if (!giftcardsCustomizeMode) {
      hint.style.display = 'none';
      hint.innerHTML = '';
    } else {
      hint.style.display = 'flex';
      if (giftcardSwapSourceId) {
        const src = propertyService.getById(giftcardSwapSourceId);
        hint.innerHTML = `<span>Tocá <strong>⇄</strong> o cualquier otra tarjeta para intercambiarla con <strong>${src ? src.nombre : 'esta tarjeta'}</strong>.</span><button type="button" class="btn btn-secondary btn-sm" onclick="iniciarIntercambioGiftcard('${giftcardSwapSourceId}')">Cancelar</button>`;
      } else {
        hint.innerHTML = '<span>Arrastrá las tarjetas para moverlas de lugar, usá <strong>◀ ▶</strong> o <strong>⇄</strong> para intercambiarlas, y <strong>🎨</strong> para editar su color de fondo.</span>';
      }
    }
  }
}

function toggleGiftcardsCustomize() {
  giftcardsCustomizeMode = !giftcardsCustomizeMode;
  if (!giftcardsCustomizeMode) giftcardSwapSourceId = null;
  updateCustomizeHeaderUI();
  renderGiftcards();
}

function moverGiftcardPaso(propId, delta) {
  const visibles = AppState.properties.filter(p => p.estadoOperativo !== 'archivado');
  const idx = visibles.findIndex(p => p.id === propId);
  if (idx === -1) return;
  const targetIdx = idx + delta;
  if (targetIdx < 0 || targetIdx >= visibles.length) return;
  propertyService.reorderProperties(propId, visibles[targetIdx].id, 'swap');
  renderGiftcards();
}

function iniciarIntercambioGiftcard(propId) {
  if (!giftcardsCustomizeMode) {
    giftcardsCustomizeMode = true;
  }
  if (!giftcardSwapSourceId) {
    giftcardSwapSourceId = propId;
  } else if (giftcardSwapSourceId === propId) {
    giftcardSwapSourceId = null;
  } else {
    propertyService.reorderProperties(giftcardSwapSourceId, propId, 'swap');
    giftcardSwapSourceId = null;
  }
  updateCustomizeHeaderUI();
  renderGiftcards();
}

function attachTouchDrag(handle, card, propId, grid) {
  let active = false;
  let currentTargetCard = null;

  const cleanup = () => {
    active = false;
    card.classList.remove('giftcard-dragging');
    if (currentTargetCard) {
      currentTargetCard.classList.remove('giftcard-drop-target');
      currentTargetCard = null;
    }
  };

  handle.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    active = true;
    card.classList.add('giftcard-dragging');
  }, { passive: true });

  handle.addEventListener('touchmove', (e) => {
    if (!active || e.touches.length !== 1) return;
    e.preventDefault();
    const touch = e.touches[0];
    const el = document.elementFromPoint(touch.clientX, touch.clientY);
    const overCard = el ? el.closest('.giftcard[data-prop-id]') : null;
    if (currentTargetCard && currentTargetCard !== overCard) {
      currentTargetCard.classList.remove('giftcard-drop-target');
      currentTargetCard = null;
    }
    if (overCard && overCard !== card && grid.contains(overCard)) {
      currentTargetCard = overCard;
      currentTargetCard.classList.add('giftcard-drop-target');
    }
  }, { passive: false });

  handle.addEventListener('touchend', () => {
    if (!active) return;
    const targetId = currentTargetCard ? currentTargetCard.dataset.propId : null;
    cleanup();
    if (targetId && targetId !== propId) {
      propertyService.reorderProperties(propId, targetId, 'move');
      renderGiftcards();
    }
  });

  handle.addEventListener('touchcancel', cleanup);
}

function syncDashboardEmptyState() {
  const isEmpty = AppState.properties.length === 0;
  const emptyEl = document.getElementById('dash-empty-onboarding');
  const contentEl = document.getElementById('dash-content-wrap');
  if (emptyEl) emptyEl.style.display = isEmpty ? 'flex' : 'none';
  if (contentEl) contentEl.style.display = isEmpty ? 'none' : '';
  return isEmpty;
}

function renderGiftcards() {
  if (syncDashboardEmptyState()) return;
  const grid = document.getElementById('dash-giftcards-grid');
  if (!grid) return;
  grid.innerHTML = '';
  updateCustomizeHeaderUI();

  const visibles = propertyService.getFeaturedProperties();
  renderDashPropSelector();
  if (visibles.length === 0) {
    grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:var(--text-muted);padding:1rem;">No hay alojamientos activos. Crea uno desde "Propiedades ▾".</div>';
    return;
  }

  const mesActual = toLocalISO().substring(0, 7);
  const hoyG = toLocalISO();

  visibles.forEach((p, idx) => {
    const card = document.createElement('div');
    card.dataset.propId = p.id;
    card.draggable = true;

    card.onclick = () => {
      if (giftcardsCustomizeMode) {
        if (giftcardSwapSourceId) iniciarIntercambioGiftcard(p.id);
        return;
      }
      if (typeof window.abrirModalPropDetalle === 'function') window.abrirModalPropDetalle(p.id);
    };

    card.addEventListener('dragstart', (e) => {
      if (e.target && e.target.closest && e.target.closest('button')) {
        e.preventDefault();
        return;
      }
      draggedGiftcardId = p.id;
      card.classList.add('giftcard-dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', p.id);
      }
    });

    card.addEventListener('dragover', (e) => {
      if (!draggedGiftcardId || draggedGiftcardId === p.id) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      card.classList.add('giftcard-drop-target');
    });

    card.addEventListener('dragleave', () => {
      card.classList.remove('giftcard-drop-target');
    });

    card.addEventListener('drop', (e) => {
      e.preventDefault();
      card.classList.remove('giftcard-drop-target');
      const sourceId = draggedGiftcardId || (e.dataTransfer ? e.dataTransfer.getData('text/plain') : '');
      if (sourceId && sourceId !== p.id) {
        const mode = e.shiftKey ? 'swap' : 'move';
        propertyService.reorderProperties(sourceId, p.id, mode);
        renderGiftcards();
      }
    });

    card.addEventListener('dragend', () => {
      draggedGiftcardId = null;
      grid.querySelectorAll('.giftcard-dragging, .giftcard-drop-target').forEach(el => {
        el.classList.remove('giftcard-dragging', 'giftcard-drop-target');
      });
    });

    const isMaint = p.estadoOperativo === 'mantenimiento';
    const dirLabel = p.unidad ? `${p.direccion || 'Sin dirección'}, ${p.unidad}` : (p.direccion || 'Sin dirección');
    const customBg = (p.giftcardColor || '').trim();
    const lightBgClass = isLightBackground(customBg) ? ' giftcard-light-bg' : '';
    const customClasses =
      (giftcardsCustomizeMode ? ' giftcard-customizing' : '') +
      (giftcardSwapSourceId === p.id ? ' giftcard-swap-source' : '') +
      lightBgClass;

    const customizeBarHtml = giftcardsCustomizeMode
      ? `
        <div class="giftcard-customize-bar" onclick="event.stopPropagation()">
          <div style="display:flex; gap:0.25rem; align-items:center;">
            <span class="giftcard-ctrl-btn giftcard-drag-handle" title="Arrastrar para mover">⠿</span>
            <button type="button" class="giftcard-ctrl-btn" title="Mover antes" ${idx === 0 ? 'disabled' : ''} onclick="moverGiftcardPaso('${p.id}', -1)">◀</button>
            <button type="button" class="giftcard-ctrl-btn" title="Mover después" ${idx === visibles.length - 1 ? 'disabled' : ''} onclick="moverGiftcardPaso('${p.id}', 1)">▶</button>
          </div>
          <div style="display:flex; gap:0.25rem; align-items:center;">
            <button type="button" class="giftcard-ctrl-btn ${giftcardSwapSourceId === p.id ? 'active' : ''}" title="Intercambiar de sitio con otra tarjeta" onclick="iniciarIntercambioGiftcard('${p.id}')">⇄</button>
            <button type="button" class="giftcard-ctrl-btn" title="Editar color de fondo" onclick="abrirModalColorGiftcard('${p.id}')">🎨</button>
          </div>
        </div>
      `
      : '';

    if (p.modalidad === 'largo_plazo') {
      const meses = p.mesesContrato || ((p.aniosContrato || 2) * 12);
      const pagos = Array.isArray(p.pagosMensuales) ? p.pagosMensuales : [];
      const mesPagado = pagos.some(pg => pg.mes === mesActual);
      const mensual = p.valorMensual || 0;
      const ajusteTxt = p.ajusteManual || p.ajusteIndice || 'Manual';
      card.className = 'giftcard giftcard-lp' + (isMaint ? ' giftcard-mantenimiento' : '') + customClasses;
      if (customBg) card.style.background = customBg;
      card.innerHTML = `
        <div>
          <div class="giftcard-top">
            <span class="giftcard-badge giftcard-lp-badge">🏢 LARGO PLAZO • ${meses}m</span>
            <button type="button" class="giftcard-lp-btn" onclick="event.stopPropagation(); abrirContratoDesdeGiftcard('${p.id}')">📄 Contrato</button>
          </div>
          <div class="giftcard-title">${p.nombre}</div>
          <div class="giftcard-sub">${dirLabel}</div>
          <div class="giftcard-lp-tenant">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">👤 ${p.inquilinoNombre || 'Sin inquilino asignado'}</span>
            <span style="font-weight:700;color:${mesPagado ? '#34d399' : '#fbbf24'};white-space:nowrap;">${mesPagado ? '✅ Mes al día' : '⏳ Pendiente'}</span>
          </div>
        </div>
        <div>
          <div class="giftcard-stats" style="border-top-color:rgba(255,198,79,0.22);">
            <span>Cobros: ${pagos.length}/${meses} • ${p.ajusteFrecuencia || 'Semestral'} (${ajusteTxt})</span>
            <span class="giftcard-amount" style="color:#ffd470;">${fmtMonto(mensual)}/mes</span>
          </div>
          ${customizeBarHtml}
        </div>
      `;
    } else {
      const propBookings = AppState.bookings.filter(b => b.propertyId === p.id && b.estado !== 'cancelado' && b.fechaSalida >= hoyG);
      const bookingIds = new Set(propBookings.map(b => b.id));
      const reembolsosProp = (AppState.billingDocuments || [])
        .filter(d => d.bookingId && bookingIds.has(d.bookingId) && billingService.isRefund(d) && d.estado !== 'Anulado')
        .reduce((s, d) => s + billingService.getRefundAmount(d), 0);
      const totalIng = propBookings.reduce((s, b) => s + (b.importeCobrado || 0), 0) - reembolsosProp;
      const grad = customBg || GIFTCARD_GRADIENTS[idx % GIFTCARD_GRADIENTS.length];
      card.className = 'giftcard' + (isMaint ? ' giftcard-mantenimiento' : '') + customClasses;
      card.style.background = grad;
      card.innerHTML = `
        <div>
          <div class="giftcard-top">
            <span class="giftcard-badge">${p.tipo || 'Alojamiento'}${isMaint ? ' • MANT.' : ''}</span>
            <span style="font-size:0.75rem;opacity:0.9;">${isMaint ? '🔧' : '📅'}</span>
          </div>
          <div class="giftcard-title">${p.nombre}</div>
          <div class="giftcard-sub">${dirLabel}</div>
        </div>
        <div>
          <div class="giftcard-stats">
            <span>${isMaint ? 'En mantenimiento' : `${propBookings.length} reserva${propBookings.length === 1 ? '' : 's'}`}</span>
            <span class="giftcard-amount">${fmtMonto(totalIng)}</span>
          </div>
          ${customizeBarHtml}
        </div>
      `;
    }

    if (giftcardsCustomizeMode) {
      const handle = card.querySelector('.giftcard-drag-handle');
      if (handle) attachTouchDrag(handle, card, p.id, grid);
    }

    grid.appendChild(card);
  });
}

function updateGiftcardColorPreview() {
  const prev = document.getElementById('giftcard-color-preview');
  if (!prev) return;
  const p = propertyService.getById(colorEditPropId);
  const idx = Math.max(0, AppState.properties.filter(x => x.estadoOperativo !== 'archivado').findIndex(x => x.id === colorEditPropId));
  const fallbackBg = p && p.modalidad === 'largo_plazo'
    ? 'linear-gradient(145deg, #1b2234 0%, #101726 55%, #1c2c38 100%)'
    : GIFTCARD_GRADIENTS[idx % GIFTCARD_GRADIENTS.length];
  const bg = colorEditValue || fallbackBg;
  prev.style.background = bg;
  prev.classList.toggle('giftcard-light-bg', isLightBackground(bg));
  document.querySelectorAll('#giftcard-color-swatches .giftcard-swatch').forEach(el => {
    el.classList.toggle('active', el.dataset.bg === colorEditValue);
  });
}

function setGiftcardColorMode(mode) {
  colorEditMode = mode === 'gradient' ? 'gradient' : 'solid';
  const solidWrap = document.getElementById('gc-custom-solid-wrap');
  const gradWrap = document.getElementById('gc-custom-grad-wrap');
  const btnSolid = document.getElementById('gc-mode-solid');
  const btnGrad = document.getElementById('gc-mode-grad');
  if (solidWrap) solidWrap.style.display = colorEditMode === 'solid' ? 'flex' : 'none';
  if (gradWrap) gradWrap.style.display = colorEditMode === 'gradient' ? 'flex' : 'none';
  if (btnSolid) btnSolid.className = colorEditMode === 'solid' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm';
  if (btnGrad) btnGrad.className = colorEditMode === 'gradient' ? 'btn btn-primary btn-sm' : 'btn btn-secondary btn-sm';
}

function onGiftcardCustomColorInput() {
  if (colorEditMode === 'gradient') {
    const c1 = document.getElementById('gc-grad-1')?.value || '#1e5f74';
    const c2 = document.getElementById('gc-grad-2')?.value || '#0a3447';
    colorEditValue = `linear-gradient(135deg, ${c1} 0%, ${c2} 100%)`;
  } else {
    const c1 = document.getElementById('gc-color-1')?.value || '#1e5f74';
    const hexEl = document.getElementById('gc-color-1-hex');
    if (hexEl) hexEl.textContent = c1;
    colorEditValue = c1;
  }
  updateGiftcardColorPreview();
}

function selectGiftcardSwatch(bg) {
  colorEditValue = bg;
  const hexes = bg.match(/#[0-9a-fA-F]{6}/g) || [];
  if (hexes.length >= 2) {
    setGiftcardColorMode('gradient');
    const g1 = document.getElementById('gc-grad-1');
    const g2 = document.getElementById('gc-grad-2');
    if (g1) g1.value = hexes[0];
    if (g2) g2.value = hexes[1];
  } else if (hexes.length === 1) {
    setGiftcardColorMode('solid');
    const c1 = document.getElementById('gc-color-1');
    const hexEl = document.getElementById('gc-color-1-hex');
    if (c1) c1.value = hexes[0];
    if (hexEl) hexEl.textContent = hexes[0];
  }
  updateGiftcardColorPreview();
}

function abrirModalColorGiftcard(propId) {
  const p = propertyService.getById(propId);
  if (!p) return;
  colorEditPropId = propId;
  colorEditValue = p.giftcardColor || '';

  const titleEl = document.getElementById('giftcard-color-modal-title');
  const prevTitle = document.getElementById('gc-prev-title');
  const prevSub = document.getElementById('gc-prev-sub');
  const prevBadge = document.getElementById('gc-prev-badge');
  if (titleEl) titleEl.textContent = `Color: ${p.nombre}`;
  if (prevTitle) prevTitle.textContent = p.nombre;
  if (prevSub) prevSub.textContent = p.unidad ? `${p.direccion || 'Sin dirección'}, ${p.unidad}` : (p.direccion || 'Sin dirección');
  if (prevBadge) prevBadge.textContent = p.modalidad === 'largo_plazo' ? 'Largo Plazo' : (p.tipo || 'Alojamiento');

  const swatchesEl = document.getElementById('giftcard-color-swatches');
  if (swatchesEl) {
    swatchesEl.innerHTML = '';
    EXTRA_GIFTCARD_COLORS.forEach(bg => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'giftcard-swatch';
      btn.dataset.bg = bg;
      btn.style.background = bg;
      btn.title = bg;
      btn.onclick = () => selectGiftcardSwatch(bg);
      swatchesEl.appendChild(btn);
    });
  }

  if (colorEditValue) {
    selectGiftcardSwatch(colorEditValue);
  } else {
    setGiftcardColorMode('solid');
    updateGiftcardColorPreview();
  }

  const modal = document.getElementById('modal-giftcard-color');
  if (modal) modal.classList.add('open');
}

function resetGiftcardColor() {
  colorEditValue = '';
  updateGiftcardColorPreview();
}

function saveGiftcardColor() {
  if (!colorEditPropId) return;
  propertyService.setGiftcardColor(colorEditPropId, colorEditValue);
  cerrarModal('modal-giftcard-color');
  renderGiftcards();
}

const MOV_ALERT_SALIDA_KEY = 'rentarent_alert_salida_v1';
const MOV_ALERT_ENTRADA_KEY = 'rentarent_alert_entrada_v1';
let activeMovAlertState = null;

function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function dismissMovimientosAlert() {
  if (activeMovAlertState) {
    try {
      localStorage.setItem(activeMovAlertState.key, activeMovAlertState.targetDate);
    } catch (e) {}
    activeMovAlertState = null;
  }
  cerrarModal('modal-movimientos-alert');
}

function isFakeAirbnbBlock(b) {
  if (!b || b.origen !== 'ical' || b.canal !== 'Airbnb') return false;
  if (!b.requiereRevision || (Number(b.importeCobrado) || 0) > 0) return false;
  const sum = String(b.externalSummary || '').toLowerCase();
  return (
    sum.includes('not available') ||
    sum.includes('no disponible') ||
    sum.includes('closed') ||
    sum.includes('blocked') ||
    sum.includes('unavailable')
  );
}

function renderMovimientosAlert(nowOverride) {
  const modalEl = document.getElementById('modal-movimientos-alert');
  const headlineEl = document.getElementById('mov-alert-headline');
  const sublistEl = document.getElementById('mov-alert-sublist');
  if (!modalEl || !headlineEl || !sublistEl) return;

  const hoy = nowOverride instanceof Date ? nowOverride : new Date();
  const hora = hoy.getHours();
  const hoyStr = toLocalISO(hoy);
  const manana = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 1);
  const mananaStr = toLocalISO(manana);

  const activas = AppState.bookings.filter(b => b.estado !== 'cancelado' && !isFakeAirbnbBlock(b));

  const getDismissed = (key) => {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  };

  // Salida: desde las 18hs del día previo (mañana), o hoy antes de las 18hs si no fue descartada ayer
  const salidaTargetDate = hora >= 18 ? mananaStr : hoyStr;
  const salidaTag = hora >= 18 ? 'Salida mañana' : 'Salida hoy';
  const salidas = getDismissed(MOV_ALERT_SALIDA_KEY) === salidaTargetDate
    ? []
    : activas.filter(b => String(b.fechaSalida || '').slice(0, 10) === salidaTargetDate);

  // Entrada: desde las 9hs del mismo día de la entrada
  const entradas = (hora >= 9 && getDismissed(MOV_ALERT_ENTRADA_KEY) !== hoyStr)
    ? activas.filter(b => String(b.fechaEntrada || '').slice(0, 10) === hoyStr)
    : [];

  let seleccionado = null;
  if (hora >= 18) {
    if (salidas.length > 0) {
      seleccionado = { key: MOV_ALERT_SALIDA_KEY, targetDate: salidaTargetDate, titulo: 'Recordatorio de salida', tag: salidaTag, list: salidas };
    } else if (entradas.length > 0) {
      seleccionado = { key: MOV_ALERT_ENTRADA_KEY, targetDate: hoyStr, titulo: 'Recordatorio de entrada', tag: 'Entrada hoy', list: entradas };
    }
  } else {
    if (entradas.length > 0) {
      seleccionado = { key: MOV_ALERT_ENTRADA_KEY, targetDate: hoyStr, titulo: 'Recordatorio de entrada', tag: 'Entrada hoy', list: entradas };
    } else if (salidas.length > 0) {
      seleccionado = { key: MOV_ALERT_SALIDA_KEY, targetDate: salidaTargetDate, titulo: 'Recordatorio de salida', tag: salidaTag, list: salidas };
    }
  }

  if (!seleccionado) {
    activeMovAlertState = null;
    cerrarModal('modal-movimientos-alert');
    return;
  }

  activeMovAlertState = { key: seleccionado.key, targetDate: seleccionado.targetDate };
  const propMap = new Map(AppState.properties.map(p => [p.id, p]));

  headlineEl.textContent = seleccionado.titulo;
  sublistEl.innerHTML = seleccionado.list.map(b => {
    const prop = propMap.get(b.propertyId);
    const propNombre = escHtml(prop ? prop.nombre : 'Propiedad');
    const huesped = escHtml(b.huesped || b.canal || 'Reserva');
    return `<div class="movements-modal-item" onclick="dismissMovimientosAlert(); irAReservaDesdeDashboard('${escHtml(b.id)}')"><strong>${seleccionado.tag}:</strong> ${propNombre} • ${huesped}</div>`;
  }).join('');

  modalEl.classList.add('open');
}

function renderDashboard(opts) {
  if (syncDashboardEmptyState()) return;
  renderMovimientosAlert();
  if (!(opts && opts.skipGiftcards)) renderGiftcards();
  const hoy = new Date();
  const mesActual = toLocalISO(hoy).substring(0, 7);
  const anioActual = hoy.getFullYear();
  const periodoFiltro = AppState.filters.periodoFiltro;

  let resFiltradas = AppState.bookings.filter(b => b.estado !== 'cancelado');
  let expFiltradas = AppState.expenses.slice();
  let reembolsosFiltrados = (AppState.billingDocuments || []).filter(
    d => billingService.isRefund(d) && d.estado !== 'Anulado'
  );
  let mesesMatch = () => true;

  if (periodoFiltro === 'mes') {
    resFiltradas = resFiltradas.filter(b => b.fechaEntrada.startsWith(mesActual));
    expFiltradas = expFiltradas.filter(e => e.fecha.startsWith(mesActual));
    reembolsosFiltrados = reembolsosFiltrados.filter(d => (d.fechaEmision || '').startsWith(mesActual));
    mesesMatch = (m) => m === mesActual;
  } else if (periodoFiltro === 'anio') {
    resFiltradas = resFiltradas.filter(b => b.fechaEntrada.startsWith(anioActual.toString()));
    expFiltradas = expFiltradas.filter(e => e.fecha.startsWith(anioActual.toString()));
    reembolsosFiltrados = reembolsosFiltrados.filter(d => (d.fechaEmision || '').startsWith(anioActual.toString()));
    mesesMatch = (m) => m.startsWith(anioActual.toString());
  } else if (periodoFiltro === 'trimestre') {
    const mesNum = hoy.getMonth() + 1;
    const qMeses = mesNum <= 3 ? ['01', '02', '03'] : mesNum <= 6 ? ['04', '05', '06'] : mesNum <= 9 ? ['07', '08', '09'] : ['10', '11', '12'];
    resFiltradas = resFiltradas.filter(b => qMeses.some(m => b.fechaEntrada.startsWith(`${anioActual}-${m}`)));
    expFiltradas = expFiltradas.filter(e => qMeses.some(m => e.fecha.startsWith(`${anioActual}-${m}`)));
    reembolsosFiltrados = reembolsosFiltrados.filter(d => qMeses.some(m => (d.fechaEmision || '').startsWith(`${anioActual}-${m}`)));
    mesesMatch = (m) => qMeses.some(qm => m === `${anioActual}-${qm}`);
  }

  const totalReembolsosTemp = reembolsosFiltrados.reduce((s, d) => s + billingService.getRefundAmount(d), 0);
  let totalIngresosTemp = resFiltradas.reduce((s, b) => s + (b.importeCobrado || 0), 0) - totalReembolsosTemp;
  let totalIngresosLP = 0;
  AppState.properties.forEach(p => {
    propertyService.getAllMonthlyPayments(p).forEach(pg => {
      const m = pg.mes || (pg.fechaPago ? pg.fechaPago.substring(0, 7) : '');
      if (m && mesesMatch(m)) totalIngresosLP += (pg.monto || 0);
    });
  });

  const totalIngresos = totalIngresosTemp + totalIngresosLP;
  const totalGastos = expFiltradas.reduce((s, e) => s + e.importe, 0);
  const beneficioNeto = totalIngresos - totalGastos;

  let diasOcupados = 0;
  resFiltradas.forEach(b => {
    diasOcupados += calcularNoches(b.fechaEntrada, b.fechaSalida);
  });

  const diasPeriodo = periodoFiltro === 'mes' ? 30 : periodoFiltro === 'trimestre' ? 90 : 365;
  const activePropsCount = AppState.properties.filter(p => p.estadoOperativo === 'activo' && p.modalidad !== 'largo_plazo').length;
  const capacidadTotalDias = Math.max(1, activePropsCount) * diasPeriodo;
  const ocupacionPct = activePropsCount > 0 ? Math.min(100, Math.round((diasOcupados / capacidadTotalDias) * 100)) : 0;
  const adr = diasOcupados > 0 ? Math.round(totalIngresosTemp / diasOcupados) : 0;

  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setText('dash-neto', fmtMonto(beneficioNeto));
  setText('dash-ingresos', fmtMonto(totalIngresos));
  setText('dash-gastos', fmtMonto(totalGastos));
  setText('dash-res-cant', `${resFiltradas.length} reservas`);
  setText('dash-ocupacion', `${ocupacionPct}%`);
  setText('dash-dias-sub', `${diasOcupados} noches reservadas`);
  setText('dash-adr', fmtMonto(adr));

  const listEl = document.getElementById('dash-reservas-list');
  const hoyStr = toLocalISO();
  const ultimas = AppState.bookings
    .filter(b => b.estado !== 'cancelado' && b.fechaSalida >= hoyStr)
    .sort((a, b) => a.fechaEntrada.localeCompare(b.fechaEntrada))
    .slice(0, 6);

  if (ultimas.length === 0) {
    listEl.innerHTML = '<div class="empty-state">No hay próximas reservas. Tocá + para agregar una.</div>';
  } else {
    const propMap = new Map(AppState.properties.map(p => [p.id, p]));
    listEl.innerHTML = ultimas.map(b => {
      const prop = propMap.get(b.propertyId);
      const propNombre = prop ? prop.nombre : 'Propiedad';
      const fechas = `${formatFechaAR(b.fechaEntrada)} - ${formatFechaAR(b.fechaSalida)}`;
      const nombreOCanal = b.huesped || b.canal || 'Reserva';
      return `
        <div class="list-card dash-res-card" onclick="irAReservaDesdeDashboard('${b.id}')" title="Ver reserva en Reservas">
          <div class="dash-res-line">
            <strong class="dash-res-guest">${nombreOCanal}</strong>
            <span class="dash-res-sep">•</span>
            <span class="dash-res-dates">${fechas}</span>
            <span class="dash-res-sep">•</span>
            <span class="dash-res-prop">${propNombre}</span>
          </div>
        </div>
      `;
    }).join('');
  }
}

function cambiarPeriodo(periodo, el) {
  AppState.filters.periodoFiltro = periodo;
  document.querySelectorAll('.period-btn').forEach(b => b.classList.remove('active'));
  if (el) el.classList.add('active');
  renderDashboard({ skipGiftcards: true });
}

function renderDashPropSelector() {
  const listEl = document.getElementById('dash-prop-dropdown-list');
  const labelEl = document.getElementById('dash-prop-btn-label');
  if (!listEl) return;

  const props = propertyService.getVisibleProperties();
  const favCount = props.filter(p => Boolean(p.favorita)).length;
  if (labelEl) {
    labelEl.textContent = favCount > 0 ? `${favCount}★` : `${props.length}`;
  }

  let html = '';
  if (props.length === 0) {
    html += '<div class="dash-prop-empty">Sin alojamientos cargados</div>';
  } else {
    html += '<div class="dash-prop-hint">Tocá ★ para mostrar como giftcard en Inicio</div>';
    props.forEach(p => {
      const isFav = Boolean(p.favorita);
      const isMaint = p.estadoOperativo === 'mantenimiento';
      html += `
        <div class="dash-prop-item" onclick="toggleFavoritaDash('${p.id}')">
          <div class="dash-prop-item-info">
            <span class="dash-prop-item-name">${p.nombre}</span>
            <span class="dash-prop-item-sub">${p.tipo || 'Alojamiento'}${isMaint ? ' • Mantenimiento' : ''}</span>
          </div>
          <button type="button" class="dash-prop-fav-btn ${isFav ? 'is-fav' : ''}" title="${isFav ? 'Quitar de favoritos' : 'Marcar como favorito'}" onclick="event.stopPropagation(); toggleFavoritaDash('${p.id}')">
            ${isFav ? '★' : '☆'}
          </button>
        </div>
      `;
    });
  }
  html += `
    <div class="dash-prop-footer">
      <button type="button" class="btn btn-primary btn-sm" style="width:100%;" onclick="cerrarDashPropDropdown(); abrirModalPropiedad();">+ Nuevo Alojamiento</button>
    </div>
  `;
  listEl.innerHTML = html;
}

function toggleDashPropDropdown(forceClose = false) {
  const menu = document.getElementById('dash-prop-dropdown-menu');
  if (!menu) return;
  if (forceClose) {
    menu.classList.remove('open');
    return;
  }
  renderDashPropSelector();
  menu.classList.toggle('open');
}

function cerrarDashPropDropdown() {
  toggleDashPropDropdown(true);
}

function toggleFavoritaDash(propId) {
  propertyService.toggleFavorite(propId);
  renderDashPropSelector();
  renderGiftcards();
}

/* === src/ui/components/financeTableView.js === */
function renderGrillaExcel() {
  const tbody = document.getElementById('fin-excel-tbody');
  const consTotEl = document.getElementById('fin-consolidado-totales');
  if (!tbody) return;

  const gf = AppState.filters.globalFilter;
  const rango = getRangoFechas(gf.preset, gf.desde, gf.hasta);
  const propFiltro = document.getElementById('fin-prop-filtro')?.value || '';
  const q = (document.getElementById('fin-excel-search')?.value || '').trim().toLowerCase();
  const canalFiltro = document.getElementById('fin-canal-filtro')?.value || '';

  const propMap = new Map(AppState.properties.map(x => [x.id, x]));
  const bookMap = new Map();
  const expByBooking = new Map();
  AppState.expenses.forEach(e => {
    if (!e.bookingId) return;
    let arr = expByBooking.get(e.bookingId);
    if (!arr) { arr = []; expByBooking.set(e.bookingId, arr); }
    arr.push(e);
  });

  let rows = AppState.bookings
    .filter(b => b.fechaEntrada >= rango.desde && b.fechaEntrada <= rango.hasta)
    .filter(b => !propFiltro || b.propertyId === propFiltro)
    .filter(b => !canalFiltro || b.canal === canalFiltro)
    .map(b => {
      bookMap.set(b.id, b);
      const p = propMap.get(b.propertyId);
      const esCancelada = b.estado === 'cancelado';
      const rent = calcularRentabilidadReserva(b.id, bookMap, expByBooking);
      const noches = esCancelada ? 0 : calcularNoches(b.fechaEntrada, b.fechaSalida);
      const total = b.costoTotal || b.importeCobrado || 0;
      const pagado = esCancelada ? 0 : (b.importeCobrado || 0);
      const estado = esCancelada ? 'Cancelado' : ((total > 0 && pagado < total) ? 'Seña' : 'Pagado');
      const propLabel = p ? (p.estadoOperativo === 'archivado' ? `${p.nombre} (Archivado)` : p.nombre) : 'Propiedad';
      return {
        id: b.id,
        cancelada: esCancelada,
        fecha: b.fechaEntrada,
        propiedad: propLabel,
        huesped: b.huesped || 'Sin nombre',
        canal: b.canal || '-',
        checkin: b.fechaEntrada,
        checkout: b.fechaSalida,
        noches,
        ingreso: pagado,
        gasto: rent.totalGastos,
        resultado: pagado - rent.totalGastos,
        estado
      };
    });

  if (q) {
    rows = rows.filter(r =>
      r.propiedad.toLowerCase().includes(q) ||
      r.huesped.toLowerCase().includes(q) ||
      r.canal.toLowerCase().includes(q) ||
      formatFechaAR(r.fecha).includes(q)
    );
  }

  const sortCol = AppState.filters.excelSortCol;
  const sortDir = AppState.filters.excelSortDir;
  rows.sort((a, b) => {
    const va = a[sortCol], vb = b[sortCol];
    const cmp = (typeof va === 'number') ? (va - vb) : String(va).localeCompare(String(vb));
    return sortDir === 'asc' ? cmp : -cmp;
  });

  if (consTotEl) {
    const sumIng = rows.reduce((s, r) => s + r.ingreso, 0);
    const sumGas = rows.reduce((s, r) => s + r.gasto, 0);
    const sumRes = rows.reduce((s, r) => s + r.resultado, 0);
    const sumNoches = rows.reduce((s, r) => s + r.noches, 0);
    consTotEl.innerHTML = `Reservas: <strong>${rows.length}</strong> | Noches: <strong>${sumNoches}</strong> | Ingresos: <strong style="color:var(--color-income);">${fmtMonto(sumIng)}</strong> | Gastos: <strong style="color:var(--color-expense);">-${fmtMonto(sumGas)}</strong> | Neto: <strong style="color:var(--accent-primary);">${fmtMonto(sumRes)}</strong>`;
  }

  if (rows.length === 0) {
    tbody.innerHTML = '<tr><td colspan="11" style="text-align:center;color:var(--text-muted);padding:1rem;">Sin registros para los filtros seleccionados.</td></tr>';
    return;
  }

  tbody.innerHTML = rows.map(r => `
    <tr>
      <td>${formatFechaAR(r.fecha)}</td>
      <td>${r.propiedad}</td>
      <td>${r.huesped}</td>
      <td>${r.canal}</td>
      <td>${formatFechaAR(r.checkin)}</td>
      <td>${formatFechaAR(r.checkout)}</td>
      <td>${r.noches}</td>
      <td style="color:var(--color-income);font-weight:700;">${fmtMonto(r.ingreso)}</td>
      <td style="color:var(--color-expense);">-${fmtMonto(r.gasto)}</td>
      <td style="color:var(--accent-primary);font-weight:800;">${fmtMonto(r.resultado)}</td>
      <td>${r.estado}</td>
      <td style="display:flex;gap:0.3rem;"><button type="button" class="btn btn-secondary btn-sm" style="padding:0.2rem 0.5rem;font-size:0.72rem;" onclick="generarTicketReserva('${r.id}')">Ver</button><button type="button" class="btn btn-danger btn-sm" style="padding:0.2rem 0.45rem;font-size:0.72rem;" onclick="eliminarReserva('${r.id}')">X</button></td>
    </tr>
  `).join('');
}

const debouncedRenderGrillaExcel = debounce(() => renderGrillaExcel(), 150);

function renderFinanzasModulo() {
  const gf = AppState.filters.globalFilter;
  const rango = getRangoFechas(gf.preset, gf.desde, gf.hasta);
  const propFiltro = document.getElementById('fin-prop-filtro')?.value || '';

  const consEl = document.getElementById('fin-consolidado-list');
  if (consEl) {
    let totIng = 0, totGas = 0, totRes = 0;
    const props = propFiltro ? AppState.properties.filter(p => p.id === propFiltro) : AppState.properties;
    let html = props.map(p => {
      const r = calcularResumenPropiedad(p.id, rango.desde, rango.hasta, rango.dias);
      totIng += r.ingresosBrutos;
      totGas += r.gastosTotales;
      totRes += r.balanceNeto;
      const badgeCls = p.estadoOperativo === 'archivado' ? 'archivado' : (p.estadoOperativo === 'mantenimiento' ? 'mantenimiento' : 'activa');
      const badgeLbl = p.estadoOperativo === 'archivado' ? 'Archivado' : (p.estadoOperativo === 'mantenimiento' ? 'Mantenimiento' : 'Activa');
      return `
        <div class="list-card" style="padding:0.9rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.4rem;">
            <strong style="font-size:0.95rem;">${p.nombre}</strong>
            <span class="prop-status-badge ${badgeCls}">${badgeLbl}</span>
          </div>
          <div class="profit-breakdown" style="margin-top:0.25rem;">
            <div class="profit-row"><span>Ingresos (${r.cantidadReservas} res / ${r.nochesOcupadas}n • ${r.ocupacionPct}% ocup.${r.cobrosContractuales > 0 ? ` + ${r.cobrosContractuales} cobros LP` : ''}):</span><span style="color:var(--color-income);font-weight:700;">${fmtMonto(r.ingresosBrutos)}</span></div>
            <div class="profit-row"><span>Gastos totales:</span><span style="color:var(--color-expense);">-${fmtMonto(r.gastosTotales)}</span></div>
            <div class="profit-row net"><span>Resultado Neto (${r.rentabilidadPct}%):</span><span>${fmtMonto(r.balanceNeto)}</span></div>
          </div>
        </div>
      `;
    }).join('');

    if (!propFiltro) {
      const genGas = AppState.expenses
        .filter(e => !e.propertyId && e.fecha >= rango.desde && e.fecha <= rango.hasta)
        .reduce((s, e) => s + (e.importe || 0), 0);
      if (genGas > 0) {
        totGas += genGas;
        totRes -= genGas;
        html += `<div class="list-card" style="padding:0.75rem;"><div class="profit-row"><span>Gastos Generales (sin propiedad):</span><span style="color:var(--color-expense);">-${fmtMonto(genGas)}</span></div></div>`;
      }
    }

    html += `
      <div class="metric-card highlight" style="margin-top:0.5rem;">
        <div class="metric-label">TOTAL GENERAL (${formatFechaAR(rango.desde)} al ${formatFechaAR(rango.hasta)})</div>
        <div style="display:flex;justify-content:space-between;margin-top:0.4rem;font-size:0.85rem;">
          <span>Ingresos: <strong style="color:var(--color-income);">${fmtMonto(totIng)}</strong></span>
          <span>Gastos: <strong style="color:var(--color-expense);">-${fmtMonto(totGas)}</strong></span>
        </div>
        <div class="metric-value net" style="margin-top:0.3rem;">${fmtMonto(totRes)}</div>
      </div>
    `;
    consEl.innerHTML = html;
  }

  renderGrillaExcel();
}

function aplicarFiltroGlobalFinanzas(preset, btnEl) {
  const gf = AppState.filters.globalFilter;
  gf.preset = preset;
  if (btnEl) {
    document.querySelectorAll('#fin-filter-bar .period-btn').forEach(b => b.classList.remove('active'));
    btnEl.classList.add('active');
  }
  const customWrap = document.getElementById('fin-custom-dates');
  if (customWrap) customWrap.style.display = (preset === 'personalizado') ? 'flex' : 'none';
  if (preset === 'personalizado') {
    gf.desde = document.getElementById('fin-desde')?.value || '';
    gf.hasta = document.getElementById('fin-hasta')?.value || '';
  }
  renderFinanzasModulo();
}

function ordenarExcelPor(col) {
  if (AppState.filters.excelSortCol === col) {
    AppState.filters.excelSortDir = (AppState.filters.excelSortDir === 'asc' ? 'desc' : 'asc');
  } else {
    AppState.filters.excelSortCol = col;
    AppState.filters.excelSortDir = 'asc';
  }
  renderGrillaExcel();
}

function exportarExcelCSV() {
  const propFiltro = document.getElementById('fin-prop-filtro')?.value || '';
  const canalFiltro = document.getElementById('fin-canal-filtro')?.value || '';
  exportarExcelCSVData(propFiltro, canalFiltro);
}

/* === src/ui/components/expensesView.js === */
function renderGastos() {
  const listEl = document.getElementById('gastos-list');
  if (!listEl) return;
  const propFiltro = document.getElementById('filtro-gasto-prop').value;
  const catFiltro = document.getElementById('filtro-gasto-cat').value;

  let list = AppState.expenses.slice();
  if (propFiltro) list = list.filter(e => e.propertyId === propFiltro);
  if (catFiltro) list = list.filter(e => e.categoria === catFiltro);

  if (list.length === 0) {
    listEl.innerHTML = '<div class="empty-state">No hay gastos registrados con estos filtros.</div>';
    return;
  }

  const propMap = new Map(AppState.properties.map(p => [p.id, p]));
  const bookMap = new Map(AppState.bookings.map(b => [b.id, b]));

  listEl.innerHTML = list.reverse().map(e => {
    const prop = propMap.get(e.propertyId);
    const propLabel = prop ? (prop.estadoOperativo === 'archivado' ? `${prop.nombre} (Archivado)` : prop.nombre) : 'Propiedad general';
    const res = e.bookingId ? bookMap.get(e.bookingId) : null;
    return `
      <div class="list-card">
        <div class="list-card-header">
          <div>
            <div class="list-card-title">${e.categoria} - ${fmtMonto(e.importe)}</div>
            <div class="list-card-sub">${propLabel} &bull; ${formatFechaAR(e.fecha)}</div>
            ${e.descripcion ? `<div style="font-size:0.78rem; color:var(--text-main); margin-top:0.2rem;">${e.descripcion}</div>` : ''}
            ${res ? `<div style="font-size:0.75rem; color:var(--color-purple-text); margin-top:0.2rem;">Asoc. a reserva: ${res.huesped || 'Reserva'} (${res.fechaEntrada})</div>` : '<div style="font-size:0.75rem; color:var(--text-muted); margin-top:0.2rem;">Gasto Fijo / General</div>'}
          </div>
          <div style="display:flex; gap:0.35rem; align-items:flex-start;">
            <button type="button" class="btn btn-secondary btn-sm" onclick="editarGasto('${e.id}')">Editar</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="eliminarGasto('${e.id}')">X</button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function editarGasto(id) {
  const g = AppState.expenses.find(x => x.id === id);
  if (!g) return;
  clearFormErrors('form-gasto');
  document.getElementById('gas-id').value = g.id;
  const propSel = document.getElementById('gas-propiedad');
  if (propSel) {
    const hasOpt = Array.from(propSel.options).some(o => o.value === g.propertyId);
    if (!hasOpt && g.propertyId) {
      const p = propertyService.getById(g.propertyId);
      const opt = document.createElement('option');
      opt.value = g.propertyId;
      opt.textContent = p ? `${p.nombre} (Archivado)` : 'Propiedad archivada';
      propSel.appendChild(opt);
    }
    propSel.value = g.propertyId || '';
  }
  actualizarSelectReservaGasto();
  const resSel = document.getElementById('gas-reserva');
  if (resSel) resSel.value = g.bookingId || '';
  const catSel = document.getElementById('gas-categoria');
  if (catSel) catSel.value = g.categoria || 'Otros';
  document.getElementById('gas-importe').value = g.importe ?? '';
  document.getElementById('gas-fecha').value = g.fecha || toLocalISO();
  document.getElementById('gas-desc').value = g.descripcion || '';
  document.getElementById('gasto-modal-title').textContent = 'Editar Gasto';
  if (typeof window.refreshCustomSelects === 'function') window.refreshCustomSelects();
  document.getElementById('modal-gasto').classList.add('open');
}

function abrirModalGasto() {
  if (propertyService.getVisibleProperties().length === 0) {
    mostrarAlerta('Debés crear al menos un alojamiento activo o en mantenimiento antes de registrar gastos.', 'Sin alojamientos');
    switchTab('propiedades');
    return;
  }
  clearFormErrors('form-gasto');
  document.getElementById('gas-id').value = '';
  document.getElementById('gas-importe').value = '';
  document.getElementById('gas-fecha').value = toLocalISO();
  document.getElementById('gas-desc').value = '';
  document.getElementById('gasto-modal-title').textContent = 'Registrar Gasto';
  actualizarSelectReservaGasto();
  document.getElementById('modal-gasto').classList.add('open');
}

function asociarGastoReserva(bookingId, propertyId) {
  abrirModalGasto();
  document.getElementById('gas-propiedad').value = propertyId;
  actualizarSelectReservaGasto();
  document.getElementById('gas-reserva').value = bookingId;
}

function guardarGasto(e) {
  e.preventDefault();
  clearFormErrors('form-gasto');
  const rawId = document.getElementById('gas-id').value;
  const id = rawId || 'gas_' + Date.now();
  const propertyId = document.getElementById('gas-propiedad').value;
  const bookingId = document.getElementById('gas-reserva').value;
  const categoria = document.getElementById('gas-categoria').value;
  const importe = parseFloat(document.getElementById('gas-importe').value);
  const fecha = document.getElementById('gas-fecha').value;
  const descripcion = document.getElementById('gas-desc').value.trim();

  let hasError = false;
  const flagError = (fid, msg) => { setFieldError(fid, msg, !hasError); hasError = true; };

  const prop = propertyService.getById(propertyId);
  if (!prop || (!rawId && prop.estadoOperativo === 'archivado')) {
    flagError('gas-propiedad', 'Seleccioná una propiedad válida.');
  }
  if (!categoria) {
    flagError('gas-categoria', 'Seleccioná una categoría.');
  }
  if (Number.isNaN(importe) || importe <= 0) {
    flagError('gas-importe', 'Ingresá un monto mayor a 0.');
  }
  if (!fecha) {
    flagError('gas-fecha', 'Seleccioná una fecha válida.');
  }
  if (hasError) return;

  expenseService.upsert({ id, propertyId, bookingId, categoria, importe, fecha, descripcion });
  cerrarModal('modal-gasto');
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('gastos', renderGastos);
  if (typeof window.renderReservas === 'function') renderIfActive('reservas', window.renderReservas);
}

function eliminarGasto(id) {
  mostrarConfirmacion('¿Eliminar este gasto?', () => {
    expenseService.remove(id);
    cloudSyncService.pushDeleteExpense(id);
    renderIfActive('dashboard', renderDashboard);
    renderIfActive('gastos', renderGastos);
    if (typeof window.renderReservas === 'function') renderIfActive('reservas', window.renderReservas);
  }, 'Eliminar Gasto');
}

/* === src/ui/components/reportsView.js === */
const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

let _lastMovimientosEst = [];
let _movSortCol = 'fecha';
let _movSortDir = 'desc';

function escHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function destroyCharts() {
  if (AppState.ui.chartDashInstance) {
    AppState.ui.chartDashInstance.destroy();
    AppState.ui.chartDashInstance = null;
  }
  const map = AppState.ui.chartInstances || {};
  Object.keys(map).forEach(k => {
    if (map[k] && typeof map[k].destroy === 'function') {
      map[k].destroy();
    }
    delete map[k];
  });
  AppState.ui.chartInstances = map;
}

function getMonthlyPaymentEffectiveDate(pg) {
  if (pg.fechaPago && /^\d{4}-\d{2}-\d{2}$/.test(pg.fechaPago)) return pg.fechaPago;
  if (pg.mes && /^\d{4}-\d{2}$/.test(pg.mes)) return `${pg.mes}-01`;
  return '';
}

function isMonthlyPaymentInRange(pg, desde, hasta) {
  const ymDesde = (desde || '').substring(0, 7);
  const ymHasta = (hasta || '').substring(0, 7);
  const ym = pg.mes || (pg.fechaPago ? pg.fechaPago.substring(0, 7) : '');
  if (!ym) return false;
  if (pg.fechaPago && desde && hasta && (hasta.substring(0, 7) === desde.substring(0, 7))) {
    return pg.fechaPago >= desde && pg.fechaPago <= hasta;
  }
  return (!ymDesde || ym >= ymDesde) && (!ymHasta || ym <= ymHasta);
}

function buildTimeBuckets(desde, hasta, dias) {
  const d1 = parseLocalDate(desde);
  const d2 = parseLocalDate(hasta);
  if (!d1 || !d2 || d2 < d1) {
    return [{ key: 'total', label: 'Período', matchDate: () => true, matchMonth: () => true }];
  }

  if (dias <= 45) {
    const buckets = [];
    let cur = new Date(d1.getTime());
    let w = 1;
    while (cur <= d2 && w <= 8) {
      const end = new Date(cur.getTime());
      end.setDate(end.getDate() + 6);
      if (end > d2) end.setTime(d2.getTime());
      const startISO = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`;
      const endISO = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
      buckets.push({
        key: `${startISO}_${endISO}`,
        label: `Sem ${w} (${startISO.slice(8)}/${startISO.slice(5, 7)})`,
        matchDate: (iso) => iso >= startISO && iso <= endISO
      });
      cur = new Date(end.getTime());
      cur.setDate(cur.getDate() + 1);
      w++;
    }
    return buckets;
  }

  const buckets = [];
  let y = d1.getFullYear();
  let m = d1.getMonth();
  const yEnd = d2.getFullYear();
  const mEnd = d2.getMonth();
  let guard = 0;
  while ((y < yEnd || (y === yEnd && m <= mEnd)) && guard < 36) {
    const ym = `${y}-${String(m + 1).padStart(2, '0')}`;
    buckets.push({
      key: ym,
      label: `${MESES_CORTOS[m]} ${String(y).slice(-2)}`,
      matchDate: (iso) => iso.startsWith(ym),
      matchMonth: (payYm) => payYm === ym
    });
    m++;
    if (m > 11) { m = 0; y++; }
    guard++;
  }
  return buckets;
}

function aplicarFiltroEstadisticas(preset, btnEl) {
  const ef = AppState.filters.estadisticasFilter;
  ef.preset = preset;
  if (btnEl) {
    document.querySelectorAll('#est-filter-bar .period-btn').forEach(b => b.classList.remove('active'));
    btnEl.classList.add('active');
  }
  const customWrap = document.getElementById('est-custom-dates');
  if (customWrap) customWrap.style.display = (preset === 'personalizado') ? 'flex' : 'none';
  if (preset === 'personalizado') {
    ef.desde = document.getElementById('est-desde')?.value || '';
    ef.hasta = document.getElementById('est-hasta')?.value || '';
  }
  renderGraficoDashboard();
}

function renderGraficoDashboard() {
  const ef = AppState.filters.estadisticasFilter || { preset: 'anio', desde: '', hasta: '' };
  const rango = getRangoFechas(ef.preset, ef.desde, ef.hasta);

  // Corrección D y E: excluir canceladas, incluir todas las propiedades (activo, mantenimiento, archivado)
  const reservasPeriodo = AppState.bookings.filter(
    b => b.estado !== 'cancelado' && b.fechaEntrada >= rango.desde && b.fechaEntrada <= rango.hasta
  );
  const gastosPeriodo = AppState.expenses.filter(
    e => e.fecha >= rango.desde && e.fecha <= rango.hasta
  );

  const pagosLPPeriodo = [];
  AppState.properties.forEach(p => {
    propertyService.getAllMonthlyPayments(p).forEach(pg => {
      if (isMonthlyPaymentInRange(pg, rango.desde, rango.hasta)) {
        pagosLPPeriodo.push({ ...pg, _propertyId: pg.propertyId || p.id, _propertyNombre: p.estadoOperativo === 'archivado' ? `${p.nombre} (Archivado)` : p.nombre });
      }
    });
  });

  const docsAdicionalesPeriodo = (AppState.billingDocuments || []).filter(
    d => !d.bookingId &&
      d.tipo !== 'Presupuesto' &&
      !billingService.isRefund(d) &&
      d.estado !== 'Anulado' &&
      d.fechaEmision >= rango.desde &&
      d.fechaEmision <= rango.hasta
  );
  const reembolsosTempPeriodo = (AppState.billingDocuments || []).filter(
    d => billingService.isRefund(d) &&
      d.estado !== 'Anulado' &&
      d.fechaEmision >= rango.desde &&
      d.fechaEmision <= rango.hasta
  );
  const getDocMonto = (d) => (d.estado === 'Pendiente' || d.tipoPago === 'anticipo')
    ? Number(d.sena || 0)
    : Number(d.importe || 0);

  const totalReembolsosTemp = reembolsosTempPeriodo.reduce((s, d) => s + billingService.getRefundAmount(d), 0);
  const ingTemporario = reservasPeriodo.reduce((s, b) => s + (b.importeCobrado || 0), 0) - totalReembolsosTemp;
  const ingContractual = pagosLPPeriodo.reduce((s, pg) => s + (pg.monto || 0), 0);
  const ingAdicionales = docsAdicionalesPeriodo.reduce((s, d) => s + getDocMonto(d), 0);
  const ingTotal = ingTemporario + ingContractual + ingAdicionales;
  const gasTotal = gastosPeriodo.reduce((s, e) => s + (e.importe || 0), 0);
  const netoTotal = ingTotal - gasTotal;

  const summaryEl = document.getElementById('est-kpis-summary');
  if (summaryEl) {
    summaryEl.innerHTML = `
      <div class="metric-card">
        <div class="metric-label">Ingresos Totales</div>
        <div class="metric-value gross">${fmtMonto(ingTotal)}</div>
        <div class="metric-sub">${formatFechaAR(rango.desde)} al ${formatFechaAR(rango.hasta)}</div>
      </div>
      <div class="metric-card">
        <div class="metric-label">Gastos Totales</div>
        <div class="metric-value expense">${fmtMonto(gasTotal)}</div>
        <div class="metric-sub">${gastosPeriodo.length} movimientos</div>
      </div>
      <div class="metric-card highlight">
        <div class="metric-label">Balance Neto</div>
        <div class="metric-value net">${fmtMonto(netoTotal)}</div>
        <div class="metric-sub">${reservasPeriodo.length} reservas + ${pagosLPPeriodo.length} cobros LP${docsAdicionalesPeriodo.length > 0 ? ` + ${docsAdicionalesPeriodo.length} adicionales` : ''}</div>
      </div>
    `;
  }

  const propMap = new Map(AppState.properties.map(p => [p.id, p]));
  const movRows = [];

  reservasPeriodo.forEach(b => {
    const p = propMap.get(b.propertyId);
    const propNombre = p ? (p.estadoOperativo === 'archivado' ? `${p.nombre} (Archivado)` : p.nombre) : 'Propiedad';
    const huesped = b.huesped || 'Huésped';
    const fechas = (b.fechaEntrada && b.fechaSalida) ? `${formatFechaAR(b.fechaEntrada)} al ${formatFechaAR(b.fechaSalida)}` : '';
    movRows.push({
      fecha: b.fechaEntrada || '',
      tipo: 'Ingreso',
      origen: `Reserva (${b.canal || 'Directo'})`,
      propiedad: propNombre,
      concepto: fechas ? `${huesped} • ${fechas}` : huesped,
      monto: Number(b.importeCobrado || 0)
    });
  });

  pagosLPPeriodo.forEach(pg => {
    const p = propMap.get(pg._propertyId);
    const propNombre = pg._propertyNombre || (p ? (p.estadoOperativo === 'archivado' ? `${p.nombre} (Archivado)` : p.nombre) : 'Propiedad LP');
    const effDate = getMonthlyPaymentEffectiveDate(pg);
    const detalle = [pg.mes ? `Período ${pg.mes}` : '', pg.nota || ''].filter(Boolean).join(' • ') || 'Cobro mensual';
    movRows.push({
      fecha: effDate,
      tipo: 'Ingreso',
      origen: 'Contrato LP',
      propiedad: propNombre,
      concepto: detalle,
      monto: Number(pg.monto || 0)
    });
  });

  docsAdicionalesPeriodo.forEach(d => {
    const p = d.propertyId ? propMap.get(d.propertyId) : null;
    const propNombre = d.propiedadNombre || (p ? p.nombre : 'Manual');
    const detalle = [d.cliente || '', d.concepto || ''].filter(Boolean).join(' • ') || `${d.tipo || 'Comprobante'} #${d.numero || ''}`;
    movRows.push({
      fecha: d.fechaEmision || '',
      tipo: 'Ingreso',
      origen: `${d.tipo || 'Ticket'} adicional`,
      propiedad: propNombre,
      concepto: detalle,
      monto: getDocMonto(d)
    });
  });

  reembolsosTempPeriodo.forEach(d => {
    const p = d.propertyId ? propMap.get(d.propertyId) : null;
    const propNombre = d.propiedadNombre || (p ? p.nombre : 'Manual');
    const detalle = [d.cliente || '', d.concepto || ''].filter(Boolean).join(' • ') || `Reembolso #${d.numero || ''}`;
    movRows.push({
      fecha: d.fechaEmision || '',
      tipo: 'Gasto',
      origen: 'Reembolso',
      propiedad: propNombre,
      concepto: detalle,
      monto: billingService.getRefundAmount(d)
    });
  });

  gastosPeriodo.forEach(e => {
    const p = e.propertyId ? propMap.get(e.propertyId) : null;
    const propNombre = p ? (p.estadoOperativo === 'archivado' ? `${p.nombre} (Archivado)` : p.nombre) : 'General';
    movRows.push({
      fecha: e.fecha || '',
      tipo: 'Gasto',
      origen: e.categoria || 'Gasto',
      propiedad: propNombre,
      concepto: e.descripcion || e.categoria || 'Gasto registrado',
      monto: Number(e.importe || 0)
    });
  });

  _lastMovimientosEst = movRows;
  renderTablaMovimientosEstadisticas();
  renderBillingHistory();

  const noticeEl = document.getElementById('est-offline-notice');
  if (typeof window.Chart === 'undefined') {
    cargarChartJS()
      .then(() => {
        if (noticeEl) noticeEl.style.display = 'none';
        renderGraficoDashboard();
      })
      .catch(() => {
        if (noticeEl) {
          noticeEl.style.display = 'block';
          noticeEl.innerHTML = '<div class="empty-state" style="padding:1rem;">No se pudo cargar la librería gráfica offline en este entorno. Los totales y las tablas se muestran debajo.</div>';
        }
      });
    return;
  }
  if (noticeEl) noticeEl.style.display = 'none';

  destroyCharts();

  const isLight = document.body.classList.contains('light-mode');
  const tickColor = isLight ? '#334155' : '#B3CFE5';
  const gridColor = isLight ? 'rgba(32, 55, 59, 0.1)' : 'rgba(255, 255, 255, 0.08)';
  const legendColor = isLight ? '#0f172a' : '#F6FAFD';

  // Ingresos vs Gastos (Barras agrupadas)
  const buckets = buildTimeBuckets(rango.desde, rango.hasta, rango.dias);
  const ingBuckets = new Array(buckets.length).fill(0);
  const gasBuckets = new Array(buckets.length).fill(0);

  reservasPeriodo.forEach(b => {
    const idx = buckets.findIndex(bk => bk.matchDate(b.fechaEntrada));
    if (idx !== -1) ingBuckets[idx] += (b.importeCobrado || 0);
  });
  pagosLPPeriodo.forEach(pg => {
    const payYm = pg.mes || (pg.fechaPago ? pg.fechaPago.substring(0, 7) : '');
    const effDate = getMonthlyPaymentEffectiveDate(pg);
    const idx = buckets.findIndex(bk => (bk.matchMonth ? bk.matchMonth(payYm) : bk.matchDate(effDate)));
    if (idx !== -1) ingBuckets[idx] += (pg.monto || 0);
    else if (buckets.length > 0 && payYm === rango.desde.substring(0, 7)) ingBuckets[0] += (pg.monto || 0);
  });
  docsAdicionalesPeriodo.forEach(d => {
    const idx = buckets.findIndex(bk => bk.matchDate(d.fechaEmision));
    if (idx !== -1) ingBuckets[idx] += getDocMonto(d);
  });
  reembolsosTempPeriodo.forEach(d => {
    const idx = buckets.findIndex(bk => bk.matchDate(d.fechaEmision));
    if (idx !== -1) ingBuckets[idx] -= billingService.getRefundAmount(d);
  });
  gastosPeriodo.forEach(e => {
    const idx = buckets.findIndex(bk => bk.matchDate(e.fecha));
    if (idx !== -1) gasBuckets[idx] += (e.importe || 0);
  });

  const ctx1 = document.getElementById('chartIngresosGastos');
  if (ctx1) {
    AppState.ui.chartInstances.ingresosGastos = new window.Chart(ctx1, {
      type: 'bar',
      data: {
        labels: buckets.map(b => b.label),
        datasets: [
          { label: 'Ingresos', data: ingBuckets, backgroundColor: isLight ? '#0d9488' : '#10b981', borderRadius: 6 },
          { label: 'Gastos', data: gasBuckets, backgroundColor: isLight ? '#dc2626' : '#ef4444', borderRadius: 6 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: { legend: { labels: { color: legendColor, font: { size: 11, weight: '700' } } } },
        scales: {
          x: { ticks: { color: tickColor }, grid: { display: false } },
          y: { ticks: { color: tickColor }, grid: { color: gridColor } }
        }
      }
    });
  }
}

function ordenarMovimientosEstPor(col) {
  if (_movSortCol === col) {
    _movSortDir = _movSortDir === 'asc' ? 'desc' : 'asc';
  } else {
    _movSortCol = col;
    _movSortDir = col === 'fecha' || col === 'monto' ? 'desc' : 'asc';
  }
  renderTablaMovimientosEstadisticas();
}

function renderTablaMovimientosEstadisticas() {
  const tbody = document.getElementById('est-movimientos-tbody');
  const totEl = document.getElementById('est-movimientos-totales');
  const countEl = document.getElementById('est-movimientos-count');
  if (!tbody) return;

  const q = (document.getElementById('est-mov-search')?.value || '').trim().toLowerCase();
  const tipoFiltro = document.getElementById('est-mov-tipo')?.value || '';

  let rows = _lastMovimientosEst.slice();
  if (tipoFiltro) {
    rows = rows.filter(r => r.tipo === tipoFiltro);
  }
  if (q) {
    rows = rows.filter(r =>
      `${r.fecha} ${formatFechaAR(r.fecha)} ${r.tipo} ${r.origen} ${r.propiedad} ${r.concepto}`.toLowerCase().includes(q)
    );
  }

  rows.sort((a, b) => {
    const va = a[_movSortCol];
    const vb = b[_movSortCol];
    const cmp = (typeof va === 'number' && typeof vb === 'number')
      ? (va - vb)
      : String(va || '').localeCompare(String(vb || ''));
    return _movSortDir === 'asc' ? cmp : -cmp;
  });

  if (countEl) {
    countEl.textContent = `${rows.length} mov.`;
  }

  const sumIng = rows.filter(r => r.tipo === 'Ingreso').reduce((s, r) => s + r.monto, 0);
  const sumGas = rows.filter(r => r.tipo === 'Gasto').reduce((s, r) => s + r.monto, 0);
  const sumNeto = sumIng - sumGas;
  if (totEl) {
    totEl.innerHTML = `Movimientos: <strong>${rows.length}</strong> | Ingresos: <strong style="color:var(--color-income);">${fmtMonto(sumIng)}</strong> | Gastos/Reembolsos: <strong style="color:var(--color-expense);">-${fmtMonto(sumGas)}</strong> | Neto: <strong style="color:var(--accent-primary);">${fmtMonto(sumNeto)}</strong>`;
  }

  if (rows.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:1rem;">Sin movimientos para el período y filtros seleccionados.</td></tr>';
    return;
  }

  tbody.innerHTML = rows.map(r => {
    const esIngreso = r.tipo === 'Ingreso';
    const montoColor = esIngreso ? 'var(--color-income)' : 'var(--color-expense)';
    const montoTxt = esIngreso ? fmtMonto(r.monto) : `-${fmtMonto(r.monto)}`;
    const badgeColor = esIngreso ? 'var(--color-income)' : 'var(--color-expense)';
    return `
      <tr>
        <td>${escHtml(formatFechaAR(r.fecha))}</td>
        <td><span class="status-badge" style="font-size:0.68rem; color:${badgeColor};">${escHtml(r.tipo)}</span></td>
        <td>${escHtml(r.origen)}</td>
        <td>${escHtml(r.propiedad)}</td>
        <td>${escHtml(r.concepto)}</td>
        <td style="text-align:right; font-weight:700; color:${montoColor};">${escHtml(montoTxt)}</td>
      </tr>
    `;
  }).join('');
}

function renderReporte() {
  const anioEl = document.getElementById('rep-anio');
  const propEl = document.getElementById('rep-prop');
  if (!anioEl || !propEl) return;
  const anio = anioEl.value || new Date().getFullYear().toString();
  const propId = propEl.value;

  let bList = AppState.bookings.filter(b => b.estado !== 'cancelado' && b.fechaEntrada.startsWith(anio));
  let eList = AppState.expenses.filter(e => e.fecha.startsWith(anio));

  if (propId) {
    bList = bList.filter(b => b.propertyId === propId);
    eList = eList.filter(e => e.propertyId === propId);
  }

  let ingLP = 0;
  const propsToCheck = propId ? AppState.properties.filter(p => p.id === propId) : AppState.properties;
  propsToCheck.forEach(p => {
    propertyService.getAllMonthlyPayments(p).forEach(pg => {
      const ym = pg.mes || (pg.fechaPago ? pg.fechaPago.substring(0, 7) : '');
      if (ym && ym.startsWith(anio)) ingLP += (pg.monto || 0);
    });
  });

  const reembolsosAnio = (AppState.billingDocuments || []).filter(
    d => billingService.isRefund(d) &&
      d.estado !== 'Anulado' &&
      (d.fechaEmision || '').startsWith(anio) &&
      (!propId || d.propertyId === propId)
  );
  const totalReembolsosAnio = reembolsosAnio.reduce((s, d) => s + billingService.getRefundAmount(d), 0);
  const ing = bList.reduce((s, b) => s + (b.importeCobrado || 0), 0) - totalReembolsosAnio + ingLP;
  const gas = eList.reduce((s, e) => s + (e.importe || 0), 0);
  const neto = ing - gas;

  document.getElementById('rep-total-ingres').textContent = fmtMonto(ing);
  document.getElementById('rep-total-gastos').textContent = fmtMonto(gas);
  document.getElementById('rep-total-neto').textContent = fmtMonto(neto);

  const catTotals = {};
  eList.forEach(e => {
    catTotals[e.categoria] = (catTotals[e.categoria] || 0) + e.importe;
  });

  const desgloseEl = document.getElementById('rep-cat-desglose');
  const cats = Object.keys(catTotals);
  if (cats.length === 0) {
    desgloseEl.innerHTML = '<div class="empty-state">Sin gastos registrados en este período.</div>';
  } else {
    desgloseEl.innerHTML = cats.map(c => {
      const m = catTotals[c];
      const pct = gas > 0 ? ((m / gas) * 100).toFixed(1) : 0;
      return `
        <div class="rep-cat-row">
          <div style="display:flex; justify-content:space-between; font-size:0.85rem; font-weight:700;">
            <span>${c}</span>
            <span>${fmtMonto(m)} (${pct}%)</span>
          </div>
          <div class="rep-cat-bar-bg">
            <div class="rep-cat-bar-fill" style="width:${pct}%;"></div>
          </div>
        </div>
      `;
    }).join('');
  }
}

const exportarCSV = exportarReporteCSV;

/* === src/ui/components/rentalsView.js === */
function renderReservas() {
  const listEl = document.getElementById('reservas-list');
  if (!listEl) return;

  const headerActions = document.getElementById('res-header-actions');
  const filtrosBar = document.getElementById('res-filtros-bar');
  const aptProps = propertyService.getTemporarioAptProperties();

  if (aptProps.length === 0) {
    if (headerActions) headerActions.style.display = 'none';
    if (filtrosBar) filtrosBar.style.display = 'none';
    listEl.innerHTML = `
      <div class="empty-state" style="padding:2rem 1rem;">
        <div style="font-size:1rem; font-weight:700; color:var(--text-main); margin-bottom:0.45rem;">Sin alojamientos aptos para reservas</div>
        <div style="font-size:0.86rem; color:var(--text-muted); line-height:1.45; max-width:440px; margin:0 auto 1rem;">
          Esta sección solo puede utilizarse si tenés al menos un alojamiento activo de modalidad temporaria. Los alojamientos con contrato vigente, en mantenimiento o archivados no admiten reservas temporarias.
        </div>
        <button type="button" class="btn btn-primary btn-sm" onclick="switchTab('propiedades'); abrirModalPropiedad();">+ Crear Alojamiento Temporario</button>
      </div>
    `;
    return;
  }

  if (headerActions) headerActions.style.display = 'flex';
  if (filtrosBar) filtrosBar.style.display = 'block';

  const propFiltro = document.getElementById('filtro-reserva-prop')?.value || '';
  const canalFiltro = document.getElementById('filtro-reserva-canal')?.value || '';
  const nochesFiltro = document.getElementById('filtro-reserva-noches')?.value || '';
  const estadoFiltro = document.getElementById('filtro-reserva-estado')?.value || 'activas';

  const hoyStr = toLocalISO();
  let list = AppState.bookings.filter(b => {
    const st = rentalService.getStatus(b, hoyStr);
    const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);

    if (propFiltro && b.propertyId !== propFiltro) return false;
    if (canalFiltro && b.canal !== canalFiltro) return false;
    if (nochesFiltro) {
      if (nochesFiltro === '1-2' && !(noches >= 1 && noches <= 2)) return false;
      if (nochesFiltro === '3-6' && !(noches >= 3 && noches <= 6)) return false;
      if (nochesFiltro === '7-14' && !(noches >= 7 && noches <= 14)) return false;
      if (nochesFiltro === '15+' && !(noches >= 15)) return false;
    }
    if (st.key !== 'proximo' && st.key !== 'en_curso') return false;
    if (estadoFiltro === 'proximo' && st.key !== 'proximo') return false;
    if (estadoFiltro === 'en_curso' && st.key !== 'en_curso') return false;
    return true;
  });

  if (list.length === 0) {
    listEl.innerHTML = '<div class="empty-state">No hay reservas creadas para los filtros seleccionados.</div>';
    return;
  }

  const propMap = new Map(AppState.properties.map(p => [p.id, p]));
  const bookMap = new Map();
  const expByBooking = new Map();
  AppState.expenses.forEach(e => {
    if (!e.bookingId) return;
    let arr = expByBooking.get(e.bookingId);
    if (!arr) { arr = []; expByBooking.set(e.bookingId, arr); }
    arr.push(e);
  });

  const sortAsc = estadoFiltro === 'activas' || estadoFiltro === 'proximo' || estadoFiltro === 'en_curso';
  listEl.innerHTML = list
    .sort((a, b) => sortAsc ? a.fechaEntrada.localeCompare(b.fechaEntrada) : b.fechaEntrada.localeCompare(a.fechaEntrada))
    .map(b => {
      bookMap.set(b.id, b);
      const prop = propMap.get(b.propertyId);
      const rent = calcularRentabilidadReserva(b.id, bookMap, expByBooking);
      const canalClass = `channel-${b.canal.toLowerCase()}`;
      const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);
      const st = rentalService.getStatus(b, hoyStr);
      const propLabel = prop ? (prop.estadoOperativo === 'archivado' ? `${prop.nombre} (Archivado)` : prop.nombre) : 'Propiedad';
      const esIcal = b.origen === 'ical';
      const faltaMonto = esIcal && b.requiereRevision && (!b.importeCobrado || b.importeCobrado === 0) && b.estado !== 'cancelado';

      const esCancelada = b.estado === 'cancelado';
      const costoTotalShow = esCancelada ? 0 : (b.costoTotal || rent.bruto);
      const restaPagarShow = esCancelada ? 0 : Math.max(0, costoTotalShow - rent.bruto);

      const isHighlighted = AppState.ui.highlightedBookingId === b.id;
      return `
        <div class="list-card${esCancelada ? ' is-canceled' : ''}${isHighlighted ? ' reserva-highlighted' : ''}" data-booking-id="${b.id}">
          <details class="res-card-details"${isHighlighted ? ' open' : ''}>
            <summary class="res-card-summary">
              <div style="min-width:0; flex:1;">
                <div class="list-card-title" style="margin-bottom:2px;">${b.huesped || 'Reserva sin nombre'}</div>
                <div class="list-card-sub" style="font-weight:600; color:var(--text-main);">${propLabel}</div>
                <div class="list-card-sub" style="margin-top:2px;">${formatFechaAR(b.fechaEntrada)} a ${formatFechaAR(b.fechaSalida)} (${noches} noches)</div>
              </div>
              <span class="res-card-chevron" aria-hidden="true">▾</span>
            </summary>
            <div class="res-card-body">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:0.4rem; flex-wrap:wrap; margin-bottom:0.5rem;">
                <div style="display:flex; gap:0.35rem; align-items:center; flex-wrap:wrap;">
                  <span class="channel-badge ${canalClass}">${b.canal}</span>
                  <span class="status-badge ${st.badgeClass}">${st.label}</span>
                </div>
                ${faltaMonto ? '<div class="badge-review" style="margin-top:0;">Completar tarifa/monto</div>' : ''}
              </div>
              <div class="profit-breakdown">
                <div class="profit-row"><span>Costo Total Reserva:</span> <span>${fmtMonto(costoTotalShow)}</span></div>
                <div class="profit-row"><span>Seña / Pagado:</span> <span style="color:var(--accent-primary);">${fmtMonto(rent.bruto)}</span></div>
                <div class="profit-row"><span>Resta Pagar:</span> <span style="color:var(--accent-warning); font-weight:700;">${fmtMonto(restaPagarShow)}</span></div>
                <div class="profit-row"><span>Comisión Canal:</span> <span style="color:var(--color-expense);">-${fmtMonto(rent.comisiones)}</span></div>
                <div class="profit-row"><span>Limpieza / Lavandería:</span> <span style="color:var(--color-expense);">-${fmtMonto(rent.limpieza)}</span></div>
                ${rent.otrosGastos > 0 ? `<div class="profit-row"><span>Otros Gastos Reserva:</span> <span style="color:var(--color-expense);">-${fmtMonto(rent.otrosGastos)}</span></div>` : ''}
                <div class="profit-row net">
                  <span>Ganancia Real de la Reserva:</span>
                  <span>${fmtMonto(rent.neto)}</span>
                </div>
              </div>
              <div style="display:flex; justify-content:flex-end; gap:0.4rem; flex-wrap:wrap; margin-top:0.5rem;">
                ${b.canal === 'Directo' && b.estado !== 'cancelado' ? `<button class="btn btn-primary btn-sm" onclick="abrirEspacioCompartido('${b.id}')">Espacio Compartido</button>` : ''}
                <button class="btn btn-secondary btn-sm" onclick="editarReserva('${b.id}')">Editar</button>
                <button class="btn btn-secondary btn-sm" onclick="generarTicketReserva('${b.id}')">Ticket</button>
                ${b.estado !== 'cancelado' ? `<button class="btn btn-secondary btn-sm" onclick="cancelarReserva('${b.id}')">Cancelar</button>` : ''}
                <button class="btn btn-danger btn-sm" onclick="eliminarReserva('${b.id}')">Eliminar</button>
              </div>
            </div>
          </details>
        </div>
      `;
    }).join('');
}

function irAReservaDesdeDashboard(bookingId) {
  const b = AppState.bookings.find(x => x.id === bookingId);
  if (!b) return;
  AppState.ui.highlightedBookingId = bookingId;
  AppState.ui.inquilinosSubtab = 'reservas';

  const btnRes = document.getElementById('btn-subtab-reservas');
  const btnCon = document.getElementById('btn-subtab-contratos');
  const wrapRes = document.getElementById('subtab-reservas-wrap');
  const wrapCon = document.getElementById('subtab-contratos-wrap');
  if (btnRes) btnRes.classList.add('active');
  if (btnCon) btnCon.classList.remove('active');
  if (wrapRes) wrapRes.style.display = 'block';
  if (wrapCon) wrapCon.style.display = 'none';

  const fProp = document.getElementById('filtro-reserva-prop');
  const fCanal = document.getElementById('filtro-reserva-canal');
  const fNoches = document.getElementById('filtro-reserva-noches');
  const fEstado = document.getElementById('filtro-reserva-estado');
  if (fProp) fProp.value = '';
  if (fCanal) fCanal.value = '';
  if (fNoches) fNoches.value = '';
  if (fEstado) {
    const st = rentalService.getStatus(b, toLocalISO());
    if (st.key !== 'proximo' && st.key !== 'en_curso') {
      switchTab('reservas');
      abrirHistorialReservas();
      return;
    }
    fEstado.value = 'activas';
  }
  if (typeof window.refreshCustomSelects === 'function') window.refreshCustomSelects();

  switchTab('reservas');
  renderReservas();

  requestAnimationFrame(() => {
    const el = document.querySelector(`#reservas-list [data-booking-id="${bookingId}"]`);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });
}

function actualizarRestaPagar() {
  const inpTotal = document.getElementById('res-costo-total');
  const inpSena = document.getElementById('res-importe');
  const total = Math.max(0, parseFloat(inpTotal?.value) || 0);
  const sena = Math.max(0, parseFloat(inpSena?.value) || 0);
  const resta = Math.max(0, total - sena);
  const grp = document.getElementById('res-resta-group');
  const el = document.getElementById('res-resta-pagar');
  if (grp) grp.style.display = (AppState.ui.tipoPagoReserva === 'parcial' && (total > 0 || sena > 0)) ? 'block' : 'none';
  if (el) {
    if (sena > total) {
      el.textContent = 'Seña supera el total';
      el.style.color = 'var(--color-expense)';
    } else {
      el.textContent = fmtMonto(resta);
      el.style.color = 'var(--accent-warning)';
    }
  }
}

function recalcularCostoReservaPorNoches(actualizarTotal = true) {
  const ent = document.getElementById('res-entrada')?.value;
  const sal = document.getElementById('res-salida')?.value;
  const noches = (ent && sal && sal > ent) ? calcularNoches(ent, sal) : 0;
  const inpNoches = document.getElementById('res-noches');
  if (inpNoches) inpNoches.value = noches;

  if (actualizarTotal) {
    const precio = Math.max(0, parseFloat(document.getElementById('res-precio-noche')?.value) || 0);
    const inpTotal = document.getElementById('res-costo-total');
    if (inpTotal && noches > 0 && precio > 0) inpTotal.value = noches * precio;
    else if (inpTotal && noches === 0) inpTotal.value = '';
    actualizarRestaPagar();
  }
}

function actualizarTarifaSugeridaReserva() {
  const propId = document.getElementById('res-propiedad')?.value;
  const p = AppState.properties.find(x => x.id === propId);
  const inpPrecio = document.getElementById('res-precio-noche');
  if (inpPrecio) inpPrecio.value = (p && p.tarifaBase) ? p.tarifaBase : '';
  recalcularCostoReservaPorNoches(true);
}

function setTipoPagoReserva(tipo) {
  AppState.ui.tipoPagoReserva = tipo;
  const btnT = document.getElementById('btn-pago-total');
  const btnP = document.getElementById('btn-pago-parcial');
  const row = document.getElementById('res-pago-parcial-row');
  if (btnT) btnT.classList.toggle('active', tipo === 'total');
  if (btnP) btnP.classList.toggle('active', tipo === 'parcial');
  if (row) row.style.display = (tipo === 'parcial') ? 'grid' : 'none';
  const total = Math.max(0, parseFloat(document.getElementById('res-costo-total').value) || 0);
  if (tipo === 'total') {
    document.getElementById('res-importe').value = total || '';
  } else if (tipo === 'parcial') {
    const cur = parseFloat(document.getElementById('res-importe').value) || 0;
    if (total > 0 && (cur === 0 || cur >= total)) {
      document.getElementById('res-importe').value = Math.round(total * 0.30);
    }
  }
  actualizarRestaPagar();
}

function getMaxFutureMonthDate() {
  const hoy = new Date();
  return new Date(hoy.getFullYear(), hoy.getMonth() + 12, 1);
}

function getMaxFutureISO() {
  const hoy = new Date();
  return toLocalISO(new Date(hoy.getFullYear() + 1, hoy.getMonth(), hoy.getDate()));
}

function clampCalendarDate(dt) {
  const maxDt = getMaxFutureMonthDate();
  return dt > maxDt ? maxDt : dt;
}

function renderResCalendario() {
  const grid = document.getElementById('res-cal-grid');
  const label = document.getElementById('res-cal-month-label');
  if (!grid) return;

  const resMonthSel = document.getElementById('res-cal-month-select');
  const resYearInp = document.getElementById('res-cal-year-input');
  if (resMonthSel) resMonthSel.value = String(AppState.ui.resCalFecha.getMonth());
  if (resYearInp) resYearInp.value = String(AppState.ui.resCalFecha.getFullYear());

  const ent = document.getElementById('res-entrada')?.value || '';
  const sal = document.getElementById('res-salida')?.value || '';
  const propId = document.getElementById('res-propiedad')?.value || '';
  const editId = document.getElementById('res-id')?.value || '';
  const maxFutureISO = getMaxFutureISO();
  const propBookings = rentalService.getActiveBookingsForProperty(propId, editId)
    .filter(b => b.fechaEntrada <= maxFutureISO);
  const maxCheckout = (AppState.ui.resSelectStep === 1 && ent)
    ? rentalService.getMaxCheckoutDate(propId, ent, editId)
    : null;

  calendarEngine.buildMonthGrid(grid, label, AppState.ui.resCalFecha, (d, dateStr, hoyStr) => {
    const enLP = diaEnContratoLargoPlazo(propId, dateStr);
    const existingBook = propBookings.find(b => dateStr >= b.fechaEntrada && dateStr < b.fechaSalida);
    const existingOutOnly = !existingBook && propBookings.some(b => b.fechaSalida === dateStr);
    const isPast = dateStr < hoyStr && !(editId && (ent === dateStr || sal === dateStr));

    let isBlocked = false;
    if (enLP) {
      isBlocked = true;
    } else if (AppState.ui.resSelectStep === 1 && ent) {
      if (dateStr < ent) isBlocked = Boolean(existingBook);
      else if (dateStr === ent) isBlocked = false;
      else isBlocked = Boolean((maxCheckout && dateStr > maxCheckout) || conflictoLargoPlazo(propId, ent, dateStr));
    } else {
      isBlocked = Boolean(existingBook);
    }

    const cell = document.createElement('div');
    cell.className = 'cal-day' + (isPast ? ' past' : (isBlocked ? ' occupied' : ' clickable'));
    if (dateStr === hoyStr) cell.classList.add('today');

    const isUserIn = Boolean(ent && dateStr === ent);

    if (isUserIn) cell.classList.add('checkin');
    else if (ent && sal && dateStr > ent && dateStr < sal) cell.classList.add('in-range');
    else if (enLP) {
      cell.classList.add('booked-particular');
    } else if (existingBook) {
      cell.classList.add(calendarEngine.getBookingColorClass(existingBook));
    }

    if (enLP) {
      cell.title = 'No disponible — Contrato Largo Plazo';
    } else if (existingBook) {
      const guestLabel = existingBook.huesped || existingBook.canal || 'Reserva activa';
      if (!isBlocked && maxCheckout && dateStr === maxCheckout) {
        cell.title = `Check-in vespertino de otra reserva (${guestLabel}) — Disponible como salida matutina`;
      } else {
        cell.title = `No disponible — Ocupado: ${guestLabel} (${existingBook.canal})`;
      }
    } else if (isBlocked) {
      cell.title = 'No disponible — Supera una reserva activa intermedia';
    } else if (existingOutOnly) {
      cell.title = 'Salida matutina de otra reserva — Disponible para check-in';
    }

    cell.textContent = d;
    if (dateStr >= hoyStr) {
      cell.onclick = () => seleccionarFechaRes(dateStr);
    }
    return cell;
  });
}

function seleccionarFechaRes(dateStr) {
  const inpIn = document.getElementById('res-entrada');
  const inpOut = document.getElementById('res-salida');
  const propId = document.getElementById('res-propiedad')?.value || '';
  const editId = document.getElementById('res-id')?.value || '';

  if (diaEnContratoLargoPlazo(propId, dateStr)) {
    mostrarAlerta('Esa fecha pertenece a un contrato de alquiler a largo plazo vigente.', 'Alojamiento alquilado');
    return;
  }

  if (AppState.ui.resSelectStep === 1 && inpIn.value && dateStr === inpIn.value) {
    inpIn.value = '';
    inpOut.value = '';
    AppState.ui.resSelectStep = 0;
  } else if (AppState.ui.resSelectStep === 0 || !inpIn.value || dateStr < inpIn.value) {
    const occ = rentalService.getOccupyingBookingOnDate(propId, dateStr, editId);
    if (occ) {
      const label = occ.huesped || occ.canal || 'Reserva activa';
      mostrarAlerta(
        `El día ${formatFechaAR(dateStr)} ya tiene una reserva activa (${label}: ${formatFechaAR(occ.fechaEntrada)} al ${formatFechaAR(occ.fechaSalida)}).`,
        'Día ocupado'
      );
      return;
    }
    inpIn.value = dateStr;
    inpOut.value = '';
    AppState.ui.resSelectStep = 1;
  } else {
    const check = rentalService.validateBooking(propId, inpIn.value, dateStr, editId);
    if (!check.ok) {
      mostrarAlerta(check.message, check.title);
      return;
    }
    inpOut.value = dateStr;
    AppState.ui.resSelectStep = 0;
  }
  document.getElementById('res-entrada-lbl').textContent = formatFechaAR(inpIn.value);
  document.getElementById('res-salida-lbl').textContent = formatFechaAR(inpOut.value);
  renderResCalendario();
  recalcularCostoReservaPorNoches(true);
}

function onCambioPropiedadReserva({ preservePricing = false } = {}) {
  const propId = document.getElementById('res-propiedad')?.value || '';
  const editId = document.getElementById('res-id')?.value || '';
  const inpIn = document.getElementById('res-entrada');
  const inpOut = document.getElementById('res-salida');
  const ent = inpIn?.value || '';
  const sal = inpOut?.value || '';

  let debeLimpiar = false;
  if (ent && sal) {
    if (!rentalService.validateBooking(propId, ent, sal, editId).ok) {
      debeLimpiar = true;
    }
  } else if (ent) {
    if (diaEnContratoLargoPlazo(propId, ent) || rentalService.isNightOccupied(propId, ent, editId)) {
      debeLimpiar = true;
    }
  }

  if (debeLimpiar) {
    if (inpIn) inpIn.value = '';
    if (inpOut) inpOut.value = '';
    AppState.ui.resSelectStep = 0;
    const lblIn = document.getElementById('res-entrada-lbl');
    const lblOut = document.getElementById('res-salida-lbl');
    if (lblIn) lblIn.textContent = formatFechaAR('');
    if (lblOut) lblOut.textContent = formatFechaAR('');
  }

  renderResCalendario();
  if (!preservePricing) {
    actualizarTarifaSugeridaReserva();
  } else if (debeLimpiar) {
    recalcularCostoReservaPorNoches(true);
  }
}

function cambiarMesResCal(delta) {
  const f = AppState.ui.resCalFecha;
  AppState.ui.resCalFecha = clampCalendarDate(new Date(f.getFullYear(), f.getMonth() + delta, 1));
  renderResCalendario();
  recalcularCostoReservaPorNoches(true);
}

function renderCalendarioPropiedad() {
  const grid = document.getElementById('prop-det-calendario');
  const label = document.getElementById('cal-month-label');
  if (!grid) return;

  const propMonthSel = document.getElementById('cal-month-select');
  const propYearInp = document.getElementById('cal-year-input');
  if (propMonthSel) propMonthSel.value = String(AppState.ui.calFechaActual.getMonth());
  if (propYearInp) propYearInp.value = String(AppState.ui.calFechaActual.getFullYear());

  const maxFutureISO = getMaxFutureISO();
  const propBookings = AppState.bookings.filter(
    b => b.propertyId === AppState.ui.propDetalleActualId &&
      b.estado !== 'cancelado' &&
      b.fechaEntrada <= maxFutureISO
  );
  const hlId = AppState.ui.highlightedBookingId;
  const hb = hlId ? propBookings.find(b => b.id === hlId) : null;

  calendarEngine.buildMonthGrid(grid, label, AppState.ui.calFechaActual, (d, dateStr, hoyStr) => {
    const cell = document.createElement('div');
    cell.className = 'cal-day' + (dateStr < hoyStr ? ' past' : '');
    if (dateStr === hoyStr) cell.classList.add('today');

    const booking = propBookings.find(b => dateStr >= b.fechaEntrada && dateStr < b.fechaSalida);

    if (booking) {
      cell.classList.add(calendarEngine.getBookingColorClass(booking));
      cell.title = `${booking.huesped || 'Reserva'} (${booking.canal || 'Directo'})`;
    }

    if (hb) {
      if (dateStr >= hb.fechaEntrada && dateStr < hb.fechaSalida) cell.classList.add('highlighted-booking');
      else cell.classList.add('dimmed');
    }

    cell.textContent = d;
    return cell;
  });
}

function cambiarMesCalendario(delta) {
  const f = AppState.ui.calFechaActual;
  AppState.ui.calFechaActual = clampCalendarDate(new Date(f.getFullYear(), f.getMonth() + delta, 1));
  renderCalendarioPropiedad();
}

function irAMesAnioCalendario(calType) {
  const isRes = calType === 'res';
  const mSel = document.getElementById(isRes ? 'res-cal-month-select' : 'cal-month-select');
  const yInp = document.getElementById(isRes ? 'res-cal-year-input' : 'cal-year-input');
  const current = isRes ? AppState.ui.resCalFecha : AppState.ui.calFechaActual;
  const month = mSel ? parseInt(mSel.value, 10) : current.getMonth();
  const parsedYear = yInp ? parseInt(yInp.value, 10) : current.getFullYear();
  const year = Number.isFinite(parsedYear) && parsedYear >= 1900 && parsedYear <= 2999
    ? parsedYear
    : current.getFullYear();

  const target = clampCalendarDate(new Date(year, month, 1));
  if (isRes) {
    AppState.ui.resCalFecha = target;
    renderResCalendario();
    recalcularCostoReservaPorNoches(true);
  } else {
    AppState.ui.calFechaActual = target;
    renderCalendarioPropiedad();
  }
}

function irAHoyCalendario(calType) {
  const hoy = new Date();
  const base = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  if (calType === 'res') {
    AppState.ui.resCalFecha = base;
    renderResCalendario();
    recalcularCostoReservaPorNoches(true);
  } else {
    AppState.ui.calFechaActual = base;
    renderCalendarioPropiedad();
  }
}

function destacarReservaEnCalendario(bookingId) {
  AppState.ui.highlightedBookingId = (AppState.ui.highlightedBookingId === bookingId) ? null : bookingId;
  if (AppState.ui.highlightedBookingId) {
    const b = AppState.bookings.find(x => x.id === AppState.ui.highlightedBookingId);
    if (b && b.fechaEntrada) {
      const [y, m] = b.fechaEntrada.split('-');
      AppState.ui.calFechaActual = new Date(parseInt(y, 10), parseInt(m, 10) - 1, 1);
    }
  }
  renderCalendarioPropiedad();
  if (typeof window.renderReservasPropiedad === 'function') window.renderReservasPropiedad();
}

function abrirModalReserva(preselectedPropId = null) {
  if (propertyService.getTemporarioAptProperties().length === 0) {
    mostrarAlerta('Necesitás al menos un alojamiento activo de modalidad temporaria antes de registrar una reserva.', 'Sin alojamientos aptos');
    switchTab('propiedades');
    return;
  }
  poblarSelectsPropiedades();
  const selProp = document.getElementById('res-propiedad');
  if (selProp) {
    if (preselectedPropId && Array.from(selProp.options).some(o => o.value === preselectedPropId && !o.disabled)) {
      selProp.value = preselectedPropId;
    } else {
      const firstEnabled = Array.from(selProp.options).find(o => !o.disabled);
      if (firstEnabled) selProp.value = firstEnabled.value;
    }
  }
  clearFormErrors('form-reserva');
  document.getElementById('res-id').value = '';
  document.getElementById('res-huesped').value = '';
  document.getElementById('res-canal').value = '';
  document.getElementById('res-entrada').value = '';
  document.getElementById('res-salida').value = '';
  const inpCH = document.getElementById('res-cant-huespedes');
  if (inpCH) inpCH.value = 1;
  document.getElementById('res-importe').value = '';
  document.getElementById('reserva-modal-title').textContent = 'Nueva Reserva';
  AppState.ui.resCalFecha = new Date();
  AppState.ui.resCalFecha.setDate(1);
  AppState.ui.resSelectStep = 0;
  document.getElementById('res-entrada-lbl').textContent = formatFechaAR('');
  document.getElementById('res-salida-lbl').textContent = formatFechaAR('');
  renderResCalendario();
  document.getElementById('res-costo-total').value = '';
  setTipoPagoReserva('total');
  actualizarTarifaSugeridaReserva();
  if (typeof window.refreshCustomSelects === 'function') window.refreshCustomSelects();
  document.getElementById('modal-reserva').classList.add('open');

  if (cloudSyncService.getUser()) {
    cloudSyncService.syncAll().catch(() => {});
  }
}

function refreshViewsAfterBookingChange() {
  poblarSelectsPropiedades();
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('propiedades', () => {
    if (typeof window.renderPropiedades === 'function') window.renderPropiedades();
  });
  renderIfActive('reservas', renderReservas);
  renderIfActive('finanzas', renderFinanzasModulo);
  renderIfActive('graficos', renderGraficoDashboard);

  const propModal = document.getElementById('modal-prop-detalle');
  if (propModal && propModal.classList.contains('open')) {
    if (AppState.ui.propDetalleActualId && typeof window.renderInformePropiedad === 'function') {
      window.renderInformePropiedad(AppState.ui.propDetalleActualId);
    }
    renderCalendarioPropiedad();
    if (typeof window.renderReservasPropiedad === 'function') window.renderReservasPropiedad();
  }
  const resModal = document.getElementById('modal-reserva');
  if (resModal && resModal.classList.contains('open')) {
    renderResCalendario();
  }
  const histModal = document.getElementById('modal-historial-reservas');
  if (histModal && histModal.classList.contains('open')) {
    abrirHistorialReservas();
  }
}

function guardarReserva(e) {
  e.preventDefault();
  clearFormErrors('form-reserva');

  const id = document.getElementById('res-id').value || 'res_' + Date.now();
  const propertyId = document.getElementById('res-propiedad').value;
  const huesped = document.getElementById('res-huesped').value.trim();
  const cantHuespedes = parseInt(document.getElementById('res-cant-huespedes')?.value, 10);
  const fechaEntrada = document.getElementById('res-entrada').value;
  const fechaSalida = document.getElementById('res-salida').value;
  const canal = document.getElementById('res-canal').value;
  const rawTotal = document.getElementById('res-costo-total').value;
  const rawSena = document.getElementById('res-importe').value;
  const costoTotal = rawTotal === '' ? 0 : parseFloat(rawTotal);
  const sena = rawSena === '' ? 0 : parseFloat(rawSena);

  let hasError = false;
  const flagError = (fid, msg) => { setFieldError(fid, msg, !hasError); hasError = true; };

  if (!propertyId) flagError('res-propiedad', 'Seleccioná un alojamiento válido.');
  if (Number.isNaN(cantHuespedes) || cantHuespedes < 1) flagError('res-cant-huespedes', 'La cantidad de huéspedes debe ser al menos 1.');
  if (!canal) flagError('res-canal', 'Elegí un canal de reserva.');
  if (Number.isNaN(costoTotal) || costoTotal < 0) flagError('res-costo-total', 'El costo total no puede ser negativo.');

  if (AppState.ui.tipoPagoReserva === 'parcial') {
    if (Number.isNaN(sena) || sena < 0) {
      flagError('res-importe', 'La seña no puede ser negativa.');
    } else if (sena > 0 && costoTotal <= 0) {
      flagError('res-costo-total', 'Ingresá el costo total de la reserva para calcular la seña.');
    } else if (sena > costoTotal) {
      flagError('res-importe', 'La seña no puede ser mayor al costo total de la reserva.');
    }
  }

  if (hasError) return;

  const check = rentalService.validateBooking(propertyId, fechaEntrada, fechaSalida, id);
  if (!check.ok) { mostrarAlerta(check.message, check.title); return; }

  const importeCobrado = (AppState.ui.tipoPagoReserva === 'total') ? costoTotal : Math.max(0, sena);
  const existing = AppState.bookings.find(x => x.id === id);
  const requiereRevision = existing?.origen === 'ical' ? (importeCobrado <= 0 && costoTotal <= 0) : false;
  rentalService.upsert({ id, propertyId, huesped, cantHuespedes, fechaEntrada, fechaSalida, canal, costoTotal, importeCobrado, requiereRevision });
  cerrarModal('modal-reserva');
  refreshViewsAfterBookingChange();

  if (!existing && canal === 'Directo' && cloudSyncService.getUser() && typeof window.abrirEspacioCompartido === 'function') {
    mostrarConfirmacion(
      'Reserva directa guardada. ¿Querés abrir ahora la planilla del Espacio Compartido para enviársela al huésped?',
      () => window.abrirEspacioCompartido(id),
      'Espacio Compartido'
    );
  }
}

function editarReserva(id) {
  const b = AppState.bookings.find(x => x.id === id);
  if (!b) return;
  clearFormErrors('form-reserva');
  document.getElementById('res-id').value = b.id;
  document.getElementById('res-propiedad').value = b.propertyId;
  document.getElementById('res-huesped').value = b.huesped || '';
  const inpCH = document.getElementById('res-cant-huespedes');
  if (inpCH) inpCH.value = b.cantHuespedes || 1;
  document.getElementById('res-entrada').value = b.fechaEntrada;
  document.getElementById('res-salida').value = b.fechaSalida;
  document.getElementById('res-entrada-lbl').textContent = formatFechaAR(b.fechaEntrada);
  document.getElementById('res-salida-lbl').textContent = formatFechaAR(b.fechaSalida);
  if (b.fechaEntrada) {
    const [y, m] = b.fechaEntrada.split('-');
    AppState.ui.resCalFecha = new Date(parseInt(y, 10), parseInt(m, 10) - 1, 1);
  }
  renderResCalendario();
  document.getElementById('res-canal').value = b.canal;
  document.getElementById('res-costo-total').value = b.costoTotal || '';
  document.getElementById('res-importe').value = b.importeCobrado || '';
  const nEd = (b.fechaEntrada && b.fechaSalida) ? calcularNoches(b.fechaEntrada, b.fechaSalida) : 0;
  const inpN = document.getElementById('res-noches');
  if (inpN) inpN.value = nEd;
  const pEd = AppState.properties.find(x => x.id === b.propertyId);
  const inpPr = document.getElementById('res-precio-noche');
  if (inpPr) inpPr.value = (pEd && pEd.tarifaBase) ? pEd.tarifaBase : (nEd > 0 && b.costoTotal ? Math.round(b.costoTotal / nEd) : '');
  const esParcial = (b.costoTotal > 0 && (b.importeCobrado || 0) < b.costoTotal);
  setTipoPagoReserva(esParcial ? 'parcial' : 'total');
  document.getElementById('reserva-modal-title').textContent = 'Editar Reserva';
  AppState.ui.resSelectStep = 0;
  if (typeof window.refreshCustomSelects === 'function') window.refreshCustomSelects();
  document.getElementById('modal-reserva').classList.add('open');
}

function cancelarReserva(id) {
  mostrarConfirmacion('¿Marcar esta reserva como cancelada? Se conservará en el historial pero no computará ocupación, ADR ni ingresos.', () => {
    rentalService.cancel(id);
    if (AppState.ui.highlightedBookingId === id) {
      AppState.ui.highlightedBookingId = null;
    }
    refreshViewsAfterBookingChange();
  }, 'Cancelar Reserva');
}

function eliminarReserva(id) {
  mostrarConfirmacion('¿Eliminar esta reserva? Se conservarán los gastos pero se desvincularán.', () => {
    rentalService.remove(id);
    cloudSyncService.pushDeleteBooking(id);
    if (AppState.ui.highlightedBookingId === id) {
      AppState.ui.highlightedBookingId = null;
    }
    refreshViewsAfterBookingChange();
  }, 'Eliminar Reserva');
}

function renderArchivoTickets() {
  const listEl = document.getElementById('archivo-tickets-list');
  if (!listEl) return;
  const q = (document.getElementById('buscar-ticket-input')?.value || '').trim().toLowerCase();
  const lista = ticketService.obtenerArchivoTickets().filter(t => {
    if (!q) return true;
    return (t.numero || '').toLowerCase().includes(q) ||
      (t.huesped || '').toLowerCase().includes(q) ||
      (t.propiedad || '').toLowerCase().includes(q) ||
      (t.fechaEntrada || '').toLowerCase().includes(q) ||
      (t.texto || '').toLowerCase().includes(q);
  });

  if (lista.length === 0) {
    listEl.innerHTML = '<div class="empty-state" style="padding:1.5rem;">No se encontraron tickets archivados.</div>';
    return;
  }

  listEl.innerHTML = lista.map(t => `
    <div class="list-card" style="padding:0.8rem;">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.5rem;">
        <div>
          <div style="font-weight:800; font-size:0.9rem; color:var(--text-main);">Comprobante N° ${t.numero}</div>
          <div style="font-size:0.78rem; color:var(--text-muted);">${t.propiedad} • ${t.huesped}</div>
          <div style="font-size:0.74rem; color:var(--text-muted);">Entrada: ${t.fechaEntrada} • Emitido: ${t.fechaCreacion}</div>
        </div>
        <div style="display:flex; gap:0.35rem;">
          <button type="button" class="btn btn-secondary btn-sm" onclick="verTicketArchivo('${t.id}')">Ver</button><button type="button" class="btn btn-secondary btn-sm" onclick="copiarTicketArchivo('${t.id}', this)">Copiar</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="eliminarTicketArchivo('${t.id}')">X</button>
        </div>
      </div>
    </div>
  `).join('');
}

const debouncedRenderArchivoTickets = debounce(() => renderArchivoTickets(), 150);

function abrirArchivoTickets() {
  switchTab('billing');
}

function verTicketArchivo(id) {
  const t = ticketService.obtenerArchivoTickets().find(x => x.id === id);
  if (!t) return;
  const optsEl = document.getElementById('ticket-pago-options');
  const antRow = document.getElementById('ticket-anticipo-row');
  const pieRow = document.getElementById('ticket-pie-row');
  const pieInp = document.getElementById('ticket-pie-input');
  if (t.data) {
    AppState.ui.currentTicketData = { ...t.data };
    AppState.ui.currentTicketId = t.id;
    const modo = t.data.tipoPago || (t.data.total > 0 && t.data.senaFinal < t.data.total ? 'anticipo' : 'total');
    AppState.ui.tipoPagoTicket = modo;
    if (optsEl) optsEl.style.display = 'block';
    if (pieRow) pieRow.style.display = 'block';
    if (pieInp) pieInp.value = t.data.pieTicket !== undefined ? t.data.pieTicket : ticketService.obtenerPieTicket();
    sincronizarUITipoPagoTicket(modo, t.data.senaFinal);
  } else {
    AppState.ui.currentTicketData = null;
    AppState.ui.currentTicketId = null;
    if (optsEl) optsEl.style.display = 'none';
    if (antRow) antRow.style.display = 'none';
    if (pieRow) pieRow.style.display = 'none';
  }
  document.getElementById('ticket-texto').value = t.texto;
  const btn = document.getElementById('btn-copiar-ticket');
  if (btn) btn.textContent = 'Copiar Ticket';
  document.getElementById('modal-ticket').classList.add('open');
}

function copiarTicketArchivo(id, btnEl) {
  const t = ticketService.obtenerArchivoTickets().find(x => x.id === id);
  if (!t) return;
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(t.texto).then(() => { if (btnEl) btnEl.textContent = 'Copiado'; });
  }
}

function eliminarTicketArchivo(id) {
  ticketService.eliminarTicketArchivo(id);
  renderArchivoTickets();
}

function generarTicketDesdeForm() {
  clearFormErrors('form-reserva');
  const id = document.getElementById('res-id').value || 'res_' + Date.now();
  const propId = document.getElementById('res-propiedad').value;
  const p = AppState.properties.find(x => x.id === propId);
  const huesped = document.getElementById('res-huesped').value.trim();
  const cantHuespedes = parseInt(document.getElementById('res-cant-huespedes')?.value, 10);
  const fechaEntrada = document.getElementById('res-entrada').value;
  const fechaSalida = document.getElementById('res-salida').value;
  const canal = document.getElementById('res-canal').value;
  const rawTotal = document.getElementById('res-costo-total').value;
  const rawSena = document.getElementById('res-importe').value;
  const total = rawTotal === '' ? 0 : parseFloat(rawTotal);
  const sena = rawSena === '' ? 0 : parseFloat(rawSena);

  let hasError = false;
  const flagError = (fid, msg) => { setFieldError(fid, msg, !hasError); hasError = true; };

  if (!propId) flagError('res-propiedad', 'Seleccioná un alojamiento válido.');
  if (Number.isNaN(cantHuespedes) || cantHuespedes < 1) flagError('res-cant-huespedes', 'La cantidad de huéspedes debe ser al menos 1.');
  if (!canal) flagError('res-canal', 'Elegí un canal de reserva.');
  if (Number.isNaN(total) || total < 0) flagError('res-costo-total', 'El costo total no puede ser negativo.');

  if (AppState.ui.tipoPagoReserva === 'parcial') {
    if (Number.isNaN(sena) || sena < 0) {
      flagError('res-importe', 'La seña no puede ser negativa.');
    } else if (sena > 0 && total <= 0) {
      flagError('res-costo-total', 'Ingresá el costo total de la reserva para calcular la seña.');
    } else if (sena > total) {
      flagError('res-importe', 'La seña no puede superar el costo total de la reserva.');
    }
  }

  if (hasError) return;

  const check = rentalService.validateBooking(propId, fechaEntrada, fechaSalida, id);
  if (!check.ok) {
    mostrarAlerta(check.message, check.title);
    return;
  }

  const noches = calcularNoches(fechaEntrada, fechaSalida);
  const importeCobrado = (AppState.ui.tipoPagoReserva === 'total') ? total : Math.max(0, sena);
  const existing = AppState.bookings.find(x => x.id === id);
  const requiereRevision = existing?.origen === 'ical' ? (importeCobrado <= 0 && total <= 0) : false;
  rentalService.upsert({ id, propertyId: propId, huesped, cantHuespedes, fechaEntrada, fechaSalida, canal, costoTotal: total, importeCobrado, requiereRevision });
  poblarSelectsPropiedades();
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('reservas', renderReservas);
  renderIfActive('finanzas', renderFinanzasModulo);
  cerrarModal('modal-reserva');
  generarTicketReserva(id);
}

function generarTicketReserva(id) {
  switchTab('billing');
  if (typeof window.precargarDocumentoDesdeReserva === 'function') {
    window.precargarDocumentoDesdeReserva(id);
  }
}

function _legacyGenerarTicketReserva(id) {
  const b = AppState.bookings.find(x => x.id === id);
  if (!b) return;
  const p = AppState.properties.find(x => x.id === b.propertyId);
  const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);
  const total = b.costoTotal || b.importeCobrado || 0;
  const sena = b.importeCobrado || 0;

  const compNum = ticketService.obtenerSiguienteNroTicket();
  const fechaHora = ticketService.obtenerFechaHoraTicket();
  const tipoDefault = (total > 0 && sena < total) ? 'anticipo' : 'total';
  abrirModalTicketConDatos({
    bookingId: b.id,
    compNum,
    fechaHora,
    propNombre: p ? p.nombre : 'Propiedad',
    propDireccion: p && p.direccion ? p.direccion : '',
    huesped: b.huesped,
    cantHuespedes: b.cantHuespedes || 1,
    noches,
    fechaEntrada: b.fechaEntrada,
    fechaSalida: b.fechaSalida,
    canal: b.canal,
    total,
    senaFinal: sena
  }, tipoDefault);
}

function sincronizarUITipoPagoTicket(tipo, senaFinal) {
  const btnT = document.getElementById('btn-ticket-pago-total');
  const btnA = document.getElementById('btn-ticket-pago-anticipo');
  const btnS = document.getElementById('btn-ticket-pago-saldo');
  if (btnT) btnT.classList.toggle('active', tipo === 'total');
  if (btnA) btnA.classList.toggle('active', tipo === 'anticipo');
  if (btnS) btnS.classList.toggle('active', tipo === 'saldo');
  const antRow = document.getElementById('ticket-anticipo-row');
  if (antRow) antRow.style.display = (tipo === 'anticipo') ? 'block' : 'none';
  const antInp = document.getElementById('ticket-anticipo-input');
  if (antInp && tipo === 'anticipo') {
    antInp.value = (senaFinal !== undefined && senaFinal !== null) ? senaFinal : '';
  }
}

function abrirModalTicketConDatos(ticketData, tipoDefault) {
  const pieActual = ticketData.pieTicket !== undefined ? ticketData.pieTicket : ticketService.obtenerPieTicket();
  const data = { ...ticketData, tipoPago: tipoDefault, pieTicket: pieActual };
  AppState.ui.currentTicketData = data;
  AppState.ui.tipoPagoTicket = tipoDefault;
  const optsEl = document.getElementById('ticket-pago-options');
  if (optsEl) optsEl.style.display = 'block';
  const pieRow = document.getElementById('ticket-pie-row');
  if (pieRow) pieRow.style.display = 'block';
  const pieInp = document.getElementById('ticket-pie-input');
  if (pieInp) pieInp.value = pieActual;
  sincronizarUITipoPagoTicket(tipoDefault, data.senaFinal);

  const texto = ticketService.buildTicketText(data);
  document.getElementById('ticket-texto').value = texto;
  AppState.ui.currentTicketId = ticketService.guardarTicketEnArchivo(
    data.compNum,
    data.propNombre,
    data.huesped,
    data.fechaEntrada,
    texto,
    { ...data }
  );
  const btn = document.getElementById('btn-copiar-ticket');
  if (btn) btn.textContent = 'Copiar Ticket';
  document.getElementById('modal-ticket').classList.add('open');
}

function setTipoPagoTicket(tipo) {
  const data = AppState.ui.currentTicketData;
  if (!data) return;
  AppState.ui.tipoPagoTicket = tipo;
  data.tipoPago = tipo;
  if (tipo === 'anticipo' && data.total > 0 && (data.senaFinal <= 0 || data.senaFinal >= data.total)) {
    data.senaFinal = Math.round(data.total * 0.30);
  }
  sincronizarUITipoPagoTicket(tipo, data.senaFinal);
  const texto = ticketService.buildTicketText(data);
  document.getElementById('ticket-texto').value = texto;
  ticketService.actualizarTicketEnArchivo(AppState.ui.currentTicketId, texto, { ...data });
  const btn = document.getElementById('btn-copiar-ticket');
  if (btn) btn.textContent = 'Copiar Ticket';
}

function actualizarMontoAnticipoTicket() {
  const data = AppState.ui.currentTicketData;
  if (!data) return;
  const raw = document.getElementById('ticket-anticipo-input')?.value;
  let val = raw === '' ? 0 : parseFloat(raw);
  if (Number.isNaN(val) || val < 0) val = 0;
  if (data.total > 0 && val > data.total) val = data.total;
  data.senaFinal = val;
  data.tipoPago = 'anticipo';
  const texto = ticketService.buildTicketText(data);
  document.getElementById('ticket-texto').value = texto;
  ticketService.actualizarTicketEnArchivo(AppState.ui.currentTicketId, texto, { ...data });
}

function actualizarPieTicket() {
  const data = AppState.ui.currentTicketData;
  const val = document.getElementById('ticket-pie-input')?.value ?? '';
  ticketService.guardarPieTicket(val);
  if (!data) return;
  data.pieTicket = val;
  const texto = ticketService.buildTicketText(data);
  document.getElementById('ticket-texto').value = texto;
  ticketService.actualizarTicketEnArchivo(AppState.ui.currentTicketId, texto, { ...data });
}

function acreditarPagoTicketEnReserva() {
  const data = AppState.ui.currentTicketData;
  if (!data || !data.bookingId) return;
  const b = AppState.bookings.find(x => x.id === data.bookingId);
  if (!b) return;

  const total = b.costoTotal || data.total || b.importeCobrado || 0;
  let nuevoCobrado = b.importeCobrado || 0;

  if (data.tipoPago === 'total' || data.tipoPago === 'saldo') {
    nuevoCobrado = total;
  } else if (data.tipoPago === 'anticipo') {
    nuevoCobrado = total > 0 ? Math.max(0, Math.min(total, data.senaFinal || 0)) : Math.max(0, data.senaFinal || 0);
  }

  rentalService.upsert({
    id: b.id,
    costoTotal: total,
    importeCobrado: nuevoCobrado,
    requiereRevision: false
  });

  poblarSelectsPropiedades();
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('reservas', renderReservas);
  renderIfActive('finanzas', renderFinanzasModulo);
}

function copiarTicket() {
  const ta = document.getElementById('ticket-texto');
  const btn = document.getElementById('btn-copiar-ticket');
  if (!ta) return;
  acreditarPagoTicketEnReserva();
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(ta.value).then(() => { if (btn) btn.textContent = 'Ticket Copiado'; });
  } else {
    ta.select();
    document.execCommand('copy');
    if (btn) btn.textContent = 'Ticket Copiado';
  }
}

function abrirHistorialReservas(propIdFiltro = null) {
  const listEl = document.getElementById('historial-reservas-list');
  if (!listEl) return;
  const hoyStr = toLocalISO();
  const pasadas = AppState.bookings
    .filter(b =>
      b.fechaSalida < hoyStr &&
      b.estado !== 'cancelado' &&
      Number(b.importeCobrado || 0) > 0 &&
      (!propIdFiltro || b.propertyId === propIdFiltro)
    )
    .sort((a, b) => b.fechaSalida.localeCompare(a.fechaSalida));

  if (pasadas.length === 0) {
    listEl.innerHTML = '<div class="empty-state" style="padding:1.5rem;">No hay reservas cobradas y finalizadas en el historial.</div>';
  } else {
    const propMap = new Map(AppState.properties.map(x => [x.id, x]));
    const bookMap = new Map();
    const expByBooking = new Map();
    AppState.expenses.forEach(e => {
      if (!e.bookingId) return;
      let arr = expByBooking.get(e.bookingId);
      if (!arr) { arr = []; expByBooking.set(e.bookingId, arr); }
      arr.push(e);
    });

    let sumIng = 0;
    let sumGas = 0;
    let sumNet = 0;
    const rowsHtml = pasadas.map(b => {
      bookMap.set(b.id, b);
      const p = propMap.get(b.propertyId);
      const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);
      const rent = calcularRentabilidadReserva(b.id, bookMap, expByBooking);
      const propLabel = p ? (p.estadoOperativo === 'archivado' ? p.nombre + ' (Arch.)' : p.nombre) : 'Propiedad';
      const totalRes = b.costoTotal || rent.bruto;
      sumIng += rent.bruto;
      sumGas += rent.totalGastos;
      sumNet += rent.neto;
      return `
        <tr style="cursor:pointer;" onclick="cerrarModal('modal-historial-reservas');editarReserva('${b.id}')" title="Clic para abrir detalles">
          <td><strong>${propLabel}</strong></td>
          <td>${b.huesped || 'Reserva sin nombre'}</td>
          <td>${b.canal || '-'}</td>
          <td>${formatFechaAR(b.fechaEntrada)}</td>
          <td>${formatFechaAR(b.fechaSalida)}</td>
          <td style="text-align:center;">${noches}</td>
          <td style="text-align:right;">${fmtMonto(totalRes)}</td>
          <td style="text-align:right; color:var(--accent-primary); font-weight:700;">${fmtMonto(rent.bruto)}</td>
          <td style="text-align:right; color:var(--color-expense);">${rent.totalGastos > 0 ? '-' + fmtMonto(rent.totalGastos) : '$0'}</td>
          <td style="text-align:right; font-weight:800;">${fmtMonto(rent.neto)}</td>
          <td style="white-space:nowrap;" onclick="event.stopPropagation()">
            <button type="button" class="btn btn-secondary btn-sm" style="padding:0.2rem 0.45rem;font-size:0.72rem;" onclick="cerrarModal('modal-historial-reservas');editarReserva('${b.id}')">Ver</button>
            <button type="button" class="btn btn-secondary btn-sm" style="padding:0.2rem 0.45rem;font-size:0.72rem;" onclick="cerrarModal('modal-historial-reservas');generarTicketReserva('${b.id}')">Ticket</button>
          </td>
        </tr>
      `;
    }).join('');

    listEl.innerHTML = `
      <div style="display:flex; gap:0.75rem; flex-wrap:wrap; margin-bottom:0.75rem; font-size:0.84rem; font-weight:700;">
        <span style="color:var(--text-main);">${pasadas.length} reservas cobradas</span>
        <span style="color:var(--accent-primary);">Pagado: ${fmtMonto(sumIng)}</span>
        <span style="color:var(--color-expense);">Gastos: -${fmtMonto(sumGas)}</span>
        <span style="color:var(--text-main);">Neto: ${fmtMonto(sumNet)}</span>
      </div>
      <div class="excel-table-wrap">
        <table class="excel-table">
          <thead>
            <tr>
              <th>Propiedad</th>
              <th>Huésped</th>
              <th>Canal</th>
              <th>Check-in</th>
              <th>Check-out</th>
              <th style="text-align:center;">Noches</th>
              <th style="text-align:right;">Total</th>
              <th style="text-align:right;">Pagado</th>
              <th style="text-align:right;">Gastos</th>
              <th style="text-align:right;">Neto</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>
    `;
  }
  document.getElementById('modal-historial-reservas').classList.add('open');
}

function descargarTicketImagen() {
  const texto = document.getElementById('ticket-texto')?.value || '';
  if (!texto) return;
  acreditarPagoTicketEnReserva();
  const canvas = ticketService.renderTicketCanvas(texto);
  AppState.ui.lastTicketCanvas = canvas;
  const imgEl = document.getElementById('ticket-img-preview');
  if (imgEl) imgEl.src = canvas.toDataURL('image/png');
  const btnCp = document.getElementById('btn-copiar-img-ticket');
  if (btnCp) btnCp.textContent = 'Copiar Imagen';
  document.getElementById('modal-ticket-imagen').classList.add('open');
}

function bajarTicketImagen() {
  const canvas = AppState.ui.lastTicketCanvas;
  if (!canvas) return;
  const link = document.createElement('a');
  link.download = 'Ticket_RentaRent_' + Date.now().toString().slice(-6) + '.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function copiarTicketImagen(btnEl) {
  const canvas = AppState.ui.lastTicketCanvas;
  if (!canvas) return;
  canvas.toBlob((blob) => {
    if (blob && navigator.clipboard && window.ClipboardItem) {
      navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
        .then(() => { if (btnEl) btnEl.textContent = 'Imagen Copiada'; })
        .catch(() => { bajarTicketImagen(); if (btnEl) btnEl.textContent = 'Descargada (PNG)'; });
    } else {
      bajarTicketImagen();
      if (btnEl) btnEl.textContent = 'Descargada (PNG)';
    }
  }, 'image/png');
}

/* === src/ui/components/contractsListView.js === */
function switchInquilinosSubtab(sub = 'reservas') {
  AppState.ui.inquilinosSubtab = sub;
  const btnRes = document.getElementById('btn-subtab-reservas');
  const btnCon = document.getElementById('btn-subtab-contratos');
  const wrapRes = document.getElementById('subtab-reservas-wrap');
  const wrapCon = document.getElementById('subtab-contratos-wrap');

  if (btnRes) btnRes.classList.toggle('active', sub === 'reservas');
  if (btnCon) btnCon.classList.toggle('active', sub === 'contratos');
  if (wrapRes) wrapRes.style.display = (sub === 'reservas') ? 'block' : 'none';
  if (wrapCon) wrapCon.style.display = (sub === 'contratos') ? 'block' : 'none';

  if (sub === 'contratos') renderContratosTab();
  else renderReservas();
}

function renderContratosTab() {
  const vigEl = document.getElementById('contratos-vigentes-list');
  const arcEl = document.getElementById('contratos-archivados-list');
  const histEl = document.getElementById('contratos-historial-list');
  const mesActual = toLocalISO().substring(0, 7);

  if (vigEl) {
    const vigentes = propertyService.getVisibleProperties().filter(p => p.modalidad === 'largo_plazo');
    if (vigentes.length === 0) {
      vigEl.innerHTML = '<div class="empty-state" style="padding:1.5rem 1rem;">No hay contratos de largo plazo vigentes. Podés asignar uno editando un alojamiento en Mis Alojamientos.</div>';
    } else {
      vigEl.innerHTML = vigentes.map(p => {
        const meses = p.mesesContrato || ((p.aniosContrato || 2) * 12);
        const pagos = Array.isArray(p.pagosMensuales) ? p.pagosMensuales : [];
        const mesPagado = pagos.some(pg => pg.mes === mesActual);
        const totalCobrado = pagos.reduce((s, pg) => s + (pg.monto || 0), 0);
        const ajusteTxt = p.ajusteManual || p.ajusteIndice || 'Manual';
        const dirTxt = p.unidad ? `${p.direccion}, ${p.unidad}` : (p.direccion || '');
        return `
          <div class="list-card">
            <div class="list-card-header">
              <div>
                <div class="list-card-title">${p.nombre}</div>
                <div class="list-card-sub">${dirTxt}</div>
                <div class="list-card-sub" style="margin-top:0.2rem; color:var(--text-main); font-weight:600;">
                  Inquilino: ${p.inquilinoNombre || 'Sin asignar'}${p.inquilinoDni ? ' • DNI/CUIT: ' + p.inquilinoDni : ''}
                </div>
              </div>
              <span class="status-badge ${mesPagado ? 'status-finalizado' : 'status-proximo'}">${mesPagado ? 'Mes al día' : 'Mes pendiente'}</span>
            </div>
            <div class="profit-breakdown">
              <div class="profit-row"><span>Vigencia (${meses}m):</span><span>${p.fechaInicioContrato ? formatFechaAR(p.fechaInicioContrato) : '-'} → ${p.fechaFinContrato ? formatFechaAR(p.fechaFinContrato) : '-'}</span></div>
              <div class="profit-row"><span>Canon mensual:</span><strong>${fmtMonto(p.valorMensual || 0)}</strong></div>
              <div class="profit-row"><span>Ajuste:</span><span>${p.ajusteFrecuencia || 'Semestral'} (${ajusteTxt})</span></div>
              <div class="profit-row net"><span>Cobrado acumulado (${pagos.length} pagos):</span><span>${fmtMonto(totalCobrado)}</span></div>
            </div>
            <div style="display:flex; justify-content:flex-end; gap:0.4rem; flex-wrap:wrap; margin-top:0.35rem;">
              <button type="button" class="btn btn-secondary btn-sm" onclick="abrirModalContratoLP('${p.id}')">Ver / Editar Contrato</button>
              <button type="button" class="btn btn-secondary btn-sm" onclick="abrirModalPropDetalle('${p.id}')">Cobros</button>
              <button type="button" class="btn btn-danger btn-sm" onclick="abrirModalRescindirContrato('${p.id}')">Rescindir Contrato</button>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  if (arcEl) {
    const archivados = [];
    AppState.properties.forEach(p => {
      const arr = Array.isArray(p.contratosArchivados) ? p.contratosArchivados : [];
      arr.forEach(c => {
        archivados.push({
          ...c,
          propId: p.id,
          propNombre: p.nombre || c.propertyName || 'Alojamiento',
          inquilinoNombre: c.inquilinoNombre || p.inquilinoNombre || ''
        });
      });
    });
    (Array.isArray(AppState.freeContracts) ? AppState.freeContracts : []).forEach(c => {
      archivados.push({
        ...c,
        propId: '__free__',
        propNombre: c.propertyName || 'Contrato Libre',
        inquilinoNombre: c.inquilinoNombre || ''
      });
    });

    archivados.sort((a, b) => (b.lockedAt || b.updatedAt || '').localeCompare(a.lockedAt || a.updatedAt || ''));

    if (archivados.length === 0) {
      arcEl.innerHTML = '<div class="empty-state" style="padding:1.25rem 1rem;">No hay contratos bloqueados y archivados todavía.</div>';
    } else {
      arcEl.innerHTML = archivados.map(c => {
        const fechaArch = (c.lockedAt || c.updatedAt || '').substring(0, 10);
        return `
          <div class="list-card">
            <div class="list-card-header">
              <div>
                <div class="list-card-title">🔒 ${c.name || c.propNombre}</div>
                <div class="list-card-sub">${c.propNombre}${c.inquilinoNombre ? ' • Inquilino: ' + c.inquilinoNombre : ''}</div>
                <div class="list-card-sub">Archivado: ${fechaArch ? formatFechaAR(fechaArch) : '-'} • v${c.version || 1}</div>
              </div>
              <span class="status-badge status-finalizado">Bloqueado</span>
            </div>
            <div style="display:flex; justify-content:flex-end; gap:0.4rem; flex-wrap:wrap; margin-top:0.45rem;">
              <button type="button" class="btn btn-primary btn-sm" onclick="abrirContratoArchivadoPDF('${c.propId}', '${c.archiveId}')">📄 Abrir PDF</button>
              <button type="button" class="btn btn-secondary btn-sm" onclick="modificarContratoArchivado('${c.propId}', '${c.archiveId}')">✏️ Modificar</button>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  if (histEl) {
    const historial = [];
    AppState.properties.forEach(p => {
      const arr = Array.isArray(p.contratosHistorial) ? p.contratosHistorial : [];
      arr.forEach(c => {
        historial.push({
          ...c,
          propNombre: p.nombre || c.propertyNombre || 'Alojamiento',
          propArchivada: p.estadoOperativo === 'archivado'
        });
      });
    });

    historial.sort((a, b) => (b.fechaRescision || b.fechaActualizacion || '').localeCompare(a.fechaRescision || a.fechaActualizacion || ''));

    if (historial.length === 0) {
      histEl.innerHTML = '<div class="empty-state" style="padding:1.25rem 1rem;">No hay contratos rescindidos o finalizados en el historial.</div>';
    } else {
      histEl.innerHTML = historial.map(c => {
        const pagos = Array.isArray(c.pagosMensuales) ? c.pagosMensuales : [];
        const totalCobrado = pagos.reduce((s, pg) => s + (pg.monto || 0), 0);
        return `
          <div class="list-card">
            <div class="list-card-header">
              <div>
                <div class="list-card-title">${c.propNombre}${c.propArchivada ? ' <span class="badge-archived">(Archivado)</span>' : ''}</div>
                <div class="list-card-sub">Inquilino: ${c.inquilinoNombre || 'Sin nombre'}${c.inquilinoDni ? ' (' + c.inquilinoDni + ')' : ''}</div>
                <div class="list-card-sub">Vigencia: ${c.fechaInicioContrato ? formatFechaAR(c.fechaInicioContrato) : '-'} → ${c.fechaFinContrato ? formatFechaAR(c.fechaFinContrato) : '-'}</div>
              </div>
              <span class="status-badge status-cancelado">Rescindido</span>
            </div>
            <div class="profit-breakdown">
              <div class="profit-row"><span>Fecha rescisión:</span><strong>${formatFechaAR(c.fechaRescision)}</strong></div>
              <div class="profit-row"><span>Motivo:</span><span>${c.motivo || 'Sin especificar'}</span></div>
              ${c.nota ? `<div class="profit-row"><span>Nota:</span><span>${c.nota}</span></div>` : ''}
              <div class="profit-row net"><span>Total cobrado (${pagos.length} pagos):</span><span>${fmtMonto(totalCobrado)}</span></div>
            </div>
          </div>
        `;
      }).join('');
    }
  }
}

function abrirModalRescindirContrato(propId) {
  const p = propertyService.getById(propId);
  if (!p || p.modalidad !== 'largo_plazo') return;
  clearFormErrors('form-rescindir-contrato');
  document.getElementById('resc-prop-id').value = p.id;
  const infoEl = document.getElementById('resc-info');
  if (infoEl) {
    infoEl.innerHTML = `<strong>${p.nombre}</strong> &bull; Inquilino: <strong>${p.inquilinoNombre || 'Sin asignar'}</strong><br>Inicio del contrato: ${p.fechaInicioContrato ? formatFechaAR(p.fechaInicioContrato) : '-'}`;
  }
  const fechaEl = document.getElementById('resc-fecha');
  if (fechaEl) fechaEl.value = toLocalISO();
  const motEl = document.getElementById('resc-motivo');
  if (motEl) motEl.value = 'Acuerdo mutuo';
  const notaEl = document.getElementById('resc-nota');
  if (notaEl) notaEl.value = '';
  if (typeof window.refreshCustomSelects === 'function') window.refreshCustomSelects();
  document.getElementById('modal-rescindir-contrato').classList.add('open');
}

function confirmarRescisionContrato(e) {
  e.preventDefault();
  clearFormErrors('form-rescindir-contrato');
  const propId = document.getElementById('resc-prop-id').value;
  const fechaRescision = document.getElementById('resc-fecha').value;
  const motivo = document.getElementById('resc-motivo').value;
  const nota = document.getElementById('resc-nota').value.trim();

  const p = propertyService.getById(propId);
  if (!p || p.modalidad !== 'largo_plazo') {
    cerrarModal('modal-rescindir-contrato');
    return;
  }

  if (!fechaRescision) {
    setFieldError('resc-fecha', 'Seleccioná la fecha efectiva de rescisión.');
    return;
  }
  if (p.fechaInicioContrato && fechaRescision < p.fechaInicioContrato) {
    setFieldError('resc-fecha', 'La fecha de rescisión no puede ser anterior al inicio del contrato.');
    return;
  }

  propertyService.rescindirContrato(propId, { fechaRescision, motivo, nota });
  cerrarModal('modal-rescindir-contrato');
  poblarSelectsPropiedades();
  renderContratosTab();
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('propiedades', renderPropiedades);
  renderIfActive('finanzas', renderFinanzasModulo);
  mostrarAlerta(`El contrato de "${p.nombre}" fue rescindido y archivado en el historial. El alojamiento quedó nuevamente disponible.`, 'Contrato Rescindido');
}

/* === src/ui/components/propertiesView.js === */
function getBadgeEstadoPropiedad(estado) {
  if (estado === 'mantenimiento') return '<span class="prop-status-badge mantenimiento">Mantenimiento</span>';
  if (estado === 'archivado') return '<span class="prop-status-badge archivado">Archivado</span>';
  return '<span class="prop-status-badge activa">Activo</span>';
}

function renderReservasPropiedad() {
  const list = document.getElementById('prop-det-reservas');
  if (!list) return;
  const hoyStr = toLocalISO();
  const propBookings = AppState.bookings
    .filter(b => b.propertyId === AppState.ui.propDetalleActualId && b.estado !== 'cancelado' && b.fechaSalida >= hoyStr)
    .sort((a, b) => a.fechaEntrada.localeCompare(b.fechaEntrada));

  if (propBookings.length === 0) {
    list.innerHTML = '<div style="text-align:center;color:var(--text-muted);padding:1rem;font-size:0.85rem;">Sin reservas registradas para este alojamiento.</div>';
    return;
  }

  list.innerHTML = propBookings.map(b => {
    const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);
    const isSel = b.id === AppState.ui.highlightedBookingId;
    return `
      <div class="list-item" onclick="destacarReservaEnCalendario('${b.id}')" style="padding:0.65rem 0.8rem; cursor:pointer; ${isSel ? 'border:1px solid #FFC64F; background:rgba(255,198,79,0.12);' : ''}">
        <div>
          <div style="font-weight:700;font-size:0.88rem;color:var(--text-main);">${b.huesped || 'Reserva sin nombre'}</div>
          <div style="font-size:0.75rem;color:var(--text-muted);">${formatFechaAR(b.fechaEntrada)} → ${formatFechaAR(b.fechaSalida)} (${noches}n) • ${b.canal}</div>
        </div>
        <div style="display:flex; align-items:center; gap:0.45rem; flex-wrap:wrap;">
          <span style="font-weight:800;color:var(--accent-primary);font-size:0.9rem;">${fmtMonto(b.importeCobrado)}</span>
          <button type="button" class="btn btn-secondary btn-sm" style="padding:0.2rem 0.55rem; font-size:0.76rem;" onclick="event.stopPropagation(); cerrarModal('modal-prop-detalle'); irAReservaDesdeDashboard('${b.id}');">Ver reserva</button>
          <button type="button" class="btn btn-secondary btn-sm" style="padding:0.15rem 0.45rem;" title="Generar ticket" onclick="event.stopPropagation(); cerrarModal('modal-prop-detalle'); switchTab('billing'); precargarDocumentoDesdeReserva('${b.id}');">🧾</button>
        </div>
      </div>
    `;
  }).join('');
}

function renderPropiedades() {
  const listEl = document.getElementById('propiedades-list');
  if (!listEl) return;
  const visibles = propertyService.getVisibleProperties();
  if (visibles.length === 0) {
    listEl.innerHTML = '<div class="empty-state">No tenés alojamientos activos o en mantenimiento. Creá tu primera propiedad para empezar.</div>';
    return;
  }

  const hoyG = toLocalISO();
  const bookStats = new Map();
  AppState.bookings.forEach(b => {
    if (b.estado === 'cancelado' || b.fechaSalida < hoyG) return;
    const st = bookStats.get(b.propertyId) || { count: 0, ing: 0 };
    st.count++;
    st.ing += (b.importeCobrado || 0);
    bookStats.set(b.propertyId, st);
  });
  const expStats = new Map();
  AppState.expenses.forEach(e => {
    expStats.set(e.propertyId, (expStats.get(e.propertyId) || 0) + (e.importe || 0));
  });

  listEl.innerHTML = visibles.map(p => {
    const bs = bookStats.get(p.id) || { count: 0, ing: 0 };
    const totalIng = bs.ing;
    const totalGas = expStats.get(p.id) || 0;
    const neto = totalIng - totalGas;
    const dirTxt = p.unidad ? `${p.direccion}, ${p.unidad}` : p.direccion;

    return `
      <div class="list-card">
        <div class="list-card-header">
          <div>
            <div class="list-card-title">${p.nombre}</div>
            <div class="list-card-sub">${p.tipo} &bull; ${dirTxt}</div>
          </div>
          ${getBadgeEstadoPropiedad(p.estadoOperativo)}
        </div>
        <div class="profit-breakdown">
          <div class="profit-row"><span>Reservas Totales:</span> <span>${bs.count}</span></div>
          <div class="profit-row"><span>Ingresos Totales:</span> <span>${fmtMonto(totalIng)}</span></div>
          <div class="profit-row"><span>Gastos Acumulados:</span> <span style="color:var(--color-expense);">-${fmtMonto(totalGas)}</span></div>
          <div class="profit-row net"><span>Ganancia Histórica Neta:</span> <span>${fmtMonto(neto)}</span></div>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:0.4rem; flex-wrap:wrap; margin-top:0.4rem;">
          ${p.modalidad !== 'largo_plazo' ? `<button class="btn btn-secondary btn-sm" onclick="abrirVerificacionPropiedad('${p.id}')">Espacio Compartido</button>` : ''}
          <button class="btn btn-secondary btn-sm" onclick="editarPropiedad('${p.id}')">Editar</button>
          <button class="btn btn-danger btn-sm" onclick="eliminarPropiedad('${p.id}')">Archivar</button>
        </div>
      </div>
    `;
  }).join('');
}

function renderDetalleLargoPlazo(p) {
  const inqBox = document.getElementById('lp-det-inquilino-box');
  const meses = p.mesesContrato || ((p.aniosContrato || 2) * 12);
  const pagos = Array.isArray(p.pagosMensuales) ? p.pagosMensuales : [];
  const totalCobrado = pagos.reduce((s, pg) => s + (pg.monto || 0), 0);
  const potencial = p.ingresoPotencial || ((p.valorMensual || 0) * meses);
  const ajusteTxt = p.ajusteManual || p.ajusteIndice || 'Sin especificar';

  if (inqBox) {
    inqBox.innerHTML = `
      <div class="profit-row"><span>Inquilino:</span><strong>${p.inquilinoNombre || 'Sin asignar'} ${p.inquilinoDni ? '(' + p.inquilinoDni + ')' : ''}</strong></div>
      <div class="profit-row"><span>Contacto:</span><span>${p.inquilinoTel || 'Sin tel.'}${p.inquilinoEmail ? ' • ' + p.inquilinoEmail : ''}</span></div>
      <div class="profit-row"><span>Período (${meses} meses):</span><span>${p.fechaInicioContrato ? formatFechaAR(p.fechaInicioContrato) : '-'} → ${p.fechaFinContrato ? formatFechaAR(p.fechaFinContrato) : '-'}</span></div>
      <div class="profit-row"><span>Ajuste / Depósito:</span><span>${p.ajusteFrecuencia || 'Semestral'} (${ajusteTxt}) • Dep: ${fmtMonto(p.depositoGarantia || 0)}</span></div>
      <div class="profit-row net"><span>Cobrado vs Potencial:</span><span>${fmtMonto(totalCobrado)} / ${fmtMonto(potencial)}</span></div>
    `;
  }

  const mesInp = document.getElementById('lp-pago-mes');
  const montoInp = document.getElementById('lp-pago-monto');
  if (mesInp && !mesInp.value) mesInp.value = toLocalISO().substring(0, 7);
  if (montoInp) montoInp.value = p.valorMensual || '';

  const listEl = document.getElementById('lp-pagos-list');
  if (!listEl) return;
  if (pagos.length === 0) {
    listEl.innerHTML = '<div style="text-align:center;color:var(--text-muted);padding:0.9rem;font-size:0.82rem;">Aún no registraste cobros mensuales para este contrato.</div>';
    return;
  }
  const sorted = [...pagos].sort((a, b) => (b.mes || '').localeCompare(a.mes || ''));
  listEl.innerHTML = sorted.map(pg => `
    <div class="list-item" style="padding:0.55rem 0.75rem;">
      <div>
        <div style="font-weight:700;font-size:0.85rem;color:var(--text-main);">Mes ${pg.mes}</div>
        <div style="font-size:0.74rem;color:var(--text-muted);">Cobrado: ${pg.fechaPago ? formatFechaAR(pg.fechaPago) : '-'}${pg.nota ? ' • ' + pg.nota : ''}</div>
      </div>
      <div style="display:flex;align-items:center;gap:0.5rem;">
        <span style="font-weight:800;color:var(--color-positive);font-size:0.9rem;">${fmtMonto(pg.monto || 0)}</span>
        <button type="button" class="btn btn-secondary btn-sm" style="padding:0.15rem 0.45rem;" title="Generar ticket" onclick="generarTicketPagoLP('${p.id}','${pg.id}')">🧾</button>
        <button type="button" class="btn btn-danger btn-sm" style="padding:0.15rem 0.45rem;" onclick="eliminarPagoMensualLP('${p.id}','${pg.id}')">&times;</button>
      </div>
    </div>
  `).join('');
}

function renderInformePropiedad(propId) {
  const p = propertyService.getById(propId);
  const informeEl = document.getElementById('prop-det-informe');
  if (!p || !informeEl) return;

  const gf = AppState.filters.globalFilter;
  const rango = getRangoFechas(gf.preset, gf.desde, gf.hasta);
  const r = calcularResumenPropiedad(propId, rango.desde, rango.hasta, rango.dias);
  const nextEstado = p.estadoOperativo === 'activo' ? 'mantenimiento' : 'activo';
  const nextLabel = p.estadoOperativo === 'activo' ? 'Poner en Mantenimiento' : 'Marcar como Activo';
  informeEl.innerHTML = `
    <div class="profit-breakdown" style="margin-bottom:0.75rem;">
      ${p.modalidad === 'largo_plazo' ? `<div class="profit-row" style="color:var(--accent-primary);"><span>Contrato Largo Plazo (${p.mesesContrato || ((p.aniosContrato || 2) * 12)} meses):</span><strong>${fmtMonto(p.valorMensual || 0)}/mes • Potencial: ${fmtMonto(p.ingresoPotencial || ((p.valorMensual || 0) * 12 * (p.aniosContrato || 2)))}</strong></div>` : ''}
      <div class="profit-row"><span>Reservas / Noches / Prom.:</span><strong>${r.cantidadReservas} res • ${r.nochesOcupadas}n (${r.promedioEstadia}n/res)</strong></div>
      <div class="profit-row"><span>Ocupación / Rentabilidad:</span><strong>${r.ocupacionPct}% ocup. • ${r.rentabilidadPct}% rent.</strong></div>
      <div class="profit-row"><span>Ingresos Brutos / Comis.:</span><span>${fmtMonto(r.ingresosBrutos)} / -${fmtMonto(r.comisiones)}</span></div>
      <div class="profit-row"><span>Gastos Totales:</span><span style="color:var(--color-expense);">-${fmtMonto(r.gastosTotales)}</span></div>
      ${Object.entries(r.gastosPorCategoria).map(([cat, val]) => `<div class="profit-row" style="font-size:0.76rem;padding-left:0.5rem;"><span>• ${cat}:</span><span style="color:var(--color-expense);">-${fmtMonto(val)}</span></div>`).join('')}<div class="profit-row net"><span>Balance Neto:</span><span>${fmtMonto(r.balanceNeto)}</span></div>
    </div>
    <div style="display:flex;gap:0.35rem;flex-wrap:wrap;margin-bottom:0.75rem;">
      <button type="button" class="btn btn-secondary btn-sm" onclick="cerrarModal('modal-prop-detalle');editarPropiedad('${propId}')">Editar</button>
      ${p.estadoOperativo !== 'archivado' ? `<button type="button" class="btn btn-secondary btn-sm" onclick="cambiarEstadoOperativoPropiedad('${propId}', '${nextEstado}')">${nextLabel}</button>` : ''}
      ${p.estadoOperativo !== 'archivado' ? `<button type="button" class="btn btn-danger btn-sm" onclick="cerrarModal('modal-prop-detalle');eliminarPropiedad('${propId}')">Archivar</button>` : ''}
    </div>
  `;
}

function abrirModalPropDetalle(propId) {
  const p = propertyService.getById(propId);
  if (!p) return;
  AppState.ui.propDetalleActualId = propId;
  AppState.ui.highlightedBookingId = null;
  AppState.ui.calFechaActual = new Date();
  AppState.ui.calFechaActual.setDate(1);

  const detailsEl = document.getElementById('prop-det-details');
  if (detailsEl) detailsEl.open = false;

  const dirTxt = p.unidad ? `${p.direccion || 'Sin dirección'}, ${p.unidad}` : (p.direccion || 'Sin dirección');
  document.getElementById('prop-det-nombre').textContent = p.nombre;
  document.getElementById('prop-det-sub').innerHTML = `${p.tipo || 'Alojamiento'} • ${dirTxt} ${getBadgeEstadoPropiedad(p.estadoOperativo)}`;

  renderInformePropiedad(propId);

  const tarifaInp = document.getElementById('prop-det-tarifa');
  if (tarifaInp) tarifaInp.value = p.tarifaBase || '';

  const btnNueva = document.getElementById('prop-det-nueva-res');
  if (btnNueva) {
    btnNueva.style.display = (p.estadoOperativo === 'activo' && p.modalidad !== 'largo_plazo') ? 'inline-flex' : 'none';
    btnNueva.onclick = () => {
      cerrarModal('modal-prop-detalle');
      abrirModalReserva(propId);
    };
  }

  const btnDel = document.getElementById('prop-det-eliminar');
  if (btnDel) {
    btnDel.style.display = p.estadoOperativo !== 'archivado' ? 'inline-flex' : 'none';
    btnDel.textContent = 'Archivar Alojamiento';
    btnDel.onclick = () => {
      cerrarModal('modal-prop-detalle');
      eliminarPropiedad(propId);
    };
  }

  const tarifaWrap = document.getElementById('prop-det-tarifa-wrap');
  const tempWrap = document.getElementById('prop-det-temporario-wrap');
  const lpWrap = document.getElementById('prop-det-largo-plazo-wrap');
  if (p.modalidad === 'largo_plazo') {
    if (tarifaWrap) tarifaWrap.style.display = 'none';
    if (tempWrap) tempWrap.style.display = 'none';
    if (lpWrap) lpWrap.style.display = 'block';
    renderDetalleLargoPlazo(p);
  } else {
    if (tarifaWrap) tarifaWrap.style.display = 'flex';
    if (tempWrap) tempWrap.style.display = 'flex';
    if (lpWrap) lpWrap.style.display = 'none';
    renderCalendarioPropiedad();
    renderReservasPropiedad();
  }
  document.getElementById('modal-prop-detalle').classList.add('open');
}

function calcularMesesContratoPropiedad() {
  const mesesInput = Math.max(1, parseInt(document.getElementById('prop-meses-contrato')?.value, 10) || 1);
  const fIni = document.getElementById('prop-fecha-inicio')?.value;
  const fFin = document.getElementById('prop-fecha-fin')?.value;
  if (fIni && fFin && fFin > fIni) {
    const [y1, m1, d1] = fIni.split('-').map(Number);
    const [y2, m2, d2] = fFin.split('-').map(Number);
    const meses = (y2 - y1) * 12 + (m2 - m1) + (d2 >= d1 ? 0 : -1);
    if (meses >= 1) return meses;
  }
  return mesesInput;
}

function recalcularIngresoPotencialLargoPlazo(recalcFin = false) {
  const mesesInput = Math.max(1, parseInt(document.getElementById('prop-meses-contrato')?.value, 10) || 1);
  const mensual = Math.max(0, parseFloat(document.getElementById('prop-valor-mensual')?.value) || 0);
  const fIniEl = document.getElementById('prop-fecha-inicio');
  const fFinEl = document.getElementById('prop-fecha-fin');

  if (recalcFin && fIniEl && fIniEl.value && fFinEl) {
    const [y, m, d] = fIniEl.value.split('-').map(Number);
    const finDate = new Date(y, (m - 1) + mesesInput, d);
    const yyyy = finDate.getFullYear();
    const mm = String(finDate.getMonth() + 1).padStart(2, '0');
    const dd = String(finDate.getDate()).padStart(2, '0');
    fFinEl.value = `${yyyy}-${mm}-${dd}`;
  }

  const meses = recalcFin ? mesesInput : calcularMesesContratoPropiedad();
  const ingresoAnual = mensual * Math.min(12, meses);
  const ingresoTotal = mensual * meses;

  const mesesEl = document.getElementById('prop-pot-meses');
  const anualEl = document.getElementById('prop-pot-anual');
  const totalEl = document.getElementById('prop-pot-total');
  const labelAnios = meses >= 12 ? ` (${(meses / 12).toFixed(meses % 12 === 0 ? 0 : 1)} años)` : '';
  if (mesesEl) mesesEl.textContent = `${meses} ${meses === 1 ? 'mes' : 'meses'}${labelAnios}`;
  if (anualEl) anualEl.textContent = fmtMonto(ingresoAnual);
  if (totalEl) totalEl.textContent = fmtMonto(ingresoTotal);
}

function toggleCamposLargoPlazo() {
  const mod = document.getElementById('prop-modalidad')?.value || 'temporario';
  const box = document.getElementById('prop-largo-plazo-fields');
  if (box) box.style.display = (mod === 'largo_plazo') ? 'block' : 'none';
  if (mod === 'largo_plazo') {
    const fIni = document.getElementById('prop-fecha-inicio');
    const fFin = document.getElementById('prop-fecha-fin');
    const recalcFin = fIni && fIni.value && (!fFin || !fFin.value);
    recalcularIngresoPotencialLargoPlazo(recalcFin);
  }
}

async function abrirModalPropiedad() {
  const currentCount = propertyService.getVisibleProperties().length;
  if (currentCount >= 1 && typeof sharedSpaceService !== 'undefined' && typeof sharedSpaceService.getMyPlan === 'function') {
    try {
      const planInfo = await sharedSpaceService.getMyPlan();
      if (currentCount >= planInfo.maxProperties && typeof window.abrirModalPlanAnual === 'function') {
        window.abrirModalPlanAnual(currentCount, planInfo.maxProperties, planInfo.email);
        return;
      }
    } catch (_) {}
  }

  clearFormErrors('form-propiedad');
  document.getElementById('prop-id').value = '';
  document.getElementById('prop-nombre').value = '';
  document.getElementById('prop-direccion').value = '';
  const uniEl = document.getElementById('prop-unidad'); if (uniEl) uniEl.value = '';
  document.getElementById('prop-tipo').value = 'Apartamento';
  const estSel = document.getElementById('prop-estado-operativo'); if (estSel) estSel.value = 'activo';
  const mSel = document.getElementById('prop-modalidad'); if (mSel) mSel.value = 'temporario';
  const mesInp = document.getElementById('prop-meses-contrato'); if (mesInp) mesInp.value = 24;
  const vInp = document.getElementById('prop-valor-mensual'); if (vInp) vInp.value = '';
  const fIni = document.getElementById('prop-fecha-inicio'); if (fIni) fIni.value = toLocalISO();
  const fFin = document.getElementById('prop-fecha-fin'); if (fFin) fFin.value = '';
  const ajSel = document.getElementById('prop-ajuste-frecuencia'); if (ajSel) ajSel.value = 'Semestral';
  const indSel = document.getElementById('prop-ajuste-indice'); if (indSel) indSel.value = 'ICL';
  const manInp = document.getElementById('prop-ajuste-manual'); if (manInp) manInp.value = '';
  const depInp = document.getElementById('prop-deposito'); if (depInp) depInp.value = '';
  const iNom = document.getElementById('prop-inq-nombre'); if (iNom) iNom.value = '';
  const iDni = document.getElementById('prop-inq-dni'); if (iDni) iDni.value = '';
  const iTel = document.getElementById('prop-inq-tel'); if (iTel) iTel.value = '';
  const iMail = document.getElementById('prop-inq-email'); if (iMail) iMail.value = '';
  toggleCamposLargoPlazo();
  document.getElementById('prop-modal-title').textContent = 'Nuevo Alojamiento';
  if (typeof window.refreshCustomSelects === 'function') window.refreshCustomSelects();
  document.getElementById('modal-propiedad').classList.add('open');
}

function guardarPropiedad(e) {
  e.preventDefault();
  clearFormErrors('form-propiedad');

  const rawId = document.getElementById('prop-id').value;
  const id = rawId || 'prop_' + Date.now();
  const nombre = document.getElementById('prop-nombre').value.trim();
  const direccion = document.getElementById('prop-direccion').value.trim();
  const unidad = (document.getElementById('prop-unidad')?.value || '').trim();
  const tipo = document.getElementById('prop-tipo').value;
  const estadoOperativo = document.getElementById('prop-estado-operativo')?.value || 'activo';
  const modalidad = document.getElementById('prop-modalidad')?.value || 'temporario';
  const mesesContrato = parseInt(document.getElementById('prop-meses-contrato')?.value, 10) || 0;
  const valorMensual = parseFloat(document.getElementById('prop-valor-mensual')?.value) || 0;
  const fechaInicioContrato = document.getElementById('prop-fecha-inicio')?.value || '';
  const fechaFinContrato = document.getElementById('prop-fecha-fin')?.value || '';
  const ajusteFrecuencia = document.getElementById('prop-ajuste-frecuencia')?.value || 'Semestral';
  const ajusteIndiceEl = document.getElementById('prop-ajuste-indice');
  const ajusteManualEl = document.getElementById('prop-ajuste-manual');
  const ajusteManual = (ajusteManualEl ? ajusteManualEl.value : (ajusteIndiceEl?.value || '')).trim();
  const depositoGarantia = parseFloat(document.getElementById('prop-deposito')?.value) || 0;
  const inquilinoNombre = (document.getElementById('prop-inq-nombre')?.value || '').trim();
  const inquilinoDni = (document.getElementById('prop-inq-dni')?.value || '').trim();
  const inquilinoTel = (document.getElementById('prop-inq-tel')?.value || '').trim();
  const inquilinoEmail = (document.getElementById('prop-inq-email')?.value || '').trim();

  let hasError = false;
  const flagError = (fieldId, msg) => {
    setFieldError(fieldId, msg, !hasError);
    hasError = true;
  };

  if (!nombre) flagError('prop-nombre', 'Ingresá el nombre del alojamiento.');
  if (!direccion) flagError('prop-direccion', 'Ingresá la dirección o ubicación del inmueble.');

  if (direccion) {
    const uniq = validarUnicidadPropiedad(AppState.properties, { id, direccion, unidad });
    if (!uniq.ok) {
      flagError('prop-direccion', uniq.message);
      if (document.getElementById('prop-unidad')) {
        setFieldError('prop-unidad', 'Combinación Dirección + Unidad duplicada.', false);
      }
    }
  }

  if (modalidad === 'largo_plazo') {
    if (estadoOperativo === 'mantenimiento') {
      flagError('prop-estado-operativo', 'Un alojamiento en mantenimiento no puede recibir ni mantener un contrato activo.');
    }
    if (mesesContrato < 1) {
      flagError('prop-meses-contrato', 'La duración debe ser de al menos 1 mes.');
    }
    if (valorMensual <= 0) {
      flagError('prop-valor-mensual', 'Ingresá un valor de alquiler mensual mayor a 0.');
    }
    if (depositoGarantia < 0) {
      flagError('prop-deposito', 'El depósito en garantía no puede ser negativo.');
    }
    if (!fechaInicioContrato) {
      flagError('prop-fecha-inicio', 'Ingresá la fecha de inicio del contrato.');
    }
    if (!fechaFinContrato) {
      flagError('prop-fecha-fin', 'Ingresá la fecha de fin del contrato.');
    } else if (!validarFechasContratoLP(modalidad, fechaInicioContrato, fechaFinContrato)) {
      flagError('prop-fecha-fin', 'La fecha de fin del contrato debe ser posterior a la fecha de inicio.');
    }

    if (rawId && fechaInicioContrato && fechaFinContrato && fechaFinContrato > fechaInicioContrato) {
      const conflictos = conflictoReservasEnContrato(id, fechaInicioContrato, fechaFinContrato);
      if (conflictos.length > 0) {
        const detalle = conflictos
          .slice(0, 3)
          .map(b => `${b.huesped || 'Reserva'} (${formatFechaAR(b.fechaEntrada)} al ${formatFechaAR(b.fechaSalida)})`)
          .join(', ');
        flagError('prop-modalidad', `Existen ${conflictos.length} reserva(s) temporaria(s) dentro del período del contrato: ${detalle}.`);
      }
    }

    if (!inquilinoNombre) {
      flagError('prop-inq-nombre', 'Ingresá el nombre y apellido del inquilino.');
    }
    if (inquilinoDni) {
      const dCheck = validarDniOCuit(inquilinoDni);
      if (!dCheck.ok) flagError('prop-inq-dni', dCheck.message);
    }
    if (inquilinoTel) {
      const tCheck = validarTelefono(inquilinoTel);
      if (!tCheck.ok) flagError('prop-inq-tel', tCheck.message);
    }
    if (inquilinoEmail) {
      const eCheck = validarEmail(inquilinoEmail);
      if (!eCheck.ok) flagError('prop-inq-email', eCheck.message);
    }
  }

  if (hasError) return;

  const meses = calcularMesesContratoPropiedad();
  const ingresoPotencial = modalidad === 'largo_plazo' ? valorMensual * meses : 0;
  const existing = propertyService.getById(id) || {};

  propertyService.upsert({
    tarifaBase: 0,
    notas: '',
    pagosMensuales: [],
    contratosHistorial: [],
    ...existing,
    id,
    nombre,
    direccion,
    unidad,
    tipo,
    estadoOperativo,
    activa: estadoOperativo === 'activo',
    modalidad,
    mesesContrato: Math.max(1, mesesContrato || meses),
    aniosContrato: Math.max(1, Math.round(meses / 12)),
    valorMensual: Math.max(0, valorMensual),
    fechaInicioContrato,
    fechaFinContrato,
    ajusteFrecuencia,
    ajusteManual,
    ajusteIndice: ajusteManual || existing.ajusteIndice || '',
    depositoGarantia: Math.max(0, depositoGarantia),
    inquilinoNombre,
    inquilinoDni,
    inquilinoTel,
    inquilinoEmail,
    ingresoPotencial
  });

  cerrarModal('modal-propiedad');
  poblarSelectsPropiedades();
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('propiedades', renderPropiedades);
  if (typeof window.renderReservas === 'function') renderIfActive('reservas', window.renderReservas);
}

function editarPropiedad(id) {
  const p = propertyService.getById(id);
  if (!p) return;
  clearFormErrors('form-propiedad');
  const mesesDef = p.mesesContrato || ((p.aniosContrato || 2) * 12);
  document.getElementById('prop-id').value = p.id;
  document.getElementById('prop-nombre').value = p.nombre;
  document.getElementById('prop-direccion').value = p.direccion || '';
  const uniEl = document.getElementById('prop-unidad'); if (uniEl) uniEl.value = p.unidad || '';
  document.getElementById('prop-tipo').value = p.tipo || 'Apartamento';
  const estSel = document.getElementById('prop-estado-operativo');
  if (estSel) estSel.value = p.estadoOperativo === 'mantenimiento' ? 'mantenimiento' : 'activo';
  const mSel = document.getElementById('prop-modalidad'); if (mSel) mSel.value = p.modalidad || 'temporario';
  const mesInp = document.getElementById('prop-meses-contrato'); if (mesInp) mesInp.value = mesesDef;
  const vInp = document.getElementById('prop-valor-mensual'); if (vInp) vInp.value = p.valorMensual || '';
  const fIni = document.getElementById('prop-fecha-inicio'); if (fIni) fIni.value = p.fechaInicioContrato || toLocalISO();
  const fFin = document.getElementById('prop-fecha-fin'); if (fFin) fFin.value = p.fechaFinContrato || '';
  const ajSel = document.getElementById('prop-ajuste-frecuencia'); if (ajSel) ajSel.value = p.ajusteFrecuencia || 'Semestral';
  const indSel = document.getElementById('prop-ajuste-indice'); if (indSel) indSel.value = p.ajusteIndice || 'ICL';
  const manInp = document.getElementById('prop-ajuste-manual'); if (manInp) manInp.value = p.ajusteManual ?? p.ajusteIndice ?? '';
  const depInp = document.getElementById('prop-deposito'); if (depInp) depInp.value = p.depositoGarantia || '';
  const iNom = document.getElementById('prop-inq-nombre'); if (iNom) iNom.value = p.inquilinoNombre || '';
  const iDni = document.getElementById('prop-inq-dni'); if (iDni) iDni.value = p.inquilinoDni || '';
  const iTel = document.getElementById('prop-inq-tel'); if (iTel) iTel.value = p.inquilinoTel || '';
  const iMail = document.getElementById('prop-inq-email'); if (iMail) iMail.value = p.inquilinoEmail || '';
  toggleCamposLargoPlazo();
  recalcularIngresoPotencialLargoPlazo(!p.fechaFinContrato);
  document.getElementById('prop-modal-title').textContent = 'Editar Alojamiento';
  if (typeof window.refreshCustomSelects === 'function') window.refreshCustomSelects();
  document.getElementById('modal-propiedad').classList.add('open');
}

function eliminarPropiedad(id) {
  mostrarConfirmacion(
    '¿Archivar este alojamiento? Dejará de estar operativo y no aparecerá para nuevas reservas, pero se conservarán todas sus reservas, gastos e historial en Finanzas y Estadísticas.',
    () => {
      propertyService.archive(id);
      poblarSelectsPropiedades();
      renderIfActive('dashboard', renderDashboard);
      renderIfActive('propiedades', renderPropiedades);
      if (typeof window.renderReservas === 'function') renderIfActive('reservas', window.renderReservas);
    },
    'Archivar Alojamiento'
  );
}

function cambiarEstadoOperativoPropiedad(id, estado) {
  const p = propertyService.getById(id);
  if (!p) return;
  if (estado === 'mantenimiento' && p.modalidad === 'largo_plazo') {
    mostrarAlerta('Este alojamiento tiene un contrato de largo plazo vigente. Rescindilo antes de pasarlo a mantenimiento.', 'Contrato activo');
    return;
  }
  propertyService.setEstadoOperativo(id, estado);
  poblarSelectsPropiedades();
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('propiedades', renderPropiedades);
  abrirModalPropDetalle(id);
}

function toggleEstadoPropiedad(id) {
  const p = propertyService.getById(id);
  if (!p) return;
  const next = p.estadoOperativo === 'activo' ? 'mantenimiento' : 'activo';
  cambiarEstadoOperativoPropiedad(id, next);
}

function guardarTarifaPropiedad() {
  const raw = document.getElementById('prop-det-tarifa')?.value;
  const val = parseFloat(raw);
  if (raw !== '' && (Number.isNaN(val) || val < 0)) {
    mostrarAlerta('Ingresá una tarifa válida mayor o igual a 0.', 'Tarifa inválida');
    return;
  }
  const p = propertyService.setBaseRate(AppState.ui.propDetalleActualId, val || 0);
  if (!p) return;
  mostrarAlerta('Tarifa sugerida guardada: ' + fmtMonto(p.tarifaBase) + ' / noche', 'Tarifa Actualizada');
}

function onCambioTipoPagoLP() {
  const p = propertyService.getById(AppState.ui.propDetalleActualId);
  if (!p) return;
  const tipo = document.getElementById('lp-pago-tipo')?.value || 'Alquiler mensual';
  const montoInp = document.getElementById('lp-pago-monto');
  const notaInp = document.getElementById('lp-pago-nota');
  if (montoInp) {
    if (tipo === 'Depósito de garantía') {
      montoInp.value = p.depositoGarantia || '';
    } else if (tipo === 'Alquiler mensual') {
      montoInp.value = p.valorMensual || '';
    } else {
      montoInp.value = '';
    }
  }
  if (notaInp && tipo === 'Adicional') {
    notaInp.focus();
  }
}

function registrarPagoMensualLP() {
  const tipo = document.getElementById('lp-pago-tipo')?.value || 'Alquiler mensual';
  const mes = document.getElementById('lp-pago-mes')?.value;
  const monto = parseFloat(document.getElementById('lp-pago-monto')?.value) || 0;
  const notaRaw = (document.getElementById('lp-pago-nota')?.value || '').trim();
  const nota = tipo === 'Alquiler mensual'
    ? notaRaw
    : (notaRaw ? `${tipo} — ${notaRaw}` : tipo);
  if (!mes || monto <= 0) {
    mostrarAlerta('Ingresá un mes y un monto válido mayor a 0.', 'Datos incompletos');
    return;
  }
  const p = propertyService.addMonthlyPayment(AppState.ui.propDetalleActualId, mes, monto, nota);
  if (!p) return;
  const newPayment = Array.isArray(p.pagosMensuales) ? p.pagosMensuales[p.pagosMensuales.length - 1] : null;
  const tipoSel = document.getElementById('lp-pago-tipo');
  if (tipoSel) tipoSel.value = 'Alquiler mensual';
  const notaInp = document.getElementById('lp-pago-nota');
  if (notaInp) notaInp.value = '';
  renderDetalleLargoPlazo(p);
  renderGiftcards();
  renderPropiedades();

  if (newPayment) {
    const draft = billingService.buildDraftFromLongTerm(p.id, newPayment.id);
    if (draft) {
      const saved = billingService.upsert(draft);
      if (typeof window.renderBillingHistory === 'function') window.renderBillingHistory();
      if (typeof window.abrirModalTicketBilling === 'function') {
        window.abrirModalTicketBilling(saved.id, {
          propId: p.id,
          pagoId: newPayment.id,
          tipo,
          mes,
          monto,
          notaRaw
        });
      }
    }
  }
}

function eliminarPagoMensualLP(propId, pagoId) {
  const p = propertyService.removeMonthlyPayment(propId, pagoId);
  if (!p) return;
  renderDetalleLargoPlazo(p);
  renderGiftcards();
  renderPropiedades();
}

function generarTicketPagoLP(propId, pagoId = null) {
  const targetPropId = propId || AppState.ui.propDetalleActualId;
  if (!targetPropId) return;
  if (pagoId) {
    const draft = billingService.buildDraftFromLongTerm(targetPropId, pagoId);
    if (draft) {
      const saved = billingService.upsert(draft);
      if (typeof window.renderBillingHistory === 'function') window.renderBillingHistory();
      if (typeof window.abrirModalTicketBilling === 'function') window.abrirModalTicketBilling(saved.id);
      return;
    }
  }
  if (typeof window.cerrarModal === 'function') window.cerrarModal('modal-prop-detalle');
  if (typeof window.switchTab === 'function') window.switchTab('billing');
  if (typeof window.precargarDocumentoDesdeLargoPlazo === 'function') {
    window.precargarDocumentoDesdeLargoPlazo(targetPropId, null);
  }
}

function mostrarInfoAjusteManual() {
  const modal = document.getElementById('modal-info-indices');
  if (modal) {
    modal.classList.add('open');
  } else {
    mostrarAlerta(
      'RentaRent funciona 100% offline, por lo que no calcula automáticamente índices de ajuste (ICL/IPC) que puedan desfasarse con el tiempo.\n\nPodés consultar las fuentes oficiales vigentes e ingresar manualmente el porcentaje o criterio pactado:\n• ICL (BCRA): https://www.bcra.gob.ar\n• IPC (INDEC): https://www.indec.gob.ar',
      'Ajuste Manual e Índices Oficiales'
    );
  }
}

/* === src/ui/components/contractBuilderView.js === */
const DEFAULT_CHECKED_CLAUSES = new Set([
  'SECURITY_DEPOSIT',
  'MAX_OCCUPANTS',
  'AUTO_RENEWAL',
  'CONDOMINIUM_RULES'
]);

const DOC_TYPE_LABELS = {
  LEASE_RESIDENTIAL: 'Contrato Vivienda',
  LEASE_COMMERCIAL: 'Contrato Comercial',
  LEASE_TEMPORARY: 'Contrato Temporario',
  HANDOVER_ACT: 'Acta de Entrega',
  RETURN_ACT: 'Acta de Devolución'
};

const FREE_PROP_ID = '__free__';
const MAX_ATTACHMENT_BYTES = Math.round(1.5 * 1024 * 1024);
let currentContractAttachments = [];
let currentFreeDraftDoc = null;

function getContractContextProperty(propId = AppState.ui.contratoPropIdActual) {
  if (!propId || propId === FREE_PROP_ID) {
    const getV = (id) => (document.getElementById(id)?.value || '').trim();
    const meses = Math.max(1, parseInt(getV('con-libre-meses'), 10) || 12);
    return {
      id: FREE_PROP_ID,
      isFreeMode: true,
      nombre: getV('con-nombre') || 'Contrato Libre',
      direccion: getV('con-libre-direccion') || '',
      tipo: 'Inmueble',
      valorMensual: Number(getV('con-libre-monto')) || 0,
      fechaInicioContrato: getV('con-libre-inicio') || '',
      fechaFinContrato: getV('con-libre-fin') || '',
      mesesContrato: meses,
      aniosContrato: Math.max(1, Math.round(meses / 12)),
      ajusteFrecuencia: 'Semestral',
      ajusteManual: '',
      ajusteIndice: '',
      depositoGarantia: 0,
      inquilinoNombre: getV('con-libre-inq-nombre') || '',
      inquilinoDni: getV('con-libre-inq-dni') || '',
      inquilinoEmail: getV('con-inq-email') || ''
    };
  }
  return propertyService.getById(propId);
}

function poblarSelectPropiedadesContrato(selectedPropId) {
  const sel = document.getElementById('con-prop-select');
  const libreBox = document.getElementById('con-libre-fields');
  const isFree = !selectedPropId || selectedPropId === FREE_PROP_ID;
  if (sel) {
    const props = propertyService.getVisibleProperties();
    sel.innerHTML = '<option value="">📝 Modo Libre (sin propiedad vinculada)</option>' +
      props.map(pr => `<option value="${pr.id}">🏠 ${pr.nombre}</option>`).join('');
    sel.value = isFree ? '' : selectedPropId;
  }
  if (libreBox) {
    libreBox.style.display = isFree ? 'block' : 'none';
  }
}

function onCambioPropiedadContratoLP() {
  const sel = document.getElementById('con-prop-select');
  const val = sel ? sel.value : '';
  abrirModalContratoLP(val || FREE_PROP_ID);
}

function abrirMotorContratosLibre() {
  abrirModalContratoLP(FREE_PROP_ID);
}

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function openAttachmentDataUrl(att) {
  if (!att?.dataUrl) return;
  try {
    const parts = att.dataUrl.split(',');
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : (att.type || 'application/octet-stream');
    const bstr = atob(parts[1] || '');
    const u8arr = new Uint8Array(bstr.length);
    for (let i = 0; i < bstr.length; i++) u8arr[i] = bstr.charCodeAt(i);
    const blob = new Blob([u8arr], { type: mime });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, '_blank');
    if (!win) {
      const a = document.createElement('a');
      a.href = url;
      a.download = att.name || 'documento';
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (err) {
    mostrarAlerta('No se pudo abrir el documento adjunto.', 'Error al abrir adjunto');
  }
}

function renderAdjuntosContratoLP() {
  const wrap = document.getElementById('con-adjuntos-list');
  if (!wrap) return;
  wrap.innerHTML = '';
  if (currentContractAttachments.length === 0) {
    const empty = document.createElement('div');
    empty.style.cssText = 'font-size:0.75rem; color:var(--text-muted);';
    empty.textContent = 'No hay documentos respaldatorios adjuntos.';
    wrap.appendChild(empty);
    return;
  }

  const locked = isCurrentContractLocked();
  currentContractAttachments.forEach(att => {
    const row = document.createElement('div');
    row.className = 'con-subcard';
    row.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:0.5rem; flex-wrap:wrap;';

    const info = document.createElement('div');
    info.style.cssText = 'display:flex; align-items:center; gap:0.4rem; min-width:0; flex:1;';
    const icon = document.createElement('span');
    icon.textContent = att.type === 'application/pdf' ? '📄' : '🖼️';
    const nameEl = document.createElement('span');
    nameEl.style.cssText = 'font-size:0.78rem; font-weight:600; color:var(--text-main); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;';
    nameEl.textContent = `${att.name || 'Documento'} (${formatBytes(att.size || 0)})`;
    info.appendChild(icon);
    info.appendChild(nameEl);

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex; gap:0.35rem;';

    const btnView = document.createElement('button');
    btnView.type = 'button';
    btnView.className = 'btn btn-secondary btn-sm';
    btnView.dataset.allowLocked = 'true';
    btnView.textContent = '👁️ Ver';
    btnView.onclick = () => verAdjuntoContratoLP(att.id);
    actions.appendChild(btnView);

    if (!locked) {
      const btnDel = document.createElement('button');
      btnDel.type = 'button';
      btnDel.className = 'btn btn-danger btn-sm';
      btnDel.textContent = '✕';
      btnDel.title = 'Quitar adjunto';
      btnDel.onclick = () => quitarAdjuntoContratoLP(att.id);
      actions.appendChild(btnDel);
    }

    row.appendChild(info);
    row.appendChild(actions);
    wrap.appendChild(row);
  });
}

function agregarAdjuntosContratoLP(fileList) {
  if (isCurrentContractLocked() || !fileList || fileList.length === 0) return;
  const files = Array.from(fileList);
  const rejected = [];

  files.forEach(file => {
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
    const isImg = file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif)$/i.test(file.name || '');
    if (!isPdf && !isImg) {
      rejected.push(`${file.name}: formato no permitido (solo PDF o imagen).`);
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      rejected.push(`${file.name}: supera el máximo de 1,5 MB.`);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      currentContractAttachments.push({
        id: 'att_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
        name: file.name,
        type: file.type || (isPdf ? 'application/pdf' : 'image/png'),
        size: file.size,
        dataUrl: String(reader.result || ''),
        addedAt: new Date().toISOString()
      });
      renderAdjuntosContratoLP();
      const p = propertyService.getById(AppState.ui.contratoPropIdActual);
      if (p?.contractDocument && !AppState.ui.editingArchivedContractId) {
        p.contractDocument.attachments = currentContractAttachments.map(a => ({ ...a }));
        AppState.saveCoreDebounced();
      }
      setContractStatus('● Cambios sin guardar', true);
    };
    reader.readAsDataURL(file);
  });

  if (rejected.length > 0) {
    mostrarAlerta(rejected.join('\n'), 'Adjuntos no válidos');
  }
}

function quitarAdjuntoContratoLP(id) {
  if (isCurrentContractLocked()) return;
  currentContractAttachments = currentContractAttachments.filter(a => a.id !== id);
  renderAdjuntosContratoLP();
  const p = propertyService.getById(AppState.ui.contratoPropIdActual);
  if (p?.contractDocument && !AppState.ui.editingArchivedContractId) {
    p.contractDocument.attachments = currentContractAttachments.map(a => ({ ...a }));
    AppState.saveCoreDebounced();
  }
  setContractStatus('● Cambios sin guardar', true);
}

function verAdjuntoContratoLP(id) {
  const att = currentContractAttachments.find(a => a.id === id);
  if (att) openAttachmentDataUrl(att);
}

function getDefaultContractName(p, docType = 'LEASE_RESIDENTIAL') {
  const label = DOC_TYPE_LABELS[docType] || 'Contrato';
  return `${label} - ${p?.nombre || 'Alquiler'}`;
}

function leerClausulasAdicionalesUI() {
  const wrap = document.getElementById('con-clausulas-extra-list');
  if (!wrap) return [];
  return Array.from(wrap.querySelectorAll('.con-extra-item')).map(el => ({
    clauseId: 'CUSTOM_CLAUSE',
    enabled: true,
    variables: {
      title: (el.querySelector('.con-extra-titulo')?.value || '').trim(),
      body: (el.querySelector('.con-extra-texto')?.value || '').trim()
    }
  }));
}

function leerInventoryItemsUI() {
  const wrap = document.getElementById('con-inventory-list');
  if (!wrap) return [];
  return Array.from(wrap.querySelectorAll('.con-inv-item')).map((row, idx) =>
    inventoryService.normalizeItem({
      name: row.querySelector('.con-inv-name')?.value,
      category: row.querySelector('.con-inv-cat')?.value,
      condition: row.querySelector('.con-inv-cond')?.value,
      loaned: row.querySelector('.con-inv-loaned')?.checked,
      returnNoticeDays: row.querySelector('.con-inv-days')?.value
    }, idx)
  ).filter(it => it.name);
}

function leerFormContratoUI(p) {
  const getV = (id) => (document.getElementById(id)?.value || '').trim();
  const pagoDesde = Math.max(1, parseInt(getV('con-pago-desde'), 10) || 1);
  const pagoHasta = Math.max(pagoDesde, parseInt(getV('con-pago-hasta'), 10) || 10);
  const ocupantes = Math.max(1, parseInt(getV('con-ocupantes'), 10) || 3);

  const locador = {
    ciudad: getV('con-ciudad'),
    nombre: getV('con-locador-nombre'),
    dni: getV('con-locador-dni'),
    cuit: getV('con-locador-cuit'),
    domicilio: getV('con-locador-domicilio'),
    email: getV('con-locador-email'),
    banco: getV('con-banco'),
    cbu: getV('con-cbu')
  };
  storageService.save(STORAGE_KEYS.LOCADOR, locador);

  const checkboxClauses = Array.from(document.querySelectorAll('.con-clause-chk')).map(chk => {
    const cid = chk.dataset.clause;
    const vars = {};
    if (cid === 'MAX_OCCUPANTS') vars.maxOccupants = ocupantes;
    if (cid === 'SECURITY_DEPOSIT') { vars.amount = p.depositoGarantia || 0; vars.currency = 'ARS'; }
    if (cid === 'PROPERTY_FOR_SALE') vars.noticeDays = 60;
    if (cid === 'PRECARIOUS_PARKING') vars.revokeHours = 48;
    if (cid === 'COMMODITY_LOAN') vars.defaultReturnNoticeDays = 10;
    if (cid === 'AUTO_RENEWAL') vars.nonRenewalNoticeDays = 60;
    if (cid === 'ELECTRONIC_SIGNATURE') { vars.lawRef = 'Ley 25.506 Art. 5'; vars.ccycnRef = 'Arts. 286 y 288'; }
    return { clauseId: cid, enabled: chk.checked, variables: vars };
  });

  const fiadorBox = document.getElementById('con-fiador-box');
  if (fiadorBox) {
    const hasGar = checkboxClauses.some(c => (c.clauseId === 'GUARANTOR_PERSON' || c.clauseId === 'GUARANTY_PROPERTY') && c.enabled);
    fiadorBox.style.display = hasGar ? 'block' : 'none';
  }

  return {
    docType: getV('con-tipo') || 'LEASE_RESIDENTIAL',
    documentName: getV('con-nombre'),
    tipoIntereses: getV('con-intereses') || 'BNA_ACTIVE_RATE',
    pagoDesde,
    pagoHasta,
    ocupantes,
    locador,
    inquilino: { cuit: getV('con-inq-cuit'), email: getV('con-inq-email') },
    fiador: { nombre: getV('con-fiador-nombre'), dni: getV('con-fiador-dni'), domicilio: getV('con-fiador-domicilio') },
    checkboxClauses,
    customClauses: leerClausulasAdicionalesUI(),
    inventoryItems: leerInventoryItemsUI(),
    attachments: currentContractAttachments.map(a => ({ ...a }))
  };
}

function setContractStatus(text, isUnsaved = false) {
  const el = document.getElementById('con-saved-status');
  if (!el) return;
  el.textContent = text || '';
  el.style.color = isUnsaved ? 'var(--color-warning-text)' : 'var(--accent-primary)';
}

function isCurrentContractLocked() {
  if (AppState.ui.editingArchivedContractId) return false;
  if (!AppState.ui.contratoPropIdActual || AppState.ui.contratoPropIdActual === FREE_PROP_ID) return false;
  const p = propertyService.getById(AppState.ui.contratoPropIdActual);
  return Boolean(p?.contractDocument?.metadata?.isLocked);
}

function applyContractLockUI(isLocked) {
  const modal = document.getElementById('modal-contrato-lp');
  if (!modal) return;
  const body = modal.querySelector('.modal-body');
  if (body) {
    body.querySelectorAll('input, select, textarea, button').forEach(el => {
      if (el.id === 'contrato-lp-texto') {
        el.readOnly = isLocked;
      } else {
        el.disabled = isLocked;
      }
    });
  }
  const btnSave = document.getElementById('btn-guardar-contrato-lp');
  const btnRegen = document.getElementById('btn-regenerar-contrato-lp');
  const btnLock = document.getElementById('btn-bloquear-contrato-lp');
  const btnAdj = document.getElementById('btn-con-adjuntar');
  if (btnSave) btnSave.disabled = isLocked;
  if (btnRegen) btnRegen.disabled = isLocked;
  if (btnAdj) btnAdj.disabled = isLocked;
  if (btnLock) {
    btnLock.textContent = isLocked ? '🔓 Desbloquear' : '🔒 Finalizar / Bloquear';
  }
  if (typeof window.refreshCustomSelects === 'function') {
    window.refreshCustomSelects(modal);
  }
  if (isLocked) {
    setContractStatus('🔒 Contrato finalizado (solo lectura)', false);
  }
}

function marcarContratoEditadoManualLP() {
  if (isCurrentContractLocked()) return;
  setContractStatus('● Cambios sin guardar', true);
}

function generarTextoContratoLP(immediateSave = false, forceResetManual = false) {
  const p = getContractContextProperty();
  if (!p || isCurrentContractLocked()) return;
  const formInput = leerFormContratoUI(p);
  const doc = buildContractDocument(p, formInput);
  doc.hasManualEdits = false;
  doc.renderedText = DOCUMENT_RENDERER.render(doc);
  if (p.isFreeMode) {
    currentFreeDraftDoc = doc;
  } else if (!AppState.ui.editingArchivedContractId) {
    p.contractDocument = doc;
    if (immediateSave) AppState.saveCore();
    else AppState.saveCoreDebounced();
  }

  const ta = document.getElementById('contrato-lp-texto');
  if (ta) ta.value = doc.renderedText;
  setContractStatus(forceResetManual ? '✓ Regenerado desde plantilla' : '', false);
}

function buildValidatedContractDoc(p) {
  const ta = document.getElementById('contrato-lp-texto');
  if (!p || !ta) return { ok: false };

  const modalEl = document.getElementById('modal-contrato-lp');
  clearFormErrors(modalEl);

  const getV = (id) => (document.getElementById(id)?.value || '').trim();
  const errors = [];
  const check = (id, res) => {
    if (!res.ok) {
      setFieldError(id, res.message, errors.length === 0);
      errors.push(res.message);
    }
  };

  const locDni = getV('con-locador-dni');
  const locCuit = getV('con-locador-cuit');
  const locEmail = getV('con-locador-email');
  const inqCuit = getV('con-inq-cuit');
  const inqEmail = getV('con-inq-email');
  const fiaDni = getV('con-fiador-dni');
  const pagoDesde = parseInt(getV('con-pago-desde'), 10);
  const pagoHasta = parseInt(getV('con-pago-hasta'), 10);
  const ocupantes = parseInt(getV('con-ocupantes'), 10);

  if (locDni) check('con-locador-dni', validarDni(locDni));
  if (locCuit) check('con-locador-cuit', validarCuit(locCuit));
  if (locEmail) check('con-locador-email', validarEmail(locEmail));
  if (inqCuit) check('con-inq-cuit', validarCuit(inqCuit));
  if (inqEmail) check('con-inq-email', validarEmail(inqEmail));
  if (fiaDni) check('con-fiador-dni', validarDniOCuit(fiaDni));

  if (Number.isNaN(pagoDesde) || pagoDesde < 1 || pagoDesde > 28) {
    check('con-pago-desde', { ok: false, message: 'El día inicial de pago debe estar entre 1 y 28.' });
  }
  if (Number.isNaN(pagoHasta) || pagoHasta < 1 || pagoHasta > 31 || (!Number.isNaN(pagoDesde) && pagoHasta < pagoDesde)) {
    check('con-pago-hasta', { ok: false, message: 'El día límite de pago debe ser mayor o igual al inicial (máx. 31).' });
  }
  if (Number.isNaN(ocupantes) || ocupantes < 1 || ocupantes > 20) {
    check('con-ocupantes', { ok: false, message: 'La cantidad máxima de ocupantes debe estar entre 1 y 20.' });
  }

  if (errors.length > 0) {
    mostrarAlerta('Revisá los campos marcados en rojo antes de guardar:\n• ' + errors.join('\n• '), 'Validación de contrato');
    return { ok: false };
  }

  const doc = buildContractDocument(p, leerFormContratoUI(p));
  doc.renderedText = ta.value;
  doc.hasManualEdits = true;
  doc.metadata.updatedAt = new Date().toISOString();
  return { ok: true, doc };
}

function archiveContractDocument(p, doc, { overwriteArchiveId = null, customName = '' } = {}) {
  const targetList = p.isFreeMode
    ? (Array.isArray(AppState.freeContracts) ? AppState.freeContracts : (AppState.freeContracts = []))
    : (Array.isArray(p.contratosArchivados) ? p.contratosArchivados : (p.contratosArchivados = []));
  const nowISO = new Date().toISOString();
  const archivedDoc = JSON.parse(JSON.stringify(doc));
  const resolvedName = (
    customName ||
    archivedDoc.metadata?.documentName ||
    getDefaultContractName(p, archivedDoc.metadata?.documentType)
  ).trim();

  archivedDoc.metadata.isLocked = true;
  archivedDoc.metadata.status = 'FINALIZED';
  archivedDoc.metadata.lockedAt = nowISO;
  archivedDoc.metadata.updatedAt = nowISO;
  archivedDoc.metadata.documentName = resolvedName;

  const existingIdx = overwriteArchiveId
    ? targetList.findIndex(item => item.archiveId === overwriteArchiveId)
    : -1;

  if (existingIdx >= 0) {
    const prev = targetList[existingIdx];
    const nextVersion = (prev.version || 1) + 1;
    archivedDoc.metadata.archiveId = overwriteArchiveId;
    archivedDoc.metadata.version = nextVersion;
    targetList[existingIdx] = {
      ...prev,
      name: resolvedName,
      propertyId: p.id,
      propertyName: p.isFreeMode ? 'Contrato Libre' : (p.nombre || prev.propertyName || 'Alojamiento'),
      inquilinoNombre: p.inquilinoNombre || prev.inquilinoNombre || '',
      documentType: archivedDoc.metadata.documentType,
      documentNumber: archivedDoc.metadata.documentNumber,
      version: nextVersion,
      lockedAt: nowISO,
      updatedAt: nowISO,
      document: archivedDoc
    };
  } else {
    const archiveId = 'arc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    archivedDoc.metadata.archiveId = archiveId;
    if (!overwriteArchiveId) {
      archivedDoc.metadata.documentId = 'doc_' + p.id + '_' + Date.now();
      archivedDoc.metadata.version = 1;
    }
    targetList.unshift({
      archiveId,
      name: resolvedName,
      propertyId: p.id,
      propertyName: p.isFreeMode ? 'Contrato Libre' : (p.nombre || 'Alojamiento'),
      inquilinoNombre: p.inquilinoNombre || '',
      documentType: archivedDoc.metadata.documentType,
      documentNumber: archivedDoc.metadata.documentNumber,
      version: archivedDoc.metadata.version || 1,
      lockedAt: nowISO,
      updatedAt: nowISO,
      document: archivedDoc
    });
  }

  if (p.isFreeMode) {
    currentFreeDraftDoc = null;
    AppState.saveFreeContracts();
  } else {
    p.contractDocument = JSON.parse(JSON.stringify(archivedDoc));
    p.fechaActualizacion = nowISO;
    AppState.saveCore();
  }
}

function finalizeAndCloseEditor(p) {
  AppState.ui.editingArchivedContractId = null;
  cerrarModal('modal-contrato-lp');
  renderContratosTab();
  if (typeof window.renderDetalleLargoPlazo === 'function' && AppState.ui.propDetalleActualId === p.id) {
    window.renderDetalleLargoPlazo(p);
  }
}

function promptOverwriteOrSaveAs(p, doc, archiveId) {
  const modal = document.getElementById('modal-contrato-guardar-como');
  const nameInp = document.getElementById('con-guardar-como-nombre');
  const btnOverwrite = document.getElementById('btn-con-sobreescribir');
  const btnSaveAs = document.getElementById('btn-con-guardar-otro');
  if (!modal || !nameInp || !btnOverwrite || !btnSaveAs) return;

  const archivedPool = p.isFreeMode ? (AppState.freeContracts || []) : (p.contratosArchivados || []);
  const existing = archivedPool.find(item => item.archiveId === archiveId);
  const baseName = doc.metadata?.documentName || existing?.name || getDefaultContractName(p, doc.metadata?.documentType);
  nameInp.value = `${baseName} (copia)`;

  btnOverwrite.onclick = () => {
    cerrarModal('modal-contrato-guardar-como');
    archiveContractDocument(p, doc, { overwriteArchiveId: archiveId, customName: baseName });
    finalizeAndCloseEditor(p);
    mostrarAlerta(`El contrato "${baseName}" fue sobreescrito y archivado. Podés abrirlo en PDF desde Contratos Archivados.`, 'Contrato actualizado');
  };

  btnSaveAs.onclick = () => {
    const newName = (nameInp.value || '').trim();
    if (!newName) {
      mostrarAlerta('Ingresá un nombre para guardar el nuevo contrato.', 'Nombre requerido');
      nameInp.focus();
      return;
    }
    cerrarModal('modal-contrato-guardar-como');
    archiveContractDocument(p, doc, { overwriteArchiveId: null, customName: newName });
    finalizeAndCloseEditor(p);
    mostrarAlerta(`El contrato se archivó como "${newName}". Podés abrirlo en PDF desde Contratos Archivados.`, 'Contrato guardado');
  };

  modal.classList.add('open');
}

function guardarCambiosContratoLP({ silent = false } = {}) {
  const p = getContractContextProperty();
  if (!p) return false;
  if (isCurrentContractLocked()) {
    if (!silent) mostrarAlerta('El contrato está bloqueado. Desbloquealo primero si necesitás editarlo.', 'Contrato bloqueado');
    return false;
  }

  const res = buildValidatedContractDoc(p);
  if (!res.ok) return false;

  if (AppState.ui.editingArchivedContractId && !silent) {
    promptOverwriteOrSaveAs(p, res.doc, AppState.ui.editingArchivedContractId);
    return true;
  }

  if (p.isFreeMode) {
    currentFreeDraftDoc = res.doc;
  } else if (!AppState.ui.editingArchivedContractId) {
    p.contractDocument = res.doc;
    p.fechaActualizacion = res.doc.metadata.updatedAt;
    AppState.saveCore();
  }

  setContractStatus('✓ Cambios guardados', false);
  if (!silent) {
    mostrarAlerta('Los cambios del contrato se guardaron correctamente.', 'Contrato guardado');
  }
  return true;
}

function toggleBloqueoContratoLP() {
  const p = getContractContextProperty();
  if (!p) return;

  if (AppState.ui.editingArchivedContractId) {
    const res = buildValidatedContractDoc(p);
    if (!res.ok) return;
    promptOverwriteOrSaveAs(p, res.doc, AppState.ui.editingArchivedContractId);
    return;
  }

  const currentlyLocked = !p.isFreeMode && Boolean(p.contractDocument?.metadata?.isLocked);

  if (currentlyLocked) {
    mostrarConfirmacion(
      '¿Desbloquear este contrato para volver a editarlo?',
      () => {
        if (!p.contractDocument) return;
        const nowISO = new Date().toISOString();
        p.contractDocument.metadata.isLocked = false;
        p.contractDocument.metadata.status = 'DRAFT';
        p.contractDocument.metadata.lockedAt = null;
        p.contractDocument.metadata.updatedAt = nowISO;
        p.fechaActualizacion = nowISO;
        AppState.saveCore();
        applyContractLockUI(false);
        setContractStatus('✓ Contrato desbloqueado', false);
      },
      'Desbloquear contrato'
    );
    return;
  }

  const res = buildValidatedContractDoc(p);
  if (!res.ok) return;
  if (p.isFreeMode) {
    currentFreeDraftDoc = res.doc;
  } else {
    p.contractDocument = res.doc;
    p.fechaActualizacion = res.doc.metadata.updatedAt;
    AppState.saveCore();
  }

  mostrarConfirmacion(
    '¿Finalizar y bloquear este contrato? Se archivará sin vista previa y podrás abrirlo como PDF o modificarlo desde Contratos Archivados.',
    () => {
      const targetDoc = p.isFreeMode ? currentFreeDraftDoc : p.contractDocument;
      if (!targetDoc) return;
      archiveContractDocument(p, targetDoc, {
        overwriteArchiveId: targetDoc.metadata?.archiveId || null,
        customName: targetDoc.metadata?.documentName || ''
      });
      finalizeAndCloseEditor(p);
      mostrarAlerta('El contrato fue completado, bloqueado y archivado. Podés abrirlo en PDF desde Contratos Archivados.', 'Contrato archivado');
    },
    'Finalizar y archivar contrato'
  );
}

function agregarClausulaAdicionalLP(titulo = '', texto = '', regen = true) {
  if (regen && isCurrentContractLocked()) return;
  const wrap = document.getElementById('con-clausulas-extra-list');
  if (!wrap) return;
  const item = document.createElement('div');
  item.className = 'con-extra-item con-subcard';
  item.innerHTML = `
    <div style="display:flex; gap:0.4rem; align-items:center; margin-bottom:0.4rem;">
      <input type="text" class="form-control con-extra-titulo" placeholder="Título opcional (ej: MASCOTAS, COCHERA)" style="font-size:0.78rem;" />
      <button type="button" class="btn btn-danger btn-sm" onclick="quitarClausulaAdicionalLP(this)" title="Quitar cláusula">✕</button>
    </div>
    <textarea class="form-control con-extra-texto" rows="2" placeholder="Escribí aquí el contenido de la cláusula adicional..." style="font-size:0.78rem; resize:vertical;"></textarea>
  `;
  const tInp = item.querySelector('.con-extra-titulo');
  const txtInp = item.querySelector('.con-extra-texto');
  if (tInp) { tInp.value = titulo; tInp.addEventListener('input', () => generarTextoContratoLP()); }
  if (txtInp) { txtInp.value = texto; txtInp.addEventListener('input', () => generarTextoContratoLP()); }
  wrap.appendChild(item);
  if (regen) generarTextoContratoLP();
}

function quitarClausulaAdicionalLP(btn) {
  if (isCurrentContractLocked()) return;
  const item = btn?.closest('.con-extra-item');
  if (item) item.remove();
  generarTextoContratoLP();
}

function agregarItemInventarioLP(preset = {}, regen = true) {
  if (regen && isCurrentContractLocked()) return;
  const wrap = document.getElementById('con-inventory-list');
  if (!wrap) return;
  const row = document.createElement('div');
  row.className = 'con-inv-item con-subcard';
  row.innerHTML = `
    <div style="display:flex; gap:0.35rem; align-items:center; flex-wrap:wrap;">
      <input type="text" class="form-control con-inv-name" placeholder="Ej: Cocina Morelli / Mesa comedor" style="flex:2; min-width:140px; font-size:0.78rem;" />
      <select class="form-control con-inv-cat" style="flex:1; min-width:105px; font-size:0.76rem;">
        <option value="furniture">Mueble</option>
        <option value="appliance">Artefacto</option>
        <option value="fixture">Instalación</option>
        <option value="keys">Llaves</option>
        <option value="other">Otro</option>
      </select>
      <select class="form-control con-inv-cond" style="flex:1; min-width:95px; font-size:0.76rem;">
        <option value="Muy bueno">Muy bueno</option>
        <option value="Excelente">Excelente</option>
        <option value="Bueno">Bueno</option>
        <option value="Regular">Regular</option>
      </select>
      <button type="button" class="btn btn-danger btn-sm" onclick="quitarItemInventarioLP(this)">✕</button>
    </div>
    <div style="display:flex; gap:0.6rem; align-items:center; margin-top:0.35rem; font-size:0.75rem; color:var(--text-muted);">
      <label style="display:flex; align-items:center; gap:0.35rem; cursor:pointer;">
        <input type="checkbox" class="con-inv-loaned" /> En comodato (préstamo de uso)
      </label>
      <label style="display:flex; align-items:center; gap:0.3rem;">
        Restitución (días): <input type="number" min="1" max="90" class="form-control con-inv-days" value="10" style="width:60px; padding:0.2rem 0.35rem; font-size:0.75rem;" />
      </label>
    </div>
  `;
  row.querySelector('.con-inv-name').value = preset.name || '';
  row.querySelector('.con-inv-cat').value = preset.category || 'furniture';
  row.querySelector('.con-inv-cond').value = preset.condition || 'Muy bueno';
  row.querySelector('.con-inv-loaned').checked = Boolean(preset.loaned);
  row.querySelector('.con-inv-days').value = preset.returnNoticeDays || 10;

  row.querySelectorAll('input, select').forEach(el => {
    el.addEventListener(el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input', () => generarTextoContratoLP());
  });
  wrap.appendChild(row);
  if (typeof window.refreshCustomSelects === 'function') window.refreshCustomSelects(row);
  if (regen) generarTextoContratoLP();
}

function quitarItemInventarioLP(btn) {
  if (isCurrentContractLocked()) return;
  const row = btn?.closest('.con-inv-item');
  if (row) row.remove();
  generarTextoContratoLP();
}

function abrirModalContratoLP(propId, archiveId = null) {
  const resolvedPropId = propId || AppState.ui.propDetalleActualId || FREE_PROP_ID;
  AppState.ui.contratoPropIdActual = resolvedPropId;
  AppState.ui.editingArchivedContractId = archiveId || null;
  poblarSelectPropiedadesContrato(resolvedPropId);
  const p = getContractContextProperty(resolvedPropId);
  if (!p) return;

  const modalEl = document.getElementById('modal-contrato-lp');
  if (modalEl) clearFormErrors(modalEl);

  const savedLoc = storageService.load(STORAGE_KEYS.LOCADOR, {}) || {};
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
  setVal('con-ciudad', savedLoc.ciudad);
  setVal('con-locador-nombre', savedLoc.nombre);
  setVal('con-locador-dni', savedLoc.dni);
  setVal('con-locador-cuit', savedLoc.cuit);
  setVal('con-locador-domicilio', savedLoc.domicilio);
  setVal('con-locador-email', savedLoc.email);
  setVal('con-banco', savedLoc.banco);
  setVal('con-cbu', savedLoc.cbu);

  let doc = null;
  if (archiveId) {
    const pool = p.isFreeMode ? (AppState.freeContracts || []) : (p.contratosArchivados || []);
    const archivedEntry = pool.find(item => item.archiveId === archiveId);
    if (archivedEntry?.document) {
      doc = JSON.parse(JSON.stringify(archivedEntry.document));
      doc.metadata = { ...doc.metadata, isLocked: false };
      if (!doc.metadata.documentName && archivedEntry.name) {
        doc.metadata.documentName = archivedEntry.name;
      }
    }
  } else if (!p.isFreeMode) {
    doc = p.contractDocument || null;
  } else {
    currentFreeDraftDoc = null;
  }

  if (p.isFreeMode) {
    const ten = doc?.parties?.tenants?.[0];
    setVal('con-libre-direccion', doc?.property?.address?.street || '');
    setVal('con-libre-monto', doc?.financials?.monthlyRent || '');
    setVal('con-libre-inq-nombre', ten?.fullName && !ten.fullName.startsWith('[') ? ten.fullName : '');
    const tenDni = ten?.taxIds?.find(t => t.type === 'DNI')?.value || '';
    setVal('con-libre-inq-dni', tenDni && !tenDni.startsWith('[') ? tenDni : '');
    setVal('con-libre-inicio', doc?.contractConfig?.term?.startDate || '');
    setVal('con-libre-fin', doc?.contractConfig?.term?.endDate || '');
    const mesesEl = document.getElementById('con-libre-meses');
    if (mesesEl) mesesEl.value = doc?.contractConfig?.term?.durationMonths || 12;
  }

  const setEl = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };

  const invWrap = document.getElementById('con-inventory-list');
  const extWrap = document.getElementById('con-clausulas-extra-list');
  if (invWrap) invWrap.innerHTML = '';
  if (extWrap) extWrap.innerHTML = '';

  if (doc) {
    const docType = doc.metadata?.documentType || 'LEASE_RESIDENTIAL';
    setEl('con-tipo', docType);
    setEl('con-nombre', doc.metadata?.documentName || getDefaultContractName(p, docType));
    setEl('con-intereses', doc.financials?.lateInterest?.type || 'BNA_ACTIVE_RATE');
    const ten = doc.parties?.tenants?.[0];
    const tenCuit = ten?.taxIds?.find(t => t.type === 'CUIT' || t.type === 'CUIL')?.value || '';
    setEl('con-inq-cuit', tenCuit);
    setEl('con-inq-email', ten?.email || p.inquilinoEmail || '');
    setEl('con-pago-desde', doc.financials?.paymentWindow?.fromDay || 1);
    setEl('con-pago-hasta', doc.financials?.paymentWindow?.toDay || 10);
    const maxOccClause = (doc.clauses || []).find(c => c.clauseId === 'MAX_OCCUPANTS');
    setEl('con-ocupantes', maxOccClause?.variables?.maxOccupants || 3);

    const gParty = doc.parties?.guarantors?.[0];
    setEl('con-fiador-nombre', gParty?.fullName || '');
    setEl('con-fiador-dni', gParty?.taxIds?.[0]?.value || '');
    setEl('con-fiador-domicilio', gParty?.legalAddress || '');

    const enabledMap = new Map((doc.clauses || []).filter(c => c.clauseId !== 'CUSTOM_CLAUSE').map(c => [c.clauseId, Boolean(c.enabled)]));
    document.querySelectorAll('.con-clause-chk').forEach(chk => {
      const cid = chk.dataset.clause;
      chk.checked = enabledMap.has(cid) ? enabledMap.get(cid) : DEFAULT_CHECKED_CLAUSES.has(cid);
    });
    (doc.inventory?.items || []).forEach(it => agregarItemInventarioLP(it, false));
    (doc.clauses || []).filter(c => c.clauseId === 'CUSTOM_CLAUSE').forEach(c =>
      agregarClausulaAdicionalLP(c.variables?.title || '', c.variables?.body || '', false)
    );
  } else {
    setEl('con-tipo', 'LEASE_RESIDENTIAL');
    setEl('con-nombre', getDefaultContractName(p, 'LEASE_RESIDENTIAL'));
    setEl('con-intereses', 'BNA_ACTIVE_RATE');
    setEl('con-inq-cuit', '');
    setEl('con-inq-email', p.inquilinoEmail || '');
    setEl('con-pago-desde', 1);
    setEl('con-pago-hasta', 10);
    setEl('con-ocupantes', 3);
    setEl('con-fiador-nombre', '');
    setEl('con-fiador-dni', '');
    setEl('con-fiador-domicilio', '');
    document.querySelectorAll('.con-clause-chk').forEach(chk => {
      chk.checked = DEFAULT_CHECKED_CLAUSES.has(chk.dataset.clause);
    });
    const fiadorBox = document.getElementById('con-fiador-box');
    if (fiadorBox) fiadorBox.style.display = 'none';
  }

  currentContractAttachments = Array.isArray(doc?.attachments)
    ? doc.attachments.map(a => ({ ...a }))
    : [];

  if (doc && (doc.hasManualEdits || doc.metadata?.isLocked || archiveId) && typeof doc.renderedText === 'string' && doc.renderedText.trim()) {
    const fiadorBox = document.getElementById('con-fiador-box');
    if (fiadorBox) {
      const hasGar = (doc.clauses || []).some(c => (c.clauseId === 'GUARANTOR_PERSON' || c.clauseId === 'GUARANTY_PROPERTY') && c.enabled);
      fiadorBox.style.display = hasGar ? 'block' : 'none';
    }
    const ta = document.getElementById('contrato-lp-texto');
    if (ta) ta.value = doc.renderedText;
    setContractStatus(archiveId ? '✏️ Editando contrato archivado' : '✓ Texto personalizado guardado', false);
  } else {
    generarTextoContratoLP(true, false);
  }
  applyContractLockUI(Boolean(!archiveId && doc?.metadata?.isLocked));
  renderAdjuntosContratoLP();
  if (modalEl) modalEl.classList.add('open');
}

function abrirModalPdfContrato(propId, archiveId = null) {
  const isFree = propId === FREE_PROP_ID;
  const p = isFree ? { id: FREE_PROP_ID, nombre: 'Contrato Libre', isFreeMode: true } : propertyService.getById(propId || AppState.ui.propDetalleActualId);
  if (!p) return;

  const archivedList = isFree
    ? (Array.isArray(AppState.freeContracts) ? AppState.freeContracts : [])
    : (Array.isArray(p.contratosArchivados) ? p.contratosArchivados : []);
  const targetArchiveId = archiveId || p.contractDocument?.metadata?.archiveId || null;
  const entry = targetArchiveId
    ? archivedList.find(item => item.archiveId === targetArchiveId)
    : (p.contractDocument?.metadata?.isLocked && archivedList.length > 0 ? archivedList[0] : null);

  const doc = entry?.document || p.contractDocument;
  const text = doc?.renderedText || '';
  if (!text) {
    mostrarAlerta('No se encontró el texto del contrato para visualizar.', 'Contrato no disponible');
    return;
  }

  const titleEl = document.getElementById('pdf-viewer-title');
  const contentEl = document.getElementById('pdf-viewer-content');
  const btnMod = document.getElementById('btn-pdf-viewer-modificar');
  const btnImp = document.getElementById('btn-pdf-viewer-imprimir');
  const modal = document.getElementById('modal-contrato-pdf-viewer');
  if (!modal || !contentEl) return;

  const docName = doc?.metadata?.documentName || entry?.name || p.nombre || 'Contrato';
  if (titleEl) titleEl.textContent = `📄 ${docName} (Solo lectura)`;
  contentEl.textContent = text;

  const adjWrap = document.getElementById('pdf-viewer-adjuntos');
  const attachments = Array.isArray(doc?.attachments) ? doc.attachments : [];
  if (adjWrap) {
    adjWrap.innerHTML = '';
    if (attachments.length > 0) {
      adjWrap.style.display = 'flex';
      const label = document.createElement('span');
      label.style.cssText = 'font-size:0.76rem; font-weight:700; color:var(--text-muted); margin-right:0.25rem;';
      label.textContent = '📎 Respaldos:';
      adjWrap.appendChild(label);
      attachments.forEach(att => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn btn-secondary btn-sm';
        btn.textContent = `${att.type === 'application/pdf' ? '📄' : '🖼️'} ${att.name || 'Adjunto'}`;
        btn.onclick = () => openAttachmentDataUrl(att);
        adjWrap.appendChild(btn);
      });
    } else {
      adjWrap.style.display = 'none';
    }
  }

  if (btnMod) {
    btnMod.onclick = () => {
      cerrarModal('modal-contrato-pdf-viewer');
      if (entry?.archiveId) {
        modificarContratoArchivado(p.id, entry.archiveId);
      } else {
        if (p.contractDocument?.metadata?.isLocked) {
          p.contractDocument.metadata.isLocked = false;
          p.contractDocument.metadata.status = 'DRAFT';
          AppState.saveCore();
        }
        abrirModalContratoLP(p.id);
      }
    };
  }

  if (btnImp) {
    btnImp.onclick = () => pdfExporter.printPdf(text);
  }

  modal.classList.add('open');
}

function abrirContratoDesdeGiftcard(propId) {
  const p = propertyService.getById(propId);
  if (!p) return;
  const isLocked = Boolean(p.contractDocument?.metadata?.isLocked);
  if (isLocked) {
    abrirModalPdfContrato(p.id, p.contractDocument?.metadata?.archiveId || null);
    return;
  }
  if (!p.contractDocument && Array.isArray(p.contratosArchivados) && p.contratosArchivados.length > 0) {
    abrirModalPdfContrato(p.id, p.contratosArchivados[0].archiveId);
    return;
  }
  abrirModalContratoLP(p.id);
}

function abrirContratoArchivadoPDF(propId, archiveId) {
  abrirModalPdfContrato(propId, archiveId);
}

function modificarContratoArchivado(propId, archiveId) {
  abrirModalContratoLP(propId, archiveId);
}

function exportarContratoJSON() {
  const p = propertyService.getById(AppState.ui.contratoPropIdActual);
  if (!p) return;
  const ta = document.getElementById('contrato-lp-texto');
  if (p.contractDocument?.metadata?.isLocked) {
    pdfExporter.downloadJson(p.contractDocument, p.nombre);
    return;
  }
  if (p.contractDocument?.hasManualEdits && ta) {
    const doc = buildContractDocument(p, leerFormContratoUI(p));
    doc.renderedText = ta.value;
    doc.hasManualEdits = true;
    p.contractDocument = doc;
    AppState.saveCore();
  } else {
    generarTextoContratoLP(true, false);
  }
  pdfExporter.downloadJson(p.contractDocument, p.nombre);
}

function copiarContratoLP() {
  const ta = document.getElementById('contrato-lp-texto');
  if (!ta) return;
  pdfExporter.copyText(
    ta.value,
    () => mostrarAlerta('Contrato copiado al portapapeles.', 'Copiado'),
    () => { ta.select(); document.execCommand('copy'); }
  );
}

function descargarContratoLP() {
  const ta = document.getElementById('contrato-lp-texto');
  const p = propertyService.getById(AppState.ui.contratoPropIdActual);
  if (!ta) return;
  pdfExporter.downloadTxt(ta.value, p?.nombre);
}

function imprimirContratoLP() {
  const ta = document.getElementById('contrato-lp-texto');
  if (!ta) return;
  pdfExporter.printPdf(ta.value);
}

/* === src/ui/components/cloudSyncView.js === */
let _authMode = 'login';

function refreshAllViewsAfterCloudSync() {
  poblarSelectsPropiedades();
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('propiedades', renderPropiedades);
  renderIfActive('reservas', () => {
    if (AppState.ui.inquilinosSubtab === 'contratos') renderContratosTab();
    else renderReservas();
  });
  renderIfActive('gastos', renderGastos);
  renderIfActive('finanzas', renderFinanzasModulo);
  renderIfActive('graficos', renderGraficoDashboard);

  const propModal = document.getElementById('modal-prop-detalle');
  if (propModal && propModal.classList.contains('open')) {
    if (AppState.ui.propDetalleActualId) renderInformePropiedad(AppState.ui.propDetalleActualId);
    renderCalendarioPropiedad();
    renderReservasPropiedad();
  }
  const histModal = document.getElementById('modal-historial-reservas');
  if (histModal && histModal.classList.contains('open')) {
    abrirHistorialReservas();
  }
  const resModal = document.getElementById('modal-reserva');
  if (resModal && resModal.classList.contains('open')) {
    onCambioPropiedadReserva({ preservePricing: true });
  }
  const icalModal = document.getElementById('modal-ical-sync');
  if (icalModal && icalModal.classList.contains('open')) {
    renderIcalSyncPanel();
  }
  const authModal = document.getElementById('modal-cloud-auth');
  if (authModal && authModal.classList.contains('open')) {
    renderCloudAuthModalBody();
  }
}

function updateHeaderCloudButton(status) {
  const headerBtn = document.getElementById('header-cloud-auth-btn');
  if (headerBtn) {
    if (!status.configured) {
      headerBtn.style.display = 'none';
    } else if (status.syncing) {
      headerBtn.style.display = 'inline-flex';
      headerBtn.textContent = 'Sincronizando...';
      headerBtn.classList.add('is-syncing');
    } else if (status.user) {
      headerBtn.style.display = 'inline-flex';
      headerBtn.textContent = 'Cuenta ✓';
      headerBtn.title = status.user.email ? `Conectado: ${status.user.email}` : 'Nube conectada';
      headerBtn.classList.remove('is-syncing');
      headerBtn.classList.toggle('is-connected', status.online);
    } else {
      headerBtn.style.display = 'inline-flex';
      headerBtn.textContent = 'Iniciar sesión';
      headerBtn.title = 'Iniciar sesión para usar en varios dispositivos';
      headerBtn.classList.remove('is-connected', 'is-syncing');
    }
  }

  const btn = document.getElementById('cloud-sync-btn');
  if (!btn) return;
  if (!status.configured) {
    btn.title = 'Modo Local (Nube no configurada)';
    btn.classList.remove('is-connected', 'is-syncing');
    return;
  }
  if (status.syncing) {
    btn.title = 'Sincronizando con la nube...';
    btn.classList.add('is-syncing');
    return;
  }
  btn.classList.remove('is-syncing');
  if (status.user) {
    btn.title = status.online ? 'Nube conectada' : 'Sin conexión (Offline)';
    btn.classList.toggle('is-connected', status.online);
  } else {
    btn.title = 'Iniciar sesión en la nube';
    btn.classList.remove('is-connected');
  }
}

function initCloudSyncUI() {
  if (typeof window !== 'undefined') {
    window.onCloudDataApplied = refreshAllViewsAfterCloudSync;
  }
  cloudSyncService.subscribe(updateHeaderCloudButton);
  cloudSyncService.init().catch(() => {});
}

function switchCloudAuthMode(mode) {
  _authMode = mode === 'signup' ? 'signup' : 'login';
  const btnLogin = document.getElementById('btn-auth-login');
  const btnSignup = document.getElementById('btn-auth-signup');
  const submitBtn = document.getElementById('cloud-auth-submit-btn');
  if (btnLogin) btnLogin.classList.toggle('active', _authMode === 'login');
  if (btnSignup) btnSignup.classList.toggle('active', _authMode === 'signup');
  if (submitBtn) submitBtn.textContent = _authMode === 'signup' ? 'Crear Cuenta en la Nube' : 'Iniciar Sesión';
}

function renderCloudAuthModalBody() {
  const user = cloudSyncService.getUser();
  const loggedOutWrap = document.getElementById('cloud-logged-out-wrap');
  const loggedInWrap = document.getElementById('cloud-logged-in-wrap');
  const emailLbl = document.getElementById('cloud-user-email-lbl');
  const lastSyncLbl = document.getElementById('cloud-last-sync-lbl');

  if (user) {
    if (loggedOutWrap) loggedOutWrap.style.display = 'none';
    if (loggedInWrap) loggedInWrap.style.display = 'block';
    if (emailLbl) emailLbl.textContent = user.email || 'Usuario autenticado';
    const meta = cloudSyncService.getMeta();
    if (lastSyncLbl) {
      lastSyncLbl.textContent = meta.lastSyncAt
        ? new Date(meta.lastSyncAt).toLocaleString('es-AR')
        : 'Aún sin sincronizar';
    }
  } else {
    if (loggedOutWrap) loggedOutWrap.style.display = 'block';
    if (loggedInWrap) loggedInWrap.style.display = 'none';
    switchCloudAuthMode(_authMode);
  }
}

function abrirModalCloudAuth() {
  clearFormErrors('form-cloud-auth');
  renderCloudAuthModalBody();
  document.getElementById('modal-cloud-auth').classList.add('open');
}

async function submitCloudAuth(e) {
  e.preventDefault();
  clearFormErrors('form-cloud-auth');

  const email = (document.getElementById('cloud-auth-email')?.value || '').trim();
  const pass = document.getElementById('cloud-auth-pass')?.value || '';

  const eCheck = validarEmail(email);
  if (!eCheck.ok) {
    setFieldError('cloud-auth-email', eCheck.message);
    return;
  }
  if (!pass || pass.length < 6) {
    setFieldError('cloud-auth-pass', 'La contraseña debe tener al menos 6 caracteres.');
    return;
  }

  const btn = document.getElementById('cloud-auth-submit-btn');
  if (btn) btn.disabled = true;
  try {
    const res = _authMode === 'signup'
      ? await cloudSyncService.signUp(eCheck.normalized, pass)
      : await cloudSyncService.signIn(eCheck.normalized, pass);

    if (!res.ok) {
      mostrarAlerta(res.message || 'No se pudo autenticar la cuenta.', 'Error de acceso');
      return;
    }

    if (res.requiresConfirmation) {
      mostrarAlerta(
        'Te enviamos un correo de confirmación. Revisá tu casilla para activar la cuenta y luego iniciá sesión.',
        'Confirmá tu email'
      );
      switchCloudAuthMode('login');
      return;
    }

    renderCloudAuthModalBody();
    refreshAllViewsAfterCloudSync();
    if (res.syncRes && !res.syncRes.ok) {
      mostrarAlerta(
        `Sesión iniciada, pero hubo un problema al sincronizar: ${res.syncRes.message || 'verificá tu conexión'}`,
        'Sincronización pendiente'
      );
    } else {
      mostrarAlerta('Cuenta conectada y datos sincronizados correctamente.', 'Sincronización activa');
    }
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function sincronizarNubeManual() {
  const res = await cloudSyncService.syncAll(refreshAllViewsAfterCloudSync);
  renderCloudAuthModalBody();
  if (!res.ok) {
    mostrarAlerta(res.message || 'No se pudo sincronizar en este momento (verificá tu conexión).', 'Sincronización');
  } else {
    mostrarAlerta(
      `Datos sincronizados (${res.properties} alojamientos, ${res.bookings} reservas, ${res.expenses} gastos).`,
      'Sincronización completa'
    );
  }
}

async function cerrarSesionCloud() {
  await cloudSyncService.signOut();
  renderCloudAuthModalBody();
  mostrarAlerta('Sesión cerrada. La app continúa funcionando en modo local offline con los datos guardados en el dispositivo.', 'Sesión cerrada');
}

async function abrirModalIcalSync(propId = null) {
  const aptProps = propertyService.getTemporarioAptProperties();
  if (aptProps.length === 0) {
    mostrarAlerta(
      'Necesitás al menos un alojamiento activo de modalidad temporaria para configurar la sincronización iCal.',
      'Sin alojamientos temporarios'
    );
    return;
  }

  const sel = document.getElementById('ical-prop-select');
  if (sel) {
    sel.innerHTML = aptProps.map(p => `<option value="${p.id}">${p.nombre} (${p.tipo})</option>`).join('');
    if (propId && aptProps.some(p => p.id === propId)) sel.value = propId;
    if (typeof window.refreshCustomSelects === 'function') window.refreshCustomSelects();
  }

  const user = cloudSyncService.getUser();
  if (user && sel?.value) {
    await cloudSyncService.ensurePropertyToken(sel.value).catch(() => {});
  }

  renderIcalSyncPanel();
  document.getElementById('modal-ical-sync').classList.add('open');
}

async function renderIcalSyncPanel() {
  const wrap = document.getElementById('ical-sync-content');
  const sel = document.getElementById('ical-prop-select');
  if (!wrap || !sel) return;

  const propId = sel.value;
  const prop = propertyService.getById(propId);
  if (!prop) {
    wrap.innerHTML = '';
    return;
  }

  const user = cloudSyncService.getUser();
  if (!user) {
    wrap.innerHTML = `
      <div class="surface-panel" style="padding:1rem; text-align:center;">
        <div style="font-weight:700; color:var(--text-main); margin-bottom:0.45rem;">Conectá tu cuenta en la nube</div>
        <p style="font-size:0.84rem; color:var(--text-muted); line-height:1.45; margin-bottom:0.9rem;">
          Airbnb, Booking y Vrbo necesitan una URL pública <code>.ics</code> en internet para leer tus fechas y un servidor que importe sus calendarios cada 15 minutos. Iniciá sesión o creá tu cuenta gratuita para activar la sincronización de <strong>${prop.nombre}</strong>.
        </p>
        <button type="button" class="btn btn-primary btn-sm" onclick="cerrarModal('modal-ical-sync'); abrirModalCloudAuth();">☁️ Conectar cuenta RentaRent</button>
      </div>
    `;
    return;
  }

  if (!prop.icalExportToken) {
    await cloudSyncService.ensurePropertyToken(prop.id).catch(() => {});
  }

  const exportUrl = cloudSyncService.getExportUrl(prop);
  const feeds = Array.isArray(prop.icalFeeds) ? prop.icalFeeds : [];

  const feedsHtml = feeds.length === 0
    ? '<div class="empty-state" style="padding:1rem;">Aún no vinculaste calendarios externos de Airbnb, Booking o Vrbo para este alojamiento.</div>'
    : feeds.map(f => {
        const badgeCls = f.last_status === 'ok'
          ? 'status-encurso'
          : (f.last_status === 'error' ? 'status-cancelado' : 'status-proximo');
        const badgeLbl = f.last_status === 'ok' ? 'OK' : (f.last_status === 'error' ? 'Error' : 'Pendiente');
        const lastTime = f.last_synced_at ? new Date(f.last_synced_at).toLocaleString('es-AR') : 'Nunca';
        return `
          <div class="list-card" style="padding:0.75rem;">
            <div class="list-card-header">
              <div style="min-width:0; flex:1;">
                <div class="list-card-title" style="font-size:0.9rem;">${f.canal}${f.nombre && f.nombre !== f.canal ? ' • ' + f.nombre : ''}</div>
                <div class="list-card-sub" style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${f.ical_url}</div>
                <div class="list-card-sub">Última sync: ${lastTime} • Eventos: ${f.events_imported_count || 0}</div>
                ${f.last_error ? `<div class="field-error-msg" style="margin-top:0.25rem;">${f.last_error}</div>` : ''}
              </div>
              <div style="display:flex; flex-direction:column; align-items:flex-end; gap:0.35rem;">
                <span class="status-badge ${badgeCls}">${badgeLbl}</span>
                <button type="button" class="btn btn-danger btn-sm" style="padding:0.2rem 0.45rem;" onclick="eliminarFeedIcal('${f.id}', '${prop.id}')">Quitar</button>
              </div>
            </div>
          </div>
        `;
      }).join('');

  wrap.innerHTML = `
    <div class="surface-panel" style="padding:0.85rem; margin-bottom:0.9rem;">
      <div style="font-size:0.84rem; font-weight:800; color:var(--text-main); margin-bottom:0.35rem;">1. Exportar calendario de RentaRent (.ics)</div>
      <div style="font-size:0.78rem; color:var(--text-muted); margin-bottom:0.55rem; line-height:1.4;">
        Copiá esta URL y pegala en <strong>Importar calendario</strong> dentro de Airbnb, Booking.com o Vrbo para bloquear tus fechas automáticamente:
      </div>
      <div style="display:flex; gap:0.4rem; align-items:center;">
        <input type="text" id="ical-export-url-inp" class="form-control" readonly value="${exportUrl || 'Generando token...'}" style="font-size:0.76rem; font-family:monospace;" />
        <button type="button" class="btn btn-primary btn-sm" onclick="copiarUrlExportIcal(this)">Copiar</button>
      </div>
    </div>

    <div class="surface-panel" style="padding:0.85rem; margin-bottom:0.9rem;">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; margin-bottom:0.65rem; flex-wrap:wrap;">
        <span style="font-size:0.84rem; font-weight:800; color:var(--text-main);">2. Importar calendarios externos (.ics)</span>
        <button type="button" id="btn-ical-sync-now" class="btn btn-secondary btn-sm" onclick="sincronizarIcalPropiedad()">🔄 Sincronizar ahora</button>
      </div>
      <form id="form-ical-feed" onsubmit="agregarFeedIcal(event)" novalidate>
        <div class="form-row">
          <div class="form-group">
            <label>Plataforma</label>
            <select id="ical-feed-canal" class="form-control">
              <option value="Airbnb">Airbnb</option>
              <option value="Booking">Booking</option>
              <option value="Vrbo">Vrbo</option>
              <option value="Otro">Otro</option>
            </select>
          </div>
          <div class="form-group">
            <label>Etiqueta (Opcional)</label>
            <input type="text" id="ical-feed-nombre" class="form-control" placeholder="Ej: Anuncio Principal" />
          </div>
        </div>
        <div class="form-group">
          <label>URL iCal (.ics) de la plataforma</label>
          <input type="url" id="ical-feed-url" class="form-control" placeholder="https://www.airbnb.com/calendar/ical/..." required />
        </div>
        <button type="submit" id="btn-add-ical-feed" class="btn btn-primary btn-full btn-sm">+ Vincular y Sincronizar Calendario</button>
      </form>
      <div class="item-list" style="margin-top:0.85rem;">${feedsHtml}</div>
      <div style="font-size:0.74rem; color:var(--text-muted); margin-top:0.65rem;">
        ⏱️ Los calendarios vinculados se sincronizan automáticamente en la nube cada 15 minutos.
      </div>
    </div>
  `;

  if (typeof window.refreshCustomSelects === 'function') {
    window.refreshCustomSelects(wrap);
  }
}

function copiarUrlExportIcal(btnEl) {
  const inp = document.getElementById('ical-export-url-inp');
  if (!inp || !inp.value) return;
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(inp.value).then(() => {
      if (btnEl) btnEl.textContent = 'Copiado ✓';
    });
  } else {
    inp.select();
    document.execCommand('copy');
    if (btnEl) btnEl.textContent = 'Copiado ✓';
  }
}

async function agregarFeedIcal(e) {
  e.preventDefault();
  clearFormErrors('form-ical-feed');
  const propId = document.getElementById('ical-prop-select')?.value;
  const canal = document.getElementById('ical-feed-canal')?.value || 'Airbnb';
  const nombre = (document.getElementById('ical-feed-nombre')?.value || '').trim();
  const icalUrl = (document.getElementById('ical-feed-url')?.value || '').trim();

  if (!/^https?:\/\/.+/i.test(icalUrl)) {
    setFieldError('ical-feed-url', 'Ingresá una URL válida que empiece con https:// o http://');
    return;
  }

  const btn = document.getElementById('btn-add-ical-feed');
  if (btn) { btn.disabled = true; btn.textContent = 'Sincronizando...'; }
  try {
    const res = await cloudSyncService.addIcalFeed(propId, canal, nombre, icalUrl);
    if (!res.ok) {
      mostrarAlerta(res.message || 'No se pudo vincular el calendario.', 'Error iCal');
      return;
    }
    await renderIcalSyncPanel();
    refreshAllViewsAfterCloudSync();
    const s = res.syncRes;
    if (s && s.ok) {
      mostrarAlerta(`Calendario vinculado. Importadas: ${s.imported}, actualizadas: ${s.updated}.`, 'iCal Sincronizado');
    } else if (s && s.message) {
      mostrarAlerta('El calendario se vinculó, pero la primera descarga dio error: ' + s.message, 'Advertencia iCal');
    }
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '+ Vincular y Sincronizar Calendario'; }
  }
}

async function sincronizarIcalPropiedad() {
  const propId = document.getElementById('ical-prop-select')?.value || null;
  const btn = document.getElementById('btn-ical-sync-now');
  if (btn) { btn.disabled = true; btn.textContent = '🔄 Sincronizando...'; }
  try {
    const res = await cloudSyncService.triggerIcalSync(propId);
    await renderIcalSyncPanel();
    refreshAllViewsAfterCloudSync();
    if (!res.ok) {
      mostrarAlerta(res.message || 'No se pudo sincronizar iCal.', 'Error de sincronización');
    } else {
      mostrarAlerta(
        `Sincronización finalizada (${res.syncedFeeds} feed/s): +${res.imported} nuevas, ${res.updated} actualizadas, ${res.canceled} canceladas.`,
        'Sincronización iCal'
      );
    }
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '🔄 Sincronizar ahora'; }
  }
}

function eliminarFeedIcal(feedId, propId) {
  mostrarConfirmacion(
    '¿Desvincular este calendario externo? Se quitarán los bloqueos automáticos sin tarifa importados desde este feed (las reservas confirmadas con monto se conservarán).',
    async () => {
      const res = await cloudSyncService.removeIcalFeed(feedId, propId);
      if (!res.ok) {
        mostrarAlerta(res.message || 'No se pudo eliminar el feed.', 'Error');
        return;
      }
      await renderIcalSyncPanel();
      refreshAllViewsAfterCloudSync();
    },
    'Desvincular Calendario'
  );
}

/* === src/ui/views/settingsView.js === */
function applyThemePreference(themePref) {
  const pref = ['light', 'dark', 'auto'].includes(themePref) ? themePref : 'dark';
  let useLight = pref === 'light';
  if (pref === 'auto' && window.matchMedia) {
    useLight = window.matchMedia('(prefers-color-scheme: light)').matches;
  }
  document.body.classList.toggle('light-mode', useLight);
  storageService.save(STORAGE_KEYS.THEME, useLight ? 'light' : 'dark');
  const btn = document.getElementById('theme-toggle-btn');
  if (btn) btn.textContent = useLight ? '🌙 Modo Oscuro' : '☀️ Modo Claro';
}

function renderSettings() {
  const container = document.getElementById('settings-view-root');
  if (!container) return;

  const s = AppState.settings || {};
  const owner = s.owner || {};
  const fiscal = s.fiscal || {};
  const print = s.print || {};

  container.innerHTML = `
    <div class="card">
      <div class="card-title">
        <span>⚙️ Configuración</span>
        <div style="display:flex; gap:0.4rem; flex-wrap:wrap;">
          <button id="cloud-sync-btn" type="button" class="btn btn-secondary btn-sm cloud-sync-btn" onclick="abrirModalCloudAuth()">☁️ Nube</button>
          <button id="theme-toggle-btn" type="button" class="btn btn-secondary btn-sm" onclick="toggleTheme()">${document.body.classList.contains('light-mode') ? '🌙 Modo Oscuro' : '☀️ Modo Claro'}</button>
          <button type="button" class="btn btn-secondary btn-sm" onclick="switchTab('dashboard')">&larr; Volver</button>
        </div>
      </div>

      <div class="settings-grid">
        <div class="settings-section">
          <h3 class="settings-section-title">Apariencia y Moneda</h3>
          <div class="form-row">
            <div class="form-group">
              <label for="cfg-theme">Tema visual</label>
              <select id="cfg-theme" class="form-control">
                <option value="dark" ${s.theme === 'dark' ? 'selected' : ''}>Oscuro</option>
                <option value="light" ${s.theme === 'light' ? 'selected' : ''}>Claro</option>
                <option value="auto" ${s.theme === 'auto' ? 'selected' : ''}>Automático (sistema)</option>
              </select>
            </div>
            <div class="form-group">
              <label for="cfg-currency">Moneda principal</label>
              <select id="cfg-currency" class="form-control">
                <option value="ARS" ${s.currency === 'ARS' ? 'selected' : ''}>ARS ($) - Peso Argentino</option>
                <option value="USD" ${s.currency === 'USD' ? 'selected' : ''}>USD (US$) - Dólar Estadounidense</option>
                <option value="EUR" ${s.currency === 'EUR' ? 'selected' : ''}>EUR (€) - Euro</option>
                <option value="UYU" ${s.currency === 'UYU' ? 'selected' : ''}>UYU ($U) - Peso Uruguayo</option>
                <option value="CLP" ${s.currency === 'CLP' ? 'selected' : ''}>CLP ($) - Peso Chileno</option>
                <option value="MXN" ${s.currency === 'MXN' ? 'selected' : ''}>MXN (MX$) - Peso Mexicano</option>
              </select>
            </div>
          </div>
        </div>

        <div class="settings-section">
          <h3 class="settings-section-title">Datos del Propietario</h3>
          <div class="form-row">
            <div class="form-group">
              <label for="cfg-owner-nombre">Nombre / Razón Social</label>
              <input type="text" id="cfg-owner-nombre" class="form-control" value="${(owner.nombre || '').replace(/"/g, '&quot;')}" placeholder="Ej: Juan Pérez / Alquileres Sur" />
            </div>
            <div class="form-group">
              <label for="cfg-owner-telefono">Teléfono de contacto</label>
              <input type="text" id="cfg-owner-telefono" class="form-control" value="${(owner.telefono || '').replace(/"/g, '&quot;')}" placeholder="Ej: +54 9 11 1234-5678" />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="cfg-owner-email">Email de contacto</label>
              <input type="email" id="cfg-owner-email" class="form-control" value="${(owner.email || '').replace(/"/g, '&quot;')}" placeholder="Ej: contacto@miempresa.com" />
            </div>
            <div class="form-group">
              <label for="cfg-owner-direccion">Dirección comercial / legal</label>
              <input type="text" id="cfg-owner-direccion" class="form-control" value="${(owner.direccion || '').replace(/"/g, '&quot;')}" placeholder="Ej: Av. Libertador 1200, CABA" />
            </div>
          </div>
        </div>

        <div class="settings-section">
          <h3 class="settings-section-title">Datos Fiscales</h3>
          <div class="form-row">
            <div class="form-group">
              <label for="cfg-fiscal-cuit">CUIT / CUIL / ID Fiscal</label>
              <input type="text" id="cfg-fiscal-cuit" class="form-control" value="${(fiscal.cuit || '').replace(/"/g, '&quot;')}" placeholder="Ej: 20-12345678-9" />
            </div>
            <div class="form-group">
              <label for="cfg-fiscal-iva">Condición frente al IVA</label>
              <select id="cfg-fiscal-iva" class="form-control">
                <option value="Monotributo" ${fiscal.condicionIva === 'Monotributo' ? 'selected' : ''}>Monotributo</option>
                <option value="Responsable Inscripto" ${fiscal.condicionIva === 'Responsable Inscripto' ? 'selected' : ''}>Responsable Inscripto</option>
                <option value="Exento" ${fiscal.condicionIva === 'Exento' ? 'selected' : ''}>IVA Exento</option>
                <option value="Consumidor Final" ${fiscal.condicionIva === 'Consumidor Final' ? 'selected' : ''}>Consumidor Final / Particular</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="cfg-fiscal-pv">Punto de Venta</label>
              <input type="text" id="cfg-fiscal-pv" class="form-control" value="${(fiscal.puntoVenta || '0001').replace(/"/g, '&quot;')}" placeholder="0001" maxlength="5" />
            </div>
            <div class="form-group">
              <label for="cfg-fiscal-iibb">Ingresos Brutos (opcional)</label>
              <input type="text" id="cfg-fiscal-iibb" class="form-control" value="${(fiscal.ingresosBrutos || '').replace(/"/g, '&quot;')}" placeholder="N° de inscripción" />
            </div>
          </div>
        </div>

        <div class="settings-section">
          <h3 class="settings-section-title">Preferencias de Impresión y Tickets</h3>
          <div class="form-row">
            <div class="form-group">
              <label for="cfg-print-paper">Formato de impresión</label>
              <select id="cfg-print-paper" class="form-control">
                <option value="a4" ${print.paperSize === 'a4' ? 'selected' : ''}>Hoja A4 (Estándar)</option>
                <option value="ticket80" ${print.paperSize === 'ticket80' ? 'selected' : ''}>Ticket Térmico 80mm</option>
              </select>
            </div>
            <div class="form-group" style="display:flex; align-items:center; gap:0.5rem; padding-top:1.4rem;">
              <input type="checkbox" id="cfg-print-logo" ${print.includeLogo !== false ? 'checked' : ''} style="width:18px; height:18px;" />
              <label for="cfg-print-logo" style="margin:0; cursor:pointer;">Incluir logo de RentaRent en documentos</label>
            </div>
          </div>
          <div class="form-group">
            <label for="cfg-print-footer">Pie de página predeterminado</label>
            <input type="text" id="cfg-print-footer" class="form-control" value="${(print.defaultFooter || '').replace(/"/g, '&quot;')}" placeholder="Mensaje al pie de tickets y facturas" />
          </div>
        </div>
      </div>

      <div style="display:flex; justify-content:flex-end; margin-top:1rem;">
        <button type="button" class="btn btn-primary" onclick="guardarConfiguracion()">Guardar Configuración</button>
      </div>
    </div>

    <div class="card">
      <div class="card-title">
        <span>💾 Respaldos Locales (100% Offline)</span>
      </div>
      <p style="font-size:0.86rem; color:var(--text-muted); margin-bottom:0.85rem;">
        Exportá toda tu base de datos (alojamientos, reservas, gastos, contratos, tickets y configuración) en un archivo JSON para resguardo o transferencia entre dispositivos.
      </p>
      <div style="display:flex; gap:0.6rem; flex-wrap:wrap;">
        <button type="button" class="btn btn-primary btn-sm" onclick="exportarBackupOffline()">⬇️ Exportar Backup JSON</button>
        <label class="btn btn-secondary btn-sm" style="cursor:pointer; margin:0;">
          ⬆️ Restaurar Backup JSON
          <input type="file" id="cfg-backup-file" accept=".json,application/json" style="display:none;" onchange="importarBackupOffline(this)" />
        </label>
      </div>
    </div>

    <div class="card">
      <div class="card-title">
        <span style="display:inline-flex;align-items:center;gap:8px;">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
          Accesos de la plataforma
        </span>
      </div>
      <p style="font-size:0.86rem; color:var(--text-muted); margin-bottom:0.85rem;">
        Abrí la portada pública de RentaRent o accedé a herramientas adicionales de tu cuenta.
      </p>
      <div style="display:flex; gap:0.6rem; flex-wrap:wrap; align-items:center;">
        <a href="index.html?landing=1" target="_blank" rel="noopener" class="btn btn-secondary btn-sm" style="display:inline-flex;align-items:center;gap:6px;text-decoration:none;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
          Abrir Landing Page
        </a>
        <span id="cfg-admin-access-slot"></span>
      </div>
    </div>
  `;

  if (typeof window.refreshCustomSelects === 'function') window.refreshCustomSelects();

  if (typeof sharedSpaceService !== 'undefined' && typeof sharedSpaceService.checkIsAdmin === 'function') {
    sharedSpaceService.checkIsAdmin().then((isAdmin) => {
      const slot = document.getElementById('cfg-admin-access-slot');
      if (!slot || !isAdmin) return;
      slot.innerHTML = `
        <a href="admin.html" target="_blank" rel="noopener" class="btn btn-primary btn-sm" style="display:inline-flex;align-items:center;gap:6px;text-decoration:none;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>
          Panel de Administración
        </a>
      `;
    }).catch(() => {});
  }
}

function guardarConfiguracion() {
  const emailVal = (document.getElementById('cfg-owner-email')?.value || '').trim();
  const telVal = (document.getElementById('cfg-owner-telefono')?.value || '').trim();
  const cuitVal = (document.getElementById('cfg-fiscal-cuit')?.value || '').trim();

  if (emailVal) {
    const vEmail = validarEmail(emailVal);
    if (!vEmail.ok) {
      mostrarAlerta(vEmail.message, 'Email inválido');
      return;
    }
  }
  if (telVal) {
    const vTel = validarTelefono(telVal);
    if (!vTel.ok) {
      mostrarAlerta(vTel.message, 'Teléfono inválido');
      return;
    }
  }
  if (cuitVal && /^\d[\d-]{9,12}$/.test(cuitVal)) {
    const vCuit = validarCuit(cuitVal);
    if (!vCuit.ok) {
      mostrarAlerta(vCuit.message, 'CUIT/CUIL inválido');
      return;
    }
  }

  const nextSettings = {
    theme: document.getElementById('cfg-theme')?.value || 'dark',
    currency: document.getElementById('cfg-currency')?.value || 'ARS',
    owner: {
      nombre: (document.getElementById('cfg-owner-nombre')?.value || '').trim(),
      telefono: telVal,
      email: emailVal,
      direccion: (document.getElementById('cfg-owner-direccion')?.value || '').trim()
    },
    fiscal: {
      cuit: cuitVal,
      condicionIva: document.getElementById('cfg-fiscal-iva')?.value || 'Monotributo',
      puntoVenta: (document.getElementById('cfg-fiscal-pv')?.value || '0001').trim(),
      ingresosBrutos: (document.getElementById('cfg-fiscal-iibb')?.value || '').trim()
    },
    print: {
      paperSize: document.getElementById('cfg-print-paper')?.value || 'a4',
      includeLogo: Boolean(document.getElementById('cfg-print-logo')?.checked),
      defaultFooter: (document.getElementById('cfg-print-footer')?.value || '').trim()
    }
  };

  AppState.saveSettings(nextSettings);
  storageService.save(STORAGE_KEYS.TICKET_FOOTER, nextSettings.print.defaultFooter);
  storageService.save(STORAGE_KEYS.LOCADOR, {
    nombre: nextSettings.owner.nombre,
    telefono: nextSettings.owner.telefono,
    email: nextSettings.owner.email,
    domicilio: nextSettings.owner.direccion,
    cuit: nextSettings.fiscal.cuit
  });

  applyThemePreference(nextSettings.theme);
  if (typeof window.renderDashboard === 'function') window.renderDashboard();
  mostrarAlerta('La configuración se guardó correctamente.', 'Configuración actualizada');
}

function exportarBackupOffline() {
  const snapshot = storageService.backup();
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `RentaRent-Backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importarBackupOffline(inputEl) {
  const file = inputEl?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || ''));
      if (!parsed || typeof parsed.data !== 'object') {
        mostrarAlerta('El archivo seleccionado no es un respaldo válido de RentaRent.', 'Error de backup');
        return;
      }
      mostrarConfirmacion(
        '¿Restaurar este respaldo? Se reemplazarán los datos actuales del dispositivo.',
        () => {
          storageService.restore(parsed);
          AppState.loadAll();
          poblarSelectsPropiedades();
          applyThemePreference(AppState.settings?.theme || 'dark');
          renderSettings();
          if (typeof window.renderDashboard === 'function') window.renderDashboard();
          mostrarAlerta('Backup restaurado correctamente.', 'Restauración completa');
        },
        'Restaurar Backup'
      );
    } catch {
      mostrarAlerta('No se pudo leer el archivo JSON seleccionado.', 'Error de lectura');
    } finally {
      inputEl.value = '';
    }
  };
  reader.readAsText(file);
}

/* === src/ui/views/billingView.js === */
let editingDocId = null;
let selectedPreviewDocId = null;
let lastPreviewCanvas = null;
let activeMobilePane = 'crear';
let lastNonBudgetFormat = 'Ticket';
let pendingRehacerLP = null;

function readFormDraft() {
  const tipo = document.getElementById('bill-tipo')?.value || 'Ticket';
  const estado = document.getElementById('bill-estado')?.value || 'Emitido';
  const fechaEmision = document.getElementById('bill-fecha')?.value || toLocalISO();
  const cliente = (document.getElementById('bill-cliente')?.value || '').trim();
  const propiedadNombre = (document.getElementById('bill-propiedad')?.value || '').trim();
  const propiedadDireccion = (document.getElementById('bill-prop-dir')?.value || '').trim();
  const importe = Math.max(0, parseFloat(document.getElementById('bill-importe')?.value || '0') || 0);
  const sena = Math.max(0, parseFloat(document.getElementById('bill-sena')?.value || '0') || 0);
  const tipoPago = document.getElementById('bill-tipo-pago')?.value || 'total';
  const pieTicket = document.getElementById('bill-pie')?.value ?? ticketService.obtenerPieTicket();

  return {
    id: editingDocId || undefined,
    numero: editingDocId ? (billingService.getById(editingDocId)?.numero || billingService.peekNextNumber(tipo)) : billingService.peekNextNumber(tipo),
    tipo,
    estado,
    fechaEmision,
    cliente: cliente || 'Huésped',
    propiedadNombre: propiedadNombre || 'Alojamiento',
    propiedadDireccion,
    cantHuespedes: Number(document.getElementById('bill-cant-huesp')?.value || 1),
    canal: document.getElementById('bill-canal')?.value || 'Directo',
    fechaEntrada: document.getElementById('bill-entrada')?.value || fechaEmision,
    fechaSalida: document.getElementById('bill-salida')?.value || fechaEmision,
    concepto: (document.getElementById('bill-concepto')?.value || '').trim(),
    importe,
    sena,
    tipoPago,
    pieTicket,
    bookingId: document.getElementById('bill-booking-id')?.value || '',
    propertyId: document.getElementById('bill-property-id')?.value || '',
    modalidad: document.getElementById('bill-modalidad')?.value || '',
    cuotaNumero: Number(document.getElementById('bill-cuota-num')?.value || 0),
    cuotaTotal: Number(document.getElementById('bill-cuota-total')?.value || 0),
    mesLabel: document.getElementById('bill-lp-mes-label')?.value || '',
    clienteDni: document.getElementById('bill-cliente-dni')?.value || ''
  };
}

function refreshBillingLivePreview() {
  const doc = selectedPreviewDocId
    ? billingService.getById(selectedPreviewDocId)
    : readFormDraft();
  if (!doc) return;

  const texto = doc.texto && selectedPreviewDocId
    ? doc.texto
    : billingService.buildDocumentText(doc);

  const titleEl = document.getElementById('bill-modal-title');
  if (titleEl) {
    titleEl.textContent = `${doc.tipo || 'Comprobante'} #${doc.numero || '000001'}`;
  }

  const txtEl = document.getElementById('bill-modal-texto');
  if (txtEl) txtEl.value = texto;

  const imgEl = document.getElementById('bill-modal-img');
  if (imgEl) {
    lastPreviewCanvas = ticketService.renderTicketCanvas(texto);
    imgEl.src = lastPreviewCanvas.toDataURL('image/png');
  }
}

function abrirModalTicketBilling(docId, lpContext = null) {
  if (!docId) return;
  selectedPreviewDocId = docId;
  pendingRehacerLP = lpContext || null;
  refreshBillingLivePreview();
  const modal = document.getElementById('modal-billing-ticket');
  if (modal) modal.classList.add('open');
}

function escBillingHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderBillingHistory() {
  const histRoot = document.getElementById('billing-history-root');
  if (!histRoot) return;

  if (!document.getElementById('billing-history-pane')) {
    histRoot.innerHTML = `
      <div id="billing-history-pane" class="card">
        <div class="card-title">
          <span id="bill-history-title">🧾 Historial de Tickets y Comprobantes</span>
        </div>
        <div class="form-row" style="margin-bottom:0.75rem;">
          <div class="form-group" style="margin-bottom:0; flex:2;">
            <input type="text" id="bill-filter-search" class="form-control" placeholder="Buscar por número, cliente, alojamiento o concepto..." oninput="renderBillingHistory()" />
          </div>
          <div class="form-group" style="margin-bottom:0; flex:1; min-width:130px;">
            <select id="bill-filter-tipo" class="form-control" onchange="renderBillingHistory()">
              <option value="">Todos los tipos</option>
              ${DOCUMENT_TYPES.map(t => `<option value="${escBillingHtml(t)}">${escBillingHtml(t)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group" style="margin-bottom:0; flex:1; min-width:130px;">
            <select id="bill-filter-estado" class="form-control" onchange="renderBillingHistory()">
              <option value="">Todos los estados</option>
              ${DOCUMENT_STATES.map(s => `<option value="${escBillingHtml(s)}">${escBillingHtml(s)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div id="bill-history-summary" style="font-size:0.82rem; margin-bottom:0.65rem; color:var(--text-muted);"></div>
        <div class="excel-table-wrap">
          <table class="excel-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>N°</th>
                <th>Tipo</th>
                <th>Estado</th>
                <th>Cliente</th>
                <th>Alojamiento</th>
                <th>Concepto</th>
                <th>Origen</th>
                <th style="text-align:right;">Importe</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody id="bill-history-tbody"></tbody>
          </table>
        </div>
      </div>
    `;
  }

  const docs = billingService.getAll();
  const fTipo = document.getElementById('bill-filter-tipo')?.value || '';
  const fEstado = document.getElementById('bill-filter-estado')?.value || '';
  const fSearch = (document.getElementById('bill-filter-search')?.value || '').trim().toLowerCase();

  const filtered = docs.filter(d => {
    if (fTipo && d.tipo !== fTipo) return false;
    if (fEstado && d.estado !== fEstado) return false;
    if (fSearch) {
      const hay = `${d.numero || ''} ${d.cliente || ''} ${d.propiedadNombre || ''} ${d.concepto || ''} ${d.tipo || ''} ${d.estado || ''}`.toLowerCase();
      if (!hay.includes(fSearch)) return false;
    }
    return true;
  });

  const titleEl = document.getElementById('bill-history-title');
  if (titleEl) {
    titleEl.textContent = `🧾 Historial de Tickets y Comprobantes (${filtered.length})`;
  }

  const summaryEl = document.getElementById('bill-history-summary');
  if (summaryEl) {
    const totalComprobantes = filtered
      .filter(d => !billingService.isRefund(d) && d.estado !== 'Anulado')
      .reduce((s, d) => s + Number(d.importe || 0), 0);
    const totalReembolsos = filtered
      .filter(d => billingService.isRefund(d) && d.estado !== 'Anulado')
      .reduce((s, d) => s + Number(d.importe || 0), 0);
    summaryEl.innerHTML = `Documentos: <strong>${filtered.length}</strong> | Total emitido: <strong style="color:var(--color-income);">${fmtMonto(totalComprobantes)}</strong>${totalReembolsos > 0 ? ` | Reembolsos: <strong style="color:var(--color-expense);">-${fmtMonto(totalReembolsos)}</strong>` : ''}`;
  }

  const tbody = document.getElementById('bill-history-tbody');
  if (!tbody) return;

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="10" style="text-align:center;color:var(--text-muted);padding:1rem;">No hay documentos emitidos para los filtros seleccionados.</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map(d => {
    const esReembolso = billingService.isRefund(d);
    const montoTxt = esReembolso ? `-${fmtMonto(d.importe)}` : fmtMonto(d.importe);
    const montoStyle = esReembolso ? 'color:var(--color-expense, #ef4444); font-weight:700;' : 'font-weight:700;';
    const estadoTxt = esReembolso && d.estado !== 'Anulado' ? 'Reembolsado' : (d.estado || '-');
    const origenTxt = esReembolso
      ? 'Reembolso'
      : (d.bookingId ? 'Reserva' : (d.tipo !== 'Presupuesto' && d.estado !== 'Anulado' ? 'Contabilizado' : 'Manual'));
    const safeId = escBillingHtml(d.id);
    return `
      <tr>
        <td>${escBillingHtml(formatFechaAR(d.fechaEmision))}</td>
        <td>#${escBillingHtml(d.numero || '')}</td>
        <td>${escBillingHtml(d.tipo || '-')}</td>
        <td><span class="status-badge" style="font-size:0.68rem;${esReembolso && d.estado !== 'Anulado' ? ' color:var(--color-expense, #ef4444);' : ''}">${escBillingHtml(estadoTxt)}</span></td>
        <td>${escBillingHtml(d.cliente || '-')}</td>
        <td>${escBillingHtml(d.propiedadNombre || 'Manual')}</td>
        <td style="max-width:220px; overflow:hidden; text-overflow:ellipsis;" title="${escBillingHtml(d.concepto || '')}">${escBillingHtml(d.concepto || '-')}</td>
        <td><span class="status-badge" style="font-size:0.68rem;${esReembolso ? ' color:var(--color-expense, #ef4444);' : ''}">${escBillingHtml(origenTxt)}</span></td>
        <td style="text-align:right; ${montoStyle}">${escBillingHtml(montoTxt)}</td>
        <td>
          <div style="display:flex; gap:0.25rem; flex-wrap:nowrap;">
            <button type="button" class="btn btn-secondary btn-sm" style="padding:0.2rem 0.45rem; font-size:0.7rem;" onclick="verDocumentoBilling('${safeId}')" title="Ver comprobante">Ver</button>
            <button type="button" class="btn btn-secondary btn-sm" style="padding:0.2rem 0.45rem; font-size:0.7rem;" onclick="imprimirFacturaBilling('${safeId}')" title="Imprimir factura">🖨️</button>
            <button type="button" class="btn btn-secondary btn-sm" style="padding:0.2rem 0.45rem; font-size:0.7rem;" onclick="editarDocumentoBilling('${safeId}')" title="Editar">Editar</button>
            <button type="button" class="btn btn-secondary btn-sm" style="padding:0.2rem 0.45rem; font-size:0.7rem;" onclick="duplicarDocumentoBilling('${safeId}')" title="Duplicar">Dup.</button>
            <button type="button" class="btn btn-secondary btn-sm" style="padding:0.2rem 0.45rem; font-size:0.7rem;" onclick="descargarDocumentoBilling('${safeId}')" title="Descargar PNG">⬇️</button>
            <button type="button" class="btn btn-danger btn-sm" style="padding:0.2rem 0.45rem; font-size:0.7rem;" onclick="eliminarDocumentoBilling('${safeId}')" title="Eliminar">X</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function renderBilling() {
  const root = document.getElementById('billing-view-root');
  if (!root) return;

  const bookingsActivas = AppState.bookings
    .filter(b => b.estado !== 'cancelado')
    .sort((a, b) => (b.fechaEntrada || '').localeCompare(a.fechaEntrada || ''));

  const propertiesLP = AppState.properties
    .filter(p => p.modalidad === 'largo_plazo' && p.estadoOperativo !== 'archivado')
    .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));

  const propMap = new Map(AppState.properties.map(p => [p.id, p]));

  root.innerHTML = `
    <div id="billing-create-pane" class="card">
      <div class="card-title">
        <span>🧾 Tickets y Facturación</span>
        <div style="display:flex; gap:0.4rem; flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary btn-sm" onclick="nuevoDocumentoManual()">Limpiar</button>
          <button type="button" class="btn btn-secondary btn-sm" onclick="switchTab('reservas')">&larr; Volver</button>
        </div>
      </div>

      <div class="billing-creator-box">
        <div class="form-row" style="align-items:flex-end;">
          <div class="form-group" style="flex:1; margin-bottom:0;">
            <label for="bill-from-booking-sel">Cargar desde reserva o alquiler (opcional)</label>
            <select id="bill-from-booking-sel" class="form-control" onchange="if(this.value){ if(this.value.startsWith('lp:')){ precargarDocumentoDesdeLargoPlazo(this.value.slice(3)); } else { precargarDocumentoDesdeReserva(this.value); } }">
              <option value="">-- Documento manual (sin reserva) --</option>
              ${propertiesLP.length > 0 ? `<optgroup label="Alquileres Largo Plazo">
                ${propertiesLP.map(p => {
                  const totalM = p.mesesContrato || ((p.aniosContrato || 2) * 12) || 24;
                  const proxM = Math.min(totalM, billingService.countLongTermMonthlyPayments(p) + 1);
                  return `<option value="lp:${p.id}">${p.inquilinoNombre || 'Inquilino'} • ${p.nombre} (Mes ${proxM}/${totalM})</option>`;
                }).join('')}
              </optgroup>` : ''}
              ${bookingsActivas.length > 0 ? `<optgroup label="Reservas Temporarias">
                ${bookingsActivas.map(b => {
                  const p = propMap.get(b.propertyId);
                  return `<option value="${b.id}">${b.huesped || 'Huésped'} • ${p ? p.nombre : 'Alojamiento'} (${formatFechaAR(b.fechaEntrada)})</option>`;
                }).join('')}
              </optgroup>` : ''}
            </select>
          </div>
        </div>
      </div>

      <div style="margin-top:0.95rem;">
        <div id="bill-form-wrap">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.65rem;">
            <strong id="bill-form-title">${editingDocId ? 'Editar Documento' : '1. Elegí qué emitir'}</strong>
            ${editingDocId ? '<button type="button" class="btn btn-secondary btn-sm" onclick="cancelarEdicionDocumento()">Cancelar edición</button>' : ''}
          </div>

          <div class="billing-quick-bar">
            <div>
              <span class="billing-pill-label">Motivo</span>
              <div class="billing-pill-group">
                <button type="button" class="billing-pill" data-bill-mode="presupuesto" onclick="seleccionarModoRapidoBilling('presupuesto')">Presupuesto</button>
                <button type="button" class="billing-pill" data-bill-mode="anticipo" onclick="seleccionarModoRapidoBilling('anticipo')">Seña</button>
                <button type="button" class="billing-pill" data-bill-mode="saldo" onclick="seleccionarModoRapidoBilling('saldo')">Saldo</button>
                <button type="button" class="billing-pill active" data-bill-mode="total" onclick="seleccionarModoRapidoBilling('total')">Pago Total</button>
                <button type="button" class="billing-pill" data-bill-mode="reembolso" onclick="seleccionarModoRapidoBilling('reembolso')">Reembolso</button>
              </div>
            </div>
            <div id="bill-format-wrap">
              <span class="billing-pill-label">Formato</span>
              <div class="billing-pill-group two-cols">
                <button type="button" class="billing-pill active" data-bill-format="Ticket" onclick="seleccionarFormatoBilling('Ticket')">🧾 Ticket</button>
                <button type="button" class="billing-pill" data-bill-format="Factura" onclick="seleccionarFormatoBilling('Factura')">📄 Factura</button>
              </div>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group" style="flex:2;">
              <label for="bill-cliente">Huésped / Cliente *</label>
              <input type="text" id="bill-cliente" class="form-control" placeholder="Nombre o Razón Social" oninput="selectedPreviewDocId=null; refreshBillingLivePreview()" />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="bill-importe">Importe Total *</label>
              <input type="number" step="0.01" min="0" id="bill-importe" class="form-control" placeholder="0" oninput="selectedPreviewDocId=null; refreshBillingLivePreview()" />
            </div>
            <div class="form-group" id="bill-sena-wrap" style="display:none;">
              <label for="bill-sena">Seña / Pagado</label>
              <input type="number" step="0.01" min="0" id="bill-sena" class="form-control" placeholder="0" oninput="selectedPreviewDocId=null; refreshBillingLivePreview()" />
            </div>
          </div>
          <div class="form-row" id="bill-lp-cuota-wrap" style="display:none; align-items:flex-end;">
            <div class="form-group">
              <label for="bill-lp-tipo-concepto">Tipo de cobro (Largo Plazo)</label>
              <select id="bill-lp-tipo-concepto" class="form-control" onchange="onCambioTipoConceptoLP()">
                <option value="mensual">Alquiler mensual</option>
                <option value="deposito">Depósito de garantía</option>
                <option value="adicional">Adicional / Libre edición</option>
              </select>
            </div>
            <div class="form-group" id="bill-lp-mes-col">
              <label for="bill-cuota-num-input">Mes de pago</label>
              <div style="display:flex; align-items:center; gap:0.45rem;">
                <input type="number" min="1" id="bill-cuota-num-input" class="form-control" style="max-width:90px;" value="1" oninput="onCambioCuotaLargoPlazo()" />
                <span style="font-weight:700; color:var(--text-muted);">/ <span id="bill-cuota-total-label">24</span></span>
              </div>
            </div>
          </div>
          <div class="form-group">
            <label for="bill-concepto">Concepto / Detalle</label>
            <input type="text" id="bill-concepto" class="form-control" placeholder="Ej: Estadía 3 noches, Depto Centro" oninput="selectedPreviewDocId=null; refreshBillingLivePreview()" />
          </div>

          <details style="margin-bottom:0.85rem; border:1px solid var(--border-color); border-radius:8px; padding:0.55rem 0.75rem;">
            <summary style="cursor:pointer; font-size:0.82rem; font-weight:600; color:var(--text-muted);">Más opciones (alojamiento, fecha, estado, pie)</summary>
            <div style="margin-top:0.65rem;">
              <div class="form-row">
                <div class="form-group">
                  <label for="bill-propiedad">Alojamiento</label>
                  <input type="text" id="bill-propiedad" class="form-control" placeholder="Ej: Depto Centro 2B" oninput="selectedPreviewDocId=null; refreshBillingLivePreview()" />
                </div>
                <div class="form-group">
                  <label for="bill-estado">Estado</label>
                  <select id="bill-estado" class="form-control">
                    ${DOCUMENT_STATES.map(s => `<option value="${s}">${s}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label for="bill-fecha">Fecha</label>
                  <input type="date" id="bill-fecha" class="form-control" value="${toLocalISO()}" oninput="refreshBillingLivePreview()" />
                </div>
              </div>
              <div class="form-group" style="margin-bottom:0;">
                <label for="bill-pie">Pie de ticket</label>
                <input type="text" id="bill-pie" class="form-control" value="${ticketService.obtenerPieTicket().replace(/"/g, '&quot;')}" oninput="selectedPreviewDocId=null; refreshBillingLivePreview()" />
              </div>
            </div>
          </details>
          <input type="hidden" id="bill-tipo" value="Ticket" />
          <input type="hidden" id="bill-tipo-pago" value="total" />
          <input type="hidden" id="bill-prop-dir" value="" />
          <input type="hidden" id="bill-cant-huesp" value="1" />
          <input type="hidden" id="bill-canal" value="Directo" />
          <input type="hidden" id="bill-entrada" value="" />
          <input type="hidden" id="bill-salida" value="" />
          <input type="hidden" id="bill-booking-id" value="" />
          <input type="hidden" id="bill-property-id" value="" />
          <input type="hidden" id="bill-modalidad" value="" />
          <input type="hidden" id="bill-cuota-num" value="0" />
          <input type="hidden" id="bill-cuota-total" value="0" />
          <input type="hidden" id="bill-cliente-dni" value="" />
          <input type="hidden" id="bill-lp-deposito" value="0" />
          <input type="hidden" id="bill-lp-mensual" value="0" />
          <input type="hidden" id="bill-lp-mes-label" value="" />
          <div style="display:flex; justify-content:flex-end; gap:0.5rem;">
            <button type="button" class="btn btn-primary" style="width:100%;" onclick="guardarDocumentoBilling()">${editingDocId ? 'Guardar Cambios' : 'Generar Comprobante'}</button>
          </div>
        </div>
      </div>
    </div>
  `;

  syncBillingQuickPills();
  refreshBillingLivePreview();
}

function switchBillingMobilePane(pane) {
  activeMobilePane = pane === 'historial' ? 'historial' : 'crear';
  const createPane = document.getElementById('billing-create-pane');
  const historyPane = document.getElementById('billing-history-pane');
  const tabCrear = document.getElementById('bill-mob-tab-crear');
  const tabHist = document.getElementById('bill-mob-tab-historial');
  if (createPane) createPane.classList.toggle('billing-pane-hidden-mobile', activeMobilePane !== 'crear');
  if (historyPane) historyPane.classList.toggle('billing-pane-hidden-mobile', activeMobilePane !== 'historial');
  if (tabCrear) tabCrear.classList.toggle('active', activeMobilePane === 'crear');
  if (tabHist) tabHist.classList.toggle('active', activeMobilePane === 'historial');
}

function syncBillingQuickPills() {
  const tipo = document.getElementById('bill-tipo')?.value || 'Ticket';
  const tipoPagoEl = document.getElementById('bill-tipo-pago');
  const isLP = document.getElementById('bill-modalidad')?.value === 'largo_plazo';
  if (isLP && tipoPagoEl && tipoPagoEl.value === 'reembolso') {
    tipoPagoEl.value = 'total';
  }
  const tipoPago = tipoPagoEl?.value || 'total';
  if (tipo === 'Ticket' || tipo === 'Factura') {
    lastNonBudgetFormat = tipo;
  }
  const activeMode = tipo === 'Presupuesto' ? 'presupuesto' : tipoPago;

  document.querySelectorAll('[data-bill-mode]').forEach((btn) => {
    if (btn.dataset.billMode === 'reembolso') {
      btn.style.display = isLP ? 'none' : '';
    }
    btn.classList.toggle('active', btn.dataset.billMode === activeMode);
  });

  const importeLabel = document.querySelector('label[for="bill-importe"]');
  if (importeLabel) {
    importeLabel.textContent = (tipoPago === 'reembolso' && !isLP && tipo !== 'Presupuesto')
      ? 'Importe a reembolsar *'
      : 'Importe Total *';
  }

  const formatWrap = document.getElementById('bill-format-wrap');
  if (formatWrap) {
    formatWrap.style.display = tipo === 'Presupuesto' ? 'none' : 'block';
  }
  document.querySelectorAll('[data-bill-format]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.billFormat === tipo);
  });
}

function seleccionarModoRapidoBilling(modo) {
  const tipoEl = document.getElementById('bill-tipo');
  const pagoEl = document.getElementById('bill-tipo-pago');
  if (!tipoEl || !pagoEl) return;
  const isLP = document.getElementById('bill-modalidad')?.value === 'largo_plazo';

  if (modo === 'presupuesto') {
    tipoEl.value = 'Presupuesto';
    pagoEl.value = 'total';
    const senaEl = document.getElementById('bill-sena');
    if (senaEl && !editingDocId) senaEl.value = '';
  } else {
    if (tipoEl.value === 'Presupuesto') {
      tipoEl.value = lastNonBudgetFormat || 'Ticket';
    }
    if (modo === 'reembolso' && !isLP) {
      pagoEl.value = 'reembolso';
    } else {
      pagoEl.value = (modo === 'anticipo' || modo === 'saldo') ? modo : 'total';
    }
  }
  selectedPreviewDocId = null;
  toggleSenaBillingRow();
  syncBillingQuickPills();
  refreshBillingLivePreview();
}

function seleccionarFormatoBilling(formato) {
  const tipoEl = document.getElementById('bill-tipo');
  if (!tipoEl) return;
  lastNonBudgetFormat = formato === 'Factura' ? 'Factura' : 'Ticket';
  tipoEl.value = lastNonBudgetFormat;
  selectedPreviewDocId = null;
  syncBillingQuickPills();
  refreshBillingLivePreview();
}

function toggleSenaBillingRow() {
  const tipo = document.getElementById('bill-tipo')?.value || 'Ticket';
  const tipoPago = document.getElementById('bill-tipo-pago')?.value || 'total';
  const wrap = document.getElementById('bill-sena-wrap');
  const label = document.querySelector('label[for="bill-sena"]');
  const inp = document.getElementById('bill-sena');
  const isPresupuesto = tipo === 'Presupuesto';
  if (wrap) wrap.style.display = (isPresupuesto || tipoPago === 'anticipo' || tipoPago === 'saldo') ? 'block' : 'none';
  if (label) label.textContent = isPresupuesto ? 'Seña / Anticipo (opcional)' : 'Seña / Pagado';
  if (inp) inp.placeholder = isPresupuesto ? 'Opcional' : '0';
}

function applyDraftToForm(draft, selectorVal = '') {
  const sel = document.getElementById('bill-from-booking-sel');
  if (sel && selectorVal) sel.value = selectorVal;
  document.getElementById('bill-tipo').value = draft.tipo;
  document.getElementById('bill-estado').value = draft.estado;
  document.getElementById('bill-fecha').value = draft.fechaEmision;
  document.getElementById('bill-cliente').value = draft.cliente;
  document.getElementById('bill-propiedad').value = draft.propiedadNombre;
  document.getElementById('bill-prop-dir').value = draft.propiedadDireccion;
  document.getElementById('bill-tipo-pago').value = draft.tipoPago;
  document.getElementById('bill-importe').value = draft.importe;
  document.getElementById('bill-sena').value = (draft.tipo === 'Presupuesto' && !Number(draft.sena || 0)) ? '' : draft.sena;
  document.getElementById('bill-concepto').value = draft.concepto;
  document.getElementById('bill-pie').value = draft.pieTicket;
  document.getElementById('bill-cant-huesp').value = draft.cantHuespedes;
  document.getElementById('bill-canal').value = draft.canal;
  document.getElementById('bill-entrada').value = draft.fechaEntrada;
  document.getElementById('bill-salida').value = draft.fechaSalida;
  document.getElementById('bill-booking-id').value = draft.bookingId;
  document.getElementById('bill-property-id').value = draft.propertyId;
  document.getElementById('bill-modalidad').value = draft.modalidad || '';
  document.getElementById('bill-cuota-num').value = draft.cuotaNumero || 0;
  document.getElementById('bill-cuota-total').value = draft.cuotaTotal || 0;
  document.getElementById('bill-cliente-dni').value = draft.clienteDni || '';
  const depEl = document.getElementById('bill-lp-deposito');
  const menEl = document.getElementById('bill-lp-mensual');
  const mesLblEl = document.getElementById('bill-lp-mes-label');
  if (depEl) depEl.value = String(draft.depositoGarantia || 0);
  if (menEl) menEl.value = String(draft.valorMensual || draft.importe || 0);
  if (mesLblEl) mesLblEl.value = String(draft.mesLabel || toLocalISO().substring(0, 7));

  const lpWrap = document.getElementById('bill-lp-cuota-wrap');
  if (lpWrap) {
    const isLP = draft.modalidad === 'largo_plazo';
    lpWrap.style.display = isLP ? 'flex' : 'none';
    if (isLP) {
      const tipoSel = document.getElementById('bill-lp-tipo-concepto');
      const mesCol = document.getElementById('bill-lp-mes-col');
      const numInp = document.getElementById('bill-cuota-num-input');
      const totLbl = document.getElementById('bill-cuota-total-label');
      let tipoConcepto = 'mensual';
      if (!draft.cuotaNumero) {
        tipoConcepto = /Depósito/i.test(draft.concepto || '') ? 'deposito' : 'adicional';
      }
      if (tipoSel) tipoSel.value = tipoConcepto;
      if (mesCol) mesCol.style.display = tipoConcepto === 'mensual' ? 'block' : 'none';
      if (numInp) {
        numInp.max = String(draft.cuotaTotal || 24);
        numInp.value = String(draft.cuotaNumero || 1);
      }
      if (totLbl) totLbl.textContent = String(draft.cuotaTotal || 24);
    }
  }

  toggleSenaBillingRow();
  syncBillingQuickPills();
  refreshBillingLivePreview();
}

function precargarDocumentoDesdeReserva(bookingIdArg) {
  const bookingId = bookingIdArg || document.getElementById('bill-from-booking-sel')?.value;
  if (!bookingId) {
    mostrarAlerta('Seleccioná una reserva para precargar sus datos.', 'Reserva requerida');
    return;
  }
  const draft = billingService.buildDraftFromBooking(bookingId);
  if (!draft) return;
  editingDocId = null;
  selectedPreviewDocId = null;
  applyDraftToForm(draft, bookingId);
}

function precargarDocumentoDesdeLargoPlazo(propId, pagoId = null) {
  if (!propId) return;
  const draft = billingService.buildDraftFromLongTerm(propId, pagoId);
  if (!draft) return;
  editingDocId = null;
  selectedPreviewDocId = null;
  activeMobilePane = 'crear';
  switchBillingMobilePane('crear');
  applyDraftToForm(draft, `lp:${propId}`);
}

function onCambioTipoConceptoLP() {
  const tipo = document.getElementById('bill-lp-tipo-concepto')?.value || 'mensual';
  const mesCol = document.getElementById('bill-lp-mes-col');
  const cuotaNumEl = document.getElementById('bill-cuota-num');
  const numInp = document.getElementById('bill-cuota-num-input');
  const importeEl = document.getElementById('bill-importe');
  const conceptoEl = document.getElementById('bill-concepto');
  const dep = parseFloat(document.getElementById('bill-lp-deposito')?.value || '0') || 0;
  const men = parseFloat(document.getElementById('bill-lp-mensual')?.value || '0') || 0;
  const mesLbl = document.getElementById('bill-lp-mes-label')?.value || toLocalISO().substring(0, 7);

  if (mesCol) mesCol.style.display = tipo === 'mensual' ? 'block' : 'none';
  if (tipo === 'mensual') {
    const tot = Math.max(1, Number(document.getElementById('bill-cuota-total')?.value || 24));
    const num = Math.max(1, Math.min(tot, parseInt(numInp?.value || '1', 10) || 1));
    if (cuotaNumEl) cuotaNumEl.value = String(num);
    if (importeEl && men > 0) importeEl.value = men;
    if (conceptoEl) conceptoEl.value = `Alquiler ${num}/${tot}`;
  } else if (tipo === 'deposito') {
    if (cuotaNumEl) cuotaNumEl.value = '0';
    if (importeEl && dep > 0) importeEl.value = dep;
    if (conceptoEl) conceptoEl.value = 'Depósito de garantía';
  } else {
    if (cuotaNumEl) cuotaNumEl.value = '0';
    if (conceptoEl) {
      conceptoEl.value = '';
      conceptoEl.focus();
    }
  }
  selectedPreviewDocId = null;
  refreshBillingLivePreview();
}

function onCambioCuotaLargoPlazo() {
  const numInp = document.getElementById('bill-cuota-num-input');
  const tot = Math.max(1, Number(document.getElementById('bill-cuota-total')?.value || 24));
  const num = Math.max(1, Math.min(tot, parseInt(numInp?.value || '1', 10) || 1));
  document.getElementById('bill-cuota-num').value = String(num);
  const conceptoEl = document.getElementById('bill-concepto');
  if (conceptoEl && /^Alquiler\s+\d+\/\d+$/i.test(conceptoEl.value.trim())) {
    conceptoEl.value = `Alquiler ${num}/${tot}`;
  }
  selectedPreviewDocId = null;
  refreshBillingLivePreview();
}

function nuevoDocumentoManual() {
  editingDocId = null;
  selectedPreviewDocId = null;
  renderBilling();
}

function cancelarEdicionDocumento() {
  editingDocId = null;
  selectedPreviewDocId = null;
  renderBilling();
}

function guardarDocumentoBilling() {
  const cliente = (document.getElementById('bill-cliente')?.value || '').trim();
  const importe = parseFloat(document.getElementById('bill-importe')?.value || '0');
  if (!cliente) {
    mostrarAlerta('Ingresá el nombre del cliente o huésped.', 'Campo requerido');
    return;
  }
  if (!Number.isFinite(importe) || importe < 0) {
    mostrarAlerta('Ingresá un importe válido.', 'Importe inválido');
    return;
  }

  const pie = document.getElementById('bill-pie')?.value ?? '';
  ticketService.guardarPieTicket(pie);

  const draft = readFormDraft();
  const saved = billingService.upsert(draft);
  editingDocId = null;
  if (typeof window.poblarSelectsPropiedades === 'function') window.poblarSelectsPropiedades();
  if (typeof window.renderDashboard === 'function') window.renderDashboard();
  if (typeof window.renderReservas === 'function') window.renderReservas();
  if (typeof window.renderFinanzasModulo === 'function') window.renderFinanzasModulo();
  if (typeof window.renderGraficoDashboard === 'function') window.renderGraficoDashboard();
  renderBilling();
  renderBillingHistory();
  abrirModalTicketBilling(saved.id);
}

function rehacerDocumentoBilling() {
  const docId = selectedPreviewDocId;
  const doc = docId ? billingService.getById(docId) : null;
  const lpCtx = pendingRehacerLP;
  pendingRehacerLP = null;

  if (docId) {
    billingService.remove(docId);
  }
  selectedPreviewDocId = null;
  editingDocId = null;
  if (typeof window.cerrarModal === 'function') window.cerrarModal('modal-billing-ticket');
  renderBillingHistory();

  if (lpCtx && lpCtx.propId && lpCtx.pagoId) {
    const p = propertyService.removeMonthlyPayment(lpCtx.propId, lpCtx.pagoId);
    if (p) {
      if (typeof window.renderDetalleLargoPlazo === 'function') window.renderDetalleLargoPlazo(p);
      if (typeof window.renderGiftcards === 'function') window.renderGiftcards();
      if (typeof window.renderPropiedades === 'function') window.renderPropiedades();
    }
    const tipoSel = document.getElementById('lp-pago-tipo');
    const mesInp = document.getElementById('lp-pago-mes');
    const montoInp = document.getElementById('lp-pago-monto');
    const notaInp = document.getElementById('lp-pago-nota');
    if (tipoSel && lpCtx.tipo) tipoSel.value = lpCtx.tipo;
    if (mesInp && lpCtx.mes) mesInp.value = lpCtx.mes;
    if (montoInp && lpCtx.monto !== undefined) montoInp.value = lpCtx.monto;
    if (notaInp && lpCtx.notaRaw !== undefined) notaInp.value = lpCtx.notaRaw;
    return;
  }

  if (typeof window.switchTab === 'function') window.switchTab('billing');
  renderBilling();
  if (doc) {
    applyDraftToForm(doc);
  }
  document.getElementById('bill-form-wrap')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function editarDocumentoBilling(id) {
  const doc = billingService.getById(id);
  if (!doc) return;
  if (typeof window.switchTab === 'function') window.switchTab('billing');
  editingDocId = id;
  selectedPreviewDocId = null;
  renderBilling();
  applyDraftToForm(doc);
  document.getElementById('bill-form-wrap')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function verDocumentoBilling(id) {
  abrirModalTicketBilling(id);
}

function copiarTextoBilling(btnEl) {
  const txt = document.getElementById('bill-modal-texto')?.value || '';
  if (!txt) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(() => {
      if (btnEl) {
        const orig = btnEl.textContent;
        btnEl.textContent = '✓ Texto copiado';
        setTimeout(() => { btnEl.textContent = orig; }, 1800);
      } else {
        mostrarAlerta('Texto copiado al portapapeles.', 'Copiado');
      }
    }).catch(() => {});
  }
}

function canvasToPngBlobSync(canvas) {
  const dataUrl = canvas.toDataURL('image/png');
  const parts = dataUrl.split(',');
  const mime = (parts[0].match(/:(.*?);/) || [])[1] || 'image/png';
  const bin = atob(parts[1] || '');
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

function copiarImagenBilling(btnEl) {
  const canvas = lastPreviewCanvas;
  if (!canvas) return;
  const filename = `RentaRent-Comprobante-${toLocalISO()}.png`;
  const setLabel = (label) => {
    if (!btnEl) return;
    const orig = btnEl.textContent;
    btnEl.textContent = label;
    setTimeout(() => { btnEl.textContent = orig; }, 2000);
  };

  let blob;
  try {
    blob = canvasToPngBlobSync(canvas);
  } catch {
    descargarImagenBilling();
    setLabel('✓ PNG descargado');
    return;
  }

  const file = new File([blob], filename, { type: 'image/png' });
  const canShareFile = Boolean(navigator.share && navigator.canShare && navigator.canShare({ files: [file] }));
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '') || (navigator.maxTouchPoints > 1 && window.innerWidth < 900);

  if (isMobile && canShareFile) {
    navigator.share({ files: [file], title: 'Comprobante RentaRent' })
      .then(() => setLabel('✓ Imagen compartida'))
      .catch((err) => {
        if (err && err.name === 'AbortError') return;
        descargarImagenBilling();
        setLabel('✓ PNG descargado');
      });
    return;
  }

  if (navigator.clipboard && window.ClipboardItem) {
    navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      .then(() => setLabel('✓ Imagen copiada'))
      .catch(() => {
        if (canShareFile) {
          navigator.share({ files: [file], title: 'Comprobante RentaRent' }).catch(() => {});
        } else {
          descargarImagenBilling();
          setLabel('✓ PNG descargado');
        }
      });
  } else if (canShareFile) {
    navigator.share({ files: [file], title: 'Comprobante RentaRent' }).catch(() => {});
  } else {
    descargarImagenBilling();
    setLabel('✓ PNG descargado');
  }
}

function enviarWhatsappBilling() {
  const txt = document.getElementById('bill-modal-texto')?.value || '';
  if (!txt) return;
  window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank', 'noopener');
}

function descargarImagenBilling(docId) {
  let canvas = lastPreviewCanvas;
  let filename = `RentaRent-Comprobante-${toLocalISO()}.png`;
  if (docId) {
    const doc = billingService.getById(docId);
    if (!doc) return;
    canvas = ticketService.renderTicketCanvas(doc.texto || billingService.buildDocumentText(doc));
    filename = `RentaRent-${doc.tipo}-${doc.numero}.png`;
  }
  if (!canvas) return;
  const link = document.createElement('a');
  link.download = filename;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function descargarDocumentoBilling(id) {
  descargarImagenBilling(id);
}

function imprimirFacturaBilling(docId) {
  const doc = docId
    ? billingService.getById(docId)
    : (selectedPreviewDocId ? billingService.getById(selectedPreviewDocId) : readFormDraft());
  if (!doc) return;
  printInvoiceMode(doc, AppState.settings || {});
}

function duplicarDocumentoBilling(id) {
  const dup = billingService.duplicate(id);
  if (!dup) return;
  selectedPreviewDocId = dup.id;
  renderBilling();
  renderBillingHistory();
  mostrarAlerta(`Se duplicó como ${dup.tipo} #${dup.numero}.`, 'Documento duplicado');
}

function eliminarDocumentoBilling(id) {
  mostrarConfirmacion('¿Eliminar este documento del historial?', () => {
    if (selectedPreviewDocId === id) selectedPreviewDocId = null;
    if (editingDocId === id) editingDocId = null;
    billingService.remove(id);
    renderBilling();
    renderBillingHistory();
  }, 'Eliminar documento');
}

/* === src/ui/components/sharedSpaceView.js === */
const MODAL_ID = 'modal-shared-space-dynamic';

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const SS_WEEKDAYS_ES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const SS_MONTHS_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

function fmtFechaLargaES(iso) {
  if (!iso) return '-';
  const parts = String(iso).slice(0, 10).split('-').map(Number);
  if (parts.length !== 3) return iso;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const wd = SS_WEEKDAYS_ES[dt.getUTCDay()];
  const dd = String(parts[2]).padStart(2, '0');
  const mm = SS_MONTHS_ES[parts[1] - 1];
  return `${wd} ${dd} de ${mm} ${parts[0]}`;
}

function fmtDateTimeAR(iso) {
  if (!iso) return '-';
  try {
    const d = new Date(iso);
    return d.toLocaleString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (_) {
    return iso;
  }
}

function ensureModalContainer() {
  let overlay = document.getElementById(MODAL_ID);
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = MODAL_ID;
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `<div class="modal-box" style="max-width:640px; width:96%; max-height:90vh; overflow-y:auto;" id="${MODAL_ID}-box"></div>`;
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeSharedModal();
    });
    document.body.appendChild(overlay);
  }
  return {
    overlay,
    box: document.getElementById(`${MODAL_ID}-box`)
  };
}

function openSharedModal(html) {
  const { overlay, box } = ensureModalContainer();
  box.innerHTML = html;
  overlay.classList.add('open');
}

function closeSharedModal() {
  const overlay = document.getElementById(MODAL_ID);
  if (overlay) overlay.classList.remove('open');
}

function svgIcon(type) {
  const paths = {
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    video: '<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>'
  };
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:-0.18em;flex-shrink:0;">${paths[type] || ''}</svg>`;
}

function statusBadgeHtml(status) {
  const map = {
    propuesta: { bg: 'rgba(245,158,11,0.16)', border: 'rgba(245,158,11,0.45)', color: 'var(--accent-warning)', label: 'Esperando acuerdo del huésped' },
    acordado: { bg: 'rgba(74,127,167,0.18)', border: 'rgba(74,127,167,0.45)', color: 'var(--text-main)', label: 'Condiciones aceptadas · Falta seña' },
    comprobante_enviado: { bg: 'rgba(74,127,167,0.22)', border: 'rgba(74,127,167,0.5)', color: 'var(--text-main)', label: 'Transferencia informada · Verificar banco' },
    confirmada: { bg: 'rgba(16,185,129,0.16)', border: 'rgba(16,185,129,0.45)', color: 'var(--accent-primary)', label: 'Confirmada · Seña acreditada' },
    cancelada: { bg: 'rgba(239,68,68,0.14)', border: 'rgba(239,68,68,0.4)', color: 'var(--accent-danger)', label: 'Cancelada / Revocada' },
    expirada: { bg: 'rgba(148,163,184,0.18)', border: 'rgba(148,163,184,0.4)', color: 'var(--text-muted)', label: 'Bloqueo vencido' },
    suspendida: { bg: 'rgba(239,68,68,0.18)', border: 'rgba(239,68,68,0.45)', color: 'var(--accent-danger)', label: 'Suspendida por revisión' }
  };
  const cfg = map[status] || map.propuesta;
  return `<span style="display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;font-size:0.78rem;font-weight:700;background:${cfg.bg};border:1px solid ${cfg.border};color:${cfg.color};">${cfg.label}</span>`;
}

// ============================================================================
// 1. VERIFICACIÓN PRIVADA DE PROPIEDAD (PARA ACTIVAR ESPACIO COMPARTIDO)
// ============================================================================
async function abrirVerificacionPropiedad(propertyId, returnBookingId = null) {
  const prop = AppState.properties.find(p => p.id === propertyId);
  if (!prop) return;

  if (!cloudSyncService.getUser()) {
    mostrarAlerta(
      'Para verificar tu propiedad y generar Espacios Compartidos necesitás iniciar sesión en tu cuenta de RentaRent.',
      'Iniciá sesión en la nube'
    );
    return;
  }

  openSharedModal(`
    <div class="modal-header">
      <h3 class="modal-title">${svgIcon('shield')} Espacio Compartido · ${escHtml(prop.nombre)}</h3>
      <button class="modal-close" onclick="closeSharedModal()">&times;</button>
    </div>
    <div style="padding:1.2rem;text-align:center;color:var(--text-muted);font-size:0.9rem;">Consultando estado de verificación...</div>
  `);

  const res = await sharedSpaceService.getPropertyVerification(propertyId);
  if (!res.ok) {
    openSharedModal(`
      <div class="modal-header">
        <h3 class="modal-title">No se pudo consultar la verificación</h3>
        <button class="modal-close" onclick="closeSharedModal()">&times;</button>
      </div>
      <p style="font-size:0.88rem;color:var(--text-muted);margin-bottom:1rem;">${escHtml(res.message)}</p>
      <button class="btn btn-secondary btn-full" onclick="closeSharedModal()">Cerrar</button>
    `);
    return;
  }

  const v = res.verification;

  // Estado: Pendiente de revisión
  if (v && v.status === 'pending') {
    openSharedModal(`
      <div class="modal-header">
        <h3 class="modal-title">${svgIcon('clock')} Verificación en revisión</h3>
        <button class="modal-close" onclick="closeSharedModal()">&times;</button>
      </div>
      <div class="surface-panel" style="padding:1rem;margin-bottom:1rem;font-size:0.88rem;line-height:1.5;">
        <div style="font-weight:700;color:#fbbf24;margin-bottom:0.4rem;">Recibimos tu solicitud para ${escHtml(prop.nombre)}</div>
        <div style="color:var(--text-muted);">
          Revisamos el video privado y la titularidad de tu cuenta en el día. Apenas se apruebe, el video se elimina automáticamente y vas a poder crear Espacios Compartidos en un toque.
        </div>
        <div style="margin-top:0.7rem;font-size:0.8rem;color:var(--text-muted);">
          Titular declarado: <strong style="color:var(--text-main);">${escHtml(v.owner_full_name)}</strong> · Alias/CBU: <strong style="color:var(--text-main);">${escHtml(v.bank_alias_or_cbu)}</strong>
        </div>
      </div>
      <button class="btn btn-primary btn-full" onclick="closeSharedModal()">Entendido</button>
    `);
    return;
  }

  // Estado: Suspendida
  if (v && v.status === 'suspended') {
    openSharedModal(`
      <div class="modal-header">
        <h3 class="modal-title">Propiedad en revisión de seguridad</h3>
        <button class="modal-close" onclick="closeSharedModal()">&times;</button>
      </div>
      <p style="font-size:0.88rem;color:var(--text-muted);margin-bottom:1rem;">
        Los Espacios Compartidos de este alojamiento fueron suspendidos preventivamente. Contactá a soporte de RentaRent para revisar el caso.
      </p>
      <button class="btn btn-secondary btn-full" onclick="closeSharedModal()">Cerrar</button>
    `);
    return;
  }

  const dailyCode = (v && v.verification_code) || sharedSpaceService.generateDailyVerificationCode();
  const isApproved = v && v.status === 'approved';
  const defaultPreset = (v && v.default_policy_preset) || 'moderada';
  const defaultPolicyText = (v && v.default_cancellation_policy) || SHARED_POLICY_PRESETS[defaultPreset]?.text || SHARED_POLICY_PRESETS.moderada.text;

  openSharedModal(`
    <div class="modal-header">
      <h3 class="modal-title">${svgIcon('shield')} ${isApproved ? 'Datos de Espacio Compartido' : 'Activar Espacio Compartido'}</h3>
      <button class="modal-close" onclick="closeSharedModal()">&times;</button>
    </div>

    ${isApproved ? `
      <div class="surface-panel" style="padding:0.8rem 1rem;margin-bottom:1rem;border-left:3px solid var(--accent-primary);font-size:0.83rem;color:var(--text-muted);">
        <strong style="color:#34d399;">Propiedad verificada</strong> el ${formatFechaAR((v.verified_at || '').slice(0, 10))}.
        Si modificás el titular o el Alias/CBU, se solicitará una nueva validación rápida para proteger a tus huéspedes.
      </div>
    ` : ''}

    ${v && v.status === 'rejected' ? `
      <div class="surface-panel" style="padding:0.8rem 1rem;margin-bottom:1rem;border-left:3px solid var(--accent-danger);font-size:0.83rem;color:#fca5a5;">
        <strong>Revisión anterior observada:</strong> ${escHtml(v.rejection_reason || 'Corregí los datos y volvé a enviar el video.')}
      </div>
    ` : ''}

    <form id="form-prop-verification" style="display:flex;flex-direction:column;gap:0.85rem;">
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:0.75rem;">
        <div class="form-group" style="margin:0;">
          <label class="form-label">Nombre y apellido real del titular *</label>
          <input type="text" id="verif-owner-name" class="form-input" required value="${escHtml(v?.owner_full_name || '')}" placeholder="Ej. Martín Sosa" />
        </div>
        <div class="form-group" style="margin:0;">
          <label class="form-label">CUIT / CUIL *</label>
          <input type="text" id="verif-owner-cuit" class="form-input" required value="${escHtml(v?.owner_cuit || '')}" placeholder="Ej. 20-31458921-4" />
        </div>
        <div class="form-group" style="margin:0;">
          <label class="form-label">WhatsApp de contacto *</label>
          <input type="tel" id="verif-owner-wa" class="form-input" required value="${escHtml(v?.owner_whatsapp || '')}" placeholder="Ej. +54 9 223 512-3456" />
        </div>
        <div class="form-group" style="margin:0;">
          <label class="form-label">Banco o billetera *</label>
          <input type="text" id="verif-bank-name" class="form-input" required value="${escHtml(v?.bank_name || '')}" placeholder="Ej. Banco Galicia / Mercado Pago" />
        </div>
        <div class="form-group" style="margin:0;">
          <label class="form-label">Alias o CBU (a tu nombre) *</label>
          <input type="text" id="verif-bank-alias" class="form-input" required value="${escHtml(v?.bank_alias_or_cbu || '')}" placeholder="Ej. nombre.apellido.depto" />
        </div>
        <div class="form-group" style="margin:0;">
          <label class="form-label">Zona pública visible</label>
          <input type="text" id="verif-location" class="form-input" value="${escHtml(v?.public_location_label || prop.direccion || '')}" placeholder="Ej. Mar del Plata · Playa Grande" />
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:0.75rem;">
        <div class="form-group" style="margin:0;">
          <label class="form-label">Link de Google Maps (opcional)</label>
          <input type="url" id="verif-maps" class="form-input" value="${escHtml(v?.google_maps_url || '')}" placeholder="https://maps.google.com/..." />
        </div>
        <div class="form-group" style="margin:0;">
          <label class="form-label">Instagram / Red social (opcional)</label>
          <input type="text" id="verif-social" class="form-input" value="${escHtml(v?.social_handle || '')}" placeholder="Ej. @mi.alojamiento" />
        </div>
      </div>

      <div class="surface-panel" style="padding:0.85rem;display:flex;flex-direction:column;gap:0.6rem;">
        <div style="font-size:0.82rem;font-weight:700;color:var(--text-main);">Regla base de cancelación (elegí en 1 toque)</div>
        <div style="display:flex;gap:0.45rem;flex-wrap:wrap;" id="verif-preset-btns">
          ${Object.entries(SHARED_POLICY_PRESETS).map(([key, item]) => `
            <button type="button" class="btn btn-sm ${defaultPreset === key ? 'btn-primary' : 'btn-secondary'}" data-preset="${key}">
              ${escHtml(item.label)}
            </button>
          `).join('')}
        </div>
        <textarea id="verif-policy-text" class="form-input" rows="2" style="font-size:0.82rem;">${escHtml(defaultPolicyText)}</textarea>
      </div>

      ${!isApproved ? `
        <div class="surface-panel" style="padding:0.9rem;display:flex;flex-direction:column;gap:0.65rem;border:1px dashed rgba(255,198,79,0.5);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-size:0.84rem;font-weight:700;color:var(--text-main);">${svgIcon('video')} Video privado de verificación (20 seg)</span>
            <span style="font-size:0.82rem;font-weight:900;color:#ffd470;letter-spacing:0.06em;">Código: ${escHtml(dailyCode)}</span>
          </div>
          <div style="font-size:0.8rem;color:var(--text-muted);line-height:1.45;">
            1) Grabá en una sola toma entrando al alojamiento · 2) Decí en voz alta <strong>${escHtml(dailyCode)}</strong> · 3) Mostrá tu rostro 2 segundos.
            <br/><strong style="color:#6ee7b7;">Es 100% privado y se elimina automáticamente al aprobar.</strong>
          </div>
          <input type="file" id="verif-video-file" accept="video/*" capture="environment" class="form-input" style="padding:0.55rem;" required />
        </div>

        <div style="display:flex;flex-direction:column;gap:0.4rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
            <span style="font-size:0.8rem;font-weight:700;color:var(--text-main);">Política del sitio y Protección de datos</span>
            <span id="verif-scroll-hint" style="font-size:0.74rem;color:#fbbf24;font-weight:600;">Deslizá hasta el final para aceptar</span>
          </div>
          <div id="verif-policy-scroll" style="background:var(--bg-input);border:1px solid var(--border-strong);border-radius:10px;padding:0.9rem;max-height:165px;overflow-y:auto;font-size:0.82rem;color:var(--text-main);line-height:1.55;">
            <p style="margin-bottom:0.55rem;"><strong>1. Alcance:</strong> RentaRent ofrece un espacio compartido de registro y transparencia para acuerdos directos. No intermedia pagos ni cobra comisiones.</p>
            <p style="margin-bottom:0.55rem;"><strong>2. Verificación privada:</strong> El video y la titularidad bancaria se usan solo para validación interna y el video se elimina al aprobar la propiedad.</p>
            <p style="margin-bottom:0.7rem;"><strong>3. Veracidad y datos:</strong> Declarás que los datos del alojamiento y la cuenta son reales. Podés solicitar la eliminación de tu cuenta y datos en cualquier momento.</p>
            <label style="display:flex;align-items:flex-start;gap:8px;padding-top:0.6rem;border-top:1px dashed var(--border-strong);opacity:0.55;cursor:pointer;" id="verif-policy-chk-wrap">
              <input type="checkbox" id="verif-policy-chk" disabled style="margin-top:2px;" />
              <span style="color:var(--text-main);font-weight:700;">Leí y acepto la Política del sitio y Protección de datos.</span>
            </label>
          </div>
        </div>
      ` : ''}

      <div id="verif-error-msg" style="display:none;color:#fca5a5;font-size:0.82rem;font-weight:600;"></div>

      <div style="display:flex;justify-content:flex-end;gap:0.5rem;margin-top:0.25rem;">
        <button type="button" class="btn btn-secondary" onclick="closeSharedModal()">Cancelar</button>
        <button type="submit" class="btn btn-primary" id="verif-submit-btn" ${!isApproved ? 'disabled' : ''}>
          ${isApproved ? 'Guardar cambios' : 'Enviar verificación privada'}
        </button>
      </div>
    </form>
  `);

  let selectedPreset = defaultPreset;
  const presetWrap = document.getElementById('verif-preset-btns');
  if (presetWrap) {
    presetWrap.addEventListener('click', (ev) => {
      const btn = ev.target.closest('button[data-preset]');
      if (!btn) return;
      selectedPreset = btn.dataset.preset;
      presetWrap.querySelectorAll('button').forEach(b => {
        b.className = `btn btn-sm ${b.dataset.preset === selectedPreset ? 'btn-primary' : 'btn-secondary'}`;
      });
      const ta = document.getElementById('verif-policy-text');
      if (ta && SHARED_POLICY_PRESETS[selectedPreset]) {
        ta.value = SHARED_POLICY_PRESETS[selectedPreset].text;
      }
    });
  }

  const scrollBox = document.getElementById('verif-policy-scroll');
  const policyChk = document.getElementById('verif-policy-chk');
  const submitBtn = document.getElementById('verif-submit-btn');
  if (scrollBox && policyChk && submitBtn) {
    scrollBox.addEventListener('scroll', () => {
      if (scrollBox.scrollTop + scrollBox.clientHeight >= scrollBox.scrollHeight - 10) {
        policyChk.disabled = false;
        const wrap = document.getElementById('verif-policy-chk-wrap');
        if (wrap) wrap.style.opacity = '1';
        const hint = document.getElementById('verif-scroll-hint');
        if (hint) {
          hint.textContent = 'Lectura completa · Marcá la casilla';
          hint.style.color = '#34d399';
        }
      }
    });
    policyChk.addEventListener('change', () => {
      submitBtn.disabled = !policyChk.checked;
    });
  }

  const form = document.getElementById('form-prop-verification');
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const errEl = document.getElementById('verif-error-msg');
    errEl.style.display = 'none';
    submitBtn.disabled = true;
    const prevText = submitBtn.textContent;
    submitBtn.textContent = 'Enviando...';

    try {
      let videoPath = v?.verification_video_path || null;
      if (!isApproved) {
        const fileInp = document.getElementById('verif-video-file');
        const file = fileInp?.files?.[0];
        if (!file) {
          throw new Error('Grabá o seleccioná el video corto de verificación.');
        }
        submitBtn.textContent = 'Subiendo video privado...';
        const upRes = await sharedSpaceService.uploadVerificationVideo(propertyId, file);
        if (!upRes.ok) throw new Error(upRes.message);
        videoPath = upRes.path;
      }

      submitBtn.textContent = 'Guardando solicitud...';
      const saveRes = await sharedSpaceService.submitPropertyVerification(propertyId, {
        ownerFullName: document.getElementById('verif-owner-name').value,
        ownerCuit: document.getElementById('verif-owner-cuit').value,
        ownerWhatsapp: document.getElementById('verif-owner-wa').value,
        bankName: document.getElementById('verif-bank-name').value,
        bankAliasOrCbu: document.getElementById('verif-bank-alias').value,
        publicLocationLabel: document.getElementById('verif-location').value,
        googleMapsUrl: document.getElementById('verif-maps').value,
        socialHandle: document.getElementById('verif-social').value,
        defaultPolicyPreset: selectedPreset,
        defaultCancellationPolicy: document.getElementById('verif-policy-text').value,
        verificationCode: dailyCode,
        verificationVideoPath: videoPath
      });

      if (!saveRes.ok) throw new Error(saveRes.message);

      if (returnBookingId && saveRes.verification?.status === 'approved') {
        abrirEspacioCompartido(returnBookingId);
      } else {
        abrirVerificacionPropiedad(propertyId);
      }
    } catch (err) {
      errEl.textContent = err.message || 'No se pudo completar el envío.';
      errEl.style.display = 'block';
      submitBtn.disabled = false;
      submitBtn.textContent = prevText;
    }
  });
}

// ============================================================================
// 2. PLANILLA Y GESTIÓN DEL ESPACIO COMPARTIDO POR RESERVA
// ============================================================================
async function abrirEspacioCompartido(bookingId) {
  const booking = AppState.bookings.find(b => b.id === bookingId);
  if (!booking) return;
  const prop = AppState.properties.find(p => p.id === booking.propertyId);
  if (!prop) return;

  if (!cloudSyncService.getUser()) {
    mostrarAlerta(
      'Para generar un enlace de Espacio Compartido para tu huésped necesitás tener sesión iniciada en la nube.',
      'Iniciá sesión en la nube'
    );
    return;
  }

  openSharedModal(`
    <div class="modal-header">
      <h3 class="modal-title">${svgIcon('link')} Espacio Compartido</h3>
      <button class="modal-close" onclick="closeSharedModal()">&times;</button>
    </div>
    <div style="padding:1.2rem;text-align:center;color:var(--text-muted);font-size:0.9rem;">Cargando Espacio Compartido...</div>
  `);

  const [verifRes, spaceRes] = await Promise.all([
    sharedSpaceService.getPropertyVerification(prop.id),
    sharedSpaceService.getSharedSpaceByBooking(booking.id)
  ]);

  if (!verifRes.ok) {
    mostrarAlerta(verifRes.message, 'Error');
    closeSharedModal();
    return;
  }

  const verif = verifRes.verification;

  // Si la propiedad todavía no está aprobada, guiar al propietario en 1 clic
  if (!verif || verif.status !== 'approved') {
    const isPending = verif && verif.status === 'pending';
    openSharedModal(`
      <div class="modal-header">
        <h3 class="modal-title">${svgIcon('shield')} Verificación requerida</h3>
        <button class="modal-close" onclick="closeSharedModal()">&times;</button>
      </div>
      <div class="surface-panel" style="padding:1rem;margin-bottom:1rem;font-size:0.88rem;line-height:1.5;color:var(--text-muted);">
        ${isPending
          ? `<strong style="color:#fbbf24;">${escHtml(prop.nombre)} está en revisión.</strong><br/>Apenas aprobemos tu video privado vas a poder generar Espacios Compartidos para todas sus reservas directas.`
          : `<strong style="color:var(--text-main);">Activá el Espacio Compartido para ${escHtml(prop.nombre)} (1 sola vez).</strong><br/>Para que el huésped confíe en el enlace, primero validamos la titularidad bancaria y un video privado de 20 segundos.`}
      </div>
      <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
        <button class="btn btn-secondary" onclick="closeSharedModal()">Cerrar</button>
        ${!isPending ? `<button class="btn btn-primary" onclick="abrirVerificacionPropiedad('${prop.id}','${booking.id}')">Activar y verificar ahora →</button>` : ''}
      </div>
    `);
    return;
  }

  // Si ya existe el Espacio Compartido, mostrar estado en vivo + WhatsApp + confirmación de seña
  if (spaceRes.ok && spaceRes.space) {
    await renderExistingSpaceModal(spaceRes.space, booking, prop);
    return;
  }

  // Si todavía no existe, mostrar la planilla precargada para crearlo en 1 paso
  const totalDefault = Number(booking.costoTotal || booking.importeCobrado || 0);
  const pct = Number(verif.default_deposit_pct || 30);
  const depositDefault = totalDefault > 0 ? Math.round((totalDefault * pct) / 100) : 0;
  const policyText = verif.default_cancellation_policy || SHARED_POLICY_PRESETS.moderada.text;

  openSharedModal(`
    <div class="modal-header">
      <h3 class="modal-title">${svgIcon('link')} Crear Espacio Compartido</h3>
      <button class="modal-close" onclick="closeSharedModal()">&times;</button>
    </div>

    <div class="surface-panel" style="padding:0.8rem 1rem;margin-bottom:0.9rem;font-size:0.84rem;">
      <strong style="color:var(--text-main);">${escHtml(prop.nombre)}</strong> · ${escHtml(booking.huesped || 'Huésped')}
      <div style="color:var(--text-muted);margin-top:2px;">${fmtFechaLargaES(booking.fechaEntrada)} al ${fmtFechaLargaES(booking.fechaSalida)}</div>
    </div>

    <form id="form-create-shared-space" style="display:flex;flex-direction:column;gap:0.8rem;">
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0.7rem;">
        <div class="form-group" style="margin:0;">
          <label class="form-label">Moneda</label>
          <select id="ss-currency" class="form-input">
            <option value="ARS" selected>Pesos (ARS)</option>
            <option value="USD">Dólares (USD)</option>
          </select>
        </div>
        <div class="form-group" style="margin:0;">
          <label class="form-label">Total acordado *</label>
          <input type="number" id="ss-total" class="form-input" min="0" step="any" required value="${totalDefault}" />
        </div>
        <div class="form-group" style="margin:0;">
          <label class="form-label">Seña para confirmar *</label>
          <input type="number" id="ss-deposit" class="form-input" min="0" step="any" required value="${depositDefault}" />
        </div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0.7rem;">
        <div class="form-group" style="margin:0;">
          <label class="form-label">Check-in (hora)</label>
          <input type="time" id="ss-checkin" class="form-input" value="15:00" />
        </div>
        <div class="form-group" style="margin:0;">
          <label class="form-label">Check-out (hora)</label>
          <input type="time" id="ss-checkout" class="form-input" value="10:00" />
        </div>
        <div class="form-group" style="margin:0;">
          <label class="form-label">Bloqueo temporal</label>
          <select id="ss-lock-hours" class="form-input">
            <option value="12">12 horas</option>
            <option value="24" selected>24 horas</option>
            <option value="48">48 horas</option>
          </select>
        </div>
      </div>

      <div class="form-group" style="margin:0;">
        <label class="form-label">Incluido (separado por coma)</label>
        <input type="text" id="ss-included" class="form-input" placeholder="Ej. Ropa blanca, Wi-Fi, Cochera, Limpieza final" />
      </div>

      <div class="form-group" style="margin:0;">
        <label class="form-label">No incluido / Restricciones (opcional)</label>
        <input type="text" id="ss-excluded" class="form-input" placeholder="Ej. No se admiten mascotas" />
      </div>

      <div class="form-group" style="margin:0;">
        <label class="form-label">Regla de cancelación y no presentado</label>
        <textarea id="ss-policy" class="form-input" rows="2" style="font-size:0.82rem;">${escHtml(policyText)}</textarea>
      </div>

      <div id="ss-create-err" style="display:none;color:#fca5a5;font-size:0.82rem;font-weight:600;"></div>

      <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
        <button type="button" class="btn btn-secondary" onclick="closeSharedModal()">Cancelar</button>
        <button type="submit" class="btn btn-primary" id="ss-create-btn">Generar Espacio Compartido</button>
      </div>
    </form>
  `);

  document.getElementById('form-create-shared-space').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const btn = document.getElementById('ss-create-btn');
    const errEl = document.getElementById('ss-create-err');
    errEl.style.display = 'none';
    btn.disabled = true;
    btn.textContent = 'Generando enlace...';

    const splitCsv = (str) => String(str || '').split(',').map(s => s.trim()).filter(Boolean);

    const res = await sharedSpaceService.createSharedSpace(booking, {
      currency: document.getElementById('ss-currency').value,
      totalAmount: Number(document.getElementById('ss-total').value) || 0,
      depositAmount: Number(document.getElementById('ss-deposit').value) || 0,
      checkInTime: document.getElementById('ss-checkin').value || '15:00',
      checkOutTime: document.getElementById('ss-checkout').value || '10:00',
      lockHours: Number(document.getElementById('ss-lock-hours').value) || 24,
      includedItems: splitCsv(document.getElementById('ss-included').value),
      excludedItems: splitCsv(document.getElementById('ss-excluded').value),
      cancellationPolicy: document.getElementById('ss-policy').value,
      hostCommitment: DEFAULT_HOST_COMMITMENT
    });

    if (!res.ok) {
      errEl.textContent = res.message || 'No se pudo crear el Espacio Compartido.';
      errEl.style.display = 'block';
      btn.disabled = false;
      btn.textContent = 'Generar Espacio Compartido';
      return;
    }

    await renderExistingSpaceModal(res.space, booking, prop);
  });
}

async function renderExistingSpaceModal(space, booking, prop) {
  const shareUrl = sharedSpaceService.buildShareUrl(space.share_token);
  const waUrl = sharedSpaceService.buildWhatsAppShareUrl(space, prop.nombre, space.guest_name);
  const proofUrl = space.proof_storage_path
    ? await sharedSpaceService.getProofSignedUrl(space.proof_storage_path)
    : null;

  const events = Array.isArray(space.events) ? space.events : [];
  const cur = space.currency === 'USD' ? 'USD ' : '$';

  openSharedModal(`
    <div class="modal-header">
      <h3 class="modal-title">${svgIcon('link')} Espacio Compartido ${escHtml(space.code)}</h3>
      <button class="modal-close" onclick="closeSharedModal()">&times;</button>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.85rem;">
      <div>
        <div style="font-weight:700;color:var(--text-main);">${escHtml(prop.nombre)} · ${escHtml(space.guest_name || booking.huesped)}</div>
        <div style="font-size:0.82rem;color:var(--text-muted);">${fmtFechaLargaES(booking.fechaEntrada)} al ${fmtFechaLargaES(booking.fechaSalida)}</div>
      </div>
      ${statusBadgeHtml(space.status)}
    </div>

    <div class="surface-panel" style="padding:0.85rem;margin-bottom:0.85rem;display:grid;grid-template-columns:repeat(3,1fr);gap:0.6rem;text-align:center;">
      <div>
        <div style="font-size:0.74rem;color:var(--text-muted);">Total</div>
        <div style="font-weight:800;color:var(--text-main);">${cur}${Number(space.total_amount || 0).toLocaleString('es-AR')}</div>
      </div>
      <div>
        <div style="font-size:0.74rem;color:var(--text-muted);">Seña</div>
        <div style="font-weight:800;color:${space.status === 'confirmada' ? 'var(--accent-primary)' : 'var(--accent-warning)'};">${cur}${Number(space.deposit_amount || 0).toLocaleString('es-AR')}</div>
      </div>
      <div>
        <div style="font-size:0.74rem;color:var(--text-muted);">Saldo</div>
        <div style="font-weight:800;color:var(--text-main);">${cur}${Number(space.balance_amount || 0).toLocaleString('es-AR')}</div>
      </div>
    </div>

    <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.9rem;">
      <a href="${waUrl}" target="_blank" rel="noopener" class="btn btn-primary btn-sm" style="flex:1;">
        ${svgIcon('send')} Enviar por WhatsApp
      </a>
      <button type="button" class="btn btn-secondary btn-sm" id="ss-copy-link-btn">
        ${svgIcon('link')} Copiar enlace
      </button>
      <a href="${escHtml(shareUrl)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">
        Ver como huésped
      </a>
    </div>

    ${(space.status === 'comprobante_enviado' || space.status === 'acordado') ? `
      <div class="surface-panel" style="padding:0.9rem;margin-bottom:0.9rem;border:1px solid var(--accent-primary);display:flex;flex-direction:column;gap:0.65rem;">
        <div style="font-weight:700;color:var(--text-main);font-size:0.88rem;">
          ${space.status === 'comprobante_enviado'
            ? (space.proof_filename ? 'Comprobante cargado por el huésped' : 'El huésped avisó que ya transfirió la seña')
            : 'Acuerdo aceptado · Pendiente de acreditación de seña'}
        </div>
        <div style="font-size:0.8rem;color:var(--text-muted);">
          ${space.proof_filename ? `Archivo: <strong style="color:var(--text-main);">${escHtml(space.proof_filename)}</strong> · ` : ''}
          Verificá siempre en tu banco o billetera que el dinero impactó antes de confirmar.
        </div>
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
          ${proofUrl ? `<a href="${escHtml(proofUrl)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">Ver comprobante</a>` : ''}
          <button type="button" class="btn btn-primary btn-sm" id="ss-confirm-deposit-btn">
            ${svgIcon('check')} Confirmar que recibí la seña
          </button>
          ${space.status === 'comprobante_enviado' ? `
            <button type="button" class="btn btn-danger btn-sm" id="ss-reject-deposit-btn">
              No recibí el dinero
            </button>
          ` : ''}
        </div>
      </div>
    ` : ''}

    ${space.status === 'confirmada' ? `
      <div class="surface-panel" style="padding:0.85rem;margin-bottom:0.9rem;border-left:4px solid var(--accent-primary);font-size:0.85rem;color:var(--text-main);">
        <strong style="color:var(--accent-primary);">Reserva confirmada.</strong> La seña fue acreditada y el huésped ya tiene su constancia compartida en el enlace.
      </div>
    ` : ''}

    <div class="surface-panel" style="padding:0.85rem;margin-bottom:0.9rem;">
      <div style="font-size:0.82rem;font-weight:700;color:var(--text-main);margin-bottom:0.45rem;">Historial compartido</div>
      <div style="display:flex;flex-direction:column;gap:0.35rem;font-size:0.78rem;color:var(--text-muted);">
        ${events.map(ev => `<div>• <strong>${fmtDateTimeAR(ev.at)}</strong> — ${escHtml(ev.label)}</div>`).join('')}
      </div>
    </div>

    <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
      ${space.status !== 'cancelada' && space.status !== 'confirmada'
        ? `<button type="button" class="btn btn-danger btn-sm" id="ss-revoke-btn">Revocar enlace</button>`
        : '<span></span>'}
      <button type="button" class="btn btn-secondary btn-sm" onclick="closeSharedModal()">Cerrar</button>
    </div>
  `);

  const copyBtn = document.getElementById('ss-copy-link-btn');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(shareUrl);
        copyBtn.textContent = 'Enlace copiado';
        setTimeout(() => { copyBtn.innerHTML = `${svgIcon('link')} Copiar enlace`; }, 2000);
      } catch (_) {
        mostrarAlerta(shareUrl, 'Enlace del Espacio Compartido');
      }
    });
  }

  const confirmBtn = document.getElementById('ss-confirm-deposit-btn');
  if (confirmBtn) {
    confirmBtn.addEventListener('click', async () => {
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Confirmando...';
      const upd = await sharedSpaceService.confirmDepositReceived(space, booking);
      if (!upd.ok) {
        mostrarAlerta(upd.message, 'No se pudo confirmar');
        confirmBtn.disabled = false;
        confirmBtn.innerHTML = `${svgIcon('check')} Confirmar que recibí la seña`;
        return;
      }
      renderReservas();
      renderDashboard();
      renderFinanzasModulo();
      await renderExistingSpaceModal(upd.space, AppState.bookings.find(b => b.id === booking.id) || booking, prop);
    });
  }

  const rejectBtn = document.getElementById('ss-reject-deposit-btn');
  if (rejectBtn) {
    rejectBtn.addEventListener('click', async () => {
      rejectBtn.disabled = true;
      rejectBtn.textContent = 'Actualizando...';
      const rej = await sharedSpaceService.rejectDepositProof(space);
      if (!rej.ok) {
        mostrarAlerta(rej.message, 'Error');
        rejectBtn.disabled = false;
        rejectBtn.textContent = 'No recibí el dinero';
        return;
      }
      await renderExistingSpaceModal(rej.space, booking, prop);
    });
  }

  const revokeBtn = document.getElementById('ss-revoke-btn');
  if (revokeBtn) {
    revokeBtn.addEventListener('click', async () => {
      revokeBtn.disabled = true;
      const rev = await sharedSpaceService.revokeSharedSpace(space.id);
      if (!rev.ok) {
        mostrarAlerta(rev.message, 'Error');
        revokeBtn.disabled = false;
        return;
      }
      closeSharedModal();
    });
  }
}

// ============================================================================
// 3. MODAL PLAN ANUAL MULTI-PROPIEDAD (2 O MÁS ALOJAMIENTOS)
// ============================================================================
function abrirModalPlanAnual(currentCount = 1, maxAllowed = 1, userEmail = '') {
  const emailSubject = encodeURIComponent('Activar Plan Anual Multi-Propiedad en RentaRent');
  const emailBody = encodeURIComponent(
    `Hola, quiero activar el Plan Anual Multi-Propiedad en RentaRent.\n` +
    `Cuenta: ${userEmail || '(indicar correo de cuenta)'}\n` +
    `Plan de interés: Propietario (USD 39/año) / Administrador (USD 99/año)`
  );
  const mailtoHref = `mailto:danielsosa15@hotmail.com?subject=${emailSubject}&body=${emailBody}`;

  openSharedModal(`
    <div class="modal-header">
      <h3 class="modal-title">${svgIcon('shield')} Plan Anual Multi-Propiedad</h3>
      <button class="modal-close" onclick="closeSharedModal()">&times;</button>
    </div>

    <p style="font-size:0.88rem;color:var(--text-muted);line-height:1.5;margin-bottom:0.9rem;">
      Tu primera propiedad en <strong style="color:var(--text-main);">RentaRent</strong> es gratis y sin comisiones.
      Actualmente tenés <strong style="color:var(--text-main);">${currentCount} alojamiento(s)</strong> (límite actual: ${maxAllowed}).
      Para administrar <strong style="color:var(--text-main);">2 o más propiedades</strong> en la misma cuenta, elegí un abono anual:
    </p>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:0.75rem;margin-bottom:0.9rem;">
      <div class="surface-panel" style="padding:0.95rem;border:1.5px solid var(--accent-primary);">
        <div style="font-size:0.74rem;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;color:var(--accent-primary);">Plan Propietario</div>
        <div style="font-size:1.3rem;font-weight:900;color:var(--text-main);margin:4px 0;">USD 39 <span style="font-size:0.78rem;font-weight:600;color:var(--text-muted);">/ año</span></div>
        <div style="font-size:0.8rem;color:var(--text-muted);line-height:1.4;">Hasta <strong>5 propiedades</strong> · Espacios Compartidos, iCal y contabilidad completa.</div>
      </div>
      <div class="surface-panel" style="padding:0.95rem;">
        <div style="font-size:0.74rem;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;color:var(--accent-primary);">Plan Administrador</div>
        <div style="font-size:1.3rem;font-weight:900;color:var(--text-main);margin:4px 0;">USD 99 <span style="font-size:0.78rem;font-weight:600;color:var(--text-muted);">/ año</span></div>
        <div style="font-size:0.8rem;color:var(--text-muted);line-height:1.4;">Hasta <strong>20 propiedades</strong> · Ideal para gestores e inmobiliarias.</div>
      </div>
    </div>

    <div class="surface-panel" style="padding:0.85rem;margin-bottom:0.9rem;font-size:0.82rem;color:var(--text-main);display:flex;flex-direction:column;gap:0.45rem;">
      <div>${svgIcon('check')} <strong>0% de comisión</strong> en reservas directas y Espacios Compartidos verificados.</div>
      <div>${svgIcon('check')} <strong>1 solo pago anual</strong> (en dólares o equivalente en pesos por transferencia / Mercado Pago).</div>
    </div>

    <div style="font-size:0.8rem;color:var(--text-muted);border-left:3px solid var(--accent-primary);padding-left:0.7rem;margin-bottom:1rem;line-height:1.45;">
      Tu alojamiento actual, sus reservas y tus Espacios Compartidos siguen funcionando normalmente sin cambios.
    </div>

    <div style="display:flex;flex-direction:column;gap:0.55rem;">
      <a href="${mailtoHref}" class="btn btn-primary btn-full" style="text-decoration:none;">
        ${svgIcon('send')} Solicitar activación del Plan Anual
      </a>
      <button type="button" class="btn btn-secondary btn-full" onclick="closeSharedModal()">
        Seguir gratis con mi propiedad actual
      </button>
    </div>
  `);
}

/* === src/ui/legacyBridge.js === */
function registerLegacyGlobals() {
  const api = {
    // Core & Utils
    toLocalISO, parseLocalDate, calcularNoches, formatFechaAR, getRangoFechas, fmtMonto, ordinalEspanol,
    // Modals & Theme
    cerrarModal, mostrarAlerta, mostrarConfirmacion, toggleTheme, refreshCustomSelects,
    // Navigation & Selects
    switchTab, renderIfActive, poblarSelectsPropiedades, actualizarSelectReservaGasto, poblarSelectAnios,
    onHeaderGlobalSearch, closeHeaderSearch,
    // Dashboard
    renderDashboard, renderGiftcards, cambiarPeriodo,
  renderMovimientosAlert, dismissMovimientosAlert,
    renderDashPropSelector, toggleDashPropDropdown, cerrarDashPropDropdown, toggleFavoritaDash,
    toggleGiftcardsCustomize, moverGiftcardPaso, iniciarIntercambioGiftcard,
    abrirModalColorGiftcard, setGiftcardColorMode, onGiftcardCustomColorInput,
    resetGiftcardColor, saveGiftcardColor,
    // Properties & Largo Plazo
    abrirModalPropDetalle, renderReservasPropiedad, renderInformePropiedad, renderPropiedades,
    toggleCamposLargoPlazo, calcularMesesContratoPropiedad, recalcularIngresoPotencialLargoPlazo,
    abrirModalPropiedad, guardarPropiedad, editarPropiedad, eliminarPropiedad,
    cambiarEstadoOperativoPropiedad, toggleEstadoPropiedad, guardarTarifaPropiedad,
    renderDetalleLargoPlazo, registrarPagoMensualLP, eliminarPagoMensualLP, generarTicketPagoLP, onCambioTipoPagoLP, mostrarInfoAjusteManual,
    switchInquilinosSubtab, renderContratosTab, abrirModalRescindirContrato, confirmarRescisionContrato,
    // Contracts & Inventory
    abrirModalContratoLP, generarTextoContratoLP, guardarCambiosContratoLP, marcarContratoEditadoManualLP, toggleBloqueoContratoLP, agregarClausulaAdicionalLP,
    quitarClausulaAdicionalLP, agregarItemInventarioLP, quitarItemInventarioLP,
    exportarContratoJSON, copiarContratoLP, descargarContratoLP, imprimirContratoLP,
    abrirContratoArchivadoPDF, modificarContratoArchivado, abrirModalPdfContrato, abrirContratoDesdeGiftcard,
    agregarAdjuntosContratoLP, quitarAdjuntoContratoLP, verAdjuntoContratoLP, renderAdjuntosContratoLP,
    abrirMotorContratosLibre, onCambioPropiedadContratoLP,
    // Rentals, Calendar & Tickets
    renderReservas, irAReservaDesdeDashboard, actualizarTarifaSugeridaReserva, recalcularCostoReservaPorNoches,
    abrirModalReserva, guardarReserva, editarReserva, cancelarReserva, eliminarReserva,
    setTipoPagoReserva, actualizarRestaPagar,
    abrirArchivoTickets, renderArchivoTickets, debouncedRenderArchivoTickets,
    verTicketArchivo, copiarTicketArchivo, eliminarTicketArchivo,
    generarTicketDesdeForm, generarTicketReserva, copiarTicket,
    setTipoPagoTicket, actualizarMontoAnticipoTicket, actualizarPieTicket,
    abrirHistorialReservas, descargarTicketImagen, bajarTicketImagen, copiarTicketImagen,
    renderResCalendario, renderCalendarioPropiedad, cambiarMesCalendario, cambiarMesResCal,
  irAMesAnioCalendario, irAHoyCalendario,
    seleccionarFechaRes, onCambioPropiedadReserva, destacarReservaEnCalendario,
    // Expenses
    renderGastos, abrirModalGasto, editarGasto, asociarGastoReserva, guardarGasto, eliminarGasto,
    // Finance & Reports
    aplicarFiltroGlobalFinanzas, ordenarExcelPor, renderFinanzasModulo,
    renderGrillaExcel, debouncedRenderGrillaExcel, exportarExcelCSV,
    renderGraficoDashboard, aplicarFiltroEstadisticas, renderTablaMovimientosEstadisticas, ordenarMovimientosEstPor, renderReporte, exportarCSV, exportarPDF,
    // Licensing & Cloud Sync
    instalarPWA,
    abrirModalCloudAuth, switchCloudAuthMode, submitCloudAuth,
    sincronizarNubeManual, cerrarSesionCloud,
    abrirModalIcalSync, renderIcalSyncPanel, copiarUrlExportIcal,
    agregarFeedIcal, sincronizarIcalPropiedad, eliminarFeedIcal,
    // Shared Spaces & Property Verification
    abrirVerificacionPropiedad, abrirEspacioCompartido, closeSharedModal, abrirModalPlanAnual,
    // Settings & Billing
    renderSettings, applyThemePreference, guardarConfiguracion, exportarBackupOffline, importarBackupOffline,
    renderBilling, renderBillingHistory, refreshBillingLivePreview, toggleSenaBillingRow, precargarDocumentoDesdeReserva,
    precargarDocumentoDesdeLargoPlazo, onCambioCuotaLargoPlazo, onCambioTipoConceptoLP, nuevoDocumentoManual,
    cancelarEdicionDocumento, guardarDocumentoBilling, editarDocumentoBilling, verDocumentoBilling,
    abrirModalTicketBilling, rehacerDocumentoBilling,
    copiarTextoBilling, copiarImagenBilling, enviarWhatsappBilling, switchBillingMobilePane,
    syncBillingQuickPills, seleccionarModoRapidoBilling, seleccionarFormatoBilling,
    descargarImagenBilling, descargarDocumentoBilling, duplicarDocumentoBilling,
    eliminarDocumentoBilling, imprimirFacturaBilling
  };

  Object.assign(window, api);

  window.RentaRent = {
    AppState,
    storageService,
    cloudSyncService,
    guestService,
    inventoryService,
    ticketService,
    CONTRACT_TEMPLATES,
    CLAUSE_LIBRARY,
    DOCUMENT_RENDERER,
    core: { fmtMonto, calcularNoches, formatFechaAR, getRangoFechas, toggleTheme, globalFilter: AppState.filters.globalFilter },
    storage: {
      loadAll: () => AppState.loadAll(),
      saveCore: () => AppState.saveCore(),
      obtenerArchivoTickets: () => ticketService.obtenerArchivoTickets(),
      guardarTicketEnArchivo: (...args) => ticketService.guardarTicketEnArchivo(...args)
    },
    finanzas: { calcularRentabilidadReserva, calcularResumenPropiedad, aplicarFiltroGlobalFinanzas, ordenarExcelPor, renderFinanzasModulo, renderGrillaExcel, exportarExcelCSV },
    ...api
  };
}

/* === src/app.js === */
registerTabRenderers({
  dashboard: renderDashboard,
  reservas: () => {
    if (AppState.ui.inquilinosSubtab === 'contratos') renderContratosTab();
    else renderReservas();
  },
  gastos: renderGastos,
  propiedades: renderPropiedades,
  graficos: renderGraficoDashboard,
  finanzas: renderFinanzasModulo,
  billing: nuevoDocumentoManual,
  settings: renderSettings
});

registerLegacyGlobals();
initThemeAndDatePickers();
initBackHandler(() => switchTab('dashboard'));
initWheelGuard();
initLicenciaAndPWA();

window.addEventListener('DOMContentLoaded', () => {
  AppState.loadAll();
  if (AppState.settings?.theme) applyThemePreference(AppState.settings.theme);
  poblarSelectsPropiedades();
  poblarSelectAnios();
  initCustomSelects();
  renderDashboard();
  AppState.ui.tabRenderedVersion.dashboard = AppState.ui.dataVersion;
  initCloudSyncUI();
  document.addEventListener('click', (e) => {
    const wrap = document.getElementById('dash-prop-selector');
    const btnProp = document.getElementById('btn-nav-prop-fav');
    const menu = document.getElementById('dash-prop-dropdown-menu');
    if (menu && menu.classList.contains('open') && wrap && !wrap.contains(e.target) && (!btnProp || !btnProp.contains(e.target))) {
      menu.classList.remove('open');
    }
    const sWrap = document.getElementById('header-search-wrap');
    const sRes = document.getElementById('header-search-results');
    if (sRes && sRes.classList.contains('open') && sWrap && !sWrap.contains(e.target)) {
      sRes.classList.remove('open');
    }
  });
});

})();
