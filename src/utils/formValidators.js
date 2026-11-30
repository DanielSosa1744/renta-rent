export function normalizeText(str) {
  return String(str || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,;:/\-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function validarEmail(email) {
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

export function validarTelefono(tel) {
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

export function validarCuit(val) {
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

export function validarDni(val) {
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

export function validarDniOCuit(val) {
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

export function validarUnicidadPropiedad(properties, { id = '', direccion = '', unidad = '' }) {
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

export function clearFormErrors(containerOrId) {
  const root = typeof containerOrId === 'string'
    ? document.getElementById(containerOrId)
    : (containerOrId || document);
  if (!root) return;
  root.querySelectorAll('.is-invalid').forEach(el => el.classList.remove('is-invalid'));
  root.querySelectorAll('.field-error-msg').forEach(el => el.remove());
}

export function setFieldError(inputOrId, message, focusFirst = true) {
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

export const formValidators = {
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
