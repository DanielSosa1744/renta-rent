import { GIFTCARD_GRADIENTS } from '../../config/constants.js';
import { AppState } from '../../state/appState.js';
import { propertyService } from '../../properties/propertyService.js';
import { calcularNoches, formatFechaAR, toLocalISO } from '../../utils/dateUtils.js';
import { fmtMonto } from '../../utils/currencyUtils.js';

export function renderGiftcards() {
  const grid = document.getElementById('dash-giftcards-grid');
  if (!grid) return;
  grid.innerHTML = '';

  const visibles = AppState.properties.filter(p => p.estadoOperativo !== 'archivado');
  if (visibles.length === 0) {
    grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:var(--text-muted);padding:1rem;">No hay alojamientos. Crea uno con "+ Nuevo Alojamiento".</div>';
    return;
  }

  const mesActual = toLocalISO().substring(0, 7);
  const hoyG = toLocalISO();

  visibles.forEach((p, idx) => {
    const card = document.createElement('div');
    card.onclick = () => { if (typeof window.abrirModalPropDetalle === 'function') window.abrirModalPropDetalle(p.id); };
    const isMaint = p.estadoOperativo === 'mantenimiento';
    const dirLabel = p.unidad ? `${p.direccion || 'Sin dirección'}, ${p.unidad}` : (p.direccion || 'Sin dirección');

    if (p.modalidad === 'largo_plazo') {
      const meses = p.mesesContrato || ((p.aniosContrato || 2) * 12);
      const pagos = Array.isArray(p.pagosMensuales) ? p.pagosMensuales : [];
      const mesPagado = pagos.some(pg => pg.mes === mesActual);
      const mensual = p.valorMensual || 0;
      const ajusteTxt = p.ajusteManual || p.ajusteIndice || 'Manual';
      card.className = 'giftcard giftcard-lp' + (isMaint ? ' giftcard-mantenimiento' : '');
      card.innerHTML = `
        <div>
          <div class="giftcard-top">
            <span class="giftcard-badge giftcard-lp-badge">🏢 LARGO PLAZO • ${meses}m</span>
            <button type="button" class="giftcard-lp-btn" onclick="event.stopPropagation(); abrirModalContratoLP('${p.id}')">📄 Contrato</button>
          </div>
          <div class="giftcard-title">${p.nombre}</div>
          <div class="giftcard-sub">${dirLabel}</div>
          <div class="giftcard-lp-tenant">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">👤 ${p.inquilinoNombre || 'Sin inquilino asignado'}</span>
            <span style="font-weight:700;color:${mesPagado ? '#34d399' : '#fbbf24'};white-space:nowrap;">${mesPagado ? '✅ Mes al día' : '⏳ Pendiente'}</span>
          </div>
        </div>
        <div class="giftcard-stats" style="border-top-color:rgba(255,198,79,0.22);">
          <span>Cobros: ${pagos.length}/${meses} • ${p.ajusteFrecuencia || 'Semestral'} (${ajusteTxt})</span>
          <span class="giftcard-amount" style="color:#ffd470;">${fmtMonto(mensual)}/mes</span>
        </div>
      `;
    } else {
      const propBookings = AppState.bookings.filter(b => b.propertyId === p.id && b.estado !== 'cancelado' && b.fechaSalida >= hoyG);
      const totalIng = propBookings.reduce((s, b) => s + (b.importeCobrado || 0), 0);
      const grad = GIFTCARD_GRADIENTS[idx % GIFTCARD_GRADIENTS.length];
      card.className = 'giftcard' + (isMaint ? ' giftcard-mantenimiento' : '');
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
        <div class="giftcard-stats">
          <span>${isMaint ? 'En mantenimiento' : `${propBookings.length} reserva${propBookings.length === 1 ? '' : 's'}`}</span>
          <span class="giftcard-amount">${fmtMonto(totalIng)}</span>
        </div>
      `;
    }
    grid.appendChild(card);
  });
}

export function renderDashboard(opts) {
  if (!(opts && opts.skipGiftcards)) renderGiftcards();
  const hoy = new Date();
  const mesActual = toLocalISO(hoy).substring(0, 7);
  const anioActual = hoy.getFullYear();
  const periodoFiltro = AppState.filters.periodoFiltro;

  let resFiltradas = AppState.bookings.filter(b => b.estado !== 'cancelado');
  let expFiltradas = AppState.expenses.slice();
  let mesesMatch = () => true;

  if (periodoFiltro === 'mes') {
    resFiltradas = resFiltradas.filter(b => b.fechaEntrada.startsWith(mesActual));
    expFiltradas = expFiltradas.filter(e => e.fecha.startsWith(mesActual));
    mesesMatch = (m) => m === mesActual;
  } else if (periodoFiltro === 'anio') {
    resFiltradas = resFiltradas.filter(b => b.fechaEntrada.startsWith(anioActual.toString()));
    expFiltradas = expFiltradas.filter(e => e.fecha.startsWith(anioActual.toString()));
    mesesMatch = (m) => m.startsWith(anioActual.toString());
  } else if (periodoFiltro === 'trimestre') {
    const mesNum = hoy.getMonth() + 1;
    const qMeses = mesNum <= 3 ? ['01', '02', '03'] : mesNum <= 6 ? ['04', '05', '06'] : mesNum <= 9 ? ['07', '08', '09'] : ['10', '11', '12'];
    resFiltradas = resFiltradas.filter(b => qMeses.some(m => b.fechaEntrada.startsWith(`${anioActual}-${m}`)));
    expFiltradas = expFiltradas.filter(e => qMeses.some(m => e.fecha.startsWith(`${anioActual}-${m}`)));
    mesesMatch = (m) => qMeses.some(qm => m === `${anioActual}-${qm}`);
  }

  let totalIngresosTemp = resFiltradas.reduce((s, b) => s + (b.importeCobrado || 0), 0);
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

  document.getElementById('dash-neto').textContent = fmtMonto(beneficioNeto);
  document.getElementById('dash-ingresos').textContent = fmtMonto(totalIngresos);
  document.getElementById('dash-gastos').textContent = fmtMonto(totalGastos);
  document.getElementById('dash-res-cant').textContent = `${resFiltradas.length} reservas`;
  document.getElementById('dash-ocupacion').textContent = `${ocupacionPct}%`;
  document.getElementById('dash-dias-sub').textContent = `${diasOcupados} noches reservadas`;
  document.getElementById('dash-adr').textContent = fmtMonto(adr);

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
      return `
        <div class="list-card" onclick="editarReserva('${b.id}')" style="cursor:pointer; padding:0.85rem 1rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
            <div>
              <div class="list-card-title" style="font-size:0.95rem;">${prop ? prop.nombre : 'Propiedad'}</div>
              <div class="list-card-sub" style="margin-top:0.15rem;">${b.huesped || 'Reserva sin nombre'}</div>
            </div>
            <div style="text-align:right; font-size:0.8rem; font-weight:700; color:var(--accent-primary);">
              ${formatFechaAR(b.fechaEntrada)}<br><span style="color:var(--text-muted); font-weight:500;">al ${formatFechaAR(b.fechaSalida)}</span>
            </div>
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
