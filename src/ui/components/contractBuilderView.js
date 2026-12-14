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
import { cerrarModal, mostrarAlerta, mostrarConfirmacion } from './modalManager.js';
import { renderContratosTab } from './contractsListView.js';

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

export function onCambioPropiedadContratoLP() {
  const sel = document.getElementById('con-prop-select');
  const val = sel ? sel.value : '';
  abrirModalContratoLP(val || FREE_PROP_ID);
}

export function abrirMotorContratosLibre() {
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

export function renderAdjuntosContratoLP() {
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

export function agregarAdjuntosContratoLP(fileList) {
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

export function quitarAdjuntoContratoLP(id) {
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

export function verAdjuntoContratoLP(id) {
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

export function marcarContratoEditadoManualLP() {
  if (isCurrentContractLocked()) return;
  setContractStatus('● Cambios sin guardar', true);
}

export function generarTextoContratoLP(immediateSave = false, forceResetManual = false) {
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

export function guardarCambiosContratoLP({ silent = false } = {}) {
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

export function toggleBloqueoContratoLP() {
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

export function abrirModalContratoLP(propId, archiveId = null) {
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

export function abrirModalPdfContrato(propId, archiveId = null) {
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

export function abrirContratoDesdeGiftcard(propId) {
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

export function abrirContratoArchivadoPDF(propId, archiveId) {
  abrirModalPdfContrato(propId, archiveId);
}

export function modificarContratoArchivado(propId, archiveId) {
  abrirModalContratoLP(propId, archiveId);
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
