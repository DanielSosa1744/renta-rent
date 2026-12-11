import { AppState } from '../../state/appState.js';
import { formatFechaAR } from '../../utils/dateUtils.js';

let _tabRenderers = {};

export function registerTabRenderers(renderersMap) {
  _tabRenderers = renderersMap || {};
}

export function switchTab(tabId, btnEl) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-item, .header-nav-item').forEach(el => el.classList.remove('active'));

  const tabEl = document.getElementById('tab-' + tabId);
  if (tabEl) tabEl.classList.add('active');
  AppState.ui.activeTab = tabId;

  if (btnEl) {
    btnEl.classList.add('active');
  } else {
    document.querySelectorAll('.header-nav-item, .nav-item').forEach(btn => {
      if (btn.dataset && btn.dataset.tab === tabId) btn.classList.add('active');
    });
  }

  if (tabId !== 'billing' && AppState.ui.tabRenderedVersion[tabId] === AppState.ui.dataVersion) return;

  const fn = _tabRenderers[tabId];
  if (typeof fn === 'function') fn();
  AppState.ui.tabRenderedVersion[tabId] = AppState.ui.dataVersion;
}

export function renderIfActive(tabId, fn) {
  const el = document.getElementById('tab-' + tabId);
  if (el && el.classList.contains('active') && typeof fn === 'function') {
    fn();
    AppState.ui.tabRenderedVersion[tabId] = AppState.ui.dataVersion;
  }
}

export function actualizarSelectReservaGasto() {
  const propSel = document.getElementById('gas-propiedad');
  const resSel = document.getElementById('gas-reserva');
  if (!propSel || !resSel) return;
  const propId = propSel.value;
  let html = '<option value="">-- Gasto General de Propiedad --</option>';
  const propBookings = AppState.bookings.filter(b => b.propertyId === propId && b.estado !== 'cancelado');
  propBookings.forEach(b => {
    html += `<option value="${b.id}">Reserva: ${b.huesped || 'Huésped'} (${formatFechaAR(b.fechaEntrada)} a ${formatFechaAR(b.fechaSalida)})</option>`;
  });
  resSel.innerHTML = html;
  if (typeof window.refreshCustomSelects === 'function') window.refreshCustomSelects();
}

export function poblarSelectsPropiedades() {
  const selects = ['res-propiedad', 'gas-propiedad', 'filtro-reserva-prop', 'filtro-gasto-prop', 'rep-prop', 'fin-prop-filtro'];
  selects.forEach(id => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const val = sel.value;
    const isFilterOrReport = id.startsWith('filtro') || id.startsWith('rep') || id.startsWith('fin');
    let html = isFilterOrReport ? '<option value="">Todas las propiedades</option>' : '';

    AppState.properties.forEach(p => {
      const esArchivado = p.estadoOperativo === 'archivado';
      const esMant = p.estadoOperativo === 'mantenimiento';
      const esContrato = p.modalidad === 'largo_plazo';

      if (id === 'res-propiedad') {
        if (esArchivado) return;
        if (esContrato) {
          html += `<option value="${p.id}" disabled data-contract="true">${p.nombre} (${p.tipo}) (Contrato)</option>`;
        } else if (esMant) {
          html += `<option value="${p.id}" disabled data-maint="true">${p.nombre} (${p.tipo}) (Mantenimiento)</option>`;
        } else {
          html += `<option value="${p.id}">${p.nombre} (${p.tipo})</option>`;
        }
      } else if (id === 'filtro-reserva-prop') {
        if (esArchivado) return;
        if (esContrato) {
          html += `<option value="${p.id}" disabled data-contract="true">${p.nombre} (${p.tipo}) (Contrato)</option>`;
        } else if (esMant) {
          html += `<option value="${p.id}">${p.nombre} (${p.tipo}) (Mantenimiento)</option>`;
        } else {
          html += `<option value="${p.id}">${p.nombre} (${p.tipo})</option>`;
        }
      } else if (id === 'gas-propiedad') {
        if (esArchivado) return;
        html += `<option value="${p.id}">${p.nombre} (${p.tipo})${esMant ? ' (Mantenimiento)' : ''}</option>`;
      } else {
        const suffix = esArchivado ? ' (Archivado)' : (esMant ? ' (Mantenimiento)' : '');
        html += `<option value="${p.id}">${p.nombre} (${p.tipo})${suffix}</option>`;
      }
    });

    sel.innerHTML = html;
    if (val && Array.from(sel.options).some(o => o.value === val && !o.disabled)) {
      sel.value = val;
    } else if (!isFilterOrReport) {
      const firstEnabled = Array.from(sel.options).find(o => !o.disabled);
      if (firstEnabled) sel.value = firstEnabled.value;
    }
  });
  actualizarSelectReservaGasto();
  if (typeof window.refreshCustomSelects === 'function') window.refreshCustomSelects();
}

export function poblarSelectAnios() {
  const repSel = document.getElementById('rep-anio');
  if (!repSel) return;
  const currentYear = new Date().getFullYear();
  let maxYear = currentYear + 5;
  let minYear = currentYear - 5;
  AppState.bookings.forEach(b => {
    const y = parseInt((b.fechaEntrada || '').slice(0, 4), 10);
    if (Number.isFinite(y)) {
      if (y > maxYear) maxYear = y;
      if (y < minYear) minYear = y;
    }
  });
  let html = '';
  for (let y = maxYear; y >= minYear; y--) {
    html += `<option value="${y}" ${y === currentYear ? 'selected' : ''}>${y}</option>`;
  }
  repSel.innerHTML = html;
  if (typeof window.refreshCustomSelects === 'function') window.refreshCustomSelects();
}

export function closeHeaderSearch() {
  const resEl = document.getElementById('header-search-results');
  if (resEl) resEl.classList.remove('open');
}

export function onHeaderGlobalSearch(rawQuery) {
  const resEl = document.getElementById('header-search-results');
  if (!resEl) return;
  const q = String(rawQuery || '').trim().toLowerCase();
  if (!q) {
    resEl.classList.remove('open');
    resEl.innerHTML = '';
    return;
  }

  const propMatches = AppState.properties
    .filter(p => p.estadoOperativo !== 'archivado' && (
      (p.nombre || '').toLowerCase().includes(q) ||
      (p.direccion || '').toLowerCase().includes(q)
    ))
    .slice(0, 4);

  const propMap = new Map(AppState.properties.map(p => [p.id, p]));
  const bookMatches = AppState.bookings
    .filter(b => {
      const p = propMap.get(b.propertyId);
      const hay = `${b.huesped || ''} ${b.canal || ''} ${p ? p.nombre : ''}`.toLowerCase();
      return hay.includes(q);
    })
    .sort((a, b) => (b.fechaEntrada || '').localeCompare(a.fechaEntrada || ''))
    .slice(0, 6);

  if (propMatches.length === 0 && bookMatches.length === 0) {
    resEl.innerHTML = '<div class="header-search-item" style="color:var(--text-muted);cursor:default;">Sin resultados para "' + q.replace(/</g, '&lt;') + '"</div>';
    resEl.classList.add('open');
    return;
  }

  let html = '';
  propMatches.forEach(p => {
    html += `<div class="header-search-item" onclick="closeHeaderSearch(); abrirModalPropDetalle('${p.id}')"><span>🏠 <strong>${p.nombre}</strong></span><span style="font-size:0.74rem;color:var(--text-muted);">${p.tipo || 'Alojamiento'}</span></div>`;
  });
  bookMatches.forEach(b => {
    const p = propMap.get(b.propertyId);
    html += `<div class="header-search-item" onclick="closeHeaderSearch(); irAReservaDesdeDashboard('${b.id}')"><span>📅 <strong>${b.huesped || b.canal || 'Reserva'}</strong> • ${p ? p.nombre : ''}</span><span style="font-size:0.74rem;color:var(--text-muted);">${formatFechaAR(b.fechaEntrada)}</span></div>`;
  });
  resEl.innerHTML = html;
  resEl.classList.add('open');
}
