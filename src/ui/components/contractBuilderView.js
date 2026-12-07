import { STORAGE_KEYS } from '../../config/constants.js';
import { storageService } from '../../storage/storageService.js';
import { AppState } from '../../state/appState.js';
import { inventoryService } from '../../inventory/inventoryService.js';
import { buildContractDocument } from '../../contracts/generators/contractBuilder.js';
import { DOCUMENT_RENDERER } from '../../contracts/generators/documentRenderer.js';
import { pdfExporter } from '../../contracts/generators/pdfExporter.js';
import { propertyService } from '../../properties/propertyService.js';
import {
  clearFormErrors,
  setFieldError,
  validarDni,
  validarCuit,
  validarDniOCuit,
  validarEmail
} from '../../utils/formValidators.js';
import { mostrarAlerta, mostrarConfirmacion } from './modalManager.js';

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
    tipoIntereses: getV('con-intereses') || 'BNA_ACTIVE_RATE',
    pagoDesde,
    pagoHasta,
    ocupantes,
    locador,
    inquilino: { cuit: getV('con-inq-cuit'), email: getV('con-inq-email') },
    fiador: { nombre: getV('con-fiador-nombre'), dni: getV('con-fiador-dni'), domicilio: getV('con-fiador-domicilio') },
    checkboxClauses,
    customClauses: leerClausulasAdicionalesUI(),
    inventoryItems: leerInventoryItemsUI()
  };
}

function setContractStatus(text, isUnsaved = false) {
  const el = document.getElementById('con-saved-status');
  if (!el) return;
  el.textContent = text || '';
  el.style.color = isUnsaved ? 'var(--color-warning-text)' : 'var(--accent-primary)';
}

function isCurrentContractLocked() {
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
  if (btnSave) btnSave.disabled = isLocked;
  if (btnRegen) btnRegen.disabled = isLocked;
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

export function marcarContratoEditadoManualLP() {
  if (isCurrentContractLocked()) return;
  setContractStatus('● Cambios sin guardar', true);
}

export function generarTextoContratoLP(immediateSave = false, forceResetManual = false) {
  const p = propertyService.getById(AppState.ui.contratoPropIdActual);
  if (!p || p.contractDocument?.metadata?.isLocked) return;
  const formInput = leerFormContratoUI(p);
  const doc = buildContractDocument(p, formInput);
  doc.hasManualEdits = false;
  doc.renderedText = DOCUMENT_RENDERER.render(doc);
  p.contractDocument = doc;
  if (immediateSave) AppState.saveCore();
  else AppState.saveCoreDebounced();

  const ta = document.getElementById('contrato-lp-texto');
  if (ta) ta.value = doc.renderedText;
  setContractStatus(forceResetManual ? '✓ Regenerado desde plantilla' : '', false);
}

export function guardarCambiosContratoLP({ silent = false } = {}) {
  const p = propertyService.getById(AppState.ui.contratoPropIdActual);
  const ta = document.getElementById('contrato-lp-texto');
  if (!p || !ta) return false;
  if (p.contractDocument?.metadata?.isLocked) {
    if (!silent) mostrarAlerta('El contrato está bloqueado. Desbloquealo primero si necesitás editarlo.', 'Contrato bloqueado');
    return false;
  }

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
    return false;
  }

  const doc = buildContractDocument(p, leerFormContratoUI(p));
  doc.renderedText = ta.value;
  doc.hasManualEdits = true;
  doc.metadata.updatedAt = new Date().toISOString();
  p.contractDocument = doc;
  p.fechaActualizacion = doc.metadata.updatedAt;
  AppState.saveCore();

  setContractStatus('✓ Cambios guardados', false);
  if (!silent) {
    mostrarAlerta('Los cambios del contrato se guardaron correctamente.', 'Contrato guardado');
  }
  return true;
}

export function toggleBloqueoContratoLP() {
  const p = propertyService.getById(AppState.ui.contratoPropIdActual);
  if (!p) return;
  const currentlyLocked = Boolean(p.contractDocument?.metadata?.isLocked);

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

  if (!guardarCambiosContratoLP({ silent: true })) return;
  mostrarConfirmacion(
    '¿Finalizar y bloquear este contrato? Quedará en modo solo lectura para evitar modificaciones accidentales (podrás desbloquearlo luego si necesitás editarlo).',
    () => {
      if (!p.contractDocument) return;
      const nowISO = new Date().toISOString();
      p.contractDocument.metadata.isLocked = true;
      p.contractDocument.metadata.status = 'FINALIZED';
      p.contractDocument.metadata.lockedAt = nowISO;
      p.contractDocument.metadata.updatedAt = nowISO;
      p.fechaActualizacion = nowISO;
      AppState.saveCore();
      applyContractLockUI(true);
    },
    'Finalizar y bloquear contrato'
  );
}

export function agregarClausulaAdicionalLP(titulo = '', texto = '', regen = true) {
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

export function quitarClausulaAdicionalLP(btn) {
  if (isCurrentContractLocked()) return;
  const item = btn?.closest('.con-extra-item');
  if (item) item.remove();
  generarTextoContratoLP();
}

export function agregarItemInventarioLP(preset = {}, regen = true) {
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

export function quitarItemInventarioLP(btn) {
  if (isCurrentContractLocked()) return;
  const row = btn?.closest('.con-inv-item');
  if (row) row.remove();
  generarTextoContratoLP();
}

export function abrirModalContratoLP(propId) {
  AppState.ui.contratoPropIdActual = propId || AppState.ui.propDetalleActualId;
  const p = propertyService.getById(AppState.ui.contratoPropIdActual);
  if (!p) return;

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

  const doc = p.contractDocument || null;
  const setEl = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };

  const invWrap = document.getElementById('con-inventory-list');
  const extWrap = document.getElementById('con-clausulas-extra-list');
  if (invWrap) invWrap.innerHTML = '';
  if (extWrap) extWrap.innerHTML = '';

  if (doc) {
    setEl('con-tipo', doc.metadata?.documentType || 'LEASE_RESIDENTIAL');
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
      if (enabledMap.has(cid)) chk.checked = enabledMap.get(cid);
    });
    (doc.inventory?.items || []).forEach(it => agregarItemInventarioLP(it, false));
    (doc.clauses || []).filter(c => c.clauseId === 'CUSTOM_CLAUSE').forEach(c =>
      agregarClausulaAdicionalLP(c.variables?.title || '', c.variables?.body || '', false)
    );
  } else {
    setEl('con-tipo', 'LEASE_RESIDENTIAL');
    setEl('con-intereses', 'BNA_ACTIVE_RATE');
    setEl('con-inq-cuit', '');
    setEl('con-inq-email', p.inquilinoEmail || '');
    setEl('con-pago-desde', 1);
    setEl('con-pago-hasta', 10);
    setEl('con-ocupantes', 3);
  }

  if (doc && (doc.hasManualEdits || doc.metadata?.isLocked) && typeof doc.renderedText === 'string' && doc.renderedText.trim()) {
    const fiadorBox = document.getElementById('con-fiador-box');
    if (fiadorBox) {
      const hasGar = (doc.clauses || []).some(c => (c.clauseId === 'GUARANTOR_PERSON' || c.clauseId === 'GUARANTY_PROPERTY') && c.enabled);
      fiadorBox.style.display = hasGar ? 'block' : 'none';
    }
    const ta = document.getElementById('contrato-lp-texto');
    if (ta) ta.value = doc.renderedText;
    setContractStatus('✓ Texto personalizado guardado', false);
  } else {
    generarTextoContratoLP(true, false);
  }
  applyContractLockUI(Boolean(doc?.metadata?.isLocked));
  document.getElementById('modal-contrato-lp').classList.add('open');
}

export function exportarContratoJSON() {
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

export function copiarContratoLP() {
  const ta = document.getElementById('contrato-lp-texto');
  if (!ta) return;
  pdfExporter.copyText(
    ta.value,
    () => mostrarAlerta('Contrato copiado al portapapeles.', 'Copiado'),
    () => { ta.select(); document.execCommand('copy'); }
  );
}

export function descargarContratoLP() {
  const ta = document.getElementById('contrato-lp-texto');
  const p = propertyService.getById(AppState.ui.contratoPropIdActual);
  if (!ta) return;
  pdfExporter.downloadTxt(ta.value, p?.nombre);
}

export function imprimirContratoLP() {
  const ta = document.getElementById('contrato-lp-texto');
  if (!ta) return;
  pdfExporter.printPdf(ta.value);
}
