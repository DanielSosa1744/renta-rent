import { AppState } from '../../state/appState.js';
import { expenseService } from '../../modules/expenses/expenseService.js';
import { propertyService } from '../../properties/propertyService.js';
import { cloudSyncService } from '../../cloud/cloudSyncService.js';
import { formatFechaAR, toLocalISO } from '../../utils/dateUtils.js';
import { fmtMonto } from '../../utils/currencyUtils.js';
import { clearFormErrors, setFieldError } from '../../utils/formValidators.js';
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
    const propLabel = prop ? (prop.estadoOperativo === 'archivado' ? `${prop.nombre} (Archivado)` : prop.nombre) : 'Propiedad general';
    const res = e.bookingId ? bookMap.get(e.bookingId) : null;
    return `
      <div class="list-card">
        <div class="list-card-header">
          <div>
            <div class="list-card-title">${e.categoria} - ${fmtMonto(e.importe)}</div>
            <div class="list-card-sub">${propLabel} &bull; ${formatFechaAR(e.fecha)}</div>
            ${e.descripcion ? `<div style="font-size:0.78rem; color:var(--text-main); margin-top:0.2rem;">${e.descripcion}</div>` : ''}
            ${res ? `<div style="font-size:0.75rem; color:var(--color-purple-text); margin-top:0.2rem;">Asoc. a reserva: ${res.huesped || 'Reserva'} (${res.fechaEntrada})</div>` : '<div style="font-size:0.75rem; color:var(--text-muted); margin-top:0.2rem;">Gasto Fijo / General</div>'}
          </div>
          <div style="display:flex; gap:0.35rem; align-items:flex-start;">
            <button type="button" class="btn btn-secondary btn-sm" onclick="editarGasto('${e.id}')">Editar</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="eliminarGasto('${e.id}')">X</button>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

export function editarGasto(id) {
  const g = AppState.expenses.find(x => x.id === id);
  if (!g) return;
  clearFormErrors('form-gasto');
  document.getElementById('gas-id').value = g.id;
  const propSel = document.getElementById('gas-propiedad');
  if (propSel) {
    const hasOpt = Array.from(propSel.options).some(o => o.value === g.propertyId);
    if (!hasOpt && g.propertyId) {
      const p = propertyService.getById(g.propertyId);
      const opt = document.createElement('option');
      opt.value = g.propertyId;
      opt.textContent = p ? `${p.nombre} (Archivado)` : 'Propiedad archivada';
      propSel.appendChild(opt);
    }
    propSel.value = g.propertyId || '';
  }
  actualizarSelectReservaGasto();
  const resSel = document.getElementById('gas-reserva');
  if (resSel) resSel.value = g.bookingId || '';
  const catSel = document.getElementById('gas-categoria');
  if (catSel) catSel.value = g.categoria || 'Otros';
  document.getElementById('gas-importe').value = g.importe ?? '';
  document.getElementById('gas-fecha').value = g.fecha || toLocalISO();
  document.getElementById('gas-desc').value = g.descripcion || '';
  document.getElementById('gasto-modal-title').textContent = 'Editar Gasto';
  if (typeof window.refreshCustomSelects === 'function') window.refreshCustomSelects();
  document.getElementById('modal-gasto').classList.add('open');
}

export function abrirModalGasto() {
  if (propertyService.getVisibleProperties().length === 0) {
    mostrarAlerta('Debés crear al menos un alojamiento activo o en mantenimiento antes de registrar gastos.', 'Sin alojamientos');
    switchTab('propiedades');
    return;
  }
  clearFormErrors('form-gasto');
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
  clearFormErrors('form-gasto');
  const rawId = document.getElementById('gas-id').value;
  const id = rawId || 'gas_' + Date.now();
  const propertyId = document.getElementById('gas-propiedad').value;
  const bookingId = document.getElementById('gas-reserva').value;
  const categoria = document.getElementById('gas-categoria').value;
  const importe = parseFloat(document.getElementById('gas-importe').value);
  const fecha = document.getElementById('gas-fecha').value;
  const descripcion = document.getElementById('gas-desc').value.trim();

  let hasError = false;
  const flagError = (fid, msg) => { setFieldError(fid, msg, !hasError); hasError = true; };

  const prop = propertyService.getById(propertyId);
  if (!prop || (!rawId && prop.estadoOperativo === 'archivado')) {
    flagError('gas-propiedad', 'Seleccioná una propiedad válida.');
  }
  if (!categoria) {
    flagError('gas-categoria', 'Seleccioná una categoría.');
  }
  if (Number.isNaN(importe) || importe <= 0) {
    flagError('gas-importe', 'Ingresá un monto mayor a 0.');
  }
  if (!fecha) {
    flagError('gas-fecha', 'Seleccioná una fecha válida.');
  }
  if (hasError) return;

  expenseService.upsert({ id, propertyId, bookingId, categoria, importe, fecha, descripcion });
  cerrarModal('modal-gasto');
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('gastos', renderGastos);
  if (typeof window.renderReservas === 'function') renderIfActive('reservas', window.renderReservas);
}

export function eliminarGasto(id) {
  mostrarConfirmacion('¿Eliminar este gasto?', () => {
    expenseService.remove(id);
    cloudSyncService.pushDeleteExpense(id);
    renderIfActive('dashboard', renderDashboard);
    renderIfActive('gastos', renderGastos);
    if (typeof window.renderReservas === 'function') renderIfActive('reservas', window.renderReservas);
  }, 'Eliminar Gasto');
}
