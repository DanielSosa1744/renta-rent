import { GIFTCARD_GRADIENTS } from '../../config/constants.js';
import { AppState } from '../../state/appState.js';
import { propertyService } from '../../properties/propertyService.js';
import { billingService } from '../../services/billingService.js';
import { calcularNoches, formatFechaAR, toLocalISO } from '../../utils/dateUtils.js';
import { fmtMonto } from '../../utils/currencyUtils.js';
import { cerrarModal } from './modalManager.js';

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

export function toggleGiftcardsCustomize() {
  giftcardsCustomizeMode = !giftcardsCustomizeMode;
  if (!giftcardsCustomizeMode) giftcardSwapSourceId = null;
  updateCustomizeHeaderUI();
  renderGiftcards();
}

export function moverGiftcardPaso(propId, delta) {
  const visibles = AppState.properties.filter(p => p.estadoOperativo !== 'archivado');
  const idx = visibles.findIndex(p => p.id === propId);
  if (idx === -1) return;
  const targetIdx = idx + delta;
  if (targetIdx < 0 || targetIdx >= visibles.length) return;
  propertyService.reorderProperties(propId, visibles[targetIdx].id, 'swap');
  renderGiftcards();
}

export function iniciarIntercambioGiftcard(propId) {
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

export function renderGiftcards() {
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

export function setGiftcardColorMode(mode) {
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

export function onGiftcardCustomColorInput() {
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

export function selectGiftcardSwatch(bg) {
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

export function abrirModalColorGiftcard(propId) {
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

export function resetGiftcardColor() {
  colorEditValue = '';
  updateGiftcardColorPreview();
}

export function saveGiftcardColor() {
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

export function dismissMovimientosAlert() {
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

export function renderMovimientosAlert(nowOverride) {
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

export function renderDashboard(opts) {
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

export function cambiarPeriodo(periodo, el) {
  AppState.filters.periodoFiltro = periodo;
  document.querySelectorAll('.period-btn').forEach(b => b.classList.remove('active'));
  if (el) el.classList.add('active');
  renderDashboard({ skipGiftcards: true });
}

export function renderDashPropSelector() {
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

export function toggleDashPropDropdown(forceClose = false) {
  const menu = document.getElementById('dash-prop-dropdown-menu');
  if (!menu) return;
  if (forceClose) {
    menu.classList.remove('open');
    return;
  }
  renderDashPropSelector();
  menu.classList.toggle('open');
}

export function cerrarDashPropDropdown() {
  toggleDashPropDropdown(true);
}

export function toggleFavoritaDash(propId) {
  propertyService.toggleFavorite(propId);
  renderDashPropSelector();
  renderGiftcards();
}
