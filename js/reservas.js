    function renderReservas() {
      const listEl = document.getElementById('reservas-list');
      const propFiltro = document.getElementById('filtro-reserva-prop').value;

      const hoyStr = toLocalISO();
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
      if (!canal) { mostrarAlerta('Por favor elegí un canal.', 'Canal requerido'); return; }
      const costoTotal = Math.max(0, parseFloat(document.getElementById('res-costo-total').value) || 0);
      let importeCobrado = (tipoPagoReserva === 'total')
        ? costoTotal
        : Math.max(0, parseFloat(document.getElementById('res-importe').value) || 0);
      if (costoTotal > 0 && importeCobrado > costoTotal) importeCobrado = costoTotal;

      if (!fechaEntrada || !fechaSalida || fechaSalida <= fechaEntrada) {
        mostrarAlerta('La fecha de salida debe ser posterior a la fecha de entrada.', 'Fechas inválidas');
        return;
      }
      if (typeof conflictoLargoPlazo === 'function' && conflictoLargoPlazo(propertyId, fechaEntrada, fechaSalida)) {
        mostrarAlerta('No se puede crear una reserva temporaria porque el alojamiento tiene un contrato de largo plazo vigente en esas fechas.', 'Alojamiento alquilado');
        return;
      }
      if (bookings.some(b => b.propertyId === propertyId && b.id !== id && fechaEntrada < b.fechaSalida && fechaSalida > b.fechaEntrada)) {
        mostrarAlerta('Las fechas seleccionadas se superponen con otra reserva existente.', 'Fechas ocupadas');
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
        if (typeof conflictoLargoPlazo === 'function' && conflictoLargoPlazo(propId, fechaEntrada, fechaSalida)) {
          mostrarAlerta('No se puede guardar ni emitir ticket: el alojamiento tiene un contrato de largo plazo vigente en esas fechas.', 'Alojamiento alquilado');
          return;
        }
        if (bookings.some(b => b.propertyId === propId && b.id !== id && fechaEntrada < b.fechaSalida && fechaSalida > b.fechaEntrada)) {
          mostrarAlerta('Las fechas seleccionadas se superponen con otra reserva existente.', 'Fechas ocupadas');
          return;
        }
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
  const hoyStr = toLocalISO();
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
