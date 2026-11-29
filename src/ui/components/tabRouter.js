import { AppState } from '../../state/appState.js';
import { formatFechaAR } from '../../utils/dateUtils.js';

let _tabRenderers = {};

export function registerTabRenderers(renderersMap) {
  _tabRenderers = renderersMap || {};
}

export function switchTab(tabId, btnEl) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));

  const tabEl = document.getElementById('tab-' + tabId);
  if (tabEl) tabEl.classList.add('active');
  AppState.ui.activeTab = tabId;

  if (btnEl) {
    btnEl.classList.add('active');
  } else {
    const navBtns = document.querySelectorAll('.nav-item');
    const tabNames = ['dashboard', 'reservas', 'gastos', 'propiedades', 'reportes'];
    const idx = tabNames.indexOf(tabId);
    if (idx !== -1 && navBtns[idx]) navBtns[idx].classList.add('active');
  }

  if (AppState.ui.tabRenderedVersion[tabId] === AppState.ui.dataVersion) return;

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
  const propBookings = AppState.bookings.filter(b => b.propertyId === propId);
  propBookings.forEach(b => {
    html += `<option value="${b.id}">Reserva: ${b.huesped || 'Huésped'} (${formatFechaAR(b.fechaEntrada)} a ${formatFechaAR(b.fechaSalida)})</option>`;
  });
  resSel.innerHTML = html;
}

export function poblarSelectsPropiedades() {
  const selects = ['res-propiedad', 'gas-propiedad', 'filtro-reserva-prop', 'filtro-gasto-prop', 'rep-prop', 'fin-prop-filtro'];
  selects.forEach(id => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const val = sel.value;
    let html = (id.startsWith('filtro') || id.startsWith('rep') || id.startsWith('fin')) ? '<option value="">Todas las propiedades</option>' : '';
    AppState.properties.forEach(p => {
      html += `<option value="${p.id}">${p.nombre} (${p.tipo})</option>`;
    });
    sel.innerHTML = html;
    if (val) sel.value = val;
  });
  actualizarSelectReservaGasto();
}

export function poblarSelectAnios() {
  const repSel = document.getElementById('rep-anio');
  if (!repSel) return;
  const currentYear = new Date().getFullYear();
  let html = '';
  for (let y = currentYear; y >= currentYear - 3; y--) {
    html += `<option value="${y}">${y}</option>`;
  }
  repSel.innerHTML = html;
}
