const GIFTCARD_GRADIENTS = ['linear-gradient(135deg, #7fc0d6 0%, #4b94ad 100%)', 'linear-gradient(135deg, #50A88E 0%, #37826c 100%)', 'linear-gradient(135deg, #45B6C5 0%, #278a99 100%)', 'linear-gradient(135deg, #247D94 0%, #16596b 100%)', 'linear-gradient(135deg, #135069 0%, #0a3447 100%)', 'linear-gradient(135deg, #3293a8 0%, #1d6375 100%)'];
    function renderGiftcards() {
      const grid = document.getElementById('dash-giftcards-grid');
      if (!grid) return;
      grid.innerHTML = '';

      if (properties.length === 0) {
        grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:var(--text-muted);padding:1rem;">No hay alojamientos. Crea uno con "+ Nuevo Alojamiento".</div>';
        return;
      }

      const mesActual = toLocalISO().substring(0, 7);
      const hoyG = toLocalISO();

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
        .filter(b => b.propertyId === propDetalleActualId && b.fechaSalida >= toLocalISO())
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

      const hoyG = toLocalISO();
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
  if (modalidad === 'largo_plazo' && fechaInicioContrato && fechaFinContrato && fechaFinContrato <= fechaInicioContrato) {
    if (typeof mostrarAlerta === 'function') mostrarAlerta('La fecha de fin del contrato debe ser posterior a la fecha de inicio.', 'Fechas inválidas');
    return;
  }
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
    fechaPago: toLocalISO()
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
const ORDINAL_UNITS = ['', 'PRIMERA', 'SEGUNDA', 'TERCERA', 'CUARTA', 'QUINTA', 'SEXTA', 'SÉPTIMA', 'OCTAVA', 'NOVENA'];
const ORDINAL_TENS = ['', 'DÉCIMA', 'VIGÉSIMA', 'TRIGÉSIMA', 'CUADRAGÉSIMA'];

function ordinalEspanol(num1Based) {
  if (num1Based <= 0 || num1Based > 49) return `CLÁUSULA ${num1Based}°`;
  const ten = Math.floor(num1Based / 10);
  const unit = num1Based % 10;
  return (ORDINAL_TENS[ten] + (ten && unit ? ' ' : '') + ORDINAL_UNITS[unit]).trim();
}

function renderClausulasAdicionalesLP(lista = []) {
  const wrap = document.getElementById('con-clausulas-extra-list');
  if (!wrap) return;
  wrap.innerHTML = '';
  lista.forEach((c) => agregarClausulaAdicionalLP(c.titulo || '', c.texto || '', false));
}

function agregarClausulaAdicionalLP(titulo = '', texto = '', regen = true) {
  const wrap = document.getElementById('con-clausulas-extra-list');
  if (!wrap) return;
  const item = document.createElement('div');
  item.className = 'con-extra-item';
  item.style.cssText = 'border:1px solid var(--border-color); border-radius:8px; padding:0.5rem; background:rgba(10,25,49,0.5);';
  item.innerHTML = `
    <div style="display:flex; gap:0.4rem; align-items:center; margin-bottom:0.4rem;">
      <input type="text" class="form-control con-extra-titulo" placeholder="Título opcional (ej: MASCOTAS, COCHERA)" style="font-size:0.78rem;" />
      <button type="button" class="btn btn-danger btn-sm" onclick="quitarClausulaAdicionalLP(this)" title="Quitar cláusula">✕</button>
    </div>
    <textarea class="form-control con-extra-texto" rows="2" placeholder="Escribí aquí el contenido de la cláusula adicional..." style="font-size:0.78rem; resize:vertical;"></textarea>
  `;
  const tInp = item.querySelector('.con-extra-titulo');
  const txtInp = item.querySelector('.con-extra-texto');
  if (tInp) { tInp.value = titulo; tInp.addEventListener('input', () => generarTextoContratoLP()); }
  if (txtInp) { txtInp.value = texto; txtInp.addEventListener('input', () => generarTextoContratoLP()); }
  wrap.appendChild(item);
  if (regen) generarTextoContratoLP();
}

function quitarClausulaAdicionalLP(btn) {
  const item = btn?.closest('.con-extra-item');
  if (item) item.remove();
  generarTextoContratoLP();
}

function leerClausulasAdicionalesLP() {
  const wrap = document.getElementById('con-clausulas-extra-list');
  if (!wrap) return [];
  return Array.from(wrap.querySelectorAll('.con-extra-item')).map(el => ({
    clauseId: 'CUSTOM_CLAUSE',
    enabled: true,
    variables: {
      title: (el.querySelector('.con-extra-titulo')?.value || '').trim(),
      body: (el.querySelector('.con-extra-texto')?.value || '').trim()
    }
  }));
}

function renderInventoryItemsLP(items = []) {
  const wrap = document.getElementById('con-inventory-list');
  if (!wrap) return;
  wrap.innerHTML = '';
  items.forEach(it => agregarItemInventarioLP(it, false));
}

function agregarItemInventarioLP(preset = {}, regen = true) {
  const wrap = document.getElementById('con-inventory-list');
  if (!wrap) return;
  const row = document.createElement('div');
  row.className = 'con-inv-item';
  row.style.cssText = 'border:1px solid var(--border-color); border-radius:8px; padding:0.45rem; background:rgba(10,25,49,0.5);';
  row.innerHTML = `
    <div style="display:flex; gap:0.35rem; align-items:center; flex-wrap:wrap;">
      <input type="text" class="form-control con-inv-name" placeholder="Ej: Cocina Morelli / Mesa comedor" style="flex:2; min-width:140px; font-size:0.78rem;" />
      <select class="form-control con-inv-cat" style="flex:1; min-width:105px; font-size:0.76rem;">
        <option value="furniture">Mueble</option>
        <option value="appliance">Artefacto</option>
        <option value="fixture">Instalación</option>
        <option value="keys">Llaves</option>
        <option value="other">Otro</option>
      </select>
      <select class="form-control con-inv-cond" style="flex:1; min-width:95px; font-size:0.76rem;">
        <option value="Muy bueno">Muy bueno</option>
        <option value="Excelente">Excelente</option>
        <option value="Bueno">Bueno</option>
        <option value="Regular">Regular</option>
      </select>
      <button type="button" class="btn btn-danger btn-sm" onclick="quitarItemInventarioLP(this)">✕</button>
    </div>
    <div style="display:flex; gap:0.6rem; align-items:center; margin-top:0.35rem; font-size:0.75rem; color:var(--text-muted);">
      <label style="display:flex; align-items:center; gap:0.35rem; cursor:pointer;">
        <input type="checkbox" class="con-inv-loaned" /> En comodato (préstamo de uso)
      </label>
      <label style="display:flex; align-items:center; gap:0.3rem;">
        Restitución (días): <input type="number" min="1" max="90" class="form-control con-inv-days" value="10" style="width:60px; padding:0.2rem 0.35rem; font-size:0.75rem;" />
      </label>
    </div>
  `;
  row.querySelector('.con-inv-name').value = preset.name || '';
  row.querySelector('.con-inv-cat').value = preset.category || 'furniture';
  row.querySelector('.con-inv-cond').value = preset.condition || 'Muy bueno';
  row.querySelector('.con-inv-loaned').checked = Boolean(preset.loaned);
  row.querySelector('.con-inv-days').value = preset.returnNoticeDays || 10;

  row.querySelectorAll('input, select').forEach(el => {
    el.addEventListener(el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input', () => generarTextoContratoLP());
  });
  wrap.appendChild(row);
  if (regen) generarTextoContratoLP();
}

function quitarItemInventarioLP(btn) {
  const row = btn?.closest('.con-inv-item');
  if (row) row.remove();
  generarTextoContratoLP();
}

function leerInventoryItemsLP() {
  const wrap = document.getElementById('con-inventory-list');
  if (!wrap) return [];
  return Array.from(wrap.querySelectorAll('.con-inv-item')).map((row, idx) => ({
    itemId: 'inv_' + (idx + 1),
    name: (row.querySelector('.con-inv-name')?.value || '').trim(),
    category: row.querySelector('.con-inv-cat')?.value || 'furniture',
    quantity: 1,
    condition: row.querySelector('.con-inv-cond')?.value || 'Muy bueno',
    loaned: Boolean(row.querySelector('.con-inv-loaned')?.checked),
    returnNoticeDays: Math.max(1, parseInt(row.querySelector('.con-inv-days')?.value, 10) || 10)
  })).filter(it => it.name);
}

function abrirModalContratoLP(propId) {
  contratoPropIdActual = propId || propDetalleActualId;
  const p = properties.find(x => x.id === contratoPropIdActual);
  if (!p) return;

  try {
    const savedLoc = JSON.parse(localStorage.getItem('rr_locador_info') || '{}');
    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
    setVal('con-ciudad', savedLoc.ciudad);
    setVal('con-locador-nombre', savedLoc.nombre);
    setVal('con-locador-dni', savedLoc.dni);
    setVal('con-locador-cuit', savedLoc.cuit);
    setVal('con-locador-domicilio', savedLoc.domicilio);
    setVal('con-locador-email', savedLoc.email);
    setVal('con-banco', savedLoc.banco);
    setVal('con-cbu', savedLoc.cbu);
  } catch (e) {}

  const doc = p.contractDocument || null;
  const setEl = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };

  if (doc) {
    setEl('con-tipo', doc.metadata?.documentType || 'LEASE_RESIDENTIAL');
    setEl('con-intereses', doc.financials?.lateInterest?.type || 'BNA_ACTIVE_RATE');
    const ten = doc.parties?.tenants?.[0];
    const tenCuit = ten?.taxIds?.find(t => t.type === 'CUIT' || t.type === 'CUIL')?.value || '';
    setEl('con-inq-cuit', tenCuit);
    setEl('con-inq-email', ten?.email || p.inquilinoEmail || '');
    setEl('con-pago-desde', doc.financials?.paymentWindow?.fromDay || 1);
    setEl('con-pago-hasta', doc.financials?.paymentWindow?.toDay || 10);
    const maxOccClause = (doc.clauses || []).find(c => c.clauseId === 'MAX_OCCUPANTS');
    setEl('con-ocupantes', maxOccClause?.variables?.maxOccupants || 3);

    const gParty = doc.parties?.guarantors?.[0];
    setEl('con-fiador-nombre', gParty?.fullName || '');
    setEl('con-fiador-dni', gParty?.taxIds?.[0]?.value || '');
    setEl('con-fiador-domicilio', gParty?.legalAddress || '');

    const enabledMap = new Map((doc.clauses || []).filter(c => c.clauseId !== 'CUSTOM_CLAUSE').map(c => [c.clauseId, Boolean(c.enabled)]));
    document.querySelectorAll('.con-clause-chk').forEach(chk => {
      const cid = chk.dataset.clause;
      if (enabledMap.has(cid)) chk.checked = enabledMap.get(cid);
    });
    renderInventoryItemsLP(doc.inventory?.items || []);
    const customList = (doc.clauses || []).filter(c => c.clauseId === 'CUSTOM_CLAUSE').map(c => ({
      titulo: c.variables?.title || '',
      texto: c.variables?.body || ''
    }));
    renderClausulasAdicionalesLP(customList);
  } else {
    setEl('con-tipo', 'LEASE_RESIDENTIAL');
    setEl('con-intereses', 'BNA_ACTIVE_RATE');
    setEl('con-inq-cuit', '');
    setEl('con-inq-email', p.inquilinoEmail || '');
    setEl('con-pago-desde', 1);
    setEl('con-pago-hasta', 10);
    setEl('con-ocupantes', 3);
    renderInventoryItemsLP([]);
    renderClausulasAdicionalesLP([]);
  }

  generarTextoContratoLP();
  document.getElementById('modal-contrato-lp').classList.add('open');
}

function buildContractDocumentJSON(p) {
  const getV = (id) => (document.getElementById(id)?.value || '').trim();
  const docType = getV('con-tipo') || 'LEASE_RESIDENTIAL';
  const ciudadRaw = getV('con-ciudad');
  const locadorNom = getV('con-locador-nombre');
  const locadorDni = getV('con-locador-dni');
  const locadorCuit = getV('con-locador-cuit');
  const locadorDom = getV('con-locador-domicilio');
  const locadorEmail = getV('con-locador-email');
  const banco = getV('con-banco');
  const cbu = getV('con-cbu');

  const tipoIntereses = getV('con-intereses') || 'BNA_ACTIVE_RATE';
  const inqCuit = getV('con-inq-cuit');
  const inqEmail = getV('con-inq-email') || p.inquilinoEmail || '';
  const pagoDesde = Math.max(1, parseInt(getV('con-pago-desde'), 10) || 1);
  const pagoHasta = Math.max(pagoDesde, parseInt(getV('con-pago-hasta'), 10) || 10);
  const ocupantes = Math.max(1, parseInt(getV('con-ocupantes'), 10) || 3);

  const fNombre = getV('con-fiador-nombre');
  const fDni = getV('con-fiador-dni');
  const fDom = getV('con-fiador-domicilio');

  try {
    localStorage.setItem('rr_locador_info', JSON.stringify({
      ciudad: ciudadRaw, nombre: locadorNom, dni: locadorDni, cuit: locadorCuit,
      domicilio: locadorDom, email: locadorEmail, banco, cbu
    }));
  } catch (e) {}

  const invItems = leerInventoryItemsLP();
  const checkboxClauses = Array.from(document.querySelectorAll('.con-clause-chk')).map(chk => {
    const cid = chk.dataset.clause;
    const vars = {};
    if (cid === 'MAX_OCCUPANTS') vars.maxOccupants = ocupantes;
    if (cid === 'SECURITY_DEPOSIT') { vars.amount = p.depositoGarantia || 0; vars.currency = 'ARS'; }
    if (cid === 'PROPERTY_FOR_SALE') vars.noticeDays = 60;
    if (cid === 'PRECARIOUS_PARKING') vars.revokeHours = 48;
    if (cid === 'COMMODITY_LOAN') vars.defaultReturnNoticeDays = 10;
    if (cid === 'AUTO_RENEWAL') vars.nonRenewalNoticeDays = 60;
    if (cid === 'ELECTRONIC_SIGNATURE') { vars.lawRef = 'Ley 25.506 Art. 5'; vars.ccycnRef = 'Arts. 286 y 288'; }
    return { clauseId: cid, enabled: chk.checked, variables: vars };
  });

  const fiadorBox = document.getElementById('con-fiador-box');
  if (fiadorBox) {
    const hasGar = checkboxClauses.some(c => (c.clauseId === 'GUARANTOR_PERSON' || c.clauseId === 'GUARANTY_PROPERTY') && c.enabled);
    fiadorBox.style.display = hasGar ? 'block' : 'none';
  }

  const customClauses = leerClausulasAdicionalesLP();
  const hasCondo = checkboxClauses.find(c => c.clauseId === 'CONDOMINIUM_RULES')?.enabled ?? true;
  const hasInvClause = checkboxClauses.find(c => c.clauseId === 'INVENTORY')?.enabled || invItems.length > 0;
  const hasElecSig = checkboxClauses.find(c => c.clauseId === 'ELECTRONIC_SIGNATURE')?.enabled || false;

  const prevVer = p.contractDocument?.metadata?.version || 0;
  const doc = {
    schemaVersion: '1.0.0',
    metadata: {
      documentId: p.contractDocument?.metadata?.documentId || ('doc_' + p.id),
      documentType: docType,
      documentNumber: 'RR-' + new Date().getFullYear() + '-' + String(p.id).replace(/[^0-9]/g, '').slice(-4).padStart(4, '0'),
      version: prevVer + 1,
      status: 'DRAFT',
      templateRef: {
        templateId: 'tpl_ar_' + docType.toLowerCase(),
        templateVersion: '2.1.0',
        legalFramework: 'CCYCN_DNU_70_2023'
      },
      jurisdiction: {
        country: 'AR',
        province: '',
        city: ciudadRaw || '[CIUDAD / JURISDICCIÓN]'
      },
      createdAt: p.contractDocument?.metadata?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      documentHash: null
    },
    parties: {
      landlords: [{
        partyId: 'pty_loc_1',
        personType: 'INDIVIDUAL',
        fullName: locadorNom || '[NOMBRE Y APELLIDO DEL LOCADOR/A]',
        taxIds: [
          { type: 'DNI', value: locadorDni || '[DNI LOCADOR]' },
          { type: 'CUIT', value: locadorCuit || '[CUIT/CUIL LOCADOR]' }
        ],
        legalAddress: locadorDom || '[DOMICILIO LEGAL LOCADOR]',
        email: locadorEmail || '[EMAIL LOCADOR]'
      }],
      tenants: [{
        partyId: 'pty_inq_1',
        personType: 'INDIVIDUAL',
        fullName: p.inquilinoNombre || '[NOMBRE Y APELLIDO DEL LOCATARIO/A]',
        taxIds: [
          { type: 'DNI', value: p.inquilinoDni || '[DNI LOCATARIO]' },
          { type: 'CUIT', value: inqCuit || '[CUIT/CUIL LOCATARIO]' }
        ],
        legalAddress: 'Inmueble locado',
        email: inqEmail || '[EMAIL LOCATARIO]'
      }],
      guarantors: fNombre ? [{
        partyId: 'pty_fia_1',
        personType: 'INDIVIDUAL',
        fullName: fNombre,
        taxIds: [{ type: 'DNI', value: fDni || '[DNI FIADOR]' }],
        legalAddress: fDom || '[DOMICILIO / INMUEBLE EN GARANTÍA]',
        email: '',
        guarantyType: checkboxClauses.find(c => c.clauseId === 'GUARANTY_PROPERTY')?.enabled ? 'REAL_ESTATE' : 'PERSONAL_SURETY'
      }] : []
    },
    property: {
      propertyId: p.id,
      name: p.nombre,
      type: p.tipo || 'Apartamento',
      address: { street: p.direccion || '[DIRECCIÓN DEL INMUEBLE]', number: '', city: ciudadRaw || '', province: '', country: 'AR' },
      hasCondominium: hasCondo
    },
    financials: {
      currency: 'ARS',
      monthlyRent: p.valorMensual || 0,
      paymentWindow: { fromDay: pagoDesde, toDay: pagoHasta },
      paymentMethod: {
        type: 'BANK_TRANSFER',
        bankName: banco || '[BANCO / BILLETERA]',
        holderTaxId: locadorCuit || '[CUIT LOCADOR]',
        cbuOrCvu: cbu || '[CBU / CVU / ALIAS]',
        receiptEmail: locadorEmail || '[EMAIL LOCADOR]'
      },
      adjustment: {
        enabled: true,
        frequency: (p.ajusteFrecuencia || 'Semestral').toLowerCase(),
        index: p.ajusteIndice || 'ICL'
      },
      lateInterest: {
        type: tipoIntereses,
        ratePct: tipoIntereses === 'DAILY_05' ? 0.5 : (tipoIntereses === 'DAILY_1' ? 1 : null),
        graceDaysUntil: pagoHasta
      }
    },
    contractConfig: {
      term: {
        startDate: p.fechaInicioContrato || '',
        endDate: p.fechaFinContrato || '',
        durationMonths: p.mesesContrato || ((p.aniosContrato || 2) * 12)
      },
      permittedUse: docType === 'LEASE_COMMERCIAL' ? 'uso comercial o profesional' : (docType === 'LEASE_TEMPORARY' ? 'alojamiento temporario turístico' : 'vivienda familiar'),
      earlyTermination: { enabled: true, penaltyPctRemaining: 10, legalBasis: 'ART_1221_CCYCN_DNU_70_2023' },
      breachDefaultMonths: 2,
      landlordInspectionNoticeHours: 72,
      electronicNotifications: true
    },
    inventory: {
      enabled: hasInvClause,
      generalCondition: 'Bueno',
      items: invItems,
      photos: []
    },
    clauses: [...checkboxClauses, ...customClauses],
    annexes: hasInvClause ? [{ annexId: 'anx_1', type: 'INVENTORY', title: 'Anexo I — Inventario y Bienes en Comodato', included: true }] : [],
    signatures: {
      mode: hasElecSig ? 'ELECTRONIC' : 'HANDWRITTEN',
      status: 'PENDING',
      signers: [
        { signerId: 'sig_1', partyId: 'pty_loc_1', role: 'LANDLORD', fullName: locadorNom || '[LOCADOR/A]', taxId: locadorDni || '[DNI]', signatureStatus: 'PENDING' },
        { signerId: 'sig_2', partyId: 'pty_inq_1', role: 'TENANT', fullName: p.inquilinoNombre || '[LOCATARIO/A]', taxId: p.inquilinoDni || '[DNI]', signatureStatus: 'PENDING' }
      ]
    }
  };

  p.contractDocument = doc;
  guardarDatos();
  return doc;
}

function renderContractFromJSON(doc) {
  const loc = doc.parties.landlords[0];
  const inq = doc.parties.tenants[0];
  const locDni = loc.taxIds.find(t => t.type === 'DNI')?.value || '';
  const locCuit = loc.taxIds.find(t => t.type === 'CUIT')?.value || '';
  const inqDni = inq.taxIds.find(t => t.type === 'DNI')?.value || '';
  const inqCuit = inq.taxIds.find(t => t.type === 'CUIT')?.value || '';
  const ciudad = doc.metadata.jurisdiction.city;
  const fIni = doc.contractConfig.term.startDate ? formatFechaAR(doc.contractConfig.term.startDate) : '[FECHA INICIO]';
  const fFin = doc.contractConfig.term.endDate ? formatFechaAR(doc.contractConfig.term.endDate) : '[FECHA FIN]';
  const canon = doc.financials.monthlyRent ? fmtMonto(doc.financials.monthlyRent) : '$ [VALOR MENSUAL]';
  const pw = doc.financials.paymentWindow;
  const pm = doc.financials.paymentMethod;
  const li = doc.financials.lateInterest;

  const hoy = new Date();
  const diaHoy = hoy.getDate();
  const mesHoy = hoy.toLocaleDateString('es-AR', { month: 'long' });
  const anioHoy = hoy.getFullYear();

  const titlesMap = {
    LEASE_RESIDENTIAL: 'CONTRATO DE LOCACIÓN DE VIVIENDA — CCyCN / DNU N.° 70/2023',
    LEASE_COMMERCIAL: 'CONTRATO DE LOCACIÓN COMERCIAL — CCyCN / DNU N.° 70/2023',
    LEASE_TEMPORARY: 'CONTRATO DE LOCACIÓN TEMPORARIA — CCyCN',
    HANDOVER_ACT: 'ACTA DE ENTREGA DE INMUEBLE E INVENTARIO',
    RETURN_ACT: 'ACTA DE DEVOLUCIÓN DE INMUEBLE Y LLAVES'
  };

  const catLabels = {
    furniture: 'Mueble',
    appliance: 'Artefacto',
    fixture: 'Instalación',
    keys: 'Llaves',
    other: 'Otro'
  };

  if (doc.metadata.documentType === 'HANDOVER_ACT' || doc.metadata.documentType === 'RETURN_ACT') {
    const isReturn = doc.metadata.documentType === 'RETURN_ACT';
    const invTxt = doc.inventory.items.length
      ? doc.inventory.items.map((it, i) => `  ${i + 1}. ${it.name} (${catLabels[it.category] || it.category}) — Estado: ${it.condition}${it.loaned ? ' [EN COMODATO - restitución ' + it.returnNoticeDays + 'd]' : ''}`).join('\n')
      : '  (Sin ítems registrados en inventario)';
    return `${titlesMap[doc.metadata.documentType]}
Doc. N° ${doc.metadata.documentNumber} (v${doc.metadata.version})

En la Ciudad de ${ciudad}, a los ${diaHoy} días del mes de ${mesHoy} del año ${anioHoy}, entre ${loc.fullName}, DNI N° ${locDni}, CUIT/CUIL ${locCuit}, con domicilio en ${loc.legalAddress}, en lo sucesivo denominado/a "LOCADOR/A", y ${inq.fullName}, DNI N° ${inqDni}, CUIT/CUIL ${inqCuit}, en adelante denominado/a "LOCATARIO/A", respecto del inmueble sito en ${doc.property.address.street} ("${doc.property.name}"), dejan formal constancia de la ${isReturn ? 'RESTITUCIÓN DEL INMUEBLE Y ENTREGA DE LLAVES' : 'ENTREGA DE POSESIÓN Y LLAVES'} en estado general "${doc.inventory.generalCondition}".

DETALLE DE INVENTARIO Y ESTADO VERIFICADO:
${invTxt}

${isReturn
  ? 'La recepción del inmueble y sus llaves por parte del/la LOCADOR/A no importará conformidad definitiva hasta tanto se verifiquen los consumos de servicios públicos pendientes de facturación y el funcionamiento integral de las instalaciones.'
  : 'El/La LOCATARIO/A declara haber verificado el estado del inmueble, sus instalaciones y los bienes detallados precedentemente, recibiéndolos de plena conformidad y obligándose a restituirlos en iguales condiciones al finalizar la locación, salvo el desgaste normal por el buen uso y el transcurso del tiempo.'}

En prueba de conformidad, se firman dos (2) ejemplares de un mismo tenor y a un solo efecto.

LOCADOR/A: ${loc.fullName} — DNI ${locDni}
Firma: ______________________________

LOCATARIO/A: ${inq.fullName} — DNI ${inqDni}
Firma: ______________________________`;
  }

  let txtIntereses = '';
  if (li.type === 'NONE') {
    txtIntereses = `La mora en el pago de los alquileres se producirá de forma automática por el mero transcurso del tiempo a partir del día ${pw.toDay + 1} de cada mes y sin necesidad de interpelación previa. Las partes acuerdan expresamente que no se aplicarán intereses moratorios ni punitorios adicionales por atraso en el pago.`;
  } else if (li.type === 'DAILY_05' || li.type === 'DAILY_1') {
    const pctTxt = li.type === 'DAILY_05' ? 'cero coma cinco por ciento (0,5%)' : 'uno por ciento (1%)';
    txtIntereses = `La mora en el pago de los alquileres se producirá de forma automática por el mero transcurso del tiempo y sin necesidad de interpelación ni gestión previa de ninguna naturaleza. Producida la mora, el/la LOCATARIO/A abonará los alquileres adeudados con más un interés punitorio equivalente al ${pctTxt} diario sobre el saldo adeudado, calculado desde el día 1° del mes en mora por cada día de atraso. Se otorga un plazo de gracia hasta el día ${pw.toDay} del mes en mora. El/La LOCADOR/A podrá rehusar el cobro del alquiler en mora sin el pago conjunto de este interés (Arts. 768, 790 y cc. CCyCN).`;
  } else {
    txtIntereses = `La mora en el pago de los alquileres se producirá de forma automática por el mero transcurso del tiempo y sin necesidad de interpelación ni gestión previa de ninguna naturaleza. Producida la mora, el/la LOCATARIO/A abonará los alquileres adeudados con más un interés moratorio equivalente a la tasa activa para préstamos del Banco de la Nación Argentina, calculado desde el día 1° del mes en mora por cada día de atraso. Se otorga un plazo de gracia hasta el día ${pw.toDay} del mes en mora. El/La LOCADOR/A podrá rehusar el cobro del alquiler en mora sin el pago conjunto de este interés (Arts. 768, 790 y cc. CCyCN).`;
  }

  const hasCondo = doc.property.hasCondominium;
  const clausulas = [
    {
      titulo: 'OBJETO / DESTINO',
      body: `El/La "LOCADOR/A" cede en locación al "LOCATARIO/A", quien acepta ocupar en tal carácter, el inmueble ubicado en ${doc.property.address.street} ("${doc.property.name}"). El/La LOCATARIO/A se obliga a destinar el inmueble locado exclusivamente para ${doc.contractConfig.permittedUse}, no pudiendo ello ser modificado, ni aún en forma temporaria, sin el consentimiento expreso y por escrito del/la "LOCADOR/A".`
    },
    {
      titulo: 'PLAZO',
      body: `Las partes acuerdan que el plazo de vigencia de la locación será de ${doc.contractConfig.term.durationMonths} meses, a contar desde el día ${fIni}, por lo que su vencimiento se producirá de pleno derecho e indefectiblemente el día ${fFin}.`
    },
    {
      titulo: 'PRECIO',
      body: `Las partes convienen un canon locativo de ${canon} mensuales, pagaderos por mes entero y adelantado entre el día ${pw.fromDay} y el día ${pw.toDay} de cada mes.`
    },
    {
      titulo: 'AJUSTE',
      body: `El canon locativo se actualizará de forma ${doc.financials.adjustment.frequency} según ${doc.financials.adjustment.index}, conforme lo libremente acordado entre las partes en los términos del DNU N.° 70/2023. El nuevo valor se calculará multiplicando el canon vigente por la variación acumulada del índice en el período de actualización, tomando los valores publicados por el organismo oficial competente correspondientes al período inmediato anterior al ajuste. En caso de que el índice no hubiera sido publicado a la fecha de vencimiento del período, se aplicará el último valor disponible, ajustándose retroactivamente una vez publicado el definitivo.`
    },
    {
      titulo: 'FECHA Y LUGAR DE PAGO',
      body: `El/La LOCATARIO/A se obliga a abonar el alquiler convenido por mes entero, entre el día ${pw.fromDay} y el día ${pw.toDay} de cada mes. El pago se efectuará por transferencia electrónica a la cuenta de titularidad del/la LOCADOR/A: ${pm.bankName}, CUIT ${pm.holderTaxId}, CBU/CVU/Alias ${pm.cbuOrCvu}. El/La LOCATARIO/A deberá enviar el comprobante de transferencia al correo electrónico declarado en el presente por el/la LOCADOR/A (${pm.receiptEmail}). En contrapartida, el/la LOCADOR/A extenderá el comprobante o factura electrónica correspondiente dentro de las 72 hs. (Res. N° 4004-E AFIP).`
    },
    {
      titulo: 'INTERESES',
      body: txtIntereses
    },
    {
      titulo: 'PROHIBICIONES / INTRANSFERIBILIDAD',
      body: `El presente contrato de locación es intransferible. Le queda prohibido al LOCATARIO/A cederlo o subarrendarlo total o parcialmente, sin consentimiento del/la LOCADOR/A, ya sea en forma gratuita u onerosa, ni se podrá dar el inmueble en préstamo de uso, aunque sea gratuito, ni permitir su ocupación por terceros en ningún carácter —dicha restricción no alcanza a las modificaciones en la conformación del grupo familiar del/la LOCATARIO/A que pudieran suceder durante la relación locativa—. Asimismo, queda estrictamente prohibido usarlo indebidamente contrariando las leyes, ni darle otro destino que el establecido en los términos del artículo 1194 del Código Civil y Comercial de la Nación sin el consentimiento expreso del/la LOCADOR/A.`
    },
    {
      titulo: hasCondo ? 'IMPUESTOS / SERVICIOS / EXPENSAS' : 'IMPUESTOS Y SERVICIOS',
      body: hasCondo
        ? `Son obligaciones del/la LOCATARIO/A: a) El pago de los servicios públicos (luz, gas, agua, internet); b) Las expensas ordinarias; c) Transferir la titularidad de los servicios a su nombre dentro de los sesenta (60) días corridos desde la firma, y abonarlos hasta la fecha de entrega del inmueble. Son obligaciones del/la LOCADOR/A: a) Las expensas extraordinarias; b) El impuesto inmobiliario y tasas municipales que graven la propiedad; c) Las reparaciones necesarias para el normal uso del inmueble, salvo las ocasionadas por culpa del LOCATARIO/A; d) Notificar al LOCATARIO/A, con al menos 72 hs. de antelación, cualquier visita que quiera realizar al inmueble.`
        : `Son obligaciones del/la LOCATARIO/A: a) El pago de los servicios públicos (luz, gas, agua, internet); b) Transferir la titularidad de los servicios a su nombre dentro de los sesenta (60) días corridos desde la firma, y abonarlos hasta la fecha de entrega del inmueble. Son obligaciones del/la LOCADOR/A: a) El impuesto inmobiliario y cualquier otro tributo que grave la propiedad; b) Las reparaciones necesarias para el normal uso del inmueble, salvo las ocasionadas por culpa del LOCATARIO/A; c) Notificar al LOCATARIO/A, con al menos 72 hs. de antelación, cualquier visita que quiera realizar al inmueble.`
    },
    {
      titulo: 'ESTADO DEL INMUEBLE',
      body: `El/La LOCATARIO/A declara que ha visitado el inmueble y comprobado que el mismo se encuentra desocupado y en buen estado de conservación. El/La LOCATARIO/A se obliga a preservar el inmueble y a restituirlo en iguales condiciones a las de recepción, salvo por el desgaste que se produzca por el normal uso de la cosa, en concordancia con los Arts. 1206 y 1207 del CCyCN. Serán a exclusivo cargo del/la LOCATARIO/A todas las reparaciones, reconstrucciones y/o refacciones que fueran menester realizar por su culpa o uso indebido, salvo las ocasionadas por fuerza mayor, hechos de terceros, vicios redhibitorios o por el normal uso de la cosa, que estarán a cargo del/la LOCADOR/A.${hasCondo ? ' El/La LOCATARIO/A declara conocer y aceptar el reglamento de copropiedad y su falta de cumplimiento será causal de rescisión.' : ''}`
    },
    {
      titulo: 'INCUMPLIMIENTO',
      body: `La violación por parte del/la LOCATARIO/A de cualquiera de las obligaciones que asume en el presente dará derecho al/la LOCADOR/A para optar entre exigir su cabal cumplimiento o dar por resuelto el presente contrato y exigir el inmediato desalojo del inmueble con el pago de los daños y perjuicios pertinentes.`
    },
    {
      titulo: 'FALTA DE PAGO',
      body: `La falta de pago de dos (2) meses de alquiler consecutivos dará derecho al/la LOCADOR/A a considerar irrevocablemente rescindido el presente contrato de locación, pudiendo pedir el desalojo del bien y con derecho a reclamar las pérdidas e intereses que ocasione el incumplimiento.`
    },
    {
      titulo: 'ENTREGA DE LLAVES',
      body: `Al vencimiento del contrato, el/la LOCATARIO/A deberá devolver las llaves al/la LOCADOR/A. La recepción por parte del/la LOCADOR/A del inmueble locado, aún sin reserva alguna de su parte, no importará conformidad con el estado del inmueble, por lo que el/la LOCATARIO/A deberá requerir comprobante escrito de recepción en el que conste expresamente dicha circunstancia para su liberación.`
    },
    {
      titulo: 'RESOLUCIÓN ANTICIPADA',
      body: `De acuerdo a lo establecido en el art. 1220 del Código Civil y Comercial de la Nación, el/la LOCATARIO/A puede resolver el contrato en cualquier momento, sin costo alguno de su parte, si el/la LOCADOR/A incumple la obligación de conservar el inmueble con aptitud para el uso y goce convenido, salvo cuando el daño haya sido ocasionado directa o indirectamente por el locatario; o por la garantía de evicción o la de vicios redhibitorios. Asimismo, el/la LOCATARIO/A podrá resolver la contratación en cualquier momento, mediante notificación fehaciente al/la LOCADOR/A, abonando en concepto de indemnización el equivalente al diez por ciento (10%) del saldo del canon locativo futuro, calculado desde la fecha de la notificación de la rescisión hasta la fecha de finalización pactada en el presente contrato (art. 1221 CCyCN, texto según DNU N.° 70/2023).`
    },
    {
      titulo: 'DOMICILIOS DE LAS PARTES',
      body: `Las partes establecen los siguientes domicilios para todo lo relativo al presente contrato: a) LOCADOR/A — ${loc.legalAddress}; correo electrónico: ${loc.email}; b) LOCATARIO/A — en el inmueble locado; correo electrónico: ${inq.email}. Asimismo, LAS PARTES acuerdan habilitar las notificaciones por correo electrónico con acuse de recibo dirigido a las casillas declaradas, reconociéndoles plena validez cuando el remitente conserve constancia de envío y recepción.`
    },
    {
      titulo: 'JURISDICCIÓN',
      body: `Las partes se someten a la jurisdicción y competencia de los Tribunales Ordinarios con asiento en la jurisdicción del inmueble locado (${ciudad}), con expresa renuncia a cualquier otro fuero y/o jurisdicción que pudiera corresponderles.`
    }
  ];

  const optMap = {
    SECURITY_DEPOSIT: (v) => ({
      titulo: 'DEPÓSITO EN GARANTÍA',
      body: `En garantía de las obligaciones contraídas mediante este contrato, el/la LOCATARIO/A da en depósito al/la LOCADOR/A la suma equivalente a ${fmtMonto(v.amount || 0)}, la cual será restituida al finalizar la locación previa verificación del estado del inmueble, cancelación de los servicios públicos y cumplimiento de todas las obligaciones a su cargo.`
    }),
    MAX_OCCUPANTS: (v) => ({
      titulo: 'OCUPANTES',
      body: `El inmueble será habitado únicamente por el/la LOCATARIO/A y su grupo familiar conviviente, hasta un máximo de ${v.maxOccupants || 3} ocupantes. Cualquier cambio en la composición del grupo conviviente deberá ser notificado fehacientemente al/la LOCADOR/A.`
    }),
    AUTO_RENEWAL: (v) => ({
      titulo: 'PRÓRROGA',
      body: `Si al vencimiento ninguna de las partes hubiere notificado fehacientemente su voluntad de no renovar con ${v.nonRenewalNoticeDays || 60} días de anticipación como mínimo, el contrato podrá prorrogarse de común acuerdo por escrito bajo las mismas condiciones, salvo el precio, que se actualizará conforme a la pauta pactada entre las partes.`
    }),
    INVENTORY: () => ({
      titulo: 'INVENTARIO',
      body: `Como Anexo I del presente contrato se adjunta inventario detallado del estado del inmueble y bienes muebles incluidos en la locación, el cual forma parte integrante del presente instrumento y es suscripto por ambas partes. El/La LOCATARIO/A se obliga a devolver el inmueble y los bienes en el estado consignado en dicho inventario, salvo el deterioro propio del uso normal y el transcurso del tiempo.`
    }),
    COMMODITY_LOAN: (v) => {
      const loanedNames = doc.inventory.items.filter(x => x.loaned).map(x => x.name).join(', ') || 'los bienes detallados como comodato en el Anexo I';
      return {
        titulo: 'BIENES ENTREGADOS EN PRÉSTAMO DE USO (COMODATO)',
        body: `Las partes dejan expresa constancia de que ${loanedNames} son entregados por el/la LOCADOR/A en carácter de préstamo de uso gratuito o comodato, manteniendo éste en todo momento su exclusiva propiedad. El/La LOCADOR/A podrá requerir su restitución durante la vigencia del contrato mediante notificación fehaciente, debiendo el/la LOCATARIO/A entregarlos dentro de los ${v.defaultReturnNoticeDays || 10} días corridos de recibida la comunicación.`
      };
    },
    PROPERTY_FOR_SALE: (v) => ({
      titulo: 'INMUEBLE OFRECIDO EN VENTA',
      body: `El/La LOCATARIO/A declara conocer y aceptar que el inmueble se encuentra actualmente ofrecido en venta. En caso de concretarse una operación de compraventa durante la vigencia del presente contrato, las partes acuerdan expresamente que la locación quedará resuelta, obligándose el/la LOCATARIO/A a restituir el inmueble libre de ocupantes y efectos personales dentro del plazo de ${v.noticeDays || 60} días corridos de recibida la notificación fehaciente correspondiente.`
    }),
    PRECARIOUS_PARKING: (v) => ({
      titulo: 'USO DE ESPACIO PARA ESTACIONAMIENTO',
      body: `Las partes dejan expresa constancia de que el inmueble locado no posee cochera propia ni derecho alguno de uso exclusivo sobre espacio destinado a estacionamiento. No obstante ello, el/la LOCADOR/A autoriza al/la LOCATARIO/A, en carácter de préstamo gratuito y precario, el uso de un espacio lindante al inmueble. Dicho permiso no integra el objeto de la locación ni constituye derecho adquirido alguno, pudiendo el/la LOCADOR/A revocarlo en cualquier momento mediante simple notificación, debiendo liberarse el espacio dentro del plazo máximo de ${v.revokeHours || 48} horas de recibida la comunicación.`
    }),
    PETS_ALLOWED: () => ({
      titulo: 'TENENCIA DE MASCOTAS',
      body: `El/La LOCADOR/A autoriza expresamente la tenencia de mascota doméstica en el inmueble locado, asumiendo el/la LOCATARIO/A total y exclusiva responsabilidad por cualquier daño material en el inmueble, higiene, olores o ruidos molestos hacia vecinos o consorcistas.`
    }),
    PETS_PROHIBITED: () => ({
      titulo: 'PROHIBICIÓN DE MASCOTAS',
      body: `Queda expresamente prohibida la tenencia permanente o transitoria de todo tipo de mascotas o animales en el inmueble locado, siendo su incumplimiento causal suficiente de resolución contractual por culpa del/la LOCATARIO/A.`
    }),
    NO_SMOKING: () => ({
      titulo: 'PROHIBICIÓN DE FUMAR',
      body: `Queda estrictamente prohibido fumar tabaco o sustancias similares dentro de los ambientes cerrados del inmueble locado, obligándose el/la LOCATARIO/A a responder por los daños en paredes, cortinados o mobiliario derivados de su incumplimiento.`
    }),
    POOL_MAINTENANCE: () => ({
      titulo: 'MANTENIMIENTO DE PISCINA',
      body: `Durante toda la vigencia de la locación, el mantenimiento químico, filtrado y limpieza periódica de la piscina correrá por exclusiva cuenta y cargo del/la LOCATARIO/A, debiendo mantener el agua en condiciones óptimas y evitar daños en el sistema de bombeo.`
    }),
    GARDEN_MAINTENANCE: () => ({
      titulo: 'MANTENIMIENTO DE JARDÍN',
      body: `El cuidado, riego y corte periódico de césped del jardín, parque y espacios verdes del inmueble estará a exclusivo cargo del/la LOCATARIO/A durante toda la vigencia contractual.`
    }),
    GUARANTOR_PERSON: () => {
      const g = doc.parties.guarantors[0];
      return {
        titulo: 'FIADOR PERSONAL',
        body: `Se constituye en fiador solidario, liso, llano y principal pagador de todas las obligaciones emergentes del presente contrato ${g ? g.fullName + ' (DNI ' + (g.taxIds[0]?.value || '') + ', con domicilio en ' + g.legalAddress + ')' : '[NOMBRE Y DNI DEL FIADOR]'}, con expresa renuncia a los beneficios de excusión, división e interpelación previa, subsistiendo su fianza aún después de vencido el plazo hasta la efectiva restitución del inmueble.`
      };
    },
    GUARANTY_PROPERTY: () => {
      const g = doc.parties.guarantors[0];
      return {
        titulo: 'GARANTÍA PROPIETARIA',
        body: `En respaldo del fiel cumplimiento de todas las obligaciones locativas, el garante afecta el inmueble de su propiedad sito en ${g?.legalAddress || '[DIRECCIÓN / MATRÍCULA CATASTRAL EN GARANTÍA]'}, obligándose a no enajenarlo, gravarlo ni disminuir su solvencia patrimonial durante la vigencia del contrato y hasta la total restitución del bien locado.`
      };
    },
    ELECTRONIC_SIGNATURE: (v) => ({
      titulo: 'FIRMA ELECTRÓNICA Y DOMICILIO ELECTRÓNICO',
      body: `Las Partes reconocen y aceptan expresamente que el presente contrato queda perfeccionado mediante firma electrónica, en los términos de los ${v.ccycnRef || 'artículos 286 y 288 del Código Civil y Comercial de la Nación'} y de la ${v.lawRef || 'Ley N.° 25.506 (art. 5)'}. A todos los efectos del presente contrato —incluidas notificaciones, intimaciones y comunicaciones fehacientes—, se tiene por constituido el domicilio electrónico de cada Parte en las direcciones de correo electrónico declaradas, reputándose válidas y subsistentes mientras no se notifique fehacientemente su modificación.`
    })
  };

  doc.clauses.forEach(c => {
    if (!c.enabled) return;
    if (c.clauseId === 'CUSTOM_CLAUSE') {
      if (c.variables?.title || c.variables?.body) {
        clausulas.push({ titulo: (c.variables.title || 'CLÁUSULA ADICIONAL').toUpperCase(), body: c.variables.body || '[COMPLETAR]' });
      }
    } else if (optMap[c.clauseId]) {
      clausulas.push(optMap[c.clauseId](c.variables || {}));
    }
  });

  const bodyNumerado = clausulas.map((cl, idx) => `${ordinalEspanol(idx + 1)} (${cl.titulo}): ${cl.body}`).join('\n\n');

  let anexoTxt = '';
  if (doc.inventory.items.length > 0) {
    anexoTxt = '\n\nANEXO I — INVENTARIO DEL INMUEBLE Y BIENES EN COMODATO:\n' + doc.inventory.items.map((it, i) =>
      `  ${i + 1}. ${it.name} (${catLabels[it.category] || it.category}) — Estado: ${it.condition}${it.loaned ? ' [COMODATO - restitución ' + it.returnNoticeDays + ' días]' : ''}`
    ).join('\n');
  }

  return `${titlesMap[doc.metadata.documentType] || titlesMap.LEASE_RESIDENTIAL}
Doc. N° ${doc.metadata.documentNumber} (v${doc.metadata.version})

En la Ciudad de ${ciudad}, a los ${diaHoy} días del mes de ${mesHoy} del año ${anioHoy}, entre ${loc.fullName}, DNI N° ${locDni}, CUIT/CUIL ${locCuit}, con domicilio en ${loc.legalAddress}, correo electrónico ${loc.email}, en lo sucesivo denominado/a como "LOCADOR/A" por una parte, y por la otra ${inq.fullName}, DNI N° ${inqDni}, CUIT/CUIL ${inqCuit}, con domicilio en el inmueble locado, correo electrónico ${inq.email}, en adelante denominado/a como "LOCATARIO/A", convienen en celebrar el presente contrato de LOCACIÓN, sujeto a las siguientes cláusulas y a las disposiciones del Código Civil y Comercial de la Nación:

${bodyNumerado}${anexoTxt}

En prueba de conformidad, previa lectura y ratificación, se firman ejemplares de un mismo tenor y a un solo efecto, en ${ciudad} a los ${diaHoy} días del mes de ${mesHoy} del año ${anioHoy}.

LOCADOR/A: ${loc.fullName} — DNI ${locDni} — CUIT/CUIL ${locCuit}
Firma: ______________________________

LOCATARIO/A: ${inq.fullName} — DNI ${inqDni} — CUIT/CUIL ${inqCuit}
Firma: ______________________________`;
}

function generarTextoContratoLP() {
  const p = properties.find(x => x.id === contratoPropIdActual);
  if (!p) return;
  const doc = buildContractDocumentJSON(p);
  const texto = renderContractFromJSON(doc);
  const ta = document.getElementById('contrato-lp-texto');
  if (ta) ta.value = texto;
}

function exportarContratoJSON() {
  const p = properties.find(x => x.id === contratoPropIdActual);
  if (!p) return;
  const doc = buildContractDocumentJSON(p);
  const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Contrato_${(p.nombre || 'RentaRent').replace(/[^a-zA-Z0-9_-]/g, '_')}_v${doc.metadata.version}.json`;
  a.click();
  URL.revokeObjectURL(url);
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