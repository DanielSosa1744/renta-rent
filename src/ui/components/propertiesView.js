import { AppState } from '../../state/appState.js';
import { propertyService } from '../../properties/propertyService.js';
import { validarFechasContratoLP } from '../../properties/propertyValidations.js';
import { calcularResumenPropiedad } from '../../dashboard/financeEngine.js';
import { calcularNoches, formatFechaAR, getRangoFechas, toLocalISO } from '../../utils/dateUtils.js';
import { fmtMonto } from '../../utils/currencyUtils.js';
import { cerrarModal, mostrarAlerta, mostrarConfirmacion } from './modalManager.js';
import { renderIfActive, poblarSelectsPropiedades } from './tabRouter.js';
import { renderDashboard, renderGiftcards } from './dashboardView.js';
import { renderCalendarioPropiedad, abrirModalReserva } from './rentalsView.js';

export function renderReservasPropiedad() {
  const list = document.getElementById('prop-det-reservas');
  if (!list) return;
  const hoyStr = toLocalISO();
  const propBookings = AppState.bookings
    .filter(b => b.propertyId === AppState.ui.propDetalleActualId && b.fechaSalida >= hoyStr)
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
        <div style="font-weight:800;color:var(--accent-primary);font-size:0.9rem;">${fmtMonto(b.importeCobrado)}</div>
      </div>
    `;
  }).join('');
}

export function renderPropiedades() {
  const listEl = document.getElementById('propiedades-list');
  if (!listEl) return;
  if (AppState.properties.length === 0) {
    listEl.innerHTML = '<div class="empty-state">No tenés alojamientos registrados. Creá tu primera propiedad para empezar.</div>';
    return;
  }

  const hoyG = toLocalISO();
  const bookStats = new Map();
  AppState.bookings.forEach(b => {
    if (b.fechaSalida < hoyG) return;
    const st = bookStats.get(b.propertyId) || { count: 0, ing: 0 };
    st.count++;
    st.ing += (b.importeCobrado || 0);
    bookStats.set(b.propertyId, st);
  });
  const expStats = new Map();
  AppState.expenses.forEach(e => {
    expStats.set(e.propertyId, (expStats.get(e.propertyId) || 0) + (e.importe || 0));
  });

  listEl.innerHTML = AppState.properties.map(p => {
    const bs = bookStats.get(p.id) || { count: 0, ing: 0 };
    const totalIng = bs.ing;
    const totalGas = expStats.get(p.id) || 0;
    const neto = totalIng - totalGas;

    return `
      <div class="list-card">
        <div class="list-card-header">
          <div>
            <div class="list-card-title">${p.nombre}</div>
            <div class="list-card-sub">${p.tipo} &bull; ${p.direccion}</div>
          </div>
          <span class="channel-badge" style="background:rgba(16,185,129,0.2); color:#10b981;">Activo</span>
        </div>
        <div class="profit-breakdown">
          <div class="profit-row"><span>Reservas Totales:</span> <span>${bs.count}</span></div>
          <div class="profit-row"><span>Ingresos Totales:</span> <span>${fmtMonto(totalIng)}</span></div>
          <div class="profit-row"><span>Gastos Acumulados:</span> <span style="color:#f87171;">-${fmtMonto(totalGas)}</span></div>
          <div class="profit-row net"><span>Ganancia Histórica Neta:</span> <span>${fmtMonto(neto)}</span></div>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:0.4rem; margin-top:0.4rem;">
          <button class="btn btn-secondary btn-sm" onclick="editarPropiedad('${p.id}')">Editar</button>
          <button class="btn btn-danger btn-sm" onclick="eliminarPropiedad('${p.id}')">Eliminar</button>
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

  if (inqBox) {
    inqBox.innerHTML = `
      <div class="profit-row"><span>Inquilino:</span><strong>${p.inquilinoNombre || 'Sin asignar'} ${p.inquilinoDni ? '(' + p.inquilinoDni + ')' : ''}</strong></div>
      <div class="profit-row"><span>Contacto:</span><span>${p.inquilinoTel || 'Sin tel.'}${p.inquilinoEmail ? ' • ' + p.inquilinoEmail : ''}</span></div>
      <div class="profit-row"><span>Período (${meses} meses):</span><span>${p.fechaInicioContrato ? formatFechaAR(p.fechaInicioContrato) : '-'} → ${p.fechaFinContrato ? formatFechaAR(p.fechaFinContrato) : '-'}</span></div>
      <div class="profit-row"><span>Ajuste / Depósito:</span><span>${p.ajusteFrecuencia || 'Semestral'} (${p.ajusteIndice || 'ICL'}) • Dep: ${fmtMonto(p.depositoGarantia || 0)}</span></div>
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
        <span style="font-weight:800;color:#34d399;font-size:0.9rem;">${fmtMonto(pg.monto || 0)}</span>
        <button type="button" class="btn btn-danger btn-sm" style="padding:0.15rem 0.45rem;" onclick="eliminarPagoMensualLP('${p.id}','${pg.id}')">&times;</button>
      </div>
    </div>
  `).join('');
}

export function abrirModalPropDetalle(propId) {
  const p = propertyService.getById(propId);
  if (!p) return;
  AppState.ui.propDetalleActualId = propId;
  AppState.ui.highlightedBookingId = null;
  AppState.ui.calFechaActual = new Date();
  AppState.ui.calFechaActual.setDate(1);

  document.getElementById('prop-det-nombre').textContent = p.nombre;
  document.getElementById('prop-det-sub').innerHTML = `${p.tipo || 'Alojamiento'} • ${p.direccion || 'Sin dirección'} <span class="prop-status-badge ${p.activa === false ? 'inactiva' : 'activa'}">${p.activa === false ? 'Inactiva' : 'Activa'}</span>`;

  const informeEl = document.getElementById('prop-det-informe');
  if (informeEl) {
    const gf = AppState.filters.globalFilter;
    const rango = getRangoFechas(gf.preset, gf.desde, gf.hasta);
    const r = calcularResumenPropiedad(propId, rango.desde, rango.hasta, rango.dias);
    informeEl.innerHTML = `
      <div class="profit-breakdown" style="margin-bottom:0.75rem;">
        ${p.modalidad === 'largo_plazo' ? `<div class="profit-row" style="color:var(--accent-primary);"><span>Contrato Largo Plazo (${p.aniosContrato || 2} años):</span><strong>${fmtMonto(p.valorMensual || 0)}/mes • Potencial: ${fmtMonto(p.ingresoPotencial || ((p.valorMensual || 0) * 12 * (p.aniosContrato || 2)))}</strong></div>` : ''}
        <div class="profit-row"><span>Reservas / Noches / Prom.:</span><strong>${r.cantidadReservas} res • ${r.nochesOcupadas}n (${r.promedioEstadia}n/res)</strong></div>
        <div class="profit-row"><span>Ocupación / Rentabilidad:</span><strong>${r.ocupacionPct}% ocup. • ${r.rentabilidadPct}% rent.</strong></div>
        <div class="profit-row"><span>Ingresos Brutos / Comis.:</span><span>${fmtMonto(r.ingresosBrutos)} / -${fmtMonto(r.comisiones)}</span></div>
        <div class="profit-row"><span>Gastos Totales:</span><span style="color:#f87171;">-${fmtMonto(r.gastosTotales)}</span></div>
        ${Object.entries(r.gastosPorCategoria).map(([cat, val]) => `<div class="profit-row" style="font-size:0.76rem;padding-left:0.5rem;"><span>• ${cat}:</span><span style="color:#f87171;">-${fmtMonto(val)}</span></div>`).join('')}<div class="profit-row net"><span>Balance Neto:</span><span>${fmtMonto(r.balanceNeto)}</span></div>
      </div>
      <div style="display:flex;gap:0.35rem;flex-wrap:wrap;margin-bottom:0.75rem;">
        <button type="button" class="btn btn-secondary btn-sm" onclick="cerrarModal('modal-prop-detalle');editarPropiedad('${propId}')">Editar</button>
        <button type="button" class="btn btn-secondary btn-sm" onclick="duplicarPropiedad('${propId}');cerrarModal('modal-prop-detalle')">Duplicar</button>
        <button type="button" class="btn btn-secondary btn-sm" onclick="toggleEstadoPropiedad('${propId}')">${p.activa === false ? 'Activar' : 'Desactivar'}</button>
        <button type="button" class="btn btn-danger btn-sm" onclick="cerrarModal('modal-prop-detalle');eliminarPropiedad('${propId}')">Eliminar</button>
      </div>
    `;
  }

  const btnNueva = document.getElementById('prop-det-nueva-res');
  btnNueva.onclick = () => {
    cerrarModal('modal-prop-detalle');
    abrirModalReserva();
    const sel = document.getElementById('res-propiedad');
    if (sel) sel.value = propId;
  };

  const btnDel = document.getElementById('prop-det-eliminar');
  if (btnDel) {
    btnDel.onclick = () => {
      cerrarModal('modal-prop-detalle');
      eliminarPropiedad(propId);
    };
  }

  const tempWrap = document.getElementById('prop-det-temporario-wrap');
  const lpWrap = document.getElementById('prop-det-largo-plazo-wrap');
  if (p.modalidad === 'largo_plazo') {
    if (tempWrap) tempWrap.style.display = 'none';
    if (lpWrap) lpWrap.style.display = 'block';
    renderDetalleLargoPlazo(p);
  } else {
    if (tempWrap) tempWrap.style.display = 'block';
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

export function abrirModalPropiedad() {
  document.getElementById('prop-id').value = '';
  document.getElementById('prop-nombre').value = '';
  document.getElementById('prop-direccion').value = '';
  document.getElementById('prop-tipo').value = 'Apartamento';
  const mSel = document.getElementById('prop-modalidad'); if (mSel) mSel.value = 'temporario';
  const mesInp = document.getElementById('prop-meses-contrato'); if (mesInp) mesInp.value = 24;
  const vInp = document.getElementById('prop-valor-mensual'); if (vInp) vInp.value = '';
  const fIni = document.getElementById('prop-fecha-inicio'); if (fIni) fIni.value = toLocalISO();
  const fFin = document.getElementById('prop-fecha-fin'); if (fFin) fFin.value = '';
  const ajSel = document.getElementById('prop-ajuste-frecuencia'); if (ajSel) ajSel.value = 'Semestral';
  const indSel = document.getElementById('prop-ajuste-indice'); if (indSel) indSel.value = 'ICL';
  const depInp = document.getElementById('prop-deposito'); if (depInp) depInp.value = '';
  const iNom = document.getElementById('prop-inq-nombre'); if (iNom) iNom.value = '';
  const iDni = document.getElementById('prop-inq-dni'); if (iDni) iDni.value = '';
  const iTel = document.getElementById('prop-inq-tel'); if (iTel) iTel.value = '';
  const iMail = document.getElementById('prop-inq-email'); if (iMail) iMail.value = '';
  toggleCamposLargoPlazo();
  document.getElementById('prop-modal-title').textContent = 'Nuevo Alojamiento';
  document.getElementById('modal-propiedad').classList.add('open');
}

export function guardarPropiedad(e) {
  e.preventDefault();
  const id = document.getElementById('prop-id').value || 'prop_' + Date.now();
  const nombre = document.getElementById('prop-nombre').value.trim();
  const direccion = document.getElementById('prop-direccion').value.trim();
  const tipo = document.getElementById('prop-tipo').value;
  const modalidad = document.getElementById('prop-modalidad')?.value || 'temporario';
  const mesesContrato = Math.max(1, parseInt(document.getElementById('prop-meses-contrato')?.value, 10) || 1);
  const valorMensual = Math.max(0, parseFloat(document.getElementById('prop-valor-mensual')?.value) || 0);
  const fechaInicioContrato = document.getElementById('prop-fecha-inicio')?.value || '';
  const fechaFinContrato = document.getElementById('prop-fecha-fin')?.value || '';
  const ajusteFrecuencia = document.getElementById('prop-ajuste-frecuencia')?.value || 'Semestral';
  const ajusteIndice = document.getElementById('prop-ajuste-indice')?.value || 'ICL';
  const depositoGarantia = Math.max(0, parseFloat(document.getElementById('prop-deposito')?.value) || 0);
  const inquilinoNombre = (document.getElementById('prop-inq-nombre')?.value || '').trim();
  const inquilinoDni = (document.getElementById('prop-inq-dni')?.value || '').trim();
  const inquilinoTel = (document.getElementById('prop-inq-tel')?.value || '').trim();
  const inquilinoEmail = (document.getElementById('prop-inq-email')?.value || '').trim();

  if (!validarFechasContratoLP(modalidad, fechaInicioContrato, fechaFinContrato)) {
    mostrarAlerta('La fecha de fin del contrato debe ser posterior a la fecha de inicio.', 'Fechas inválidas');
    return;
  }

  const meses = calcularMesesContratoPropiedad();
  const ingresoPotencial = modalidad === 'largo_plazo' ? valorMensual * meses : 0;
  const existing = propertyService.getById(id) || {};

  propertyService.upsert({
    activa: true,
    tarifaBase: 0,
    notas: '',
    pagosMensuales: [],
    ...existing,
    id,
    nombre,
    direccion,
    tipo,
    modalidad,
    mesesContrato,
    aniosContrato: Math.max(1, Math.round(mesesContrato / 12)),
    valorMensual,
    fechaInicioContrato,
    fechaFinContrato,
    ajusteFrecuencia,
    ajusteIndice,
    depositoGarantia,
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
}

export function editarPropiedad(id) {
  const p = propertyService.getById(id);
  if (!p) return;
  const mesesDef = p.mesesContrato || ((p.aniosContrato || 2) * 12);
  document.getElementById('prop-id').value = p.id;
  document.getElementById('prop-nombre').value = p.nombre;
  document.getElementById('prop-direccion').value = p.direccion || '';
  document.getElementById('prop-tipo').value = p.tipo || 'Apartamento';
  const mSel = document.getElementById('prop-modalidad'); if (mSel) mSel.value = p.modalidad || 'temporario';
  const mesInp = document.getElementById('prop-meses-contrato'); if (mesInp) mesInp.value = mesesDef;
  const vInp = document.getElementById('prop-valor-mensual'); if (vInp) vInp.value = p.valorMensual || '';
  const fIni = document.getElementById('prop-fecha-inicio'); if (fIni) fIni.value = p.fechaInicioContrato || toLocalISO();
  const fFin = document.getElementById('prop-fecha-fin'); if (fFin) fFin.value = p.fechaFinContrato || '';
  const ajSel = document.getElementById('prop-ajuste-frecuencia'); if (ajSel) ajSel.value = p.ajusteFrecuencia || 'Semestral';
  const indSel = document.getElementById('prop-ajuste-indice'); if (indSel) indSel.value = p.ajusteIndice || 'ICL';
  const depInp = document.getElementById('prop-deposito'); if (depInp) depInp.value = p.depositoGarantia || '';
  const iNom = document.getElementById('prop-inq-nombre'); if (iNom) iNom.value = p.inquilinoNombre || '';
  const iDni = document.getElementById('prop-inq-dni'); if (iDni) iDni.value = p.inquilinoDni || '';
  const iTel = document.getElementById('prop-inq-tel'); if (iTel) iTel.value = p.inquilinoTel || '';
  const iMail = document.getElementById('prop-inq-email'); if (iMail) iMail.value = p.inquilinoEmail || '';
  toggleCamposLargoPlazo();
  recalcularIngresoPotencialLargoPlazo(!p.fechaFinContrato);
  document.getElementById('prop-modal-title').textContent = 'Editar Alojamiento';
  document.getElementById('modal-propiedad').classList.add('open');
}

export function eliminarPropiedad(id) {
  mostrarConfirmacion('¿Eliminar esta propiedad? Se eliminarán también todas sus reservas y gastos vinculados.', () => {
    propertyService.removeCascade(id);
    poblarSelectsPropiedades();
    renderIfActive('dashboard', renderDashboard);
    renderIfActive('propiedades', renderPropiedades);
  }, 'Eliminar Alojamiento');
}

export function duplicarPropiedad(id) {
  propertyService.duplicate(id);
  poblarSelectsPropiedades();
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('propiedades', renderPropiedades);
}

export function toggleEstadoPropiedad(id) {
  propertyService.toggleActive(id);
  poblarSelectsPropiedades();
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('propiedades', renderPropiedades);
  abrirModalPropDetalle(id);
}

export function guardarTarifaPropiedad() {
  const val = document.getElementById('prop-det-tarifa')?.value;
  const p = propertyService.setBaseRate(AppState.ui.propDetalleActualId, val);
  if (!p) return;
  mostrarAlerta('Tarifa sugerida guardada: ' + fmtMonto(p.tarifaBase) + ' / noche', 'Tarifa Actualizada');
}

export function registrarPagoMensualLP() {
  const mes = document.getElementById('lp-pago-mes')?.value;
  const monto = Math.max(0, parseFloat(document.getElementById('lp-pago-monto')?.value) || 0);
  const nota = (document.getElementById('lp-pago-nota')?.value || '').trim();
  if (!mes || monto <= 0) {
    mostrarAlerta('Ingresá un mes y un monto válido.', 'Datos incompletos');
    return;
  }
  const p = propertyService.addMonthlyPayment(AppState.ui.propDetalleActualId, mes, monto, nota);
  if (!p) return;
  const notaInp = document.getElementById('lp-pago-nota');
  if (notaInp) notaInp.value = '';
  renderDetalleLargoPlazo(p);
  renderGiftcards();
  renderPropiedades();
}

export function eliminarPagoMensualLP(propId, pagoId) {
  const p = propertyService.removeMonthlyPayment(propId, pagoId);
  if (!p) return;
  renderDetalleLargoPlazo(p);
  renderGiftcards();
  renderPropiedades();
}
