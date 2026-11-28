/* js/core.js */
﻿window.RentaRent = window.RentaRent || {};

let globalFilter = {
  preset: 'mes',
  desde: '',
  hasta: '',
  propertyId: ''
};

const ARS_FMT = new Intl.NumberFormat('es-AR');

function fmtMonto(amount) {
  return '$' + ARS_FMT.format(Math.round(amount || 0));
}

function calcularNoches(f1, f2) {
  if (!f1 || !f2) return 0;
  const d1 = new Date(f1);
  const d2 = new Date(f2);
  const diff = d2 - d1;
  return Math.max(0, Math.round(diff / (1000 * 60 * 60 * 24)));
}

function formatFechaAR(isoStr) {
  if (!isoStr || !isoStr.includes('-')) return isoStr || '--/--/----';
  const [y, m, d] = isoStr.split('-');
  return `${d}-${m}-${y}`;
}

function getRangoFechas(preset, customDesde, customHasta) {
  const hoy = new Date();
  const toISO = (dt) => dt.toISOString().substring(0, 10);
  const y = hoy.getFullYear();
  const m = hoy.getMonth();

  if (preset === 'hoy') {
    const s = toISO(hoy);
    return { desde: s, hasta: s, dias: 1 };
  }
  if (preset === 'semana') {
    const day = hoy.getDay() || 7;
    const ini = new Date(hoy);
    ini.setDate(hoy.getDate() - day + 1);
    const fin = new Date(ini);
    fin.setDate(ini.getDate() + 6);
    return { desde: toISO(ini), hasta: toISO(fin), dias: 7 };
  }
  if (preset === 'mes') {
    const ini = new Date(y, m, 1);
    const fin = new Date(y, m + 1, 0);
    return { desde: toISO(ini), hasta: toISO(fin), dias: fin.getDate() };
  }
  if (preset === 'mes_anterior') {
    const ini = new Date(y, m - 1, 1);
    const fin = new Date(y, m, 0);
    return { desde: toISO(ini), hasta: toISO(fin), dias: fin.getDate() };
  }
  if (preset === 'anio') {
    return { desde: `${y}-01-01`, hasta: `${y}-12-31`, dias: 365 };
  }
  if (preset === '12meses') {
    const ini = new Date(y, m - 11, 1);
    const fin = new Date(y, m + 1, 0);
    return { desde: toISO(ini), hasta: toISO(fin), dias: 365 };
  }
  if (preset === 'trimestre') {
    const qStart = Math.floor(m / 3) * 3;
    const ini = new Date(y, qStart, 1);
    const fin = new Date(y, qStart + 3, 0);
    return { desde: toISO(ini), hasta: toISO(fin), dias: 90 };
  }
  if (preset === 'personalizado') {
    const d1 = customDesde || '1900-01-01';
    const d2 = customHasta || '2100-12-31';
    const n = Math.max(1, calcularNoches(d1, d2) + 1);
    return { desde: d1, hasta: d2, dias: n };
  }
  return { desde: '1900-01-01', hasta: '2100-12-31', dias: 365 };
}

function toggleTheme() {
  const isLight = document.body.classList.toggle('light-mode');
  localStorage.setItem('rentarent_theme_v1', isLight ? 'light' : 'dark');
  const btn = document.getElementById('theme-toggle-btn');
  if (btn) btn.textContent = isLight ? '🌙' : '☀️';
}

(function initThemeAndDatePickers() {
  if (localStorage.getItem('rentarent_theme_v1') === 'light') {
    document.body.classList.add('light-mode');
    const btn = document.getElementById('theme-toggle-btn');
    if (btn) btn.textContent = '🌙';
  }
  document.querySelectorAll('input[type="date"]').forEach(inp => {
    const openCal = () => {
      if (typeof inp.showPicker === 'function') {
        try { inp.showPicker(); } catch (e) {}
      }
    };
    inp.addEventListener('click', openCal);
    inp.addEventListener('focus', openCal);
  });
})();

window.RentaRent.core = { fmtMonto, calcularNoches, formatFechaAR, getRangoFechas, toggleTheme, globalFilter };

(function initBackHandler() {
  history.replaceState({ root: true }, '');
  history.pushState({ app: true }, '');
  document.addEventListener('click', (e) => {
    if (e.target.closest('.giftcard') || e.target.closest('[onclick*="abrirModal"]') || e.target.closest('[onclick*="abrirHistorial"]')) {
      history.pushState({ modal: true }, '');
    }
  });
  window.addEventListener('popstate', () => {
    const openModals = Array.from(document.querySelectorAll('.modal-overlay.open'));
    if (openModals.length > 0) {
      openModals[openModals.length - 1].classList.remove('open');
      history.pushState({ app: true }, '');
      return;
    }
    const activeTab = document.querySelector('.tab-content.active');
    if (activeTab && activeTab.id !== 'tab-dashboard') {
      if (typeof switchTab === 'function') switchTab('dashboard');
      history.pushState({ app: true }, '');
      return;
    }
    history.pushState({ app: true }, '');
  });
})();

function debounce(fn, delay = 150) {
  let t;
  return function(...args) {
    clearTimeout(t);
    t = setTimeout(() => fn.apply(this, args), delay);
  };
}

;
/* js/storage.js */
﻿    const KEYS = {
      PROPERTIES: 'renta_properties_v1',
      BOOKINGS: 'renta_bookings_v1',
      EXPENSES: 'renta_expenses_v1'
    };

    // ESTADO LOCAL
    let properties = [];
    let bookings = [];
    let expenses = [];
    let periodoFiltro = 'mes'; // 'mes', 'trimestre', 'anio'
    let chartDashInstance = null;
    let dataVersion = 1;
    const tabRenderedVersion = {};

    // INITIALIZATION
    window.addEventListener('DOMContentLoaded', () => {
      cargarDatos();
      if (properties.length === 0) {
        cargarDatosSemilla();
      }
      poblarSelectsPropiedades();
      poblarSelectAnios();
      renderDashboard();
      tabRenderedVersion.dashboard = dataVersion;
    });

    // LOCAL STORAGE HANDLERS
    function cargarDatos() {
      try {
        properties = JSON.parse(localStorage.getItem(KEYS.PROPERTIES)) || [];
        bookings = JSON.parse(localStorage.getItem(KEYS.BOOKINGS)) || [];
        expenses = JSON.parse(localStorage.getItem(KEYS.EXPENSES)) || [];
      } catch (e) {
        properties = []; bookings = []; expenses = [];
      }
    }

    function guardarDatos() {
      dataVersion++;
      localStorage.setItem(KEYS.PROPERTIES, JSON.stringify(properties));
      localStorage.setItem(KEYS.BOOKINGS, JSON.stringify(bookings));
      localStorage.setItem(KEYS.EXPENSES, JSON.stringify(expenses));
    }

    // DATOS DE EJEMPLO PARA VALIDACION RAPIDA (6 ALOJAMIENTOS POR DEFECTO)
    function cargarDatosSemilla() {
      properties = [
        { id: 'prop_1', nombre: 'Depto Centro 2B', direccion: 'Av. Libertador 1200, 2B', tipo: 'Apartamento' },
        { id: 'prop_2', nombre: 'Loft Palermo Soho', direccion: 'Honduras 4850', tipo: 'Loft' },
        { id: 'prop_3', nombre: 'Cabaña del Lago', direccion: 'Ruta 40 Km 12', tipo: 'Cabaña' },
        { id: 'prop_4', nombre: 'Studio Recoleta', direccion: 'Av. Alvear 1890', tipo: 'Estudio' },
        { id: 'prop_5', nombre: 'Casa Quinta Norte', direccion: 'Los Robles 340', tipo: 'Casa' },
        { id: 'prop_6', nombre: 'Dúplex Puerto Madero', direccion: 'Juana Manso 750', tipo: 'Dúplex' }
      ];
      const hoy = new Date();
      const mesActual = hoy.toISOString().substring(0, 7);

      bookings = [
        { id: 'res_1', propertyId: 'prop_1', huesped: 'Martín Gómez', fechaEntrada: `${mesActual}-05`, fechaSalida: `${mesActual}-10`, canal: 'Airbnb', importeCobrado: 450000 },
        { id: 'res_2', propertyId: 'prop_1', huesped: 'Laura Rossi', fechaEntrada: `${mesActual}-12`, fechaSalida: `${mesActual}-17`, canal: 'Booking', importeCobrado: 520000 },
        { id: 'res_3', propertyId: 'prop_2', huesped: 'Carlos Méndez', fechaEntrada: `${mesActual}-08`, fechaSalida: `${mesActual}-14`, canal: 'Directo', importeCobrado: 390000 },
        { id: 'res_4', propertyId: 'prop_3', huesped: 'Sofía Castro', fechaEntrada: `${mesActual}-18`, fechaSalida: `${mesActual}-23`, canal: 'Airbnb', importeCobrado: 610000 }
      ];

      expenses = [
        { id: 'gas_1', propertyId: 'prop_1', bookingId: 'res_1', fecha: `${mesActual}-05`, categoria: 'Comisión Airbnb', importe: 67500, descripcion: 'Comisión de plataforma 15%' },
        { id: 'gas_2', propertyId: 'prop_1', bookingId: 'res_1', fecha: `${mesActual}-10`, categoria: 'Limpieza', importe: 25000, descripcion: 'Limpieza check-out' },
        { id: 'gas_3', propertyId: 'prop_1', bookingId: 'res_2', fecha: `${mesActual}-12`, categoria: 'Comisión Booking', importe: 93600, descripcion: 'Comisión de plataforma 18%' },
        { id: 'gas_4', propertyId: 'prop_1', bookingId: '', fecha: `${mesActual}-01`, categoria: 'Servicios', importe: 35000, descripcion: 'Wifi & Luz departamento' }
      ];
      guardarDatos();
    }

    // NAVEGACION TABS

    function obtenerArchivoTickets() {
      try { return JSON.parse(localStorage.getItem(TICKETS_KEY)) || []; }
      catch (e) { return []; }
    }

    function guardarTicketEnArchivo(numero, propiedad, huesped, fechaEntrada, texto) {
      const lista = obtenerArchivoTickets();
      lista.unshift({
        id: 'tkt_' + Date.now(),
        numero,
        propiedad,
        huesped: huesped || 'Sin especificar',
        fechaEntrada: formatFechaAR(fechaEntrada),
        fechaCreacion: new Date().toLocaleDateString('es-AR'),
        texto
      });
      localStorage.setItem(TICKETS_KEY, JSON.stringify(lista));
    }


function migrarDatosRetrocompatibles() {
  properties = properties.map(p => ({ activa: true, tarifaBase: 0, notas: '', ...p }));
  bookings = bookings.map(b => ({ estado: 'confirmada', ...b }));
}
const _origCargarDatos = cargarDatos;
cargarDatos = function() {
  _origCargarDatos();
  migrarDatosRetrocompatibles();
};
window.RentaRent.storage = { KEYS, cargarDatos, guardarDatos, cargarDatosSemilla, obtenerArchivoTickets, guardarTicketEnArchivo };

;
/* js/ui.js */
﻿    function switchTab(tabId, btnEl) {
      document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
      document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));

      document.getElementById('tab-' + tabId).classList.add('active');

      if (btnEl) {
        btnEl.classList.add('active');
      } else {
        const navBtns = document.querySelectorAll('.nav-item');
        const tabNames = ['dashboard', 'reservas', 'gastos', 'propiedades', 'reportes'];
        const idx = tabNames.indexOf(tabId);
        if (idx !== -1 && navBtns[idx]) navBtns[idx].classList.add('active');
      }

      if (tabRenderedVersion[tabId] === dataVersion) return;
      if (tabId === 'dashboard') renderDashboard();
      if (tabId === 'reservas') renderReservas();
      if (tabId === 'gastos') renderGastos();
      if (tabId === 'propiedades') renderPropiedades();
      if (tabId === 'reportes' && typeof renderReporte === 'function') renderReporte();
      if (tabId === 'graficos' && typeof renderGraficoDashboard === 'function') renderGraficoDashboard();
      if (tabId === 'finanzas' && typeof renderFinanzasModulo === 'function') renderFinanzasModulo();
      tabRenderedVersion[tabId] = dataVersion;
    }


    function poblarSelectsPropiedades() {
      const selects = ['res-propiedad', 'gas-propiedad', 'filtro-reserva-prop', 'filtro-gasto-prop', 'rep-prop', 'fin-prop-filtro'];
      selects.forEach(id => {
        const sel = document.getElementById(id);
        if (!sel) return;
        const val = sel.value;
        let html = (id.startsWith('filtro') || id.startsWith('rep') || id.startsWith('fin')) ? '<option value="">Todas las propiedades</option>' : '';
        properties.forEach(p => {
          html += `<option value="${p.id}">${p.nombre} (${p.tipo})</option>`;
        });
        sel.innerHTML = html;
        if (val) sel.value = val;
      });
      actualizarSelectReservaGasto();
    }

    function actualizarSelectReservaGasto() {
      const propId = document.getElementById('gas-propiedad').value;
      const resSel = document.getElementById('gas-reserva');
      if (!resSel) return;
      let html = '<option value="">-- Gasto General de Propiedad --</option>';
      const propBookings = bookings.filter(b => b.propertyId === propId);
      propBookings.forEach(b => {
        html += `<option value="${b.id}">Reserva: ${b.huesped || 'Huésped'} (${formatFechaAR(b.fechaEntrada)} a ${formatFechaAR(b.fechaSalida)})</option>`;
      });
      resSel.innerHTML = html;
    }

    function poblarSelectAnios() {
      const repSel = document.getElementById('rep-anio');
      if (!repSel) return;
      const currentYear = new Date().getFullYear();
      let html = '';
      for (let y = currentYear; y >= currentYear - 3; y--) {
        html += `<option value="${y}">${y}</option>`;
      }
      repSel.innerHTML = html;
    }

    // ==========================================
    // RENTABILIDAD POR RESERVA (CORE MVP)
function cerrarModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('open');
}

function mostrarAlerta(mensaje, titulo = 'Aviso') {
  document.getElementById('app-dialog-title').textContent = titulo;
  document.getElementById('app-dialog-msg').textContent = mensaje;
  document.getElementById('app-dialog-cancel').style.display = 'none';
  const okBtn = document.getElementById('app-dialog-ok');
  okBtn.className = 'btn btn-primary';
  okBtn.textContent = 'Aceptar';
  okBtn.onclick = () => cerrarModal('modal-app-dialog');
  document.getElementById('modal-app-dialog').classList.add('open');
}

function mostrarConfirmacion(mensaje, onConfirm, titulo = 'Confirmar acción') {
  document.getElementById('app-dialog-title').textContent = titulo;
  document.getElementById('app-dialog-msg').textContent = mensaje;
  document.getElementById('app-dialog-cancel').style.display = 'inline-flex';
  const okBtn = document.getElementById('app-dialog-ok');
  okBtn.className = 'btn btn-danger';
  okBtn.textContent = 'Confirmar';
  okBtn.onclick = () => {
    cerrarModal('modal-app-dialog');
    if (onConfirm) onConfirm();
  };
  document.getElementById('modal-app-dialog').classList.add('open');
}

function renderIfActive(tabId, fn) {
  const el = document.getElementById('tab-' + tabId);
  if (el && el.classList.contains('active') && typeof fn === 'function') { fn(); tabRenderedVersion[tabId] = dataVersion; }
}

window.RentaRent.ui = { switchTab, cerrarModal, mostrarAlerta, mostrarConfirmacion, poblarSelectsPropiedades, actualizarSelectReservaGasto, poblarSelectAnios };


;
/* js/calendario.js */
﻿let resCalFecha = new Date();
let resSelectStep = 0;

function renderCalendarioMensual(grid, label, fechaRef, renderDiaFn) {
  if (!grid || !label) return;
  const year = fechaRef.getFullYear();
  const month = fechaRef.getMonth();
  label.textContent = fechaRef.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
  const firstDay = new Date(year, month, 1).getDay();
  const offset = (firstDay === 0 ? 6 : firstDay - 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const hoyStr = new Date().toISOString().substring(0, 10);

  const frag = document.createDocumentFragment();
      for (let i = 0; i < offset; i++) {
        const empty = document.createElement('div');
        empty.className = 'cal-day empty';
        frag.appendChild(empty);
      }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
    grid.appendChild(renderDiaFn(d, dateStr, hoyStr));
  }
}

    function destacarReservaEnCalendario(bookingId) {
      highlightedBookingId = (highlightedBookingId === bookingId) ? null : bookingId;
      if (highlightedBookingId) {
        const b = bookings.find(x => x.id === highlightedBookingId);
        if (b && b.fechaEntrada) {
          const [y, m] = b.fechaEntrada.split('-');
          calFechaActual = new Date(parseInt(y), parseInt(m) - 1, 1);
        }
      }
      renderCalendarioPropiedad();
      renderReservasPropiedad();
    }


    function cambiarMesCalendario(delta) {
      calFechaActual.setMonth(calFechaActual.getMonth() + delta);
      renderCalendarioPropiedad();
    }


    function cambiarMesResCal(delta) {
      resCalFecha.setMonth(resCalFecha.getMonth() + delta);
      renderResCalendario(); if (typeof recalcularCostoReservaPorNoches === 'function') recalcularCostoReservaPorNoches(true);
    }

    function seleccionarFechaRes(dateStr) {
      const inpIn = document.getElementById('res-entrada');
      const inpOut = document.getElementById('res-salida');
      const propId = document.getElementById('res-propiedad').value;
      const editId = document.getElementById('res-id').value;
      const propBookings = bookings.filter(b => b.propertyId === propId && b.id !== editId);

      if (resSelectStep === 0 || !inpIn.value || dateStr <= inpIn.value) {
        inpIn.value = dateStr;
        inpOut.value = '';
        resSelectStep = 1;
      } else {
        const haySuperposicion = propBookings.some(b => inpIn.value < b.fechaSalida && dateStr > b.fechaEntrada);
        if (haySuperposicion) {
          mostrarAlerta('Las fechas seleccionadas se superponen con una reserva existente de este alojamiento.', 'Fechas ocupadas');
          return;
        }
        inpOut.value = dateStr;
        resSelectStep = 0;
      }
      document.getElementById('res-entrada-lbl').textContent = formatFechaAR(inpIn.value);
      document.getElementById('res-salida-lbl').textContent = formatFechaAR(inpOut.value);
      renderResCalendario(); if (typeof recalcularCostoReservaPorNoches === 'function') recalcularCostoReservaPorNoches(true);
    }

    function renderResCalendario() {
      const grid = document.getElementById('res-cal-grid');
      const label = document.getElementById('res-cal-month-label');
      if (!grid || !label) return;

      const year = resCalFecha.getFullYear();
      const month = resCalFecha.getMonth();
      label.textContent = resCalFecha.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });

      const firstDay = new Date(year, month, 1).getDay();
      const offset = (firstDay === 0 ? 6 : firstDay - 1);
      const daysInMonth = new Date(year, month + 1, 0).getDate();

      const ent = document.getElementById('res-entrada').value;
      const sal = document.getElementById('res-salida').value;
      const propId = document.getElementById('res-propiedad').value;
      const editId = document.getElementById('res-id').value;
      const propBookings = bookings.filter(b => b.propertyId === propId && b.id !== editId);
      const hoyStr = new Date().toISOString().substring(0, 10);

      const frag = document.createDocumentFragment();
      for (let i = 0; i < offset; i++) {
        const empty = document.createElement('div');
        empty.className = 'cal-day empty';
        frag.appendChild(empty);
      }

      for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const cell = document.createElement('div');
        cell.className = 'cal-day' + (dateStr < hoyStr ? ' past' : ' clickable');
        if (dateStr === hoyStr) cell.classList.add('today');

        const existingIn = propBookings.some(b => b.fechaEntrada === dateStr);
        const existingOut = propBookings.some(b => b.fechaSalida === dateStr);
        const existingBook = propBookings.find(b => dateStr >= b.fechaEntrada && dateStr < b.fechaSalida);

        const hasIn = existingIn || (ent && dateStr === ent);
        const hasOut = existingOut || (sal && dateStr === sal);

        if (hasIn && hasOut) {
          cell.classList.add('checkin-checkout');
        } else if (hasIn) {
          cell.classList.add('checkin');
        } else if (hasOut) {
          cell.classList.add('checkout');
        } else if (ent && sal && dateStr > ent && dateStr < sal) {
          cell.classList.add('in-range');
        } else if (existingBook) {
          const ch = (existingBook.canal || '').toLowerCase();
          if (ch.includes('airbnb')) cell.classList.add('booked-airbnb');
          else if (ch.includes('booking')) cell.classList.add('booked-booking');
          else cell.classList.add('booked-directo');
        }

        if (existingBook) cell.title = `Ocupado: ${existingBook.huesped} (${existingBook.canal})`;
        cell.textContent = d;
        if (dateStr >= hoyStr) cell.onclick = () => seleccionarFechaRes(dateStr);
        frag.appendChild(cell);
      }
      grid.innerHTML = '';
      grid.appendChild(frag);
    }

    function renderCalendarioPropiedad() {
      const grid = document.getElementById('prop-det-calendario');
      const label = document.getElementById('cal-month-label');
      if (!grid || !label) return;

      const year = calFechaActual.getFullYear();
      const month = calFechaActual.getMonth();
      const monthName = calFechaActual.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
      label.textContent = monthName;

      const firstDay = new Date(year, month, 1).getDay(); // 0=Dom
      const offset = (firstDay === 0 ? 6 : firstDay - 1); // Lunes=0
      const daysInMonth = new Date(year, month + 1, 0).getDate();

      const propBookings = bookings.filter(b => b.propertyId === propDetalleActualId);
      const hoyStr = new Date().toISOString().substring(0, 10);

      const frag = document.createDocumentFragment();
      for (let i = 0; i < offset; i++) {
        const empty = document.createElement('div');
        empty.className = 'cal-day empty';
        frag.appendChild(empty);
      }

      for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const cell = document.createElement('div');
        cell.className = 'cal-day' + (dateStr < hoyStr ? ' past' : '');
        if (dateStr === hoyStr) cell.classList.add('today');

        const isCheckIn = propBookings.some(b => b.fechaEntrada === dateStr);
        const isCheckOut = propBookings.some(b => b.fechaSalida === dateStr);
        const booking = propBookings.find(b => dateStr >= b.fechaEntrada && dateStr < b.fechaSalida);

        if (isCheckIn && isCheckOut) {
          cell.classList.add('checkin-checkout');
        } else if (isCheckIn) {
          cell.classList.add('checkin');
        } else if (isCheckOut) {
          cell.classList.add('checkout');
        } else if (booking) {
          const ch = (booking.canal || '').toLowerCase();
          if (ch.includes('airbnb')) cell.classList.add('booked-airbnb');
          else if (ch.includes('booking')) cell.classList.add('booked-booking');
          else cell.classList.add('booked-directo');
        }
        if (booking) cell.title = `${booking.huesped} (${booking.canal})`;

        if (highlightedBookingId) {
          const hb = propBookings.find(b => b.id === highlightedBookingId);
          if (hb && dateStr >= hb.fechaEntrada && dateStr <= hb.fechaSalida) {
            cell.classList.add('highlighted-booking');
          } else {
            cell.classList.add('dimmed');
          }
        }

        cell.textContent = d;
        frag.appendChild(cell);
      }
      grid.innerHTML = '';
      grid.appendChild(frag);
    }


window.RentaRent.calendario = { renderCalendarioMensual, renderCalendarioPropiedad, renderResCalendario, cambiarMesCalendario, cambiarMesResCal, seleccionarFechaRes, destacarReservaEnCalendario };




;
/* js/finanzas.js */
// ==========================================
// MODULO FINANZAS & ANALISIS ECONOMICO
// ==========================================
let excelSortCol = 'fecha';
let excelSortDir = 'desc';

function calcularRentabilidadReserva(reservaId, bookingMap, expByBookingMap) {
  const b = bookingMap ? bookingMap.get(reservaId) : bookings.find(x => x.id === reservaId);
  if (!b) return { bruto: 0, comisiones: 0, limpieza: 0, otrosGastos: 0, totalGastos: 0, neto: 0, margen: 0 };

  const bruto = b.importeCobrado || 0;
  const relExpenses = expByBookingMap ? (expByBookingMap.get(reservaId) || []) : expenses.filter(e => e.bookingId === reservaId);

  let comisiones = 0, limpieza = 0, otrosGastos = 0;
  relExpenses.forEach(e => {
    const cat = (e.categoria || '').toLowerCase();
    if (cat.includes('comis')) comisiones += e.importe;
    else if (cat.includes('limp')) limpieza += e.importe;
    else otrosGastos += e.importe;
  });

  const totalGastos = comisiones + limpieza + otrosGastos;
  const neto = bruto - totalGastos;
  const margen = bruto > 0 ? Math.round((neto / bruto) * 100) : 0;
  return { bruto, comisiones, limpieza, otrosGastos, totalGastos, neto, margen };
}

function calcularResumenPropiedad(propId, desde, hasta, diasPeriodo = 30) {
  const res = bookings.filter(b => b.propertyId === propId && b.fechaEntrada >= desde && b.fechaEntrada <= hasta);
  const gas = expenses.filter(e => e.propertyId === propId && e.fecha >= desde && e.fecha <= hasta);

  let nochesOcupadas = 0;
  let ingresosBrutos = 0;
  let comisiones = 0;
  res.forEach(b => {
    nochesOcupadas += calcularNoches(b.fechaEntrada, b.fechaSalida);
    ingresosBrutos += (b.importeCobrado || 0);
  });

  const gastosPorCategoria = {};
  let gastosTotales = 0;
  gas.forEach(e => {
    const imp = e.importe || 0;
    gastosTotales += imp;
    if ((e.categoria || '').toLowerCase().includes('comis')) comisiones += imp;
    gastosPorCategoria[e.categoria] = (gastosPorCategoria[e.categoria] || 0) + imp;
  });

  const ingresosNetos = ingresosBrutos - comisiones;
  const balanceNeto = ingresosBrutos - gastosTotales;
  const cantidadReservas = res.length;
  const promedioEstadia = cantidadReservas > 0 ? +(nochesOcupadas / cantidadReservas).toFixed(1) : 0;
  const ocupacionPct = diasPeriodo > 0 ? Math.min(100, Math.round((nochesOcupadas / diasPeriodo) * 100)) : 0;
  const rentabilidadPct = ingresosBrutos > 0 ? Math.round((balanceNeto / ingresosBrutos) * 100) : 0;

  return {
    cantidadReservas, nochesOcupadas, promedioEstadia, ocupacionPct,
    ingresosBrutos, comisiones, ingresosNetos,
    gastosTotales, gastosPorCategoria,
    balanceNeto, rentabilidadPct
  };
}

function aplicarFiltroGlobalFinanzas(preset, btnEl) {
  globalFilter.preset = preset;
  if (btnEl) {
    document.querySelectorAll('#fin-filter-bar .period-btn').forEach(b => b.classList.remove('active'));
    btnEl.classList.add('active');
  }
  const customWrap = document.getElementById('fin-custom-dates');
  if (customWrap) customWrap.style.display = (preset === 'personalizado') ? 'flex' : 'none';
  if (preset === 'personalizado') {
    globalFilter.desde = document.getElementById('fin-desde')?.value || '';
    globalFilter.hasta = document.getElementById('fin-hasta')?.value || '';
  }
  renderFinanzasModulo();
}

function ordenarExcelPor(col) {
  if (excelSortCol === col) excelSortDir = (excelSortDir === 'asc' ? 'desc' : 'asc');
  else { excelSortCol = col; excelSortDir = 'asc'; }
  renderGrillaExcel();
}

function renderFinanzasModulo() {
  const rango = getRangoFechas(globalFilter.preset, globalFilter.desde, globalFilter.hasta);
  const propFiltro = document.getElementById('fin-prop-filtro')?.value || '';

  // 1. Consolidado Economico por Propiedad
  const consEl = document.getElementById('fin-consolidado-list');
  if (consEl) {
    let totIng = 0, totGas = 0, totRes = 0;
    const props = propFiltro ? properties.filter(p => p.id === propFiltro) : properties;
    let html = props.map(p => {
      const r = calcularResumenPropiedad(p.id, rango.desde, rango.hasta, rango.dias);
      totIng += r.ingresosBrutos;
      totGas += r.gastosTotales;
      totRes += r.balanceNeto;
      return `
        <div class="list-card" style="padding:0.9rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.4rem;">
            <strong style="font-size:0.95rem;">${p.nombre}</strong>
            <span class="prop-status-badge ${p.activa === false ? 'inactiva' : 'activa'}">${p.activa === false ? 'Inactiva' : 'Activa'}</span>
          </div>
          <div class="profit-breakdown" style="margin-top:0.25rem;">
            <div class="profit-row"><span>Ingresos (${r.cantidadReservas} res / ${r.nochesOcupadas}n • ${r.ocupacionPct}% ocup.):</span><span style="color:#38bdf8;font-weight:700;">${fmtMonto(r.ingresosBrutos)}</span></div>
            <div class="profit-row"><span>Gastos totales:</span><span style="color:#f87171;">-${fmtMonto(r.gastosTotales)}</span></div>
            <div class="profit-row net"><span>Resultado Neto (${r.rentabilidadPct}%):</span><span>${fmtMonto(r.balanceNeto)}</span></div>
          </div>
        </div>
      `;
    }).join('');

    // Gastos generales sin propiedad
    if (!propFiltro) {
      const genGas = expenses.filter(e => !e.propertyId && e.fecha >= rango.desde && e.fecha <= rango.hasta).reduce((s, e) => s + (e.importe || 0), 0);
      if (genGas > 0) {
        totGas += genGas;
        totRes -= genGas;
        html += `<div class="list-card" style="padding:0.75rem;"><div class="profit-row"><span>Gastos Generales (sin propiedad):</span><span style="color:#f87171;">-${fmtMonto(genGas)}</span></div></div>`;
      }
    }

    html += `
      <div class="metric-card highlight" style="margin-top:0.5rem;">
        <div class="metric-label">TOTAL GENERAL (${formatFechaAR(rango.desde)} al ${formatFechaAR(rango.hasta)})</div>
        <div style="display:flex;justify-content:space-between;margin-top:0.4rem;font-size:0.85rem;">
          <span>Ingresos: <strong style="color:#38bdf8;">${fmtMonto(totIng)}</strong></span>
          <span>Gastos: <strong style="color:#f87171;">-${fmtMonto(totGas)}</strong></span>
        </div>
        <div class="metric-value net" style="margin-top:0.3rem;">${fmtMonto(totRes)}</div>
      </div>
    `;
    consEl.innerHTML = html;
  }

  renderGrillaExcel();
}

function renderGrillaExcel() {
  const tbody = document.getElementById('fin-excel-tbody');
  const consTotEl = document.getElementById('fin-consolidado-totales');
  if (!tbody) return;

  const rango = getRangoFechas(globalFilter.preset, globalFilter.desde, globalFilter.hasta);
  const propFiltro = document.getElementById('fin-prop-filtro')?.value || '';
  const q = (document.getElementById('fin-excel-search')?.value || '').trim().toLowerCase();
  const canalFiltro = document.getElementById('fin-canal-filtro')?.value || '';

  const propMap = new Map(properties.map(x => [x.id, x]));
  const bookMap = new Map();
  const expByBooking = new Map();
  expenses.forEach(e => {
    if (!e.bookingId) return;
    let arr = expByBooking.get(e.bookingId);
    if (!arr) { arr = []; expByBooking.set(e.bookingId, arr); }
    arr.push(e);
  });

  let rows = bookings
    .filter(b => b.fechaEntrada >= rango.desde && b.fechaEntrada <= rango.hasta)
    .filter(b => !propFiltro || b.propertyId === propFiltro)
    .filter(b => !canalFiltro || b.canal === canalFiltro)
    .map(b => {
      bookMap.set(b.id, b);
      const p = propMap.get(b.propertyId);
      const rent = calcularRentabilidadReserva(b.id, bookMap, expByBooking);
      const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);
      const total = b.costoTotal || b.importeCobrado || 0;
      const pagado = b.importeCobrado || 0;
      const estado = (total > 0 && pagado < total) ? 'Seña' : 'Pagado';
      return {
        id: b.id,
        fecha: b.fechaEntrada,
        propiedad: p ? p.nombre : 'Propiedad',
        huesped: b.huesped || 'Sin nombre',
        canal: b.canal || '-',
        checkin: b.fechaEntrada,
        checkout: b.fechaSalida,
        noches,
        ingreso: rent.bruto,
        gasto: rent.totalGastos,
        resultado: rent.neto,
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

  rows.sort((a, b) => {
    const va = a[excelSortCol], vb = b[excelSortCol];
    const cmp = (typeof va === 'number') ? (va - vb) : String(va).localeCompare(String(vb));
    return excelSortDir === 'asc' ? cmp : -cmp;
  });

  if (consTotEl) {
    const sumIng = rows.reduce((s, r) => s + r.ingreso, 0);
    const sumGas = rows.reduce((s, r) => s + r.gasto, 0);
    const sumRes = rows.reduce((s, r) => s + r.resultado, 0);
    const sumNoches = rows.reduce((s, r) => s + r.noches, 0);
    consTotEl.innerHTML = `Reservas: <strong>${rows.length}</strong> | Noches: <strong>${sumNoches}</strong> | Ingresos: <strong style="color:#38bdf8;">${fmtMonto(sumIng)}</strong> | Gastos: <strong style="color:#f87171;">-${fmtMonto(sumGas)}</strong> | Neto: <strong style="color:var(--accent-primary);">${fmtMonto(sumRes)}</strong>`;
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
      <td style="color:#38bdf8;font-weight:700;">${fmtMonto(r.ingreso)}</td>
      <td style="color:#f87171;">-${fmtMonto(r.gasto)}</td>
      <td style="color:var(--accent-primary);font-weight:800;">${fmtMonto(r.resultado)}</td>
      <td>${r.estado}</td>
      <td style="display:flex;gap:0.3rem;"><button type="button" class="btn btn-secondary btn-sm" style="padding:0.2rem 0.5rem;font-size:0.72rem;" onclick="generarTicketReserva('${r.id}')">Ver</button><button type="button" class="btn btn-danger btn-sm" style="padding:0.2rem 0.45rem;font-size:0.72rem;" onclick="eliminarReserva('${r.id}')">X</button></td>
    </tr>
  `).join('');
}

function exportarExcelCSV() {
  const rango = getRangoFechas(globalFilter.preset, globalFilter.desde, globalFilter.hasta);
  const propFiltro = document.getElementById('fin-prop-filtro')?.value || '';
  const canalFiltro = document.getElementById('fin-canal-filtro')?.value || '';
  const rows = bookings
    .filter(b => b.fechaEntrada >= rango.desde && b.fechaEntrada <= rango.hasta)
    .filter(b => !propFiltro || b.propertyId === propFiltro)
    .filter(b => !canalFiltro || b.canal === canalFiltro);

  let csv = '\uFEFFFecha;Propiedad;Huésped;Canal;Check-in;Check-out;Noches;Ingreso;Gasto;Resultado;Estado\r\n';
  rows.forEach(b => {
    const p = properties.find(x => x.id === b.propertyId);
    const rent = calcularRentabilidadReserva(b.id);
    const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);
    const total = b.costoTotal || b.importeCobrado || 0;
    const pagado = b.importeCobrado || 0;
    const estado = (total > 0 && pagado < total) ? 'Seña' : 'Pagado';
    csv += `${formatFechaAR(b.fechaEntrada)};"${p ? p.nombre : 'Propiedad'}";"${b.huesped || 'Sin nombre'}";${b.canal};${formatFechaAR(b.fechaEntrada)};${formatFechaAR(b.fechaSalida)};${noches};${rent.bruto};${rent.totalGastos};${rent.neto};${estado}\r\n`;
  });
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Planilla_Finanzas_RentaRent_${new Date().toISOString().substring(0, 10)}.csv`;
  a.click();
}

window.RentaRent.finanzas = { calcularRentabilidadReserva, calcularResumenPropiedad, aplicarFiltroGlobalFinanzas, ordenarExcelPor, renderFinanzasModulo, renderGrillaExcel, exportarExcelCSV };

const debouncedRenderGrillaExcel = debounce(() => { if (typeof renderGrillaExcel === 'function') renderGrillaExcel(); }, 150);

;
/* js/propiedades.js */
﻿const GIFTCARD_GRADIENTS = ['linear-gradient(135deg, #7fc0d6 0%, #4b94ad 100%)', 'linear-gradient(135deg, #50A88E 0%, #37826c 100%)', 'linear-gradient(135deg, #45B6C5 0%, #278a99 100%)', 'linear-gradient(135deg, #247D94 0%, #16596b 100%)', 'linear-gradient(135deg, #135069 0%, #0a3447 100%)', 'linear-gradient(135deg, #3293a8 0%, #1d6375 100%)'];
    function renderGiftcards() {
      const grid = document.getElementById('dash-giftcards-grid');
      if (!grid) return;
      grid.innerHTML = '';

      if (properties.length === 0) {
        grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:var(--text-muted);padding:1rem;">No hay alojamientos. Crea uno con "+ Nuevo Alojamiento".</div>';
        return;
      }

      const mesActual = new Date().toISOString().substring(0, 7);
      const hoyG = new Date().toISOString().substring(0, 10);

      properties.forEach((p, idx) => {
        const card = document.createElement('div');
        card.onclick = () => abrirModalPropDetalle(p.id);

        if (p.modalidad === 'largo_plazo') {
          const meses = p.mesesContrato || ((p.aniosContrato || 2) * 12);
          const pagos = Array.isArray(p.pagosMensuales) ? p.pagosMensuales : [];
          const mesPagado = pagos.some(pg => pg.mes === mesActual);
          const mensual = p.valorMensual || 0;
          card.className = 'giftcard giftcard-lp';
          card.innerHTML = `
            <div>
              <div class="giftcard-top">
                <span class="giftcard-badge giftcard-lp-badge">🏢 LARGO PLAZO • ${meses}m</span>
                <button type="button" class="giftcard-lp-btn" onclick="event.stopPropagation(); abrirModalContratoLP('${p.id}')">📄 Contrato</button>
              </div>
              <div class="giftcard-title">${p.nombre}</div>
              <div class="giftcard-sub">${p.direccion || 'Sin dirección'}</div>
              <div class="giftcard-lp-tenant">
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">👤 ${p.inquilinoNombre || 'Sin inquilino asignado'}</span>
                <span style="font-weight:700;color:${mesPagado ? '#34d399' : '#fbbf24'};white-space:nowrap;">${mesPagado ? '✅ Mes al día' : '⏳ Pendiente'}</span>
              </div>
            </div>
            <div class="giftcard-stats" style="border-top-color:rgba(255,198,79,0.22);">
              <span>Cobros: ${pagos.length}/${meses} • ${p.ajusteFrecuencia || 'Semestral'} (${p.ajusteIndice || 'ICL'})</span>
              <span class="giftcard-amount" style="color:#ffd470;">${fmtMonto(mensual)}/mes</span>
            </div>
          `;
        } else {
          const propBookings = bookings.filter(b => b.propertyId === p.id && b.fechaSalida >= hoyG);
          const totalIng = propBookings.reduce((s, b) => s + (b.importeCobrado || 0), 0);
          const grad = GIFTCARD_GRADIENTS[idx % GIFTCARD_GRADIENTS.length];
          card.className = 'giftcard';
          card.style.background = grad;
          card.innerHTML = `
            <div>
              <div class="giftcard-top">
                <span class="giftcard-badge">${p.tipo || 'Alojamiento'}</span>
                <span style="font-size:0.75rem;opacity:0.9;">📅</span>
              </div>
              <div class="giftcard-title">${p.nombre}</div>
              <div class="giftcard-sub">${p.direccion || 'Sin dirección'}</div>
            </div>
            <div class="giftcard-stats">
              <span>${propBookings.length} reserva${propBookings.length === 1 ? '' : 's'}</span>
              <span class="giftcard-amount">${fmtMonto(totalIng)}</span>
            </div>
          `;
        }
        grid.appendChild(card);
      });
    }
    let propDetalleActualId = null;
    let calFechaActual = new Date();
    let highlightedBookingId = null;


    function abrirModalPropDetalle(propId) {
      const p = properties.find(x => x.id === propId);
      if (!p) return;
      propDetalleActualId = propId;
      highlightedBookingId = null;
      calFechaActual = new Date();
      calFechaActual.setDate(1);

      document.getElementById('prop-det-nombre').textContent = p.nombre;
      document.getElementById('prop-det-sub').innerHTML = `${p.tipo || 'Alojamiento'} • ${p.direccion || 'Sin dirección'} <span class="prop-status-badge ${p.activa === false ? 'inactiva' : 'activa'}">${p.activa === false ? 'Inactiva' : 'Activa'}</span>`;

      const informeEl = document.getElementById('prop-det-informe');
      if (informeEl && typeof calcularResumenPropiedad === 'function') {
        const rango = getRangoFechas(globalFilter.preset, globalFilter.desde, globalFilter.hasta);
        const r = calcularResumenPropiedad(propId, rango.desde, rango.hasta, rango.dias);
        informeEl.innerHTML = `
          <div class="profit-breakdown" style="margin-bottom:0.75rem;">
            ${p.modalidad === 'largo_plazo' ? `<div class="profit-row" style="color:var(--accent-primary);"><span>Contrato Largo Plazo (${p.aniosContrato || 2} años):</span><strong>${fmtMonto(p.valorMensual || 0)}/mes • Potencial: ${fmtMonto(p.ingresoPotencial || ((p.valorMensual || 0) * 12 * (p.aniosContrato || 2)))}</strong></div>` : ''}
            <div class="profit-row"><span>Reservas / Noches / Prom.:</span><strong>${r.cantidadReservas} res • ${r.nochesOcupadas}n (${r.promedioEstadia}n/res)</strong></div>
            <div class="profit-row"><span>Ocupación / Rentabilidad:</span><strong>${r.ocupacionPct}% ocup. • ${r.rentabilidadPct}% rent.</strong></div>
            <div class="profit-row"><span>Ingresos Brutos / Comis.:</span><span>${fmtMonto(r.ingresosBrutos)} / -${fmtMonto(r.comisiones)}</span></div>
            <div class="profit-row"><span>Gastos Totales:</span><span style="color:#f87171;">-${fmtMonto(r.gastosTotales)}</span></div>
            ${Object.entries(r.gastosPorCategoria).map(([cat,val])=>`<div class="profit-row" style="font-size:0.76rem;padding-left:0.5rem;"><span>• ${cat}:</span><span style="color:#f87171;">-${fmtMonto(val)}</span></div>`).join('')}<div class="profit-row net"><span>Balance Neto:</span><span>${fmtMonto(r.balanceNeto)}</span></div>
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


    function renderReservasPropiedad() {
      const list = document.getElementById('prop-det-reservas');
      if (!list) return;
      const propBookings = bookings
        .filter(b => b.propertyId === propDetalleActualId && b.fechaSalida >= new Date().toISOString().substring(0, 10))
        .sort((a, b) => a.fechaEntrada.localeCompare(b.fechaEntrada));

      if (propBookings.length === 0) {
        list.innerHTML = '<div style="text-align:center;color:var(--text-muted);padding:1rem;font-size:0.85rem;">Sin reservas registradas para este alojamiento.</div>';
        return;
      }

      list.innerHTML = propBookings.map(b => {
        const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);
        const isSel = b.id === highlightedBookingId;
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


    function renderPropiedades() {
      const listEl = document.getElementById('propiedades-list');
      if (properties.length === 0) {
        listEl.innerHTML = '<div class="empty-state">No tenés alojamientos registrados. Creá tu primera propiedad para empezar.</div>';
        return;
      }

      const hoyG = new Date().toISOString().substring(0, 10);
      const bookStats = new Map();
      bookings.forEach(b => {
        if (b.fechaSalida < hoyG) return;
        const st = bookStats.get(b.propertyId) || { count: 0, ing: 0 };
        st.count++;
        st.ing += (b.importeCobrado || 0);
        bookStats.set(b.propertyId, st);
      });
      const expStats = new Map();
      expenses.forEach(e => {
        expStats.set(e.propertyId, (expStats.get(e.propertyId) || 0) + (e.importe || 0));
      });

      listEl.innerHTML = properties.map(p => {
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

function toggleCamposLargoPlazo() {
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

function calcularMesesContratoPropiedad() {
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

function recalcularIngresoPotencialLargoPlazo(recalcFin = false) {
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

function abrirModalPropiedad() {
  document.getElementById('prop-id').value = '';
  document.getElementById('prop-nombre').value = '';
  document.getElementById('prop-direccion').value = '';
  document.getElementById('prop-tipo').value = 'Apartamento';
  const mSel = document.getElementById('prop-modalidad'); if (mSel) mSel.value = 'temporario';
  const mesInp = document.getElementById('prop-meses-contrato'); if (mesInp) mesInp.value = 24;
  const vInp = document.getElementById('prop-valor-mensual'); if (vInp) vInp.value = '';
  const fIni = document.getElementById('prop-fecha-inicio'); if (fIni) fIni.value = new Date().toISOString().substring(0, 10);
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

function guardarPropiedad(e) {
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
  const meses = calcularMesesContratoPropiedad();
  const ingresoPotencial = modalidad === 'largo_plazo' ? valorMensual * meses : 0;

  const idx = properties.findIndex(p => p.id === id);
  const existing = idx !== -1 ? properties[idx] : {};
  const data = {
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
  };

  if (idx !== -1) properties[idx] = data;
  else properties.push(data);

  guardarDatos();
  cerrarModal('modal-propiedad');
  poblarSelectsPropiedades();
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('propiedades', renderPropiedades);
}

function editarPropiedad(id) {
  const p = properties.find(x => x.id === id);
  if (!p) return;
  const mesesDef = p.mesesContrato || ((p.aniosContrato || 2) * 12);
  document.getElementById('prop-id').value = p.id;
  document.getElementById('prop-nombre').value = p.nombre;
  document.getElementById('prop-direccion').value = p.direccion || '';
  document.getElementById('prop-tipo').value = p.tipo || 'Apartamento';
  const mSel = document.getElementById('prop-modalidad'); if (mSel) mSel.value = p.modalidad || 'temporario';
  const mesInp = document.getElementById('prop-meses-contrato'); if (mesInp) mesInp.value = mesesDef;
  const vInp = document.getElementById('prop-valor-mensual'); if (vInp) vInp.value = p.valorMensual || '';
  const fIni = document.getElementById('prop-fecha-inicio'); if (fIni) fIni.value = p.fechaInicioContrato || new Date().toISOString().substring(0, 10);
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

function renderDetalleLargoPlazo(p) {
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
  if (mesInp && !mesInp.value) mesInp.value = new Date().toISOString().substring(0, 7);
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

function registrarPagoMensualLP() {
  const p = properties.find(x => x.id === propDetalleActualId);
  if (!p) return;
  const mes = document.getElementById('lp-pago-mes')?.value;
  const monto = Math.max(0, parseFloat(document.getElementById('lp-pago-monto')?.value) || 0);
  const nota = (document.getElementById('lp-pago-nota')?.value || '').trim();
  if (!mes || monto <= 0) {
    if (typeof mostrarAlerta === 'function') mostrarAlerta('Ingresá un mes y un monto válido.', 'Datos incompletos');
    return;
  }
  if (!Array.isArray(p.pagosMensuales)) p.pagosMensuales = [];
  p.pagosMensuales.push({
    id: 'pago_' + Date.now(),
    mes,
    monto,
    nota,
    fechaPago: new Date().toISOString().substring(0, 10)
  });
  const notaInp = document.getElementById('lp-pago-nota');
  if (notaInp) notaInp.value = '';
  guardarDatos();
  renderDetalleLargoPlazo(p);
  renderGiftcards();
  renderPropiedades();
}

function eliminarPagoMensualLP(propId, pagoId) {
  const p = properties.find(x => x.id === propId);
  if (!p || !Array.isArray(p.pagosMensuales)) return;
  p.pagosMensuales = p.pagosMensuales.filter(pg => pg.id !== pagoId);
  guardarDatos();
  renderDetalleLargoPlazo(p);
  renderGiftcards();
  renderPropiedades();
}

let contratoPropIdActual = null;
function abrirModalContratoLP(propId) {
  contratoPropIdActual = propId || propDetalleActualId;
  const p = properties.find(x => x.id === contratoPropIdActual);
  if (!p) return;
  try {
    const savedLoc = JSON.parse(localStorage.getItem('rr_locador_info') || '{}');
    const lNom = document.getElementById('con-locador-nombre');
    const lDni = document.getElementById('con-locador-dni');
    const lCiu = document.getElementById('con-ciudad');
    if (lNom && savedLoc.nombre) lNom.value = savedLoc.nombre;
    if (lDni && savedLoc.dni) lDni.value = savedLoc.dni;
    if (lCiu && savedLoc.ciudad) lCiu.value = savedLoc.ciudad;
  } catch (e) {}
  generarTextoContratoLP();
  document.getElementById('modal-contrato-lp').classList.add('open');
}

function generarTextoContratoLP() {
  const p = properties.find(x => x.id === contratoPropIdActual);
  if (!p) return;
  const tipoCon = document.getElementById('con-tipo')?.value || 'vivienda';
  const ciudad = (document.getElementById('con-ciudad')?.value || '').trim() || 'Ciudad Autónoma de Buenos Aires';
  const locadorNom = (document.getElementById('con-locador-nombre')?.value || '').trim() || '[NOMBRE Y APELLIDO DEL LOCADOR]';
  const locadorDni = (document.getElementById('con-locador-dni')?.value || '').trim() || '[DNI / CUIT LOCADOR]';

  try {
    localStorage.setItem('rr_locador_info', JSON.stringify({
      nombre: locadorNom.startsWith('[') ? '' : locadorNom,
      dni: locadorDni.startsWith('[') ? '' : locadorDni,
      ciudad
    }));
  } catch (e) {}

  const locatarioNom = p.inquilinoNombre || '[NOMBRE Y APELLIDO DEL INQUILINO]';
  const locatarioDni = p.inquilinoDni || '[DNI / CUIT INQUILINO]';
  const meses = p.mesesContrato || ((p.aniosContrato || 2) * 12);
  const fIni = p.fechaInicioContrato ? formatFechaAR(p.fechaInicioContrato) : '[FECHA INICIO]';
  const fFin = p.fechaFinContrato ? formatFechaAR(p.fechaFinContrato) : '[FECHA FIN]';
  const canon = fmtMonto(p.valorMensual || 0);
  const deposito = fmtMonto(p.depositoGarantia || 0);
  const freq = p.ajusteFrecuencia || 'Semestral';
  const indice = p.ajusteIndice || 'ICL';
  const destino = tipoCon === 'comercial' ? 'uso comercial / profesional' : 'vivienda familiar permanente';
  const hoyTxt = new Date().toLocaleDateString('es-AR', { day: '2-digit', month: 'long', year: 'numeric' });

  const texto = `CONTRATO DE LOCACIÓN (${tipoCon === 'comercial' ? 'COMERCIAL' : 'VIVIENDA'} - CCyC / DNU 70/2023)

En ${ciudad}, a los ${hoyTxt}, entre ${locadorNom}, DNI/CUIT ${locadorDni} (en adelante "EL LOCADOR"), y ${locatarioNom}, DNI/CUIT ${locatarioDni} (en adelante "EL LOCATARIO"), convienen celebrar el presente Contrato de Locación sujeto a las siguientes cláusulas:

PRIMERA - OBJETO: EL LOCADOR da en locación a EL LOCATARIO el inmueble "${p.nombre}" (${p.tipo || 'Inmueble'}), sito en ${p.direccion || '[DIRECCIÓN DEL INMUEBLE]'}, en buen estado de conservación y funcionamiento.

SEGUNDA - PLAZO: El plazo de la presente locación se fija en ${meses} meses, comenzando el ${fIni} y finalizando el ${fFin}, fecha en la cual EL LOCATARIO deberá restituir el inmueble libre de ocupantes y en las mismas condiciones recibidas.

TERCERA - PRECIO Y FORMA DE PAGO: El canon locativo mensual se pacta en la suma de ${canon}, pagadero por mes adelantado del 1 al 10 de cada mes mediante transferencia bancaria o el medio acordado entre las partes.

CUARTA - ACTUALIZACIÓN DEL CANON: Las partes acuerdan libremente que el valor locativo se actualizará de forma ${freq} tomando como referencia el índice ${indice}.

QUINTA - DEPÓSITO EN GARANTÍA: En garantía del cumplimiento de sus obligaciones, EL LOCATARIO entrega la suma de ${deposito}, la cual será reintegrada al finalizar el contrato previa verificación del estado del inmueble y cancelación de servicios.

SEXTA - DESTINO: El inmueble será destinado exclusivamente a ${destino}, quedando prohibida su sublocación o cesión total o parcial sin autorización escrita de EL LOCADOR.

SÉPTIMA - SERVICIOS Y EXPENSAS: Serán a cargo de EL LOCATARIO el pago de los servicios de energía eléctrica, gas, agua, internet y expensas ordinarias que correspondan al inmueble durante la vigencia del contrato.

OCTAVA - JURISDICCIÓN: Para cualquier divergencia derivada del presente contrato, las partes se someten a la jurisdicción de los Tribunales Ordinarios de ${ciudad}.

En prueba de conformidad, se firman dos (2) ejemplares de un mismo tenor y a un solo efecto.


_________________________                    _________________________
       EL LOCADOR                                  EL LOCATARIO
${locadorNom}                                ${locatarioNom}`;

  const ta = document.getElementById('contrato-lp-texto');
  if (ta) ta.value = texto;
}

function copiarContratoLP() {
  const ta = document.getElementById('contrato-lp-texto');
  if (!ta) return;
  navigator.clipboard?.writeText(ta.value).then(() => {
    if (typeof mostrarAlerta === 'function') mostrarAlerta('Contrato copiado al portapapeles.', 'Copiado');
  }).catch(() => {
    ta.select();
    document.execCommand('copy');
  });
}

function descargarContratoLP() {
  const ta = document.getElementById('contrato-lp-texto');
  const p = properties.find(x => x.id === contratoPropIdActual);
  if (!ta) return;
  const blob = new Blob([ta.value], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Contrato_${(p?.nombre || 'Alquiler').replace(/[^a-zA-Z0-9_-]/g, '_')}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

function imprimirContratoLP() {
  const ta = document.getElementById('contrato-lp-texto');
  if (!ta) return;
  const w = window.open('', '_blank', 'width=800,height=900');
  if (!w) return;
  const escaped = ta.value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  w.document.write(`<!DOCTYPE html><html><head><title>Contrato de Alquiler</title><style>body{font-family:Georgia,serif;padding:36px;line-height:1.55;font-size:13px;color:#111;white-space:pre-wrap;}</style></head><body>${escaped}<script>window.onload=function(){window.print();}<\/script></body></html>`);
  w.document.close();
}

function eliminarPropiedad(id) { mostrarConfirmacion('¿Eliminar esta propiedad? Se eliminarán también todas sus reservas y gastos vinculados.', () => {
  properties = properties.filter(p => p.id !== id);
  bookings = bookings.filter(b => b.propertyId !== id);
  expenses = expenses.filter(e => e.propertyId !== id);
  guardarDatos();
  poblarSelectsPropiedades();
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('propiedades', renderPropiedades);
}, 'Eliminar Alojamiento'); }

function duplicarPropiedad(id) {
  const p = properties.find(x => x.id === id);
  if (!p) return;
  const copia = { ...p, id: 'prop_' + Date.now(), nombre: p.nombre + ' (Copia)' };
  properties.push(copia);
  guardarDatos();
  poblarSelectsPropiedades();
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('propiedades', renderPropiedades);
}

function toggleEstadoPropiedad(id) {
  const p = properties.find(x => x.id === id);
  if (!p) return;
  p.activa = (p.activa === false);
  guardarDatos();
  poblarSelectsPropiedades();
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('propiedades', renderPropiedades);
  abrirModalPropDetalle(id);
}

function guardarTarifaPropiedad() {
  const p = properties.find(x => x.id === propDetalleActualId);
  if (!p) return;
  const val = Math.max(0, parseFloat(document.getElementById('prop-det-tarifa')?.value) || 0);
  p.tarifaBase = val;
  guardarDatos();
  if (typeof mostrarAlerta === 'function') mostrarAlerta('Tarifa sugerida guardada: ' + fmtMonto(val) + ' / noche', 'Tarifa Actualizada');
}

window.RentaRent.propiedades = {
  renderGiftcards,
  abrirModalPropDetalle,
  renderReservasPropiedad,
  renderPropiedades,
  abrirModalPropiedad,
  guardarPropiedad,
  editarPropiedad,
  eliminarPropiedad,
  duplicarPropiedad,
  toggleEstadoPropiedad,
  toggleCamposLargoPlazo,
  recalcularIngresoPotencialLargoPlazo,
  registrarPagoMensualLP,
  eliminarPagoMensualLP,
  abrirModalContratoLP,
  generarTextoContratoLP,
  copiarContratoLP,
  descargarContratoLP,
  imprimirContratoLP
};
;
/* js/reservas.js */
﻿    function renderReservas() {
      const listEl = document.getElementById('reservas-list');
      const propFiltro = document.getElementById('filtro-reserva-prop').value;

      const hoyStr = new Date().toISOString().substring(0, 10);
      let list = bookings.filter(b => b.fechaSalida >= hoyStr);
      if (propFiltro) list = list.filter(b => b.propertyId === propFiltro);

      if (list.length === 0) {
        listEl.innerHTML = '<div class="empty-state">No hay reservas creadas para los filtros seleccionados.</div>';
        return;
      }

      const propMap = new Map(properties.map(p => [p.id, p]));
      const bookMap = new Map();
      const expByBooking = new Map();
      expenses.forEach(e => {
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

    // ==========================================
    // RENDER GASTOS
    // ==========================================

    function actualizarTarifaSugeridaReserva() {
  const propId = document.getElementById('res-propiedad')?.value;
  const p = properties.find(x => x.id === propId);
  const inpPrecio = document.getElementById('res-precio-noche');
  if (inpPrecio) inpPrecio.value = (p && p.tarifaBase) ? p.tarifaBase : '';
  recalcularCostoReservaPorNoches(true);
}

function recalcularCostoReservaPorNoches(actualizarTotal = true) {
  const ent = document.getElementById('res-entrada')?.value;
  const sal = document.getElementById('res-salida')?.value;
  const noches = (ent && sal && sal > ent) ? calcularNoches(ent, sal) : 0;
  const inpNoches = document.getElementById('res-noches');
  if (inpNoches) inpNoches.value = noches;

  if (actualizarTotal) {
    const precio = Math.max(0, parseFloat(document.getElementById('res-precio-noche')?.value) || 0);
    const inpTotal = document.getElementById('res-costo-total');
    if (inpTotal && noches > 0 && precio > 0) {
      inpTotal.value = noches * precio;
    } else if (inpTotal && noches === 0) {
      inpTotal.value = '';
    }
    if (typeof actualizarRestaPagar === 'function') actualizarRestaPagar();
  }
}
function abrirModalReserva() {
      if (properties.length === 0) {
        alert('Debés crear al menos un alojamiento antes de registrar una reserva.');
        switchTab('propiedades');
        return;
      }
      document.getElementById('res-id').value = '';
      document.getElementById('res-huesped').value = '';
      document.getElementById('res-canal').value = '';
      document.getElementById('res-entrada').value = '';
      document.getElementById('res-salida').value = ''; const inpCH = document.getElementById('res-cant-huespedes'); if (inpCH) inpCH.value = 1;
      document.getElementById('res-importe').value = '';
      document.getElementById('reserva-modal-title').textContent = 'Nueva Reserva';
      resCalFecha = new Date(); resCalFecha.setDate(1); resSelectStep = 0; document.getElementById('res-entrada-lbl').textContent = formatFechaAR(document.getElementById('res-entrada').value); document.getElementById('res-salida-lbl').textContent = formatFechaAR(document.getElementById('res-salida').value); renderResCalendario(); document.getElementById('res-costo-total').value = ''; setTipoPagoReserva('total'); actualizarTarifaSugeridaReserva(); document.getElementById('modal-reserva').classList.add('open');
    }

    let tipoPagoReserva = 'total';

    function setTipoPagoReserva(tipo) {
      tipoPagoReserva = tipo;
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

    function actualizarRestaPagar() {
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

function guardarReserva(e) {
      e.preventDefault();
      const id = document.getElementById('res-id').value || 'res_' + Date.now();
      const propertyId = document.getElementById('res-propiedad').value;
      const huesped = document.getElementById('res-huesped').value.trim();
      const cantHuespedes = Math.max(1, parseInt(document.getElementById('res-cant-huespedes')?.value, 10) || 1);
      const fechaEntrada = document.getElementById('res-entrada').value;
      const fechaSalida = document.getElementById('res-salida').value;
      const canal = document.getElementById('res-canal').value;
      if (!canal) { alert('Por favor elige un canal.'); return; }
      const costoTotal = Math.max(0, parseFloat(document.getElementById('res-costo-total').value) || 0);
      let importeCobrado = (tipoPagoReserva === 'total')
        ? costoTotal
        : Math.max(0, parseFloat(document.getElementById('res-importe').value) || 0);
      if (costoTotal > 0 && importeCobrado > costoTotal) importeCobrado = costoTotal;

      if (fechaSalida <= fechaEntrada) {
        mostrarAlerta('La fecha de salida debe ser posterior a la fecha de entrada.');
        return;
      }

      const idx = bookings.findIndex(b => b.id === id);
      const data = { id, propertyId, huesped, cantHuespedes, fechaEntrada, fechaSalida, canal, costoTotal, importeCobrado };

      if (idx !== -1) bookings[idx] = data;
      else bookings.push(data);

      guardarDatos();
      cerrarModal('modal-reserva');
      poblarSelectsPropiedades();
      renderIfActive('dashboard', renderDashboard);
      renderIfActive('reservas', renderReservas);
      if (typeof renderFinanzasModulo === 'function') renderIfActive('finanzas', renderFinanzasModulo);
    }

    const TICKETS_KEY = 'rentarent_tickets_v1';


    function abrirArchivoTickets() {
      const inp = document.getElementById('buscar-ticket-input');
      if (inp) inp.value = '';
      renderArchivoTickets();
      document.getElementById('modal-archivo-tickets').classList.add('open');
    }

    function renderArchivoTickets() {
      const listEl = document.getElementById('archivo-tickets-list');
      if (!listEl) return;
      const q = (document.getElementById('buscar-ticket-input')?.value || '').trim().toLowerCase();
      const lista = obtenerArchivoTickets().filter(t => {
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

    
function verTicketArchivo(id) {
  const t = obtenerArchivoTickets().find(x => x.id === id);
  if (!t) return;
  document.getElementById('ticket-texto').value = t.texto;
  const btn = document.getElementById('btn-copiar-ticket');
  if (btn) btn.textContent = 'Copiar Ticket';
  document.getElementById('modal-ticket').classList.add('open');
}
function copiarTicketArchivo(id, btnEl) {
      const t = obtenerArchivoTickets().find(x => x.id === id);
      if (!t) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t.texto).then(() => {
          if (btnEl) btnEl.textContent = 'Copiado';
        });
      }
    }

    function eliminarTicketArchivo(id) {
      const lista = obtenerArchivoTickets().filter(x => x.id !== id);
      localStorage.setItem(TICKETS_KEY, JSON.stringify(lista));
      renderArchivoTickets();
    }


    function obtenerSiguienteNroTicket() {
      let seq = parseInt(localStorage.getItem('rentarent_ticket_seq_v1') || '0', 10) + 1;
      localStorage.setItem('rentarent_ticket_seq_v1', String(seq));
      return String(seq).padStart(6, '0');
    }

    function obtenerFechaHoraTicket() {
      const d = new Date();
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yyyy = d.getFullYear();
      const hh = String(d.getHours()).padStart(2, '0');
      const min = String(d.getMinutes()).padStart(2, '0');
      return `${dd}-${mm}-${yyyy} ${hh}:${min}`;
    }

    function generarTicketDesdeForm() {
      const id = document.getElementById('res-id').value || 'res_' + Date.now();
      const propId = document.getElementById('res-propiedad').value;
      const p = properties.find(x => x.id === propId);
      const huesped = document.getElementById('res-huesped').value.trim();
      const cantHuespedes = Math.max(1, parseInt(document.getElementById('res-cant-huespedes')?.value, 10) || 1);
      const fechaEntrada = document.getElementById('res-entrada').value;
      const fechaSalida = document.getElementById('res-salida').value;
      const canal = document.getElementById('res-canal').value;
      const total = parseFloat(document.getElementById('res-costo-total').value) || 0;
      const sena = parseFloat(document.getElementById('res-importe').value) || 0;
      const resta = Math.max(0, total - sena);
      const noches = (fechaEntrada && fechaSalida) ? calcularNoches(fechaEntrada, fechaSalida) : 0;

      if (fechaEntrada && fechaSalida && fechaSalida > fechaEntrada) {
        const idx = bookings.findIndex(b => b.id === id);
        const data = { id, propertyId: propId, huesped, fechaEntrada, fechaSalida, canal, costoTotal: total, importeCobrado: sena };
        if (idx !== -1) bookings[idx] = data;
        else bookings.push(data);
        guardarDatos();
        poblarSelectsPropiedades();
        renderIfActive('dashboard', renderDashboard);
      renderIfActive('reservas', renderReservas);
      if (typeof renderFinanzasModulo === 'function') renderIfActive('finanzas', renderFinanzasModulo);
      }
      cerrarModal('modal-reserva');

      const compNum = obtenerSiguienteNroTicket();
      const fechaHora = obtenerFechaHoraTicket();
      const senaFinal = (tipoPagoReserva === 'total') ? total : sena;
      const restaFinal = Math.max(0, total - senaFinal);
      const texto = [
        `*RentaRent*`,
        ``,
        `COMPROBANTE DE RESERVA N° ${compNum}`,
        `${fechaHora}`,
        `----------------------------------------`,
        `Alojamiento: ${p ? p.nombre : 'Propiedad'}`,
        p && p.direccion ? `Dirección: ${p.direccion}` : null,
        `Huésped: ${huesped || 'Sin especificar'} (${document.getElementById('res-cant-huespedes')?.value || 1} pers.)`,
        ` (${noches} ${noches === 1 ? 'noche' : 'noches'})`,
        `Check-in:  ${formatFechaAR(fechaEntrada)}`,
        `Check-out: ${formatFechaAR(fechaSalida)}`,
        `Canal: ${canal}`,
        'Estado: Confirmado',
        `----------------------------------------`,
        `Costo Total: ${fmtMonto(total)}`,
        restaFinal === 0 ? `PAGADO` : `Seña: ${fmtMonto(senaFinal)}`,
        restaFinal > 0 ? `Resta Pagar: ${fmtMonto(restaFinal)}` : null
      ].filter(Boolean).join('\n');

      document.getElementById('ticket-texto').value = texto; guardarTicketEnArchivo(compNum, p ? p.nombre : 'Propiedad', typeof huesped !== 'undefined' ? huesped : (b ? b.huesped : ''), typeof fechaEntrada !== 'undefined' ? fechaEntrada : (b ? b.fechaEntrada : ''), texto);
      const btn = document.getElementById('btn-copiar-ticket');
      if (btn) btn.textContent = 'Copiar Ticket';
      document.getElementById('modal-ticket').classList.add('open');
    }

    function generarTicketReserva(id) {
      const b = bookings.find(x => x.id === id);
      if (!b) return;
      const p = properties.find(x => x.id === b.propertyId);
      const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);
      const total = b.costoTotal || b.importeCobrado || 0;
      const sena = b.importeCobrado || 0;
      const resta = Math.max(0, total - sena);

      const compNum = obtenerSiguienteNroTicket();
      const fechaHora = obtenerFechaHoraTicket();
      const texto = [
        `*RentaRent*`,
        ``,
        `COMPROBANTE DE RESERVA N° ${compNum}`,
        `${fechaHora}`,
        `----------------------------------------`,
        `Alojamiento: ${p ? p.nombre : 'Propiedad'}`,
        p && p.direccion ? `Dirección: ${p.direccion}` : null,
        `Huésped: ${b.huesped || 'Sin especificar'} (${b.cantHuespedes || 1} pers.)`,
        ` (${noches} ${noches === 1 ? 'noche' : 'noches'})`,
        `Check-in:  ${formatFechaAR(b.fechaEntrada)}`,
        `Check-out: ${formatFechaAR(b.fechaSalida)}`,
        `Canal: ${b.canal}`,
        'Estado: Confirmado',
        `----------------------------------------`,
        `Costo Total: ${fmtMonto(total)}`,
        resta === 0 ? `PAGADO` : `Seña: ${fmtMonto(sena)}`,
        resta > 0 ? `Resta Pagar: ${fmtMonto(resta)}` : null
      ].filter(Boolean).join('\n');

      document.getElementById('ticket-texto').value = texto; guardarTicketEnArchivo(compNum, p ? p.nombre : 'Propiedad', typeof huesped !== 'undefined' ? huesped : (b ? b.huesped : ''), typeof fechaEntrada !== 'undefined' ? fechaEntrada : (b ? b.fechaEntrada : ''), texto);
      const btn = document.getElementById('btn-copiar-ticket');
      if (btn) btn.textContent = 'Copiar Ticket';
      document.getElementById('modal-ticket').classList.add('open');
    }

    function copiarTicket() {
      const ta = document.getElementById('ticket-texto');
      const btn = document.getElementById('btn-copiar-ticket');
      if (!ta) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ta.value).then(() => {
          if (btn) btn.textContent = 'Ticket Copiado';
        });
      } else {
        ta.select();
        document.execCommand('copy');
        if (btn) btn.textContent = 'Ticket Copiado';
      }
    }

    function editarReserva(id) {
      const b = bookings.find(x => x.id === id);
      if (!b) return;
      document.getElementById('res-id').value = b.id;
      document.getElementById('res-propiedad').value = b.propertyId;
      document.getElementById('res-huesped').value = b.huesped || ''; const inpCH = document.getElementById('res-cant-huespedes'); if (inpCH) inpCH.value = b.cantHuespedes || 1;
      document.getElementById('res-entrada').value = b.fechaEntrada;
      document.getElementById('res-salida').value = b.fechaSalida; document.getElementById('res-entrada-lbl').textContent = formatFechaAR(b.fechaEntrada); document.getElementById('res-salida-lbl').textContent = formatFechaAR(b.fechaSalida); if (b.fechaEntrada) { const [y,m] = b.fechaEntrada.split('-'); resCalFecha = new Date(parseInt(y), parseInt(m)-1, 1); } renderResCalendario();
      document.getElementById('res-canal').value = b.canal;
      document.getElementById('res-costo-total').value = b.costoTotal || ''; document.getElementById('res-importe').value = b.importeCobrado || ''; const nEd = (b.fechaEntrada && b.fechaSalida) ? calcularNoches(b.fechaEntrada, b.fechaSalida) : 0; const inpN = document.getElementById('res-noches'); if (inpN) inpN.value = nEd; const pEd = properties.find(x => x.id === b.propertyId); const inpPr = document.getElementById('res-precio-noche'); if (inpPr) inpPr.value = (pEd && pEd.tarifaBase) ? pEd.tarifaBase : (nEd > 0 && b.costoTotal ? Math.round(b.costoTotal / nEd) : ''); const esParcial = (b.costoTotal > 0 && (b.importeCobrado || 0) < b.costoTotal); setTipoPagoReserva(esParcial ? 'parcial' : 'total');
      document.getElementById('reserva-modal-title').textContent = 'Editar Reserva';
      resSelectStep = 0;
      document.getElementById('modal-reserva').classList.add('open');
    }

    function eliminarReserva(id) { mostrarConfirmacion('¿Eliminar esta reserva? Se conservarán los gastos pero se desvincularán.', () => {
      bookings = bookings.filter(b => b.id !== id);
      expenses.forEach(e => { if (e.bookingId === id) e.bookingId = ''; }, 'Eliminar Reserva'); });
      guardarDatos();
      poblarSelectsPropiedades();
      renderIfActive('dashboard', renderDashboard);
      renderIfActive('reservas', renderReservas);
      if (typeof renderFinanzasModulo === 'function') renderIfActive('finanzas', renderFinanzasModulo);
    }

    // ==========================================
    // ACCIONES CRUD (GASTOS)
    // ==========================================

function abrirHistorialReservas(propIdFiltro = null) {
  const listEl = document.getElementById('historial-reservas-list');
  if (!listEl) return;
  const hoyStr = new Date().toISOString().substring(0, 10);
  const pasadas = bookings
    .filter(b => b.fechaSalida < hoyStr && (!propIdFiltro || b.propertyId === propIdFiltro))
    .sort((a, b) => b.fechaSalida.localeCompare(a.fechaSalida));
  const totalHist = pasadas.reduce((s, b) => s + (b.importeCobrado || 0), 0);

  if (pasadas.length === 0) {
    listEl.innerHTML = '<div class="empty-state" style="padding:1.5rem;">No hay reservas pasadas en el historial.</div>';
  } else {
    listEl.innerHTML = '<div style="font-size:0.85rem;font-weight:700;color:var(--accent-primary);margin-bottom:0.65rem;">Total histórico (' + pasadas.length + ' reservas): ' + fmtMonto(totalHist) + '</div>' + pasadas.map(b => {
      const p = properties.find(x => x.id === b.propertyId);
      const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);
      return '<div class="list-card" style="padding:0.8rem;"><div style="display:flex;justify-content:space-between;align-items:center;"><div><div style="font-weight:800;font-size:0.9rem;color:var(--text-main);">' + (p ? p.nombre : 'Propiedad') + '</div><div style="font-size:0.78rem;color:var(--text-muted);">' + (b.huesped || 'Reserva sin nombre') + ' • ' + b.canal + '</div><div style="font-size:0.74rem;color:var(--text-muted);">' + formatFechaAR(b.fechaEntrada) + ' a ' + formatFechaAR(b.fechaSalida) + ' (' + noches + 'n)</div></div><div style="display:flex;align-items:center;gap:0.45rem;"><div style="font-weight:800;color:var(--accent-primary);font-size:0.95rem;">' + fmtMonto(b.importeCobrado || 0) + '</div><button type="button" class="btn btn-danger btn-sm" style="padding:0.2rem 0.45rem;font-size:0.72rem;" onclick="cerrarModal(\'modal-historial-reservas\');eliminarReserva(\'' + b.id + '\')">X</button></div></div></div>';
    }).join('');
  }
  document.getElementById('modal-historial-reservas').classList.add('open');
}

let lastTicketCanvas = null;

function descargarTicketImagen() {
  const texto = document.getElementById('ticket-texto')?.value || '';
  if (!texto) return;
  const lines = texto.split('\n');
  const w = 420;
  const lineH = 24;
  const zigH = 12;
  const h = Math.max(500, 155 + lines.length * lineH + 58 + zigH);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  lastTicketCanvas = canvas;

  // Fondo transparente debajo del zigzag
  ctx.clearRect(0, 0, w, h);

  // Cuerpo blanco con borde inferior zigzag
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, h - zigH);
  const step = 14;
  for (let x = w; x > 0; x -= step) {
    ctx.lineTo(x - step / 2, h);
    ctx.lineTo(x - step, h - zigH);
  }
  ctx.closePath();
  ctx.fill();

  // Borde gris izquierdo sutil
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 0, 8, h - zigH);

  // Marca de agua diagonal RentaRent
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.028)';
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  for (let y = 140; y < h - 30; y += 140) {
    ctx.save();
    ctx.translate(w / 2, y);
    ctx.rotate(-0.35);
    ctx.fillText('RentaRent', 0, 0);
    ctx.restore();
  }
  ctx.restore();

  // Logo de la casita de la intro
  const cx = w / 2;
  ctx.save();
  ctx.translate(cx - 24, 14);
  ctx.scale(0.42, 0.42);
  // Techo relleno
  ctx.fillStyle = 'rgba(179,207,229,0.5)';
  ctx.beginPath(); ctx.moveTo(16, 56); ctx.lineTo(60, 18); ctx.lineTo(104, 56); ctx.closePath(); ctx.fill();
  // Paredes rellenas
  ctx.fillStyle = 'rgba(74,127,167,0.5)';
  ctx.fillRect(26, 56, 34, 44);
  ctx.fillStyle = 'rgba(80,168,142,0.5)';
  ctx.fillRect(60, 56, 34, 44);
  // Contorno techo y paredes
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 6;
  ctx.strokeStyle = '#1A3D63';
  ctx.beginPath(); ctx.moveTo(14, 56); ctx.lineTo(60, 18); ctx.lineTo(106, 56); ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#4A7FA7';
  ctx.beginPath(); ctx.moveTo(26, 56); ctx.lineTo(26, 100); ctx.lineTo(94, 100); ctx.lineTo(94, 56); ctx.stroke();
  // Puerta y ventana
  ctx.fillStyle = '#0A1931'; ctx.fillRect(50, 74, 20, 26);
  ctx.fillStyle = '#FFC64F'; ctx.fillRect(53, 37, 14, 14);
  ctx.restore();

  // Encabezado
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RentaRent', w / 2, 78);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText('GESTIÓN DE ALQUILERES TEMPORARIOS', w / 2, 96);

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(24, 110);
  ctx.lineTo(w - 20, 110);
  ctx.stroke();

  // Contenido del ticket
  let yPos = 136;
  lines.forEach((ln) => {
    const clean = ln.replace(/\*/g, '').trim();
    if (!clean) { yPos += 10; return; }
    if (clean.startsWith('----')) {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(24, yPos - 6);
      ctx.lineTo(w - 20, yPos - 6);
      ctx.stroke();
      yPos += 14;
      return;
    }
    if (clean === 'RentaRent') return;

    const isBold = clean.startsWith('COMPROBANTE') || clean.startsWith('Alojamiento:') || clean.startsWith('Dirección:') || clean.startsWith('Estado:') || clean.startsWith('Costo Total') || clean === 'PAGADO' || clean.startsWith('Resta Pagar');
    ctx.font = (isBold ? 'bold ' : '') + '15px monospace';
    ctx.fillStyle = (clean === 'PAGADO' || clean.startsWith('Estado:')) ? '#047857' : '#0f172a';

    const colonIdx = clean.indexOf(':');
    if (colonIdx > 0 && !clean.match(/^\d{2}-\d{2}-\d{4}/)) {
      const k = clean.substring(0, colonIdx + 1);
      const v = clean.substring(colonIdx + 1).trim();
      ctx.textAlign = 'left';
      ctx.fillText(k, 26, yPos);
      ctx.textAlign = 'right';
      ctx.fillText(v, w - 24, yPos);
    } else {
      ctx.textAlign = 'center';
      ctx.fillText(clean, w / 2, yPos);
    }
    yPos += lineH;
  });

  // Pie de ticket
  ctx.fillStyle = '#64748b';
  ctx.font = '13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('********************************', w / 2, h - zigH - 34);
  ctx.fillText('Gracias por su reserva!', w / 2, h - zigH - 14);

  const imgEl = document.getElementById('ticket-img-preview');
  if (imgEl) imgEl.src = canvas.toDataURL('image/png');
  const btnCp = document.getElementById('btn-copiar-img-ticket');
  if (btnCp) btnCp.textContent = 'Copiar Imagen';
  document.getElementById('modal-ticket-imagen').classList.add('open');
}

function copiarTicketImagen(btnEl) {
  if (!lastTicketCanvas) return;
  lastTicketCanvas.toBlob((blob) => {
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

function bajarTicketImagen() {
  if (!lastTicketCanvas) return;
  const link = document.createElement('a');
  link.download = 'Ticket_RentaRent_' + Date.now().toString().slice(-6) + '.png';
  link.href = lastTicketCanvas.toDataURL('image/png');
  link.click();
}
window.RentaRent.reservas = { renderReservas, abrirModalReserva, guardarReserva, editarReserva, eliminarReserva, setTipoPagoReserva, actualizarRestaPagar, generarTicketDesdeForm, generarTicketReserva, copiarTicket, abrirArchivoTickets, renderArchivoTickets };













const debouncedRenderArchivoTickets = debounce(() => { if (typeof renderArchivoTickets === 'function') renderArchivoTickets(); }, 150);

;
/* js/gastos.js */
﻿    function renderGastos() {
      const listEl = document.getElementById('gastos-list');
      const propFiltro = document.getElementById('filtro-gasto-prop').value;
      const catFiltro = document.getElementById('filtro-gasto-cat').value;

      let list = expenses.slice();
      if (propFiltro) list = list.filter(e => e.propertyId === propFiltro);
      if (catFiltro) list = list.filter(e => e.categoria === catFiltro);

      if (list.length === 0) {
        listEl.innerHTML = '<div class="empty-state">No hay gastos registrados con estos filtros.</div>';
        return;
      }

      const propMap = new Map(properties.map(p => [p.id, p]));
      const bookMap = new Map(bookings.map(b => [b.id, b]));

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

    // ==========================================
    // RENDER PROPIEDADES
    // ==========================================
    function abrirModalGasto() {
      if (properties.length === 0) {
        alert('Debés crear al menos un alojamiento antes de registrar gastos.');
        switchTab('propiedades');
        return;
      }
      document.getElementById('gas-id').value = '';
      document.getElementById('gas-importe').value = '';
      document.getElementById('gas-fecha').value = new Date().toISOString().substring(0, 10);
      document.getElementById('gas-desc').value = '';
      document.getElementById('gasto-modal-title').textContent = 'Registrar Gasto';
      actualizarSelectReservaGasto();
      document.getElementById('modal-gasto').classList.add('open');
    }

    function asociarGastoReserva(bookingId, propertyId) {
      abrirModalGasto();
      document.getElementById('gas-propiedad').value = propertyId;
      actualizarSelectReservaGasto();
      document.getElementById('gas-reserva').value = bookingId;
    }

    function guardarGasto(e) {
      e.preventDefault();
      const id = document.getElementById('gas-id').value || 'gas_' + Date.now();
      const propertyId = document.getElementById('gas-propiedad').value;
      const bookingId = document.getElementById('gas-reserva').value;
      const categoria = document.getElementById('gas-categoria').value;
      const importe = parseFloat(document.getElementById('gas-importe').value) || 0;
      const fecha = document.getElementById('gas-fecha').value;
      const descripcion = document.getElementById('gas-desc').value.trim();

      const data = { id, propertyId, bookingId, categoria, importe, fecha, descripcion };
      const idx = expenses.findIndex(x => x.id === id);

      if (idx !== -1) expenses[idx] = data;
      else expenses.push(data);

      guardarDatos();
      cerrarModal('modal-gasto');
      renderIfActive('dashboard', renderDashboard);
      renderIfActive('gastos', renderGastos);
      renderIfActive('reservas', renderReservas);
    }

    function eliminarGasto(id) { mostrarConfirmacion('¿Eliminar este gasto?', () => {
      expenses = expenses.filter(e => e.id !== id);
      guardarDatos();
      renderIfActive('dashboard', renderDashboard);
      renderIfActive('gastos', renderGastos);
      renderIfActive('reservas', renderReservas);
    }, 'Eliminar Gasto'); }

window.RentaRent.gastos = { renderGastos, abrirModalGasto, asociarGastoReserva, guardarGasto, eliminarGasto };


;
/* js/dashboard.js */
﻿    function cambiarPeriodo(periodo, el) {
      periodoFiltro = periodo;
      document.querySelectorAll('.period-btn').forEach(b => b.classList.remove('active'));
      el.classList.add('active');
      renderDashboard({ skipGiftcards: true });
    }

    // HELPER MONEDA & FECHAS

    function renderDashboard(opts) {
      if (!(opts && opts.skipGiftcards)) renderGiftcards();
      const hoy = new Date();
      const mesActual = hoy.toISOString().substring(0, 7);
      const anioActual = hoy.getFullYear();

      let resFiltradas = bookings.slice();
      let expFiltradas = expenses.slice();

      if (periodoFiltro === 'mes') {
        resFiltradas = resFiltradas.filter(b => b.fechaEntrada.startsWith(mesActual));
        expFiltradas = expFiltradas.filter(e => e.fecha.startsWith(mesActual));
      } else if (periodoFiltro === 'anio') {
        resFiltradas = resFiltradas.filter(b => b.fechaEntrada.startsWith(anioActual.toString()));
        expFiltradas = expFiltradas.filter(e => e.fecha.startsWith(anioActual.toString()));
      } else if (periodoFiltro === 'trimestre') {
        const mesNum = hoy.getMonth() + 1;
        const qMeses = mesNum <= 3 ? ['01','02','03'] : mesNum <= 6 ? ['04','05','06'] : mesNum <= 9 ? ['07','08','09'] : ['10','11','12'];
        resFiltradas = resFiltradas.filter(b => qMeses.some(m => b.fechaEntrada.startsWith(`${anioActual}-${m}`)));
        expFiltradas = expFiltradas.filter(e => qMeses.some(m => e.fecha.startsWith(`${anioActual}-${m}`)));
      }

      const totalIngresos = resFiltradas.reduce((s, b) => s + b.importeCobrado, 0);
      const totalGastos = expFiltradas.reduce((s, e) => s + e.importe, 0);
      const beneficioNeto = totalIngresos - totalGastos;

      // Días ocupados
      let diasOcupados = 0;
      resFiltradas.forEach(b => {
        diasOcupados += calcularNoches(b.fechaEntrada, b.fechaSalida);
      });

      const diasPeriodo = periodoFiltro === 'mes' ? 30 : periodoFiltro === 'trimestre' ? 90 : 365;
      const capacidadTotalDias = Math.max(1, properties.length) * diasPeriodo;
      const ocupacionPct = Math.min(100, Math.round((diasOcupados / capacidadTotalDias) * 100));
      const adr = diasOcupados > 0 ? Math.round(totalIngresos / diasOcupados) : 0;

      document.getElementById('dash-neto').textContent = fmtMonto(beneficioNeto);
      document.getElementById('dash-ingresos').textContent = fmtMonto(totalIngresos);
      document.getElementById('dash-gastos').textContent = fmtMonto(totalGastos);
      document.getElementById('dash-res-cant').textContent = `${resFiltradas.length} reservas`;
      document.getElementById('dash-ocupacion').textContent = `${ocupacionPct}%`;
      document.getElementById('dash-dias-sub').textContent = `${diasOcupados} noches reservadas`;
      document.getElementById('dash-adr').textContent = fmtMonto(adr);

      // Render proximas reservas (sin reservas pasadas)
      const listEl = document.getElementById('dash-reservas-list');
      const hoyStr = new Date().toISOString().substring(0, 10);
      const ultimas = bookings
        .filter(b => b.fechaSalida >= hoyStr)
        .sort((a, b) => a.fechaEntrada.localeCompare(b.fechaEntrada))
        .slice(0, 6);
      if (ultimas.length === 0) {
        listEl.innerHTML = '<div class="empty-state">No hay próximas reservas. Tocá + para agregar una.</div>';
      } else {
        listEl.innerHTML = ultimas.map(b => {
          const prop = properties.find(p => p.id === b.propertyId);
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

      // Lazy-init: renderGraficoDashboard solo al abrir pestaña Gráficos
    }

    // GRAFICO SIMPLE DASHBOARD

window.RentaRent.dashboard = { renderDashboard, cambiarPeriodo };

;
/* js/reportes.js */
﻿let _chartJsPromise = null;
function cargarChartJS() {
  if (typeof Chart !== 'undefined') return Promise.resolve();
  if (_chartJsPromise) return _chartJsPromise;
  _chartJsPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js';
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
  return _chartJsPromise;
}

    function renderGraficoDashboard() {
      if (typeof Chart === "undefined") { cargarChartJS().then(() => renderGraficoDashboard()).catch(() => {}); return; }
      const ctx = document.getElementById('chartDashboard');
      if (!ctx) return;

      const mesesLabels = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
      const currentYear = new Date().getFullYear();

      const ingPorMes = new Array(12).fill(0);
      const gasPorMes = new Array(12).fill(0);
      const netoPorMes = new Array(12).fill(0);

      bookings.forEach(b => {
        if (b.fechaEntrada.startsWith(currentYear.toString())) {
          const m = parseInt(b.fechaEntrada.substring(5, 7), 10) - 1;
          if (m >= 0 && m < 12) ingPorMes[m] += b.importeCobrado;
        }
      });

      expenses.forEach(e => {
        if (e.fecha.startsWith(currentYear.toString())) {
          const m = parseInt(e.fecha.substring(5, 7), 10) - 1;
          if (m >= 0 && m < 12) gasPorMes[m] += e.importe;
        }
      });

      for (let i = 0; i < 12; i++) {
        netoPorMes[i] = ingPorMes[i] - gasPorMes[i];
      }

      if (chartDashInstance) chartDashInstance.destroy();

      if (typeof Chart !== 'undefined') {
        chartDashInstance = new Chart(ctx, {
          type: 'bar',
          data: {
            labels: mesesLabels,
            datasets: [
              { label: 'Ganancia Neta', data: netoPorMes, backgroundColor: '#10b981', borderRadius: 6 },
              { label: 'Gastos', data: gasPorMes, backgroundColor: '#ef4444', borderRadius: 6 }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            plugins: {
              legend: { labels: { color: '#94a3b8', font: { size: 11 } } }
            },
            scales: {
              x: { ticks: { color: '#94a3b8' }, grid: { display: false } },
              y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.05)' } }
            }
          }
        });
      }
    }

    // ==========================================
    // RENDER RESERVAS
    // ==========================================

    function renderReporte() {
      const anio = document.getElementById('rep-anio').value || new Date().getFullYear().toString();
      const propId = document.getElementById('rep-prop').value;

      let bList = bookings.filter(b => b.fechaEntrada.startsWith(anio));
      let eList = expenses.filter(e => e.fecha.startsWith(anio));

      if (propId) {
        bList = bList.filter(b => b.propertyId === propId);
        eList = eList.filter(e => e.propertyId === propId);
      }

      const ing = bList.reduce((s, b) => s + b.importeCobrado, 0);
      const gas = eList.reduce((s, e) => s + e.importe, 0);
      const neto = ing - gas;

      document.getElementById('rep-total-ingres').textContent = fmtMonto(ing);
      document.getElementById('rep-total-gastos').textContent = fmtMonto(gas);
      document.getElementById('rep-total-neto').textContent = fmtMonto(neto);

      // Desglose por categorias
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
            <div style="background:rgba(15,23,42,0.4); padding:0.6rem 0.8rem; border-radius:8px; margin-bottom:0.4rem;">
              <div style="display:flex; justify-content:space-between; font-size:0.85rem; font-weight:700;">
                <span>${c}</span>
                <span>${fmtMonto(m)} (${pct}%)</span>
              </div>
              <div style="height:6px; background:rgba(255,255,255,0.1); border-radius:3px; margin-top:0.4rem; overflow:hidden;">
                <div style="width:${pct}%; height:100%; background:var(--accent-primary);"></div>
              </div>
            </div>
          `;
        }).join('');
      }
    }
function exportarCSV() {
  let csv = '\uFEFFTipo;ID;Propiedad;FechaEntrada/Fecha;FechaSalida/Cat;Canal/Detalle;Importe\r\n';
  bookings.forEach(b => {
    const p = properties.find(x => x.id === b.propertyId);
    csv += 'Reserva;' + b.id + ';"' + (p ? p.nombre : '') + '";' + formatFechaAR(b.fechaEntrada) + ';' + formatFechaAR(b.fechaSalida) + ';' + b.canal + ';' + b.importeCobrado + '\r\n';
  });
  expenses.forEach(e => {
    const p = properties.find(x => x.id === e.propertyId);
    csv += 'Gasto;' + e.id + ';"' + (p ? p.nombre : '') + '";' + formatFechaAR(e.fecha) + ';"' + e.categoria + '";"' + (e.descripcion || '') + '";' + e.importe + '\r\n';
  });
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Reporte_RentaRent_' + new Date().toISOString().substring(0, 10) + '.csv';
  a.click();
}

function exportarPDF() { window.print(); }

window.RentaRent.reportes = { renderGraficoDashboard, renderReporte, exportarCSV, exportarPDF };

;
/* js/licencia.js */
﻿    (function initLicenciaCR() {
      const TRIAL_KEY = 'rentarent_trial_start_v1';
      const LICENSE_KEY = 'rentarent_license_cr_v1';
      const DEVICE_KEY = 'rentarent_device_id_v1';
      const TRIAL_DAYS = 15;

      if (localStorage.getItem(LICENSE_KEY)) return;

      let deviceId = localStorage.getItem(DEVICE_KEY);
      if (!deviceId) {
        deviceId = 'RR-' + Math.random().toString(36).substring(2, 6).toUpperCase() + '-' + Math.random().toString(36).substring(2, 6).toUpperCase();
        localStorage.setItem(DEVICE_KEY, deviceId);
      }

      let start = parseInt(localStorage.getItem(TRIAL_KEY), 10);
      if (!start || isNaN(start)) {
        start = Date.now();
        localStorage.setItem(TRIAL_KEY, String(start));
      }

      const elapsedDays = Math.floor((Date.now() - start) / 86400000);
      const remainingDays = Math.max(0, TRIAL_DAYS - elapsedDays);

      function mostrarModalLicencia(bloqueado) {
        if (document.getElementById('cr-license-overlay')) return;
        const overlay = document.createElement('div');
        overlay.id = 'cr-license-overlay';
        overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(10,25,49,0.96);backdrop-filter:blur(16px);display:flex;align-items:center;justify-content:center;padding:20px;';
        overlay.innerHTML = `
          <div style="background:#1A3D63;border:1px solid rgba(179,207,229,0.22);border-radius:20px;padding:28px 24px;max-width:380px;width:100%;text-align:center;box-shadow:0 25px 50px -12px rgba(0,0,0,0.6);">
            <h2 style="color:#F6FAFD;font-size:1.25rem;margin-bottom:8px;font-weight:800;">Activación RentaRent</h2>
            <p style="color:#B3CFE5;font-size:0.88rem;margin-bottom:14px;">
              ${bloqueado ? 'El período de prueba de 15 días ha finalizado. Ingresa tu clave CR para continuar.' : `Te quedan ${remainingDays} días de prueba. Ingresa tu clave CR para activar.`}
            </p>
            <div style="background:#0A1931;border:1px solid rgba(179,207,229,0.2);border-radius:12px;padding:10px 12px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <div style="text-align:left;">
                <div style="font-size:0.7rem;color:#B3CFE5;text-transform:uppercase;">Nº de Equipo</div>
                <div id="cr-device-id" style="font-family:monospace;font-size:0.95rem;font-weight:800;color:#F6FAFD;">${deviceId}</div>
              </div>
              <button type="button" id="cr-copy-device" style="padding:6px 10px;border-radius:8px;border:1px solid rgba(179,207,229,0.25);background:#1A3D63;color:#F6FAFD;font-size:0.78rem;font-weight:600;cursor:pointer;">Copiar</button>
            </div>
            <input id="cr-key-input" type="text" placeholder="Clave CR (ej. CR-XXXXXX)" style="width:100%;padding:12px 14px;border-radius:12px;border:1px solid rgba(179,207,229,0.25);background:#0A1931;color:#F6FAFD;font-size:1rem;margin-bottom:10px;outline:none;box-sizing:border-box;text-transform:uppercase;" />
            <div id="cr-key-error" style="color:#f87171;font-size:0.82rem;margin-bottom:10px;display:none;">Ingresa una clave CR válida (mínimo 6 caracteres, iniciando con CR).</div>
            <button id="cr-key-btn" style="width:100%;padding:12px;border-radius:12px;border:none;background:#10b981;color:#fff;font-size:0.95rem;font-weight:700;cursor:pointer;">Activar Licencia</button>
            ${bloqueado ? '' : '<button id="cr-key-later" style="width:100%;margin-top:8px;padding:10px;border-radius:12px;border:1px solid rgba(179,207,229,0.25);background:transparent;color:#B3CFE5;font-size:0.85rem;cursor:pointer;">Continuar en prueba</button>'}
          </div>
        `;
        document.body.appendChild(overlay);

        const inp = document.getElementById('cr-key-input');
        const btn = document.getElementById('cr-key-btn');
        const err = document.getElementById('cr-key-error');
        const later = document.getElementById('cr-key-later');
        const copyDevBtn = document.getElementById('cr-copy-device');
        if (copyDevBtn) {
          copyDevBtn.addEventListener('click', () => {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(deviceId).then(() => { copyDevBtn.textContent = 'Copiado'; });
            }
          });
        }

        function validar() {
          const val = (inp.value || '').trim().toUpperCase();
          if (val.startsWith('CR') && val.length >= 6) {
            localStorage.setItem(LICENSE_KEY, val);
            overlay.remove();
            const badge = document.getElementById('trial-badge-btn');
            if (badge) badge.remove();
          } else {
            err.style.display = 'block';
            inp.focus();
          }
        }

        btn.addEventListener('click', validar);
        inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') validar(); });
        if (later) later.addEventListener('click', () => overlay.remove());
        setTimeout(() => inp.focus(), 100);
      }

      if (remainingDays <= 0) {
        mostrarModalLicencia(true);
      } else {
        const themeBtn = document.getElementById('theme-toggle-btn');
        const header = themeBtn ? themeBtn.parentElement : document.querySelector('.app-header');
        if (header) {
          const badge = document.createElement('button');
          badge.id = 'trial-badge-btn';
          badge.className = 'btn btn-secondary btn-sm';
          badge.style.cssText = 'font-size:0.75rem; padding:0.35rem 0.65rem; margin-left:0.4rem; white-space:nowrap;';
          badge.textContent = `Prueba: ${remainingDays}d`;
          badge.title = 'Activar con clave CR';
          badge.onclick = () => mostrarModalLicencia(false);
          header.appendChild(badge);
        }
      }
    })();
    // ---- LAUNCHER PWA (INSTALAR EN TELEFONO) ----
    let deferredInstallPrompt = null;
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      const btn = document.getElementById('install-pwa-btn');
      const themeBtn = document.getElementById('theme-toggle-btn');
      if (btn) {
        btn.style.display = 'inline-flex';
        if (themeBtn) themeBtn.style.marginLeft = '0';
      }
    });

    function instalarPWA() {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        deferredInstallPrompt.userChoice.then(() => {
          deferredInstallPrompt = null;
          const btn = document.getElementById('install-pwa-btn');
          if (btn) btn.style.display = 'none';
        });
      } else {
        alert('Para instalar en tu teléfono:\n\n• En Android (Chrome): Toca el menú ⋮ → "Instalar aplicación".\n• En iPhone (Safari): Toca Compartir → "Agregar a pantalla de inicio".');
      }
    }
window.RentaRent.licencia = { instalarPWA: typeof instalarPWA === 'function' ? instalarPWA : function(){} };


