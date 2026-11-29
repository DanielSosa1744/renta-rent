import { AppState } from '../../state/appState.js';
import { expenseService } from '../../modules/expenses/expenseService.js';
import { formatFechaAR, toLocalISO } from '../../utils/dateUtils.js';
import { fmtMonto } from '../../utils/currencyUtils.js';
import { mostrarAlerta, mostrarConfirmacion, cerrarModal } from './modalManager.js';
import { switchTab, renderIfActive, actualizarSelectReservaGasto } from './tabRouter.js';
import { renderDashboard } from './dashboardView.js';

export function renderGastos() {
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
    const res = e.bookingId ? bookMap.get(e.bookingId) : null;
    return `
      <div class="list-card">
        <div class="list-card-header">
          <div>
            <div class="list-card-title">${e.categoria} - ${fmtMonto(e.importe)}</div>
            <div class="list-card-sub">${prop ? prop.nombre : 'Propiedad general'} &bull; ${formatFechaAR(e.fecha)}</div>
            ${e.descripcion ? `<div style="font-size:0.78rem; color:#cbd5e1; margin-top:0.2rem;">${e.descripcion}</div>` : ''}
            ${res ? `<div style="font-size:0.75rem; color:#a78bfa; margin-top:0.2rem;"> Asoc. a reserva: ${res.huesped || 'Reserva'} (${res.fechaEntrada})</div>` : '<div style="font-size:0.75rem; color:var(--text-muted); margin-top:0.2rem;">Gasto Fijo / General</div>'}
          </div>
          <button class="btn btn-danger btn-sm" onclick="eliminarGasto('${e.id}')">X</button>
        </div>
      </div>
    `;
  }).join('');
}

export function abrirModalGasto() {
  if (AppState.properties.length === 0) {
    alert('Debés crear al menos un alojamiento antes de registrar gastos.');
    switchTab('propiedades');
    return;
  }
  document.getElementById('gas-id').value = '';
  document.getElementById('gas-importe').value = '';
  document.getElementById('gas-fecha').value = toLocalISO();
  document.getElementById('gas-desc').value = '';
  document.getElementById('gasto-modal-title').textContent = 'Registrar Gasto';
  actualizarSelectReservaGasto();
  document.getElementById('modal-gasto').classList.add('open');
}

export function asociarGastoReserva(bookingId, propertyId) {
  abrirModalGasto();
  document.getElementById('gas-propiedad').value = propertyId;
  actualizarSelectReservaGasto();
  document.getElementById('gas-reserva').value = bookingId;
}

export function guardarGasto(e) {
  e.preventDefault();
  const id = document.getElementById('gas-id').value || 'gas_' + Date.now();
  const propertyId = document.getElementById('gas-propiedad').value;
  const bookingId = document.getElementById('gas-reserva').value;
  const categoria = document.getElementById('gas-categoria').value;
  const importe = parseFloat(document.getElementById('gas-importe').value) || 0;
  const fecha = document.getElementById('gas-fecha').value;
  const descripcion = document.getElementById('gas-desc').value.trim();

  if (!fecha || importe <= 0) {
    mostrarAlerta('Ingresá una fecha y un importe mayor a 0.', 'Datos inválidos');
    return;
  }

  expenseService.upsert({ id, propertyId, bookingId, categoria, importe, fecha, descripcion });
  cerrarModal('modal-gasto');
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('gastos', renderGastos);
  if (typeof window.renderReservas === 'function') renderIfActive('reservas', window.renderReservas);
}

export function eliminarGasto(id) {
  mostrarConfirmacion('¿Eliminar este gasto?', () => {
    expenseService.remove(id);
    renderIfActive('dashboard', renderDashboard);
    renderIfActive('gastos', renderGastos);
    if (typeof window.renderReservas === 'function') renderIfActive('reservas', window.renderReservas);
  }, 'Eliminar Gasto');
}
