import { AppState } from '../../state/appState.js';
import { renderBillingHistory } from '../views/billingView.js';
import { propertyService } from '../../properties/propertyService.js';
import { billingService } from '../../services/billingService.js';
import { cargarChartJS, exportarReporteCSV, exportarPDF } from '../../dashboard/reportService.js';
import { getRangoFechas, parseLocalDate, formatFechaAR } from '../../utils/dateUtils.js';
import { fmtMonto } from '../../utils/currencyUtils.js';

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

export function aplicarFiltroEstadisticas(preset, btnEl) {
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

export function renderGraficoDashboard() {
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

export function ordenarMovimientosEstPor(col) {
  if (_movSortCol === col) {
    _movSortDir = _movSortDir === 'asc' ? 'desc' : 'asc';
  } else {
    _movSortCol = col;
    _movSortDir = col === 'fecha' || col === 'monto' ? 'desc' : 'asc';
  }
  renderTablaMovimientosEstadisticas();
}

export function renderTablaMovimientosEstadisticas() {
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

export function renderReporte() {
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

export const exportarCSV = exportarReporteCSV;
export { exportarPDF };
