import { AppState } from '../../state/appState.js';
import { propertyService } from '../../properties/propertyService.js';
import { billingService } from '../../services/billingService.js';
import { validarFechasContratoLP, conflictoReservasEnContrato } from '../../properties/propertyValidations.js';
import { calcularResumenPropiedad } from '../../dashboard/financeEngine.js';
import { calcularNoches, formatFechaAR, getRangoFechas, toLocalISO } from '../../utils/dateUtils.js';
import { fmtMonto } from '../../utils/currencyUtils.js';
import {
  clearFormErrors,
  setFieldError,
  validarDniOCuit,
  validarTelefono,
  validarEmail,
  validarUnicidadPropiedad
} from '../../utils/formValidators.js';
import { cerrarModal, mostrarAlerta, mostrarConfirmacion } from './modalManager.js';
import { renderIfActive, poblarSelectsPropiedades } from './tabRouter.js';
import { renderDashboard, renderGiftcards } from './dashboardView.js';
import { renderCalendarioPropiedad, abrirModalReserva } from './rentalsView.js';

function getBadgeEstadoPropiedad(estado) {
  if (estado === 'mantenimiento') return '<span class="prop-status-badge mantenimiento">Mantenimiento</span>';
  if (estado === 'archivado') return '<span class="prop-status-badge archivado">Archivado</span>';
  return '<span class="prop-status-badge activa">Activo</span>';
}

export function renderReservasPropiedad() {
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

export function renderPropiedades() {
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

export function renderDetalleLargoPlazo(p) {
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

export function renderInformePropiedad(propId) {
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

export function abrirModalPropDetalle(propId) {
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

export function calcularMesesContratoPropiedad() {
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

export function recalcularIngresoPotencialLargoPlazo(recalcFin = false) {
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

export function toggleCamposLargoPlazo() {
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

export async function abrirModalPropiedad() {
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

export function guardarPropiedad(e) {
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

export function editarPropiedad(id) {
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

export function eliminarPropiedad(id) {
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

export function cambiarEstadoOperativoPropiedad(id, estado) {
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

export function toggleEstadoPropiedad(id) {
  const p = propertyService.getById(id);
  if (!p) return;
  const next = p.estadoOperativo === 'activo' ? 'mantenimiento' : 'activo';
  cambiarEstadoOperativoPropiedad(id, next);
}

export function guardarTarifaPropiedad() {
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

export function onCambioTipoPagoLP() {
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

export function registrarPagoMensualLP() {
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

export function eliminarPagoMensualLP(propId, pagoId) {
  const p = propertyService.removeMonthlyPayment(propId, pagoId);
  if (!p) return;
  renderDetalleLargoPlazo(p);
  renderGiftcards();
  renderPropiedades();
}

export function generarTicketPagoLP(propId, pagoId = null) {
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

export function mostrarInfoAjusteManual() {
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
