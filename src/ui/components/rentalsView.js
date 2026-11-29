import { AppState } from '../../state/appState.js';
import { calcularRentabilidadReserva } from '../../dashboard/financeEngine.js';
import { rentalService } from '../../rentals/rentalService.js';
import { calendarEngine } from '../../rentals/calendarEngine.js';
import { ticketService } from '../../rentals/ticketService.js';
import { diaEnContratoLargoPlazo, conflictoLargoPlazo } from '../../properties/propertyValidations.js';
import { calcularNoches, formatFechaAR, toLocalISO } from '../../utils/dateUtils.js';
import { fmtMonto } from '../../utils/currencyUtils.js';
import { debounce } from '../../utils/domUtils.js';
import { cerrarModal, mostrarAlerta, mostrarConfirmacion } from './modalManager.js';
import { switchTab, renderIfActive, poblarSelectsPropiedades } from './tabRouter.js';
import { renderDashboard } from './dashboardView.js';
import { renderFinanzasModulo } from './financeTableView.js';

export function renderReservas() {
  const listEl = document.getElementById('reservas-list');
  if (!listEl) return;
  const propFiltro = document.getElementById('filtro-reserva-prop').value;

  const hoyStr = toLocalISO();
  let list = AppState.bookings.filter(b => b.fechaSalida >= hoyStr);
  if (propFiltro) list = list.filter(b => b.propertyId === propFiltro);

  if (list.length === 0) {
    listEl.innerHTML = '<div class="empty-state">No hay reservas creadas para los filtros seleccionados.</div>';
    return;
  }

  const propMap = new Map(AppState.properties.map(p => [p.id, p]));
  const bookMap = new Map();
  const expByBooking = new Map();
  AppState.expenses.forEach(e => {
    if (!e.bookingId) return;
    let arr = expByBooking.get(e.bookingId);
    if (!arr) { arr = []; expByBooking.set(e.bookingId, arr); }
    arr.push(e);
  });

  listEl.innerHTML = list.sort((a, b) => a.fechaEntrada.localeCompare(b.fechaEntrada)).map(b => {
    bookMap.set(b.id, b);
    const prop = propMap.get(b.propertyId);
    const rent = calcularRentabilidadReserva(b.id, bookMap, expByBooking);
    const canalClass = `channel-${b.canal.toLowerCase()}`;
    const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);

    return `
      <div class="list-card">
        <div class="list-card-header">
          <div>
            <div class="list-card-title">${prop ? prop.nombre : 'Propiedad'}</div>
            <div class="list-card-sub" style="font-weight:600; color:var(--text-main); margin-top:2px;">${b.huesped || 'Reserva sin nombre'}</div>
            <div class="list-card-sub" style="margin-top:2px;">${formatFechaAR(b.fechaEntrada)} a ${formatFechaAR(b.fechaSalida)} (${noches} noches)</div>
          </div>
          <span class="channel-badge ${canalClass}">${b.canal}</span>
        </div>
        <div class="profit-breakdown">
          <div class="profit-row"><span>Costo Total Reserva:</span> <span>${fmtMonto(b.costoTotal || rent.bruto)}</span></div>
          <div class="profit-row"><span>Seña / Pagado:</span> <span style="color:var(--accent-primary);">${fmtMonto(rent.bruto)}</span></div>
          <div class="profit-row"><span>Resta Pagar:</span> <span style="color:var(--accent-warning); font-weight:700;">${fmtMonto(Math.max(0, (b.costoTotal || rent.bruto) - rent.bruto))}</span></div>
          <div class="profit-row"><span>Comisión Canal:</span> <span style="color:#f87171;">-${fmtMonto(rent.comisiones)}</span></div>
          <div class="profit-row"><span>Limpieza / Lavandería:</span> <span style="color:#f87171;">-${fmtMonto(rent.limpieza)}</span></div>
          ${rent.otrosGastos > 0 ? `<div class="profit-row"><span>Otros Gastos Reserva:</span> <span style="color:#f87171;">-${fmtMonto(rent.otrosGastos)}</span></div>` : ''}
          <div class="profit-row net">
            <span>Ganancia Real de la Reserva:</span>
            <span>${fmtMonto(rent.neto)}</span>
          </div>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:0.4rem; margin-top:0.4rem;">
          <button class="btn btn-secondary btn-sm" onclick="asociarGastoReserva('${b.id}', '${b.propertyId}')">+ Gasto</button>
          <button class="btn btn-secondary btn-sm" onclick="editarReserva('${b.id}')">Editar</button>
          <button class="btn btn-danger btn-sm" onclick="eliminarReserva('${b.id}')">Eliminar</button>
        </div>
      </div>
    `;
  }).join('');
}

export function actualizarRestaPagar() {
  const inpTotal = document.getElementById('res-costo-total');
  const inpSena = document.getElementById('res-importe');
  let total = parseFloat(inpTotal.value) || 0;
  let sena = parseFloat(inpSena.value) || 0;
  if (total < 0) { total = 0; inpTotal.value = ''; }
  if (sena < 0) { sena = 0; inpSena.value = ''; }
  if (total > 0 && sena > total) {
    sena = total;
    inpSena.value = total;
  }
  const resta = Math.max(0, total - sena);
  const grp = document.getElementById('res-resta-group');
  const el = document.getElementById('res-resta-pagar');
  if (grp) grp.style.display = (total > 0 && sena < total) ? 'block' : 'none';
  if (el) el.textContent = fmtMonto(resta);
}

export function recalcularCostoReservaPorNoches(actualizarTotal = true) {
  const ent = document.getElementById('res-entrada')?.value;
  const sal = document.getElementById('res-salida')?.value;
  const noches = (ent && sal && sal > ent) ? calcularNoches(ent, sal) : 0;
  const inpNoches = document.getElementById('res-noches');
  if (inpNoches) inpNoches.value = noches;

  if (actualizarTotal) {
    const precio = Math.max(0, parseFloat(document.getElementById('res-precio-noche')?.value) || 0);
    const inpTotal = document.getElementById('res-costo-total');
    if (inpTotal && noches > 0 && precio > 0) inpTotal.value = noches * precio;
    else if (inpTotal && noches === 0) inpTotal.value = '';
    actualizarRestaPagar();
  }
}

export function actualizarTarifaSugeridaReserva() {
  const propId = document.getElementById('res-propiedad')?.value;
  const p = AppState.properties.find(x => x.id === propId);
  const inpPrecio = document.getElementById('res-precio-noche');
  if (inpPrecio) inpPrecio.value = (p && p.tarifaBase) ? p.tarifaBase : '';
  recalcularCostoReservaPorNoches(true);
}

export function setTipoPagoReserva(tipo) {
  AppState.ui.tipoPagoReserva = tipo;
  const btnT = document.getElementById('btn-pago-total');
  const btnP = document.getElementById('btn-pago-parcial');
  const row = document.getElementById('res-pago-parcial-row');
  if (btnT) btnT.classList.toggle('active', tipo === 'total');
  if (btnP) btnP.classList.toggle('active', tipo === 'parcial');
  if (row) row.style.display = (tipo === 'parcial') ? 'grid' : 'none';
  const total = Math.max(0, parseFloat(document.getElementById('res-costo-total').value) || 0);
  if (tipo === 'total') {
    document.getElementById('res-importe').value = total || '';
  } else if (tipo === 'parcial') {
    const cur = parseFloat(document.getElementById('res-importe').value) || 0;
    if (total > 0 && (cur === 0 || cur >= total)) {
      document.getElementById('res-importe').value = Math.round(total * 0.30);
    }
  }
  actualizarRestaPagar();
}

export function renderResCalendario() {
  const grid = document.getElementById('res-cal-grid');
  const label = document.getElementById('res-cal-month-label');
  if (!grid || !label) return;

  const ent = document.getElementById('res-entrada').value;
  const sal = document.getElementById('res-salida').value;
  const propId = document.getElementById('res-propiedad').value;
  const editId = document.getElementById('res-id').value;
  const propBookings = AppState.bookings.filter(b => b.propertyId === propId && b.id !== editId);

  calendarEngine.buildMonthGrid(grid, label, AppState.ui.resCalFecha, (d, dateStr, hoyStr) => {
    const cell = document.createElement('div');
    cell.className = 'cal-day' + (dateStr < hoyStr ? ' past' : ' clickable');
    if (dateStr === hoyStr) cell.classList.add('today');

    const existingIn = propBookings.some(b => b.fechaEntrada === dateStr);
    const existingOut = propBookings.some(b => b.fechaSalida === dateStr);
    const existingBook = propBookings.find(b => dateStr >= b.fechaEntrada && dateStr < b.fechaSalida);

    const hasIn = existingIn || (ent && dateStr === ent);
    const hasOut = existingOut || (sal && dateStr === sal);

    if (hasIn && hasOut) cell.classList.add('checkin-checkout');
    else if (hasIn) cell.classList.add('checkin');
    else if (hasOut) cell.classList.add('checkout');
    else if (ent && sal && dateStr > ent && dateStr < sal) cell.classList.add('in-range');
    else if (existingBook) {
      const ch = (existingBook.canal || '').toLowerCase();
      if (ch.includes('airbnb')) cell.classList.add('booked-airbnb');
      else if (ch.includes('booking')) cell.classList.add('booked-booking');
      else cell.classList.add('booked-directo');
    }

    const enLP = diaEnContratoLargoPlazo(propId, dateStr);
    if (enLP) {
      cell.classList.add('booked-directo');
      cell.title = 'Ocupado: Contrato Largo Plazo';
    } else if (existingBook) {
      cell.title = `Ocupado: ${existingBook.huesped} (${existingBook.canal})`;
    }
    cell.textContent = d;
    if (dateStr >= hoyStr && !enLP) cell.onclick = () => seleccionarFechaRes(dateStr);
    return cell;
  });
}

export function seleccionarFechaRes(dateStr) {
  const inpIn = document.getElementById('res-entrada');
  const inpOut = document.getElementById('res-salida');
  const propId = document.getElementById('res-propiedad').value;
  const editId = document.getElementById('res-id').value;
  const propBookings = AppState.bookings.filter(b => b.propertyId === propId && b.id !== editId);

  if (diaEnContratoLargoPlazo(propId, dateStr)) {
    mostrarAlerta('Esa fecha pertenece a un contrato de alquiler a largo plazo vigente.', 'Alojamiento alquilado');
    return;
  }

  if (AppState.ui.resSelectStep === 0 || !inpIn.value || dateStr <= inpIn.value) {
    inpIn.value = dateStr;
    inpOut.value = '';
    AppState.ui.resSelectStep = 1;
  } else {
    if (conflictoLargoPlazo(propId, inpIn.value, dateStr)) {
      mostrarAlerta('El rango seleccionado se superpone con el contrato de largo plazo vigente de este alojamiento.', 'Alojamiento alquilado');
      return;
    }
    const haySuperposicion = propBookings.some(b => inpIn.value < b.fechaSalida && dateStr > b.fechaEntrada);
    if (haySuperposicion) {
      mostrarAlerta('Las fechas seleccionadas se superponen con una reserva existente de este alojamiento.', 'Fechas ocupadas');
      return;
    }
    inpOut.value = dateStr;
    AppState.ui.resSelectStep = 0;
  }
  document.getElementById('res-entrada-lbl').textContent = formatFechaAR(inpIn.value);
  document.getElementById('res-salida-lbl').textContent = formatFechaAR(inpOut.value);
  renderResCalendario();
  recalcularCostoReservaPorNoches(true);
}

export function cambiarMesResCal(delta) {
  AppState.ui.resCalFecha.setMonth(AppState.ui.resCalFecha.getMonth() + delta);
  renderResCalendario();
  recalcularCostoReservaPorNoches(true);
}

export function renderCalendarioPropiedad() {
  const grid = document.getElementById('prop-det-calendario');
  const label = document.getElementById('cal-month-label');
  if (!grid || !label) return;

  const propBookings = AppState.bookings.filter(b => b.propertyId === AppState.ui.propDetalleActualId);
  const hlId = AppState.ui.highlightedBookingId;

  calendarEngine.buildMonthGrid(grid, label, AppState.ui.calFechaActual, (d, dateStr, hoyStr) => {
    const cell = document.createElement('div');
    cell.className = 'cal-day' + (dateStr < hoyStr ? ' past' : '');
    if (dateStr === hoyStr) cell.classList.add('today');

    const isCheckIn = propBookings.some(b => b.fechaEntrada === dateStr);
    const isCheckOut = propBookings.some(b => b.fechaSalida === dateStr);
    const booking = propBookings.find(b => dateStr >= b.fechaEntrada && dateStr < b.fechaSalida);

    if (isCheckIn && isCheckOut) cell.classList.add('checkin-checkout');
    else if (isCheckIn) cell.classList.add('checkin');
    else if (isCheckOut) cell.classList.add('checkout');
    else if (booking) {
      const ch = (booking.canal || '').toLowerCase();
      if (ch.includes('airbnb')) cell.classList.add('booked-airbnb');
      else if (ch.includes('booking')) cell.classList.add('booked-booking');
      else cell.classList.add('booked-directo');
    }
    if (booking) cell.title = `${booking.huesped} (${booking.canal})`;

    if (hlId) {
      const hb = propBookings.find(b => b.id === hlId);
      if (hb && dateStr >= hb.fechaEntrada && dateStr <= hb.fechaSalida) cell.classList.add('highlighted-booking');
      else cell.classList.add('dimmed');
    }

    cell.textContent = d;
    return cell;
  });
}

export function cambiarMesCalendario(delta) {
  AppState.ui.calFechaActual.setMonth(AppState.ui.calFechaActual.getMonth() + delta);
  renderCalendarioPropiedad();
}

export function destacarReservaEnCalendario(bookingId) {
  AppState.ui.highlightedBookingId = (AppState.ui.highlightedBookingId === bookingId) ? null : bookingId;
  if (AppState.ui.highlightedBookingId) {
    const b = AppState.bookings.find(x => x.id === AppState.ui.highlightedBookingId);
    if (b && b.fechaEntrada) {
      const [y, m] = b.fechaEntrada.split('-');
      AppState.ui.calFechaActual = new Date(parseInt(y, 10), parseInt(m, 10) - 1, 1);
    }
  }
  renderCalendarioPropiedad();
  if (typeof window.renderReservasPropiedad === 'function') window.renderReservasPropiedad();
}

export function abrirModalReserva() {
  if (AppState.properties.length === 0) {
    alert('Debés crear al menos un alojamiento antes de registrar una reserva.');
    switchTab('propiedades');
    return;
  }
  document.getElementById('res-id').value = '';
  document.getElementById('res-huesped').value = '';
  document.getElementById('res-canal').value = '';
  document.getElementById('res-entrada').value = '';
  document.getElementById('res-salida').value = '';
  const inpCH = document.getElementById('res-cant-huespedes');
  if (inpCH) inpCH.value = 1;
  document.getElementById('res-importe').value = '';
  document.getElementById('reserva-modal-title').textContent = 'Nueva Reserva';
  AppState.ui.resCalFecha = new Date();
  AppState.ui.resCalFecha.setDate(1);
  AppState.ui.resSelectStep = 0;
  document.getElementById('res-entrada-lbl').textContent = formatFechaAR('');
  document.getElementById('res-salida-lbl').textContent = formatFechaAR('');
  renderResCalendario();
  document.getElementById('res-costo-total').value = '';
  setTipoPagoReserva('total');
  actualizarTarifaSugeridaReserva();
  document.getElementById('modal-reserva').classList.add('open');
}

export function guardarReserva(e) {
  e.preventDefault();
  const id = document.getElementById('res-id').value || 'res_' + Date.now();
  const propertyId = document.getElementById('res-propiedad').value;
  const huesped = document.getElementById('res-huesped').value.trim();
  const cantHuespedes = Math.max(1, parseInt(document.getElementById('res-cant-huespedes')?.value, 10) || 1);
  const fechaEntrada = document.getElementById('res-entrada').value;
  const fechaSalida = document.getElementById('res-salida').value;
  const canal = document.getElementById('res-canal').value;
  if (!canal) { mostrarAlerta('Por favor elegí un canal.', 'Canal requerido'); return; }

  const costoTotal = Math.max(0, parseFloat(document.getElementById('res-costo-total').value) || 0);
  let importeCobrado = (AppState.ui.tipoPagoReserva === 'total')
    ? costoTotal
    : Math.max(0, parseFloat(document.getElementById('res-importe').value) || 0);
  if (costoTotal > 0 && importeCobrado > costoTotal) importeCobrado = costoTotal;

  const check = rentalService.validateBooking(propertyId, fechaEntrada, fechaSalida, id);
  if (!check.ok) { mostrarAlerta(check.message, check.title); return; }

  rentalService.upsert({ id, propertyId, huesped, cantHuespedes, fechaEntrada, fechaSalida, canal, costoTotal, importeCobrado });
  cerrarModal('modal-reserva');
  poblarSelectsPropiedades();
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('reservas', renderReservas);
  renderIfActive('finanzas', renderFinanzasModulo);
}

export function editarReserva(id) {
  const b = AppState.bookings.find(x => x.id === id);
  if (!b) return;
  document.getElementById('res-id').value = b.id;
  document.getElementById('res-propiedad').value = b.propertyId;
  document.getElementById('res-huesped').value = b.huesped || '';
  const inpCH = document.getElementById('res-cant-huespedes');
  if (inpCH) inpCH.value = b.cantHuespedes || 1;
  document.getElementById('res-entrada').value = b.fechaEntrada;
  document.getElementById('res-salida').value = b.fechaSalida;
  document.getElementById('res-entrada-lbl').textContent = formatFechaAR(b.fechaEntrada);
  document.getElementById('res-salida-lbl').textContent = formatFechaAR(b.fechaSalida);
  if (b.fechaEntrada) {
    const [y, m] = b.fechaEntrada.split('-');
    AppState.ui.resCalFecha = new Date(parseInt(y, 10), parseInt(m, 10) - 1, 1);
  }
  renderResCalendario();
  document.getElementById('res-canal').value = b.canal;
  document.getElementById('res-costo-total').value = b.costoTotal || '';
  document.getElementById('res-importe').value = b.importeCobrado || '';
  const nEd = (b.fechaEntrada && b.fechaSalida) ? calcularNoches(b.fechaEntrada, b.fechaSalida) : 0;
  const inpN = document.getElementById('res-noches');
  if (inpN) inpN.value = nEd;
  const pEd = AppState.properties.find(x => x.id === b.propertyId);
  const inpPr = document.getElementById('res-precio-noche');
  if (inpPr) inpPr.value = (pEd && pEd.tarifaBase) ? pEd.tarifaBase : (nEd > 0 && b.costoTotal ? Math.round(b.costoTotal / nEd) : '');
  const esParcial = (b.costoTotal > 0 && (b.importeCobrado || 0) < b.costoTotal);
  setTipoPagoReserva(esParcial ? 'parcial' : 'total');
  document.getElementById('reserva-modal-title').textContent = 'Editar Reserva';
  AppState.ui.resSelectStep = 0;
  document.getElementById('modal-reserva').classList.add('open');
}

export function eliminarReserva(id) {
  mostrarConfirmacion('¿Eliminar esta reserva? Se conservarán los gastos pero se desvincularán.', () => {
    rentalService.remove(id);
    poblarSelectsPropiedades();
    renderIfActive('dashboard', renderDashboard);
    renderIfActive('reservas', renderReservas);
    renderIfActive('finanzas', renderFinanzasModulo);
  }, 'Eliminar Reserva');
}

export function renderArchivoTickets() {
  const listEl = document.getElementById('archivo-tickets-list');
  if (!listEl) return;
  const q = (document.getElementById('buscar-ticket-input')?.value || '').trim().toLowerCase();
  const lista = ticketService.obtenerArchivoTickets().filter(t => {
    if (!q) return true;
    return (t.numero || '').toLowerCase().includes(q) ||
      (t.huesped || '').toLowerCase().includes(q) ||
      (t.propiedad || '').toLowerCase().includes(q) ||
      (t.fechaEntrada || '').toLowerCase().includes(q) ||
      (t.texto || '').toLowerCase().includes(q);
  });

  if (lista.length === 0) {
    listEl.innerHTML = '<div class="empty-state" style="padding:1.5rem;">No se encontraron tickets archivados.</div>';
    return;
  }

  listEl.innerHTML = lista.map(t => `
    <div class="list-card" style="padding:0.8rem;">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.5rem;">
        <div>
          <div style="font-weight:800; font-size:0.9rem; color:var(--text-main);">Comprobante N° ${t.numero}</div>
          <div style="font-size:0.78rem; color:var(--text-muted);">${t.propiedad} • ${t.huesped}</div>
          <div style="font-size:0.74rem; color:var(--text-muted);">Entrada: ${t.fechaEntrada} • Emitido: ${t.fechaCreacion}</div>
        </div>
        <div style="display:flex; gap:0.35rem;">
          <button type="button" class="btn btn-secondary btn-sm" onclick="verTicketArchivo('${t.id}')">Ver</button><button type="button" class="btn btn-secondary btn-sm" onclick="copiarTicketArchivo('${t.id}', this)">Copiar</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="eliminarTicketArchivo('${t.id}')">X</button>
        </div>
      </div>
    </div>
  `).join('');
}

export const debouncedRenderArchivoTickets = debounce(() => renderArchivoTickets(), 150);

export function abrirArchivoTickets() {
  const inp = document.getElementById('buscar-ticket-input');
  if (inp) inp.value = '';
  renderArchivoTickets();
  document.getElementById('modal-archivo-tickets').classList.add('open');
}

export function verTicketArchivo(id) {
  const t = ticketService.obtenerArchivoTickets().find(x => x.id === id);
  if (!t) return;
  document.getElementById('ticket-texto').value = t.texto;
  const btn = document.getElementById('btn-copiar-ticket');
  if (btn) btn.textContent = 'Copiar Ticket';
  document.getElementById('modal-ticket').classList.add('open');
}

export function copiarTicketArchivo(id, btnEl) {
  const t = ticketService.obtenerArchivoTickets().find(x => x.id === id);
  if (!t) return;
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(t.texto).then(() => { if (btnEl) btnEl.textContent = 'Copiado'; });
  }
}

export function eliminarTicketArchivo(id) {
  ticketService.eliminarTicketArchivo(id);
  renderArchivoTickets();
}

export function generarTicketDesdeForm() {
  const id = document.getElementById('res-id').value || 'res_' + Date.now();
  const propId = document.getElementById('res-propiedad').value;
  const p = AppState.properties.find(x => x.id === propId);
  const huesped = document.getElementById('res-huesped').value.trim();
  const cantHuespedes = Math.max(1, parseInt(document.getElementById('res-cant-huespedes')?.value, 10) || 1);
  const fechaEntrada = document.getElementById('res-entrada').value;
  const fechaSalida = document.getElementById('res-salida').value;
  const canal = document.getElementById('res-canal').value;
  const total = parseFloat(document.getElementById('res-costo-total').value) || 0;
  const sena = parseFloat(document.getElementById('res-importe').value) || 0;
  const noches = (fechaEntrada && fechaSalida) ? calcularNoches(fechaEntrada, fechaSalida) : 0;

  if (fechaEntrada && fechaSalida && fechaSalida > fechaEntrada) {
    const check = rentalService.validateBooking(propId, fechaEntrada, fechaSalida, id);
    if (!check.ok) {
      mostrarAlerta(check.message, check.title);
      return;
    }
    rentalService.upsert({ id, propertyId: propId, huesped, cantHuespedes, fechaEntrada, fechaSalida, canal, costoTotal: total, importeCobrado: sena });
    poblarSelectsPropiedades();
    renderIfActive('dashboard', renderDashboard);
    renderIfActive('reservas', renderReservas);
    renderIfActive('finanzas', renderFinanzasModulo);
  }
  cerrarModal('modal-reserva');

  const compNum = ticketService.obtenerSiguienteNroTicket();
  const fechaHora = ticketService.obtenerFechaHoraTicket();
  const senaFinal = (AppState.ui.tipoPagoReserva === 'total') ? total : sena;
  const texto = ticketService.buildTicketText({
    compNum,
    fechaHora,
    propNombre: p ? p.nombre : 'Propiedad',
    propDireccion: p && p.direccion ? p.direccion : '',
    huesped,
    cantHuespedes,
    noches,
    fechaEntrada,
    fechaSalida,
    canal,
    total,
    senaFinal
  });

  document.getElementById('ticket-texto').value = texto;
  ticketService.guardarTicketEnArchivo(compNum, p ? p.nombre : 'Propiedad', huesped, fechaEntrada, texto);
  const btn = document.getElementById('btn-copiar-ticket');
  if (btn) btn.textContent = 'Copiar Ticket';
  document.getElementById('modal-ticket').classList.add('open');
}

export function generarTicketReserva(id) {
  const b = AppState.bookings.find(x => x.id === id);
  if (!b) return;
  const p = AppState.properties.find(x => x.id === b.propertyId);
  const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);
  const total = b.costoTotal || b.importeCobrado || 0;
  const sena = b.importeCobrado || 0;

  const compNum = ticketService.obtenerSiguienteNroTicket();
  const fechaHora = ticketService.obtenerFechaHoraTicket();
  const texto = ticketService.buildTicketText({
    compNum,
    fechaHora,
    propNombre: p ? p.nombre : 'Propiedad',
    propDireccion: p && p.direccion ? p.direccion : '',
    huesped: b.huesped,
    cantHuespedes: b.cantHuespedes || 1,
    noches,
    fechaEntrada: b.fechaEntrada,
    fechaSalida: b.fechaSalida,
    canal: b.canal,
    total,
    senaFinal: sena
  });

  document.getElementById('ticket-texto').value = texto;
  ticketService.guardarTicketEnArchivo(compNum, p ? p.nombre : 'Propiedad', b.huesped, b.fechaEntrada, texto);
  const btn = document.getElementById('btn-copiar-ticket');
  if (btn) btn.textContent = 'Copiar Ticket';
  document.getElementById('modal-ticket').classList.add('open');
}

export function copiarTicket() {
  const ta = document.getElementById('ticket-texto');
  const btn = document.getElementById('btn-copiar-ticket');
  if (!ta) return;
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(ta.value).then(() => { if (btn) btn.textContent = 'Ticket Copiado'; });
  } else {
    ta.select();
    document.execCommand('copy');
    if (btn) btn.textContent = 'Ticket Copiado';
  }
}

export function abrirHistorialReservas(propIdFiltro = null) {
  const listEl = document.getElementById('historial-reservas-list');
  if (!listEl) return;
  const hoyStr = toLocalISO();
  const pasadas = AppState.bookings
    .filter(b => b.fechaSalida < hoyStr && (!propIdFiltro || b.propertyId === propIdFiltro))
    .sort((a, b) => b.fechaSalida.localeCompare(a.fechaSalida));
  const totalHist = pasadas.reduce((s, b) => s + (b.importeCobrado || 0), 0);

  if (pasadas.length === 0) {
    listEl.innerHTML = '<div class="empty-state" style="padding:1.5rem;">No hay reservas pasadas en el historial.</div>';
  } else {
    const propMap = new Map(AppState.properties.map(x => [x.id, x]));
    listEl.innerHTML = '<div style="font-size:0.85rem;font-weight:700;color:var(--accent-primary);margin-bottom:0.65rem;">Total histórico (' + pasadas.length + ' reservas): ' + fmtMonto(totalHist) + '</div>' + pasadas.map(b => {
      const p = propMap.get(b.propertyId);
      const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);
      return '<div class="list-card" style="padding:0.8rem;"><div style="display:flex;justify-content:space-between;align-items:center;"><div><div style="font-weight:800;font-size:0.9rem;color:var(--text-main);">' + (p ? p.nombre : 'Propiedad') + '</div><div style="font-size:0.78rem;color:var(--text-muted);">' + (b.huesped || 'Reserva sin nombre') + ' • ' + b.canal + '</div><div style="font-size:0.74rem;color:var(--text-muted);">' + formatFechaAR(b.fechaEntrada) + ' a ' + formatFechaAR(b.fechaSalida) + ' (' + noches + 'n)</div></div><div style="display:flex;align-items:center;gap:0.45rem;"><div style="font-weight:800;color:var(--accent-primary);font-size:0.95rem;">' + fmtMonto(b.importeCobrado || 0) + '</div><button type="button" class="btn btn-danger btn-sm" style="padding:0.2rem 0.45rem;font-size:0.72rem;" onclick="cerrarModal(\'modal-historial-reservas\');eliminarReserva(\'' + b.id + '\')">X</button></div></div></div>';
    }).join('');
  }
  document.getElementById('modal-historial-reservas').classList.add('open');
}

export function descargarTicketImagen() {
  const texto = document.getElementById('ticket-texto')?.value || '';
  if (!texto) return;
  const canvas = ticketService.renderTicketCanvas(texto);
  AppState.ui.lastTicketCanvas = canvas;
  const imgEl = document.getElementById('ticket-img-preview');
  if (imgEl) imgEl.src = canvas.toDataURL('image/png');
  const btnCp = document.getElementById('btn-copiar-img-ticket');
  if (btnCp) btnCp.textContent = 'Copiar Imagen';
  document.getElementById('modal-ticket-imagen').classList.add('open');
}

export function bajarTicketImagen() {
  const canvas = AppState.ui.lastTicketCanvas;
  if (!canvas) return;
  const link = document.createElement('a');
  link.download = 'Ticket_RentaRent_' + Date.now().toString().slice(-6) + '.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function copiarTicketImagen(btnEl) {
  const canvas = AppState.ui.lastTicketCanvas;
  if (!canvas) return;
  canvas.toBlob((blob) => {
    if (blob && navigator.clipboard && window.ClipboardItem) {
      navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
        .then(() => { if (btnEl) btnEl.textContent = 'Imagen Copiada'; })
        .catch(() => { bajarTicketImagen(); if (btnEl) btnEl.textContent = 'Descargada (PNG)'; });
    } else {
      bajarTicketImagen();
      if (btnEl) btnEl.textContent = 'Descargada (PNG)';
    }
  }, 'image/png');
}
