import { AppState } from '../../state/appState.js';
import { calcularRentabilidadReserva, calcularResumenPropiedad, exportarExcelCSVData } from '../../dashboard/financeEngine.js';
import { calcularNoches, formatFechaAR, getRangoFechas } from '../../utils/dateUtils.js';
import { fmtMonto } from '../../utils/currencyUtils.js';
import { debounce } from '../../utils/domUtils.js';

export function renderGrillaExcel() {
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

export const debouncedRenderGrillaExcel = debounce(() => renderGrillaExcel(), 150);

export function renderFinanzasModulo() {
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

export function aplicarFiltroGlobalFinanzas(preset, btnEl) {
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

export function ordenarExcelPor(col) {
  if (AppState.filters.excelSortCol === col) {
    AppState.filters.excelSortDir = (AppState.filters.excelSortDir === 'asc' ? 'desc' : 'asc');
  } else {
    AppState.filters.excelSortCol = col;
    AppState.filters.excelSortDir = 'asc';
  }
  renderGrillaExcel();
}

export function exportarExcelCSV() {
  const propFiltro = document.getElementById('fin-prop-filtro')?.value || '';
  const canalFiltro = document.getElementById('fin-canal-filtro')?.value || '';
  exportarExcelCSVData(propFiltro, canalFiltro);
}
