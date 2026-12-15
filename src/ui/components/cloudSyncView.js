import { AppState } from '../../state/appState.js';
import { propertyService } from '../../properties/propertyService.js';
import { cloudSyncService } from '../../cloud/cloudSyncService.js';
import { clearFormErrors, setFieldError, validarEmail } from '../../utils/formValidators.js';
import { cerrarModal, mostrarAlerta, mostrarConfirmacion } from './modalManager.js';
import { poblarSelectsPropiedades, renderIfActive } from './tabRouter.js';
import { renderDashboard } from './dashboardView.js';
import { renderPropiedades, renderReservasPropiedad, renderInformePropiedad } from './propertiesView.js';
import { renderReservas, renderCalendarioPropiedad, onCambioPropiedadReserva, abrirHistorialReservas } from './rentalsView.js';
import { renderContratosTab } from './contractsListView.js';
import { renderGastos } from './expensesView.js';
import { renderFinanzasModulo } from './financeTableView.js';
import { renderGraficoDashboard, renderReporte } from './reportsView.js';

let _authMode = 'login';

export function refreshAllViewsAfterCloudSync() {
  poblarSelectsPropiedades();
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('propiedades', renderPropiedades);
  renderIfActive('reservas', () => {
    if (AppState.ui.inquilinosSubtab === 'contratos') renderContratosTab();
    else renderReservas();
  });
  renderIfActive('gastos', renderGastos);
  renderIfActive('finanzas', renderFinanzasModulo);
  renderIfActive('graficos', renderGraficoDashboard);
  renderIfActive('reportes', renderReporte);

  const propModal = document.getElementById('modal-prop-detalle');
  if (propModal && propModal.classList.contains('open')) {
    if (AppState.ui.propDetalleActualId) renderInformePropiedad(AppState.ui.propDetalleActualId);
    renderCalendarioPropiedad();
    renderReservasPropiedad();
  }
  const histModal = document.getElementById('modal-historial-reservas');
  if (histModal && histModal.classList.contains('open')) {
    abrirHistorialReservas();
  }
  const resModal = document.getElementById('modal-reserva');
  if (resModal && resModal.classList.contains('open')) {
    onCambioPropiedadReserva({ preservePricing: true });
  }
  const icalModal = document.getElementById('modal-ical-sync');
  if (icalModal && icalModal.classList.contains('open')) {
    renderIcalSyncPanel();
  }
  const authModal = document.getElementById('modal-cloud-auth');
  if (authModal && authModal.classList.contains('open')) {
    renderCloudAuthModalBody();
  }
}

function updateHeaderCloudButton(status) {
  const headerBtn = document.getElementById('header-cloud-auth-btn');
  if (headerBtn) {
    if (!status.configured) {
      headerBtn.style.display = 'none';
    } else if (status.syncing) {
      headerBtn.style.display = 'inline-flex';
      headerBtn.textContent = 'Sincronizando...';
      headerBtn.classList.add('is-syncing');
    } else if (status.user) {
      headerBtn.style.display = 'inline-flex';
      headerBtn.textContent = 'Cuenta ✓';
      headerBtn.title = status.user.email ? `Conectado: ${status.user.email}` : 'Nube conectada';
      headerBtn.classList.remove('is-syncing');
      headerBtn.classList.toggle('is-connected', status.online);
    } else {
      headerBtn.style.display = 'inline-flex';
      headerBtn.textContent = 'Iniciar sesión';
      headerBtn.title = 'Iniciar sesión para usar en varios dispositivos';
      headerBtn.classList.remove('is-connected', 'is-syncing');
    }
  }

  const btn = document.getElementById('cloud-sync-btn');
  if (!btn) return;
  if (!status.configured) {
    btn.title = 'Modo Local (Nube no configurada)';
    btn.classList.remove('is-connected', 'is-syncing');
    return;
  }
  if (status.syncing) {
    btn.title = 'Sincronizando con la nube...';
    btn.classList.add('is-syncing');
    return;
  }
  btn.classList.remove('is-syncing');
  if (status.user) {
    btn.title = status.online ? 'Nube conectada' : 'Sin conexión (Offline)';
    btn.classList.toggle('is-connected', status.online);
  } else {
    btn.title = 'Iniciar sesión en la nube';
    btn.classList.remove('is-connected');
  }
}

export function initCloudSyncUI() {
  if (typeof window !== 'undefined') {
    window.onCloudDataApplied = refreshAllViewsAfterCloudSync;
  }
  cloudSyncService.subscribe(updateHeaderCloudButton);
  cloudSyncService.init().catch(() => {});
}

export function switchCloudAuthMode(mode) {
  _authMode = mode === 'signup' ? 'signup' : 'login';
  const btnLogin = document.getElementById('btn-auth-login');
  const btnSignup = document.getElementById('btn-auth-signup');
  const submitBtn = document.getElementById('cloud-auth-submit-btn');
  if (btnLogin) btnLogin.classList.toggle('active', _authMode === 'login');
  if (btnSignup) btnSignup.classList.toggle('active', _authMode === 'signup');
  if (submitBtn) submitBtn.textContent = _authMode === 'signup' ? 'Crear Cuenta en la Nube' : 'Iniciar Sesión';
}

function renderCloudAuthModalBody() {
  const user = cloudSyncService.getUser();
  const loggedOutWrap = document.getElementById('cloud-logged-out-wrap');
  const loggedInWrap = document.getElementById('cloud-logged-in-wrap');
  const emailLbl = document.getElementById('cloud-user-email-lbl');
  const lastSyncLbl = document.getElementById('cloud-last-sync-lbl');

  if (user) {
    if (loggedOutWrap) loggedOutWrap.style.display = 'none';
    if (loggedInWrap) loggedInWrap.style.display = 'block';
    if (emailLbl) emailLbl.textContent = user.email || 'Usuario autenticado';
    const meta = cloudSyncService.getMeta();
    if (lastSyncLbl) {
      lastSyncLbl.textContent = meta.lastSyncAt
        ? new Date(meta.lastSyncAt).toLocaleString('es-AR')
        : 'Aún sin sincronizar';
    }
  } else {
    if (loggedOutWrap) loggedOutWrap.style.display = 'block';
    if (loggedInWrap) loggedInWrap.style.display = 'none';
    switchCloudAuthMode(_authMode);
  }
}

export function abrirModalCloudAuth() {
  clearFormErrors('form-cloud-auth');
  renderCloudAuthModalBody();
  document.getElementById('modal-cloud-auth').classList.add('open');
}

export async function submitCloudAuth(e) {
  e.preventDefault();
  clearFormErrors('form-cloud-auth');

  const email = (document.getElementById('cloud-auth-email')?.value || '').trim();
  const pass = document.getElementById('cloud-auth-pass')?.value || '';

  const eCheck = validarEmail(email);
  if (!eCheck.ok) {
    setFieldError('cloud-auth-email', eCheck.message);
    return;
  }
  if (!pass || pass.length < 6) {
    setFieldError('cloud-auth-pass', 'La contraseña debe tener al menos 6 caracteres.');
    return;
  }

  const btn = document.getElementById('cloud-auth-submit-btn');
  if (btn) btn.disabled = true;
  try {
    const res = _authMode === 'signup'
      ? await cloudSyncService.signUp(eCheck.normalized, pass)
      : await cloudSyncService.signIn(eCheck.normalized, pass);

    if (!res.ok) {
      mostrarAlerta(res.message || 'No se pudo autenticar la cuenta.', 'Error de acceso');
      return;
    }

    if (res.requiresConfirmation) {
      mostrarAlerta(
        'Te enviamos un correo de confirmación. Revisá tu casilla para activar la cuenta y luego iniciá sesión.',
        'Confirmá tu email'
      );
      switchCloudAuthMode('login');
      return;
    }

    renderCloudAuthModalBody();
    refreshAllViewsAfterCloudSync();
    if (res.syncRes && !res.syncRes.ok) {
      mostrarAlerta(
        `Sesión iniciada, pero hubo un problema al sincronizar: ${res.syncRes.message || 'verificá tu conexión'}`,
        'Sincronización pendiente'
      );
    } else {
      mostrarAlerta('Cuenta conectada y datos sincronizados correctamente.', 'Sincronización activa');
    }
  } finally {
    if (btn) btn.disabled = false;
  }
}

export async function sincronizarNubeManual() {
  const res = await cloudSyncService.syncAll(refreshAllViewsAfterCloudSync);
  renderCloudAuthModalBody();
  if (!res.ok) {
    mostrarAlerta(res.message || 'No se pudo sincronizar en este momento (verificá tu conexión).', 'Sincronización');
  } else {
    mostrarAlerta(
      `Datos sincronizados (${res.properties} alojamientos, ${res.bookings} reservas, ${res.expenses} gastos).`,
      'Sincronización completa'
    );
  }
}

export async function cerrarSesionCloud() {
  await cloudSyncService.signOut();
  renderCloudAuthModalBody();
  mostrarAlerta('Sesión cerrada. La app continúa funcionando en modo local offline con los datos guardados en el dispositivo.', 'Sesión cerrada');
}

export async function abrirModalIcalSync(propId = null) {
  const aptProps = propertyService.getTemporarioAptProperties();
  if (aptProps.length === 0) {
    mostrarAlerta(
      'Necesitás al menos un alojamiento activo de modalidad temporaria para configurar la sincronización iCal.',
      'Sin alojamientos temporarios'
    );
    return;
  }

  const sel = document.getElementById('ical-prop-select');
  if (sel) {
    sel.innerHTML = aptProps.map(p => `<option value="${p.id}">${p.nombre} (${p.tipo})</option>`).join('');
    if (propId && aptProps.some(p => p.id === propId)) sel.value = propId;
    if (typeof window.refreshCustomSelects === 'function') window.refreshCustomSelects();
  }

  const user = cloudSyncService.getUser();
  if (user && sel?.value) {
    await cloudSyncService.ensurePropertyToken(sel.value).catch(() => {});
  }

  renderIcalSyncPanel();
  document.getElementById('modal-ical-sync').classList.add('open');
}

export async function renderIcalSyncPanel() {
  const wrap = document.getElementById('ical-sync-content');
  const sel = document.getElementById('ical-prop-select');
  if (!wrap || !sel) return;

  const propId = sel.value;
  const prop = propertyService.getById(propId);
  if (!prop) {
    wrap.innerHTML = '';
    return;
  }

  const user = cloudSyncService.getUser();
  if (!user) {
    wrap.innerHTML = `
      <div class="surface-panel" style="padding:1rem; text-align:center;">
        <div style="font-weight:700; color:var(--text-main); margin-bottom:0.45rem;">Conectá tu cuenta en la nube</div>
        <p style="font-size:0.84rem; color:var(--text-muted); line-height:1.45; margin-bottom:0.9rem;">
          Airbnb, Booking y Vrbo necesitan una URL pública <code>.ics</code> en internet para leer tus fechas y un servidor que importe sus calendarios cada 15 minutos. Iniciá sesión o creá tu cuenta gratuita para activar la sincronización de <strong>${prop.nombre}</strong>.
        </p>
        <button type="button" class="btn btn-primary btn-sm" onclick="cerrarModal('modal-ical-sync'); abrirModalCloudAuth();">☁️ Conectar cuenta RentaRent</button>
      </div>
    `;
    return;
  }

  if (!prop.icalExportToken) {
    await cloudSyncService.ensurePropertyToken(prop.id).catch(() => {});
  }

  const exportUrl = cloudSyncService.getExportUrl(prop);
  const feeds = Array.isArray(prop.icalFeeds) ? prop.icalFeeds : [];

  const feedsHtml = feeds.length === 0
    ? '<div class="empty-state" style="padding:1rem;">Aún no vinculaste calendarios externos de Airbnb, Booking o Vrbo para este alojamiento.</div>'
    : feeds.map(f => {
        const badgeCls = f.last_status === 'ok'
          ? 'status-encurso'
          : (f.last_status === 'error' ? 'status-cancelado' : 'status-proximo');
        const badgeLbl = f.last_status === 'ok' ? 'OK' : (f.last_status === 'error' ? 'Error' : 'Pendiente');
        const lastTime = f.last_synced_at ? new Date(f.last_synced_at).toLocaleString('es-AR') : 'Nunca';
        return `
          <div class="list-card" style="padding:0.75rem;">
            <div class="list-card-header">
              <div style="min-width:0; flex:1;">
                <div class="list-card-title" style="font-size:0.9rem;">${f.canal}${f.nombre && f.nombre !== f.canal ? ' • ' + f.nombre : ''}</div>
                <div class="list-card-sub" style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${f.ical_url}</div>
                <div class="list-card-sub">Última sync: ${lastTime} • Eventos: ${f.events_imported_count || 0}</div>
                ${f.last_error ? `<div class="field-error-msg" style="margin-top:0.25rem;">${f.last_error}</div>` : ''}
              </div>
              <div style="display:flex; flex-direction:column; align-items:flex-end; gap:0.35rem;">
                <span class="status-badge ${badgeCls}">${badgeLbl}</span>
                <button type="button" class="btn btn-danger btn-sm" style="padding:0.2rem 0.45rem;" onclick="eliminarFeedIcal('${f.id}', '${prop.id}')">Quitar</button>
              </div>
            </div>
          </div>
        `;
      }).join('');

  wrap.innerHTML = `
    <div class="surface-panel" style="padding:0.85rem; margin-bottom:0.9rem;">
      <div style="font-size:0.84rem; font-weight:800; color:var(--text-main); margin-bottom:0.35rem;">1. Exportar calendario de RentaRent (.ics)</div>
      <div style="font-size:0.78rem; color:var(--text-muted); margin-bottom:0.55rem; line-height:1.4;">
        Copiá esta URL y pegala en <strong>Importar calendario</strong> dentro de Airbnb, Booking.com o Vrbo para bloquear tus fechas automáticamente:
      </div>
      <div style="display:flex; gap:0.4rem; align-items:center;">
        <input type="text" id="ical-export-url-inp" class="form-control" readonly value="${exportUrl || 'Generando token...'}" style="font-size:0.76rem; font-family:monospace;" />
        <button type="button" class="btn btn-primary btn-sm" onclick="copiarUrlExportIcal(this)">Copiar</button>
      </div>
    </div>

    <div class="surface-panel" style="padding:0.85rem; margin-bottom:0.9rem;">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; margin-bottom:0.65rem; flex-wrap:wrap;">
        <span style="font-size:0.84rem; font-weight:800; color:var(--text-main);">2. Importar calendarios externos (.ics)</span>
        <button type="button" id="btn-ical-sync-now" class="btn btn-secondary btn-sm" onclick="sincronizarIcalPropiedad()">🔄 Sincronizar ahora</button>
      </div>
      <form id="form-ical-feed" onsubmit="agregarFeedIcal(event)" novalidate>
        <div class="form-row">
          <div class="form-group">
            <label>Plataforma</label>
            <select id="ical-feed-canal" class="form-control">
              <option value="Airbnb">Airbnb</option>
              <option value="Booking">Booking</option>
              <option value="Vrbo">Vrbo</option>
              <option value="Otro">Otro</option>
            </select>
          </div>
          <div class="form-group">
            <label>Etiqueta (Opcional)</label>
            <input type="text" id="ical-feed-nombre" class="form-control" placeholder="Ej: Anuncio Principal" />
          </div>
        </div>
        <div class="form-group">
          <label>URL iCal (.ics) de la plataforma</label>
          <input type="url" id="ical-feed-url" class="form-control" placeholder="https://www.airbnb.com/calendar/ical/..." required />
        </div>
        <button type="submit" id="btn-add-ical-feed" class="btn btn-primary btn-full btn-sm">+ Vincular y Sincronizar Calendario</button>
      </form>
      <div class="item-list" style="margin-top:0.85rem;">${feedsHtml}</div>
      <div style="font-size:0.74rem; color:var(--text-muted); margin-top:0.65rem;">
        ⏱️ Los calendarios vinculados se sincronizan automáticamente en la nube cada 15 minutos.
      </div>
    </div>
  `;

  if (typeof window.refreshCustomSelects === 'function') {
    window.refreshCustomSelects(wrap);
  }
}

export function copiarUrlExportIcal(btnEl) {
  const inp = document.getElementById('ical-export-url-inp');
  if (!inp || !inp.value) return;
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(inp.value).then(() => {
      if (btnEl) btnEl.textContent = 'Copiado ✓';
    });
  } else {
    inp.select();
    document.execCommand('copy');
    if (btnEl) btnEl.textContent = 'Copiado ✓';
  }
}

export async function agregarFeedIcal(e) {
  e.preventDefault();
  clearFormErrors('form-ical-feed');
  const propId = document.getElementById('ical-prop-select')?.value;
  const canal = document.getElementById('ical-feed-canal')?.value || 'Airbnb';
  const nombre = (document.getElementById('ical-feed-nombre')?.value || '').trim();
  const icalUrl = (document.getElementById('ical-feed-url')?.value || '').trim();

  if (!/^https?:\/\/.+/i.test(icalUrl)) {
    setFieldError('ical-feed-url', 'Ingresá una URL válida que empiece con https:// o http://');
    return;
  }

  const btn = document.getElementById('btn-add-ical-feed');
  if (btn) { btn.disabled = true; btn.textContent = 'Sincronizando...'; }
  try {
    const res = await cloudSyncService.addIcalFeed(propId, canal, nombre, icalUrl);
    if (!res.ok) {
      mostrarAlerta(res.message || 'No se pudo vincular el calendario.', 'Error iCal');
      return;
    }
    await renderIcalSyncPanel();
    refreshAllViewsAfterCloudSync();
    const s = res.syncRes;
    if (s && s.ok) {
      mostrarAlerta(`Calendario vinculado. Importadas: ${s.imported}, actualizadas: ${s.updated}.`, 'iCal Sincronizado');
    } else if (s && s.message) {
      mostrarAlerta('El calendario se vinculó, pero la primera descarga dio error: ' + s.message, 'Advertencia iCal');
    }
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '+ Vincular y Sincronizar Calendario'; }
  }
}

export async function sincronizarIcalPropiedad() {
  const propId = document.getElementById('ical-prop-select')?.value || null;
  const btn = document.getElementById('btn-ical-sync-now');
  if (btn) { btn.disabled = true; btn.textContent = '🔄 Sincronizando...'; }
  try {
    const res = await cloudSyncService.triggerIcalSync(propId);
    await renderIcalSyncPanel();
    refreshAllViewsAfterCloudSync();
    if (!res.ok) {
      mostrarAlerta(res.message || 'No se pudo sincronizar iCal.', 'Error de sincronización');
    } else {
      mostrarAlerta(
        `Sincronización finalizada (${res.syncedFeeds} feed/s): +${res.imported} nuevas, ${res.updated} actualizadas, ${res.canceled} canceladas.`,
        'Sincronización iCal'
      );
    }
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '🔄 Sincronizar ahora'; }
  }
}

export function eliminarFeedIcal(feedId, propId) {
  mostrarConfirmacion(
    '¿Desvincular este calendario externo? Se quitarán los bloqueos automáticos sin tarifa importados desde este feed (las reservas confirmadas con monto se conservarán).',
    async () => {
      const res = await cloudSyncService.removeIcalFeed(feedId, propId);
      if (!res.ok) {
        mostrarAlerta(res.message || 'No se pudo eliminar el feed.', 'Error');
        return;
      }
      await renderIcalSyncPanel();
      refreshAllViewsAfterCloudSync();
    },
    'Desvincular Calendario'
  );
}
