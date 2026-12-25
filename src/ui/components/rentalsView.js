import { AppState } from '../../state/appState.js';
import { calcularRentabilidadReserva } from '../../dashboard/financeEngine.js';
import { rentalService } from '../../rentals/rentalService.js';
import { calendarEngine } from '../../rentals/calendarEngine.js';
import { ticketService } from '../../rentals/ticketService.js';
import { diaEnContratoLargoPlazo, conflictoLargoPlazo } from '../../properties/propertyValidations.js';
import { propertyService } from '../../properties/propertyService.js';
import { cloudSyncService } from '../../cloud/cloudSyncService.js';
import { calcularNoches, formatFechaAR, toLocalISO } from '../../utils/dateUtils.js';
import { fmtMonto } from '../../utils/currencyUtils.js';
import { debounce } from '../../utils/domUtils.js';
import { clearFormErrors, setFieldError } from '../../utils/formValidators.js';
import { cerrarModal, mostrarAlerta, mostrarConfirmacion } from './modalManager.js';
import { switchTab, renderIfActive, poblarSelectsPropiedades } from './tabRouter.js';
import { renderDashboard } from './dashboardView.js';
import { renderFinanzasModulo } from './financeTableView.js';
import { renderGraficoDashboard, renderReporte } from './reportsView.js';

export function renderReservas() {
  const listEl = document.getElementById('reservas-list');
  if (!listEl) return;

  const headerActions = document.getElementById('res-header-actions');
  const filtrosBar = document.getElementById('res-filtros-bar');
  const aptProps = propertyService.getTemporarioAptProperties();

  if (aptProps.length === 0) {
    if (headerActions) headerActions.style.display = 'none';
    if (filtrosBar) filtrosBar.style.display = 'none';
    listEl.innerHTML = `
      <div class="empty-state" style="padding:2rem 1rem;">
        <div style="font-size:1rem; font-weight:700; color:var(--text-main); margin-bottom:0.45rem;">Sin alojamientos aptos para reservas</div>
        <div style="font-size:0.86rem; color:var(--text-muted); line-height:1.45; max-width:440px; margin:0 auto 1rem;">
          Esta sección solo puede utilizarse si tenés al menos un alojamiento activo de modalidad temporaria. Los alojamientos con contrato vigente, en mantenimiento o archivados no admiten reservas temporarias.
        </div>
        <button type="button" class="btn btn-primary btn-sm" onclick="switchTab('propiedades'); abrirModalPropiedad();">+ Crear Alojamiento Temporario</button>
      </div>
    `;
    return;
  }

  if (headerActions) headerActions.style.display = 'flex';
  if (filtrosBar) filtrosBar.style.display = 'block';

  const propFiltro = document.getElementById('filtro-reserva-prop')?.value || '';
  const canalFiltro = document.getElementById('filtro-reserva-canal')?.value || '';
  const nochesFiltro = document.getElementById('filtro-reserva-noches')?.value || '';
  const estadoFiltro = document.getElementById('filtro-reserva-estado')?.value || 'activas';

  const hoyStr = toLocalISO();
  let list = AppState.bookings.filter(b => {
    const st = rentalService.getStatus(b, hoyStr);
    const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);

    if (propFiltro && b.propertyId !== propFiltro) return false;
    if (canalFiltro && b.canal !== canalFiltro) return false;
    if (nochesFiltro) {
      if (nochesFiltro === '1-2' && !(noches >= 1 && noches <= 2)) return false;
      if (nochesFiltro === '3-6' && !(noches >= 3 && noches <= 6)) return false;
      if (nochesFiltro === '7-14' && !(noches >= 7 && noches <= 14)) return false;
      if (nochesFiltro === '15+' && !(noches >= 15)) return false;
    }
    if (st.key !== 'proximo' && st.key !== 'en_curso') return false;
    if (estadoFiltro === 'proximo' && st.key !== 'proximo') return false;
    if (estadoFiltro === 'en_curso' && st.key !== 'en_curso') return false;
    return true;
  });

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

  const sortAsc = estadoFiltro === 'activas' || estadoFiltro === 'proximo' || estadoFiltro === 'en_curso';
  listEl.innerHTML = list
    .sort((a, b) => sortAsc ? a.fechaEntrada.localeCompare(b.fechaEntrada) : b.fechaEntrada.localeCompare(a.fechaEntrada))
    .map(b => {
      bookMap.set(b.id, b);
      const prop = propMap.get(b.propertyId);
      const rent = calcularRentabilidadReserva(b.id, bookMap, expByBooking);
      const canalClass = `channel-${b.canal.toLowerCase()}`;
      const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);
      const st = rentalService.getStatus(b, hoyStr);
      const propLabel = prop ? (prop.estadoOperativo === 'archivado' ? `${prop.nombre} (Archivado)` : prop.nombre) : 'Propiedad';
      const esIcal = b.origen === 'ical';
      const faltaMonto = esIcal && b.requiereRevision && (!b.importeCobrado || b.importeCobrado === 0) && b.estado !== 'cancelado';

      const esCancelada = b.estado === 'cancelado';
      const costoTotalShow = esCancelada ? 0 : (b.costoTotal || rent.bruto);
      const restaPagarShow = esCancelada ? 0 : Math.max(0, costoTotalShow - rent.bruto);

      const isHighlighted = AppState.ui.highlightedBookingId === b.id;
      return `
        <div class="list-card${esCancelada ? ' is-canceled' : ''}${isHighlighted ? ' reserva-highlighted' : ''}" data-booking-id="${b.id}">
          <details class="res-card-details"${isHighlighted ? ' open' : ''}>
            <summary class="res-card-summary">
              <div style="min-width:0; flex:1;">
                <div class="list-card-title" style="margin-bottom:2px;">${b.huesped || 'Reserva sin nombre'}</div>
                <div class="list-card-sub" style="font-weight:600; color:var(--text-main);">${propLabel}</div>
                <div class="list-card-sub" style="margin-top:2px;">${formatFechaAR(b.fechaEntrada)} a ${formatFechaAR(b.fechaSalida)} (${noches} noches)</div>
              </div>
              <span class="res-card-chevron" aria-hidden="true">▾</span>
            </summary>
            <div class="res-card-body">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:0.4rem; flex-wrap:wrap; margin-bottom:0.5rem;">
                <div style="display:flex; gap:0.35rem; align-items:center; flex-wrap:wrap;">
                  <span class="channel-badge ${canalClass}">${b.canal}</span>
                  <span class="status-badge ${st.badgeClass}">${st.label}</span>
                </div>
                ${faltaMonto ? '<div class="badge-review" style="margin-top:0;">Completar tarifa/monto</div>' : ''}
              </div>
              <div class="profit-breakdown">
                <div class="profit-row"><span>Costo Total Reserva:</span> <span>${fmtMonto(costoTotalShow)}</span></div>
                <div class="profit-row"><span>Seña / Pagado:</span> <span style="color:var(--accent-primary);">${fmtMonto(rent.bruto)}</span></div>
                <div class="profit-row"><span>Resta Pagar:</span> <span style="color:var(--accent-warning); font-weight:700;">${fmtMonto(restaPagarShow)}</span></div>
                <div class="profit-row"><span>Comisión Canal:</span> <span style="color:var(--color-expense);">-${fmtMonto(rent.comisiones)}</span></div>
                <div class="profit-row"><span>Limpieza / Lavandería:</span> <span style="color:var(--color-expense);">-${fmtMonto(rent.limpieza)}</span></div>
                ${rent.otrosGastos > 0 ? `<div class="profit-row"><span>Otros Gastos Reserva:</span> <span style="color:var(--color-expense);">-${fmtMonto(rent.otrosGastos)}</span></div>` : ''}
                <div class="profit-row net">
                  <span>Ganancia Real de la Reserva:</span>
                  <span>${fmtMonto(rent.neto)}</span>
                </div>
              </div>
              <div style="display:flex; justify-content:flex-end; gap:0.4rem; flex-wrap:wrap; margin-top:0.5rem;">
                ${b.canal === 'Directo' && b.estado !== 'cancelado' ? `<button class="btn btn-primary btn-sm" onclick="abrirEspacioCompartido('${b.id}')">Espacio Compartido</button>` : ''}
                <button class="btn btn-secondary btn-sm" onclick="editarReserva('${b.id}')">Editar</button>
                <button class="btn btn-secondary btn-sm" onclick="generarTicketReserva('${b.id}')">Ticket</button>
                ${b.estado !== 'cancelado' ? `<button class="btn btn-secondary btn-sm" onclick="cancelarReserva('${b.id}')">Cancelar</button>` : ''}
                <button class="btn btn-danger btn-sm" onclick="eliminarReserva('${b.id}')">Eliminar</button>
              </div>
            </div>
          </details>
        </div>
      `;
    }).join('');
}

export function irAReservaDesdeDashboard(bookingId) {
  const b = AppState.bookings.find(x => x.id === bookingId);
  if (!b) return;
  AppState.ui.highlightedBookingId = bookingId;
  AppState.ui.inquilinosSubtab = 'reservas';

  const btnRes = document.getElementById('btn-subtab-reservas');
  const btnCon = document.getElementById('btn-subtab-contratos');
  const wrapRes = document.getElementById('subtab-reservas-wrap');
  const wrapCon = document.getElementById('subtab-contratos-wrap');
  if (btnRes) btnRes.classList.add('active');
  if (btnCon) btnCon.classList.remove('active');
  if (wrapRes) wrapRes.style.display = 'block';
  if (wrapCon) wrapCon.style.display = 'none';

  const fProp = document.getElementById('filtro-reserva-prop');
  const fCanal = document.getElementById('filtro-reserva-canal');
  const fNoches = document.getElementById('filtro-reserva-noches');
  const fEstado = document.getElementById('filtro-reserva-estado');
  if (fProp) fProp.value = '';
  if (fCanal) fCanal.value = '';
  if (fNoches) fNoches.value = '';
  if (fEstado) {
    const st = rentalService.getStatus(b, toLocalISO());
    if (st.key !== 'proximo' && st.key !== 'en_curso') {
      switchTab('reservas');
      abrirHistorialReservas();
      return;
    }
    fEstado.value = 'activas';
  }
  if (typeof window.refreshCustomSelects === 'function') window.refreshCustomSelects();

  switchTab('reservas');
  renderReservas();

  requestAnimationFrame(() => {
    const el = document.querySelector(`#reservas-list [data-booking-id="${bookingId}"]`);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });
}

export function actualizarRestaPagar() {
  const inpTotal = document.getElementById('res-costo-total');
  const inpSena = document.getElementById('res-importe');
  const total = Math.max(0, parseFloat(inpTotal?.value) || 0);
  const sena = Math.max(0, parseFloat(inpSena?.value) || 0);
  const resta = Math.max(0, total - sena);
  const grp = document.getElementById('res-resta-group');
  const el = document.getElementById('res-resta-pagar');
  if (grp) grp.style.display = (AppState.ui.tipoPagoReserva === 'parcial' && (total > 0 || sena > 0)) ? 'block' : 'none';
  if (el) {
    if (sena > total) {
      el.textContent = 'Seña supera el total';
      el.style.color = 'var(--color-expense)';
    } else {
      el.textContent = fmtMonto(resta);
      el.style.color = 'var(--accent-warning)';
    }
  }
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

function getMaxFutureMonthDate() {
  const hoy = new Date();
  return new Date(hoy.getFullYear(), hoy.getMonth() + 12, 1);
}

function getMaxFutureISO() {
  const hoy = new Date();
  return toLocalISO(new Date(hoy.getFullYear() + 1, hoy.getMonth(), hoy.getDate()));
}

function clampCalendarDate(dt) {
  const maxDt = getMaxFutureMonthDate();
  return dt > maxDt ? maxDt : dt;
}

export function renderResCalendario() {
  const grid = document.getElementById('res-cal-grid');
  const label = document.getElementById('res-cal-month-label');
  if (!grid) return;

  const resMonthSel = document.getElementById('res-cal-month-select');
  const resYearInp = document.getElementById('res-cal-year-input');
  if (resMonthSel) resMonthSel.value = String(AppState.ui.resCalFecha.getMonth());
  if (resYearInp) resYearInp.value = String(AppState.ui.resCalFecha.getFullYear());

  const ent = document.getElementById('res-entrada')?.value || '';
  const sal = document.getElementById('res-salida')?.value || '';
  const propId = document.getElementById('res-propiedad')?.value || '';
  const editId = document.getElementById('res-id')?.value || '';
  const maxFutureISO = getMaxFutureISO();
  const propBookings = rentalService.getActiveBookingsForProperty(propId, editId)
    .filter(b => b.fechaEntrada <= maxFutureISO);
  const maxCheckout = (AppState.ui.resSelectStep === 1 && ent)
    ? rentalService.getMaxCheckoutDate(propId, ent, editId)
    : null;

  calendarEngine.buildMonthGrid(grid, label, AppState.ui.resCalFecha, (d, dateStr, hoyStr) => {
    const enLP = diaEnContratoLargoPlazo(propId, dateStr);
    const existingBook = propBookings.find(b => dateStr >= b.fechaEntrada && dateStr < b.fechaSalida);
    const existingOutOnly = !existingBook && propBookings.some(b => b.fechaSalida === dateStr);
    const isPast = dateStr < hoyStr && !(editId && (ent === dateStr || sal === dateStr));

    let isBlocked = false;
    if (enLP) {
      isBlocked = true;
    } else if (AppState.ui.resSelectStep === 1 && ent) {
      if (dateStr < ent) isBlocked = Boolean(existingBook);
      else if (dateStr === ent) isBlocked = false;
      else isBlocked = Boolean((maxCheckout && dateStr > maxCheckout) || conflictoLargoPlazo(propId, ent, dateStr));
    } else {
      isBlocked = Boolean(existingBook);
    }

    const cell = document.createElement('div');
    cell.className = 'cal-day' + (isPast ? ' past' : (isBlocked ? ' occupied' : ' clickable'));
    if (dateStr === hoyStr) cell.classList.add('today');

    const isUserIn = Boolean(ent && dateStr === ent);

    if (isUserIn) cell.classList.add('checkin');
    else if (ent && sal && dateStr > ent && dateStr < sal) cell.classList.add('in-range');
    else if (enLP) {
      cell.classList.add('booked-particular');
    } else if (existingBook) {
      cell.classList.add(calendarEngine.getBookingColorClass(existingBook));
    }

    if (enLP) {
      cell.title = 'No disponible — Contrato Largo Plazo';
    } else if (existingBook) {
      const guestLabel = existingBook.huesped || existingBook.canal || 'Reserva activa';
      if (!isBlocked && maxCheckout && dateStr === maxCheckout) {
        cell.title = `Check-in vespertino de otra reserva (${guestLabel}) — Disponible como salida matutina`;
      } else {
        cell.title = `No disponible — Ocupado: ${guestLabel} (${existingBook.canal})`;
      }
    } else if (isBlocked) {
      cell.title = 'No disponible — Supera una reserva activa intermedia';
    } else if (existingOutOnly) {
      cell.title = 'Salida matutina de otra reserva — Disponible para check-in';
    }

    cell.textContent = d;
    if (dateStr >= hoyStr) {
      cell.onclick = () => seleccionarFechaRes(dateStr);
    }
    return cell;
  });
}

export function seleccionarFechaRes(dateStr) {
  const inpIn = document.getElementById('res-entrada');
  const inpOut = document.getElementById('res-salida');
  const propId = document.getElementById('res-propiedad')?.value || '';
  const editId = document.getElementById('res-id')?.value || '';

  if (diaEnContratoLargoPlazo(propId, dateStr)) {
    mostrarAlerta('Esa fecha pertenece a un contrato de alquiler a largo plazo vigente.', 'Alojamiento alquilado');
    return;
  }

  if (AppState.ui.resSelectStep === 1 && inpIn.value && dateStr === inpIn.value) {
    inpIn.value = '';
    inpOut.value = '';
    AppState.ui.resSelectStep = 0;
  } else if (AppState.ui.resSelectStep === 0 || !inpIn.value || dateStr < inpIn.value) {
    const occ = rentalService.getOccupyingBookingOnDate(propId, dateStr, editId);
    if (occ) {
      const label = occ.huesped || occ.canal || 'Reserva activa';
      mostrarAlerta(
        `El día ${formatFechaAR(dateStr)} ya tiene una reserva activa (${label}: ${formatFechaAR(occ.fechaEntrada)} al ${formatFechaAR(occ.fechaSalida)}).`,
        'Día ocupado'
      );
      return;
    }
    inpIn.value = dateStr;
    inpOut.value = '';
    AppState.ui.resSelectStep = 1;
  } else {
    const check = rentalService.validateBooking(propId, inpIn.value, dateStr, editId);
    if (!check.ok) {
      mostrarAlerta(check.message, check.title);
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

export function onCambioPropiedadReserva({ preservePricing = false } = {}) {
  const propId = document.getElementById('res-propiedad')?.value || '';
  const editId = document.getElementById('res-id')?.value || '';
  const inpIn = document.getElementById('res-entrada');
  const inpOut = document.getElementById('res-salida');
  const ent = inpIn?.value || '';
  const sal = inpOut?.value || '';

  let debeLimpiar = false;
  if (ent && sal) {
    if (!rentalService.validateBooking(propId, ent, sal, editId).ok) {
      debeLimpiar = true;
    }
  } else if (ent) {
    if (diaEnContratoLargoPlazo(propId, ent) || rentalService.isNightOccupied(propId, ent, editId)) {
      debeLimpiar = true;
    }
  }

  if (debeLimpiar) {
    if (inpIn) inpIn.value = '';
    if (inpOut) inpOut.value = '';
    AppState.ui.resSelectStep = 0;
    const lblIn = document.getElementById('res-entrada-lbl');
    const lblOut = document.getElementById('res-salida-lbl');
    if (lblIn) lblIn.textContent = formatFechaAR('');
    if (lblOut) lblOut.textContent = formatFechaAR('');
  }

  renderResCalendario();
  if (!preservePricing) {
    actualizarTarifaSugeridaReserva();
  } else if (debeLimpiar) {
    recalcularCostoReservaPorNoches(true);
  }
}

export function cambiarMesResCal(delta) {
  const f = AppState.ui.resCalFecha;
  AppState.ui.resCalFecha = clampCalendarDate(new Date(f.getFullYear(), f.getMonth() + delta, 1));
  renderResCalendario();
  recalcularCostoReservaPorNoches(true);
}

export function renderCalendarioPropiedad() {
  const grid = document.getElementById('prop-det-calendario');
  const label = document.getElementById('cal-month-label');
  if (!grid) return;

  const propMonthSel = document.getElementById('cal-month-select');
  const propYearInp = document.getElementById('cal-year-input');
  if (propMonthSel) propMonthSel.value = String(AppState.ui.calFechaActual.getMonth());
  if (propYearInp) propYearInp.value = String(AppState.ui.calFechaActual.getFullYear());

  const maxFutureISO = getMaxFutureISO();
  const propBookings = AppState.bookings.filter(
    b => b.propertyId === AppState.ui.propDetalleActualId &&
      b.estado !== 'cancelado' &&
      b.fechaEntrada <= maxFutureISO
  );
  const hlId = AppState.ui.highlightedBookingId;
  const hb = hlId ? propBookings.find(b => b.id === hlId) : null;

  calendarEngine.buildMonthGrid(grid, label, AppState.ui.calFechaActual, (d, dateStr, hoyStr) => {
    const cell = document.createElement('div');
    cell.className = 'cal-day' + (dateStr < hoyStr ? ' past' : '');
    if (dateStr === hoyStr) cell.classList.add('today');

    const booking = propBookings.find(b => dateStr >= b.fechaEntrada && dateStr < b.fechaSalida);

    if (booking) {
      cell.classList.add(calendarEngine.getBookingColorClass(booking));
      cell.title = `${booking.huesped || 'Reserva'} (${booking.canal || 'Directo'})`;
    }

    if (hb) {
      if (dateStr >= hb.fechaEntrada && dateStr < hb.fechaSalida) cell.classList.add('highlighted-booking');
      else cell.classList.add('dimmed');
    }

    cell.textContent = d;
    return cell;
  });
}

export function cambiarMesCalendario(delta) {
  const f = AppState.ui.calFechaActual;
  AppState.ui.calFechaActual = clampCalendarDate(new Date(f.getFullYear(), f.getMonth() + delta, 1));
  renderCalendarioPropiedad();
}

export function irAMesAnioCalendario(calType) {
  const isRes = calType === 'res';
  const mSel = document.getElementById(isRes ? 'res-cal-month-select' : 'cal-month-select');
  const yInp = document.getElementById(isRes ? 'res-cal-year-input' : 'cal-year-input');
  const current = isRes ? AppState.ui.resCalFecha : AppState.ui.calFechaActual;
  const month = mSel ? parseInt(mSel.value, 10) : current.getMonth();
  const parsedYear = yInp ? parseInt(yInp.value, 10) : current.getFullYear();
  const year = Number.isFinite(parsedYear) && parsedYear >= 1900 && parsedYear <= 2999
    ? parsedYear
    : current.getFullYear();

  const target = clampCalendarDate(new Date(year, month, 1));
  if (isRes) {
    AppState.ui.resCalFecha = target;
    renderResCalendario();
    recalcularCostoReservaPorNoches(true);
  } else {
    AppState.ui.calFechaActual = target;
    renderCalendarioPropiedad();
  }
}

export function irAHoyCalendario(calType) {
  const hoy = new Date();
  const base = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  if (calType === 'res') {
    AppState.ui.resCalFecha = base;
    renderResCalendario();
    recalcularCostoReservaPorNoches(true);
  } else {
    AppState.ui.calFechaActual = base;
    renderCalendarioPropiedad();
  }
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

export function abrirModalReserva(preselectedPropId = null) {
  if (propertyService.getTemporarioAptProperties().length === 0) {
    mostrarAlerta('Necesitás al menos un alojamiento activo de modalidad temporaria antes de registrar una reserva.', 'Sin alojamientos aptos');
    switchTab('propiedades');
    return;
  }
  poblarSelectsPropiedades();
  const selProp = document.getElementById('res-propiedad');
  if (selProp) {
    if (preselectedPropId && Array.from(selProp.options).some(o => o.value === preselectedPropId && !o.disabled)) {
      selProp.value = preselectedPropId;
    } else {
      const firstEnabled = Array.from(selProp.options).find(o => !o.disabled);
      if (firstEnabled) selProp.value = firstEnabled.value;
    }
  }
  clearFormErrors('form-reserva');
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
  if (typeof window.refreshCustomSelects === 'function') window.refreshCustomSelects();
  document.getElementById('modal-reserva').classList.add('open');

  if (cloudSyncService.getUser()) {
    cloudSyncService.syncAll().catch(() => {});
  }
}

function refreshViewsAfterBookingChange() {
  poblarSelectsPropiedades();
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('propiedades', () => {
    if (typeof window.renderPropiedades === 'function') window.renderPropiedades();
  });
  renderIfActive('reservas', renderReservas);
  renderIfActive('finanzas', renderFinanzasModulo);
  renderIfActive('graficos', renderGraficoDashboard);
  renderIfActive('reportes', renderReporte);

  const propModal = document.getElementById('modal-prop-detalle');
  if (propModal && propModal.classList.contains('open')) {
    if (AppState.ui.propDetalleActualId && typeof window.renderInformePropiedad === 'function') {
      window.renderInformePropiedad(AppState.ui.propDetalleActualId);
    }
    renderCalendarioPropiedad();
    if (typeof window.renderReservasPropiedad === 'function') window.renderReservasPropiedad();
  }
  const resModal = document.getElementById('modal-reserva');
  if (resModal && resModal.classList.contains('open')) {
    renderResCalendario();
  }
  const histModal = document.getElementById('modal-historial-reservas');
  if (histModal && histModal.classList.contains('open')) {
    abrirHistorialReservas();
  }
}

export function guardarReserva(e) {
  e.preventDefault();
  clearFormErrors('form-reserva');

  const id = document.getElementById('res-id').value || 'res_' + Date.now();
  const propertyId = document.getElementById('res-propiedad').value;
  const huesped = document.getElementById('res-huesped').value.trim();
  const cantHuespedes = parseInt(document.getElementById('res-cant-huespedes')?.value, 10);
  const fechaEntrada = document.getElementById('res-entrada').value;
  const fechaSalida = document.getElementById('res-salida').value;
  const canal = document.getElementById('res-canal').value;
  const rawTotal = document.getElementById('res-costo-total').value;
  const rawSena = document.getElementById('res-importe').value;
  const costoTotal = rawTotal === '' ? 0 : parseFloat(rawTotal);
  const sena = rawSena === '' ? 0 : parseFloat(rawSena);

  let hasError = false;
  const flagError = (fid, msg) => { setFieldError(fid, msg, !hasError); hasError = true; };

  if (!propertyId) flagError('res-propiedad', 'Seleccioná un alojamiento válido.');
  if (Number.isNaN(cantHuespedes) || cantHuespedes < 1) flagError('res-cant-huespedes', 'La cantidad de huéspedes debe ser al menos 1.');
  if (!canal) flagError('res-canal', 'Elegí un canal de reserva.');
  if (Number.isNaN(costoTotal) || costoTotal < 0) flagError('res-costo-total', 'El costo total no puede ser negativo.');

  if (AppState.ui.tipoPagoReserva === 'parcial') {
    if (Number.isNaN(sena) || sena < 0) {
      flagError('res-importe', 'La seña no puede ser negativa.');
    } else if (sena > 0 && costoTotal <= 0) {
      flagError('res-costo-total', 'Ingresá el costo total de la reserva para calcular la seña.');
    } else if (sena > costoTotal) {
      flagError('res-importe', 'La seña no puede ser mayor al costo total de la reserva.');
    }
  }

  if (hasError) return;

  const check = rentalService.validateBooking(propertyId, fechaEntrada, fechaSalida, id);
  if (!check.ok) { mostrarAlerta(check.message, check.title); return; }

  const importeCobrado = (AppState.ui.tipoPagoReserva === 'total') ? costoTotal : Math.max(0, sena);
  const existing = AppState.bookings.find(x => x.id === id);
  const requiereRevision = existing?.origen === 'ical' ? (importeCobrado <= 0 && costoTotal <= 0) : false;
  rentalService.upsert({ id, propertyId, huesped, cantHuespedes, fechaEntrada, fechaSalida, canal, costoTotal, importeCobrado, requiereRevision });
  cerrarModal('modal-reserva');
  refreshViewsAfterBookingChange();

  if (!existing && canal === 'Directo' && cloudSyncService.getUser() && typeof window.abrirEspacioCompartido === 'function') {
    mostrarConfirmacion(
      'Reserva directa guardada. ¿Querés abrir ahora la planilla del Espacio Compartido para enviársela al huésped?',
      () => window.abrirEspacioCompartido(id),
      'Espacio Compartido'
    );
  }
}

export function editarReserva(id) {
  const b = AppState.bookings.find(x => x.id === id);
  if (!b) return;
  clearFormErrors('form-reserva');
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
  if (typeof window.refreshCustomSelects === 'function') window.refreshCustomSelects();
  document.getElementById('modal-reserva').classList.add('open');
}

export function cancelarReserva(id) {
  mostrarConfirmacion('¿Marcar esta reserva como cancelada? Se conservará en el historial pero no computará ocupación, ADR ni ingresos.', () => {
    rentalService.cancel(id);
    if (AppState.ui.highlightedBookingId === id) {
      AppState.ui.highlightedBookingId = null;
    }
    refreshViewsAfterBookingChange();
  }, 'Cancelar Reserva');
}

export function eliminarReserva(id) {
  mostrarConfirmacion('¿Eliminar esta reserva? Se conservarán los gastos pero se desvincularán.', () => {
    rentalService.remove(id);
    cloudSyncService.pushDeleteBooking(id);
    if (AppState.ui.highlightedBookingId === id) {
      AppState.ui.highlightedBookingId = null;
    }
    refreshViewsAfterBookingChange();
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
  switchTab('billing');
}

export function verTicketArchivo(id) {
  const t = ticketService.obtenerArchivoTickets().find(x => x.id === id);
  if (!t) return;
  const optsEl = document.getElementById('ticket-pago-options');
  const antRow = document.getElementById('ticket-anticipo-row');
  const pieRow = document.getElementById('ticket-pie-row');
  const pieInp = document.getElementById('ticket-pie-input');
  if (t.data) {
    AppState.ui.currentTicketData = { ...t.data };
    AppState.ui.currentTicketId = t.id;
    const modo = t.data.tipoPago || (t.data.total > 0 && t.data.senaFinal < t.data.total ? 'anticipo' : 'total');
    AppState.ui.tipoPagoTicket = modo;
    if (optsEl) optsEl.style.display = 'block';
    if (pieRow) pieRow.style.display = 'block';
    if (pieInp) pieInp.value = t.data.pieTicket !== undefined ? t.data.pieTicket : ticketService.obtenerPieTicket();
    sincronizarUITipoPagoTicket(modo, t.data.senaFinal);
  } else {
    AppState.ui.currentTicketData = null;
    AppState.ui.currentTicketId = null;
    if (optsEl) optsEl.style.display = 'none';
    if (antRow) antRow.style.display = 'none';
    if (pieRow) pieRow.style.display = 'none';
  }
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
  clearFormErrors('form-reserva');
  const id = document.getElementById('res-id').value || 'res_' + Date.now();
  const propId = document.getElementById('res-propiedad').value;
  const p = AppState.properties.find(x => x.id === propId);
  const huesped = document.getElementById('res-huesped').value.trim();
  const cantHuespedes = parseInt(document.getElementById('res-cant-huespedes')?.value, 10);
  const fechaEntrada = document.getElementById('res-entrada').value;
  const fechaSalida = document.getElementById('res-salida').value;
  const canal = document.getElementById('res-canal').value;
  const rawTotal = document.getElementById('res-costo-total').value;
  const rawSena = document.getElementById('res-importe').value;
  const total = rawTotal === '' ? 0 : parseFloat(rawTotal);
  const sena = rawSena === '' ? 0 : parseFloat(rawSena);

  let hasError = false;
  const flagError = (fid, msg) => { setFieldError(fid, msg, !hasError); hasError = true; };

  if (!propId) flagError('res-propiedad', 'Seleccioná un alojamiento válido.');
  if (Number.isNaN(cantHuespedes) || cantHuespedes < 1) flagError('res-cant-huespedes', 'La cantidad de huéspedes debe ser al menos 1.');
  if (!canal) flagError('res-canal', 'Elegí un canal de reserva.');
  if (Number.isNaN(total) || total < 0) flagError('res-costo-total', 'El costo total no puede ser negativo.');

  if (AppState.ui.tipoPagoReserva === 'parcial') {
    if (Number.isNaN(sena) || sena < 0) {
      flagError('res-importe', 'La seña no puede ser negativa.');
    } else if (sena > 0 && total <= 0) {
      flagError('res-costo-total', 'Ingresá el costo total de la reserva para calcular la seña.');
    } else if (sena > total) {
      flagError('res-importe', 'La seña no puede superar el costo total de la reserva.');
    }
  }

  if (hasError) return;

  const check = rentalService.validateBooking(propId, fechaEntrada, fechaSalida, id);
  if (!check.ok) {
    mostrarAlerta(check.message, check.title);
    return;
  }

  const noches = calcularNoches(fechaEntrada, fechaSalida);
  const importeCobrado = (AppState.ui.tipoPagoReserva === 'total') ? total : Math.max(0, sena);
  const existing = AppState.bookings.find(x => x.id === id);
  const requiereRevision = existing?.origen === 'ical' ? (importeCobrado <= 0 && total <= 0) : false;
  rentalService.upsert({ id, propertyId: propId, huesped, cantHuespedes, fechaEntrada, fechaSalida, canal, costoTotal: total, importeCobrado, requiereRevision });
  poblarSelectsPropiedades();
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('reservas', renderReservas);
  renderIfActive('finanzas', renderFinanzasModulo);
  cerrarModal('modal-reserva');
  generarTicketReserva(id);
}

export function generarTicketReserva(id) {
  switchTab('billing');
  if (typeof window.precargarDocumentoDesdeReserva === 'function') {
    window.precargarDocumentoDesdeReserva(id);
  }
}

export function _legacyGenerarTicketReserva(id) {
  const b = AppState.bookings.find(x => x.id === id);
  if (!b) return;
  const p = AppState.properties.find(x => x.id === b.propertyId);
  const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);
  const total = b.costoTotal || b.importeCobrado || 0;
  const sena = b.importeCobrado || 0;

  const compNum = ticketService.obtenerSiguienteNroTicket();
  const fechaHora = ticketService.obtenerFechaHoraTicket();
  const tipoDefault = (total > 0 && sena < total) ? 'anticipo' : 'total';
  abrirModalTicketConDatos({
    bookingId: b.id,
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
  }, tipoDefault);
}

function sincronizarUITipoPagoTicket(tipo, senaFinal) {
  const btnT = document.getElementById('btn-ticket-pago-total');
  const btnA = document.getElementById('btn-ticket-pago-anticipo');
  const btnS = document.getElementById('btn-ticket-pago-saldo');
  if (btnT) btnT.classList.toggle('active', tipo === 'total');
  if (btnA) btnA.classList.toggle('active', tipo === 'anticipo');
  if (btnS) btnS.classList.toggle('active', tipo === 'saldo');
  const antRow = document.getElementById('ticket-anticipo-row');
  if (antRow) antRow.style.display = (tipo === 'anticipo') ? 'block' : 'none';
  const antInp = document.getElementById('ticket-anticipo-input');
  if (antInp && tipo === 'anticipo') {
    antInp.value = (senaFinal !== undefined && senaFinal !== null) ? senaFinal : '';
  }
}

function abrirModalTicketConDatos(ticketData, tipoDefault) {
  const pieActual = ticketData.pieTicket !== undefined ? ticketData.pieTicket : ticketService.obtenerPieTicket();
  const data = { ...ticketData, tipoPago: tipoDefault, pieTicket: pieActual };
  AppState.ui.currentTicketData = data;
  AppState.ui.tipoPagoTicket = tipoDefault;
  const optsEl = document.getElementById('ticket-pago-options');
  if (optsEl) optsEl.style.display = 'block';
  const pieRow = document.getElementById('ticket-pie-row');
  if (pieRow) pieRow.style.display = 'block';
  const pieInp = document.getElementById('ticket-pie-input');
  if (pieInp) pieInp.value = pieActual;
  sincronizarUITipoPagoTicket(tipoDefault, data.senaFinal);

  const texto = ticketService.buildTicketText(data);
  document.getElementById('ticket-texto').value = texto;
  AppState.ui.currentTicketId = ticketService.guardarTicketEnArchivo(
    data.compNum,
    data.propNombre,
    data.huesped,
    data.fechaEntrada,
    texto,
    { ...data }
  );
  const btn = document.getElementById('btn-copiar-ticket');
  if (btn) btn.textContent = 'Copiar Ticket';
  document.getElementById('modal-ticket').classList.add('open');
}

export function setTipoPagoTicket(tipo) {
  const data = AppState.ui.currentTicketData;
  if (!data) return;
  AppState.ui.tipoPagoTicket = tipo;
  data.tipoPago = tipo;
  if (tipo === 'anticipo' && data.total > 0 && (data.senaFinal <= 0 || data.senaFinal >= data.total)) {
    data.senaFinal = Math.round(data.total * 0.30);
  }
  sincronizarUITipoPagoTicket(tipo, data.senaFinal);
  const texto = ticketService.buildTicketText(data);
  document.getElementById('ticket-texto').value = texto;
  ticketService.actualizarTicketEnArchivo(AppState.ui.currentTicketId, texto, { ...data });
  const btn = document.getElementById('btn-copiar-ticket');
  if (btn) btn.textContent = 'Copiar Ticket';
}

export function actualizarMontoAnticipoTicket() {
  const data = AppState.ui.currentTicketData;
  if (!data) return;
  const raw = document.getElementById('ticket-anticipo-input')?.value;
  let val = raw === '' ? 0 : parseFloat(raw);
  if (Number.isNaN(val) || val < 0) val = 0;
  if (data.total > 0 && val > data.total) val = data.total;
  data.senaFinal = val;
  data.tipoPago = 'anticipo';
  const texto = ticketService.buildTicketText(data);
  document.getElementById('ticket-texto').value = texto;
  ticketService.actualizarTicketEnArchivo(AppState.ui.currentTicketId, texto, { ...data });
}

export function actualizarPieTicket() {
  const data = AppState.ui.currentTicketData;
  const val = document.getElementById('ticket-pie-input')?.value ?? '';
  ticketService.guardarPieTicket(val);
  if (!data) return;
  data.pieTicket = val;
  const texto = ticketService.buildTicketText(data);
  document.getElementById('ticket-texto').value = texto;
  ticketService.actualizarTicketEnArchivo(AppState.ui.currentTicketId, texto, { ...data });
}

function acreditarPagoTicketEnReserva() {
  const data = AppState.ui.currentTicketData;
  if (!data || !data.bookingId) return;
  const b = AppState.bookings.find(x => x.id === data.bookingId);
  if (!b) return;

  const total = b.costoTotal || data.total || b.importeCobrado || 0;
  let nuevoCobrado = b.importeCobrado || 0;

  if (data.tipoPago === 'total' || data.tipoPago === 'saldo') {
    nuevoCobrado = total;
  } else if (data.tipoPago === 'anticipo') {
    nuevoCobrado = total > 0 ? Math.max(0, Math.min(total, data.senaFinal || 0)) : Math.max(0, data.senaFinal || 0);
  }

  rentalService.upsert({
    id: b.id,
    costoTotal: total,
    importeCobrado: nuevoCobrado,
    requiereRevision: false
  });

  poblarSelectsPropiedades();
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('reservas', renderReservas);
  renderIfActive('finanzas', renderFinanzasModulo);
}

export function copiarTicket() {
  const ta = document.getElementById('ticket-texto');
  const btn = document.getElementById('btn-copiar-ticket');
  if (!ta) return;
  acreditarPagoTicketEnReserva();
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
    .filter(b =>
      b.fechaSalida < hoyStr &&
      b.estado !== 'cancelado' &&
      Number(b.importeCobrado || 0) > 0 &&
      (!propIdFiltro || b.propertyId === propIdFiltro)
    )
    .sort((a, b) => b.fechaSalida.localeCompare(a.fechaSalida));

  if (pasadas.length === 0) {
    listEl.innerHTML = '<div class="empty-state" style="padding:1.5rem;">No hay reservas cobradas y finalizadas en el historial.</div>';
  } else {
    const propMap = new Map(AppState.properties.map(x => [x.id, x]));
    const bookMap = new Map();
    const expByBooking = new Map();
    AppState.expenses.forEach(e => {
      if (!e.bookingId) return;
      let arr = expByBooking.get(e.bookingId);
      if (!arr) { arr = []; expByBooking.set(e.bookingId, arr); }
      arr.push(e);
    });

    let sumIng = 0;
    let sumGas = 0;
    let sumNet = 0;
    const rowsHtml = pasadas.map(b => {
      bookMap.set(b.id, b);
      const p = propMap.get(b.propertyId);
      const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);
      const rent = calcularRentabilidadReserva(b.id, bookMap, expByBooking);
      const propLabel = p ? (p.estadoOperativo === 'archivado' ? p.nombre + ' (Arch.)' : p.nombre) : 'Propiedad';
      const totalRes = b.costoTotal || rent.bruto;
      sumIng += rent.bruto;
      sumGas += rent.totalGastos;
      sumNet += rent.neto;
      return `
        <tr style="cursor:pointer;" onclick="cerrarModal('modal-historial-reservas');editarReserva('${b.id}')" title="Clic para abrir detalles">
          <td><strong>${propLabel}</strong></td>
          <td>${b.huesped || 'Reserva sin nombre'}</td>
          <td>${b.canal || '-'}</td>
          <td>${formatFechaAR(b.fechaEntrada)}</td>
          <td>${formatFechaAR(b.fechaSalida)}</td>
          <td style="text-align:center;">${noches}</td>
          <td style="text-align:right;">${fmtMonto(totalRes)}</td>
          <td style="text-align:right; color:var(--accent-primary); font-weight:700;">${fmtMonto(rent.bruto)}</td>
          <td style="text-align:right; color:var(--color-expense);">${rent.totalGastos > 0 ? '-' + fmtMonto(rent.totalGastos) : '$0'}</td>
          <td style="text-align:right; font-weight:800;">${fmtMonto(rent.neto)}</td>
          <td style="white-space:nowrap;" onclick="event.stopPropagation()">
            <button type="button" class="btn btn-secondary btn-sm" style="padding:0.2rem 0.45rem;font-size:0.72rem;" onclick="cerrarModal('modal-historial-reservas');editarReserva('${b.id}')">Ver</button>
            <button type="button" class="btn btn-secondary btn-sm" style="padding:0.2rem 0.45rem;font-size:0.72rem;" onclick="cerrarModal('modal-historial-reservas');generarTicketReserva('${b.id}')">Ticket</button>
          </td>
        </tr>
      `;
    }).join('');

    listEl.innerHTML = `
      <div style="display:flex; gap:0.75rem; flex-wrap:wrap; margin-bottom:0.75rem; font-size:0.84rem; font-weight:700;">
        <span style="color:var(--text-main);">${pasadas.length} reservas cobradas</span>
        <span style="color:var(--accent-primary);">Pagado: ${fmtMonto(sumIng)}</span>
        <span style="color:var(--color-expense);">Gastos: -${fmtMonto(sumGas)}</span>
        <span style="color:var(--text-main);">Neto: ${fmtMonto(sumNet)}</span>
      </div>
      <div class="excel-table-wrap">
        <table class="excel-table">
          <thead>
            <tr>
              <th>Propiedad</th>
              <th>Huésped</th>
              <th>Canal</th>
              <th>Check-in</th>
              <th>Check-out</th>
              <th style="text-align:center;">Noches</th>
              <th style="text-align:right;">Total</th>
              <th style="text-align:right;">Pagado</th>
              <th style="text-align:right;">Gastos</th>
              <th style="text-align:right;">Neto</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>
    `;
  }
  document.getElementById('modal-historial-reservas').classList.add('open');
}

export function descargarTicketImagen() {
  const texto = document.getElementById('ticket-texto')?.value || '';
  if (!texto) return;
  acreditarPagoTicketEnReserva();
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
