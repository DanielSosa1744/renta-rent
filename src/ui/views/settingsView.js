import { STORAGE_KEYS } from '../../config/constants.js';
import { AppState } from '../../state/appState.js';
import { storageService } from '../../storage/storageService.js';
import { validarEmail, validarTelefono, validarCuit } from '../../utils/formValidators.js';
import { mostrarAlerta, mostrarConfirmacion } from '../components/modalManager.js';
import { poblarSelectsPropiedades } from '../components/tabRouter.js';
import { sharedSpaceService } from '../../shared/sharedSpaceService.js';

export function applyThemePreference(themePref) {
  const pref = ['light', 'dark', 'auto'].includes(themePref) ? themePref : 'dark';
  let useLight = pref === 'light';
  if (pref === 'auto' && window.matchMedia) {
    useLight = window.matchMedia('(prefers-color-scheme: light)').matches;
  }
  document.body.classList.toggle('light-mode', useLight);
  storageService.save(STORAGE_KEYS.THEME, useLight ? 'light' : 'dark');
  const btn = document.getElementById('theme-toggle-btn');
  if (btn) btn.textContent = useLight ? '🌙 Modo Oscuro' : '☀️ Modo Claro';
}

export function renderSettings() {
  const container = document.getElementById('settings-view-root');
  if (!container) return;

  const s = AppState.settings || {};
  const owner = s.owner || {};
  const fiscal = s.fiscal || {};
  const print = s.print || {};

  container.innerHTML = `
    <div class="card">
      <div class="card-title">
        <span>⚙️ Configuración</span>
        <div style="display:flex; gap:0.4rem; flex-wrap:wrap;">
          <button id="cloud-sync-btn" type="button" class="btn btn-secondary btn-sm cloud-sync-btn" onclick="abrirModalCloudAuth()">☁️ Nube</button>
          <button id="theme-toggle-btn" type="button" class="btn btn-secondary btn-sm" onclick="toggleTheme()">${document.body.classList.contains('light-mode') ? '🌙 Modo Oscuro' : '☀️ Modo Claro'}</button>
          <button type="button" class="btn btn-secondary btn-sm" onclick="switchTab('dashboard')">&larr; Volver</button>
        </div>
      </div>

      <div class="settings-grid">
        <div class="settings-section">
          <h3 class="settings-section-title">Apariencia y Moneda</h3>
          <div class="form-row">
            <div class="form-group">
              <label for="cfg-theme">Tema visual</label>
              <select id="cfg-theme" class="form-control">
                <option value="dark" ${s.theme === 'dark' ? 'selected' : ''}>Oscuro</option>
                <option value="light" ${s.theme === 'light' ? 'selected' : ''}>Claro</option>
                <option value="auto" ${s.theme === 'auto' ? 'selected' : ''}>Automático (sistema)</option>
              </select>
            </div>
            <div class="form-group">
              <label for="cfg-currency">Moneda principal</label>
              <select id="cfg-currency" class="form-control">
                <option value="ARS" ${s.currency === 'ARS' ? 'selected' : ''}>ARS ($) - Peso Argentino</option>
                <option value="USD" ${s.currency === 'USD' ? 'selected' : ''}>USD (US$) - Dólar Estadounidense</option>
                <option value="EUR" ${s.currency === 'EUR' ? 'selected' : ''}>EUR (€) - Euro</option>
                <option value="UYU" ${s.currency === 'UYU' ? 'selected' : ''}>UYU ($U) - Peso Uruguayo</option>
                <option value="CLP" ${s.currency === 'CLP' ? 'selected' : ''}>CLP ($) - Peso Chileno</option>
                <option value="MXN" ${s.currency === 'MXN' ? 'selected' : ''}>MXN (MX$) - Peso Mexicano</option>
              </select>
            </div>
          </div>
        </div>

        <div class="settings-section">
          <h3 class="settings-section-title">Datos del Propietario</h3>
          <div class="form-row">
            <div class="form-group">
              <label for="cfg-owner-nombre">Nombre / Razón Social</label>
              <input type="text" id="cfg-owner-nombre" class="form-control" value="${(owner.nombre || '').replace(/"/g, '&quot;')}" placeholder="Ej: Juan Pérez / Alquileres Sur" />
            </div>
            <div class="form-group">
              <label for="cfg-owner-telefono">Teléfono de contacto</label>
              <input type="text" id="cfg-owner-telefono" class="form-control" value="${(owner.telefono || '').replace(/"/g, '&quot;')}" placeholder="Ej: +54 9 11 1234-5678" />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="cfg-owner-email">Email de contacto</label>
              <input type="email" id="cfg-owner-email" class="form-control" value="${(owner.email || '').replace(/"/g, '&quot;')}" placeholder="Ej: contacto@miempresa.com" />
            </div>
            <div class="form-group">
              <label for="cfg-owner-direccion">Dirección comercial / legal</label>
              <input type="text" id="cfg-owner-direccion" class="form-control" value="${(owner.direccion || '').replace(/"/g, '&quot;')}" placeholder="Ej: Av. Libertador 1200, CABA" />
            </div>
          </div>
        </div>

        <div class="settings-section">
          <h3 class="settings-section-title">Datos Fiscales</h3>
          <div class="form-row">
            <div class="form-group">
              <label for="cfg-fiscal-cuit">CUIT / CUIL / ID Fiscal</label>
              <input type="text" id="cfg-fiscal-cuit" class="form-control" value="${(fiscal.cuit || '').replace(/"/g, '&quot;')}" placeholder="Ej: 20-12345678-9" />
            </div>
            <div class="form-group">
              <label for="cfg-fiscal-iva">Condición frente al IVA</label>
              <select id="cfg-fiscal-iva" class="form-control">
                <option value="Monotributo" ${fiscal.condicionIva === 'Monotributo' ? 'selected' : ''}>Monotributo</option>
                <option value="Responsable Inscripto" ${fiscal.condicionIva === 'Responsable Inscripto' ? 'selected' : ''}>Responsable Inscripto</option>
                <option value="Exento" ${fiscal.condicionIva === 'Exento' ? 'selected' : ''}>IVA Exento</option>
                <option value="Consumidor Final" ${fiscal.condicionIva === 'Consumidor Final' ? 'selected' : ''}>Consumidor Final / Particular</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="cfg-fiscal-pv">Punto de Venta</label>
              <input type="text" id="cfg-fiscal-pv" class="form-control" value="${(fiscal.puntoVenta || '0001').replace(/"/g, '&quot;')}" placeholder="0001" maxlength="5" />
            </div>
            <div class="form-group">
              <label for="cfg-fiscal-iibb">Ingresos Brutos (opcional)</label>
              <input type="text" id="cfg-fiscal-iibb" class="form-control" value="${(fiscal.ingresosBrutos || '').replace(/"/g, '&quot;')}" placeholder="N° de inscripción" />
            </div>
          </div>
        </div>

        <div class="settings-section">
          <h3 class="settings-section-title">Preferencias de Impresión y Tickets</h3>
          <div class="form-row">
            <div class="form-group">
              <label for="cfg-print-paper">Formato de impresión</label>
              <select id="cfg-print-paper" class="form-control">
                <option value="a4" ${print.paperSize === 'a4' ? 'selected' : ''}>Hoja A4 (Estándar)</option>
                <option value="ticket80" ${print.paperSize === 'ticket80' ? 'selected' : ''}>Ticket Térmico 80mm</option>
              </select>
            </div>
            <div class="form-group" style="display:flex; align-items:center; gap:0.5rem; padding-top:1.4rem;">
              <input type="checkbox" id="cfg-print-logo" ${print.includeLogo !== false ? 'checked' : ''} style="width:18px; height:18px;" />
              <label for="cfg-print-logo" style="margin:0; cursor:pointer;">Incluir logo de RentaRent en documentos</label>
            </div>
          </div>
          <div class="form-group">
            <label for="cfg-print-footer">Pie de página predeterminado</label>
            <input type="text" id="cfg-print-footer" class="form-control" value="${(print.defaultFooter || '').replace(/"/g, '&quot;')}" placeholder="Mensaje al pie de tickets y facturas" />
          </div>
        </div>
      </div>

      <div style="display:flex; justify-content:flex-end; margin-top:1rem;">
        <button type="button" class="btn btn-primary" onclick="guardarConfiguracion()">Guardar Configuración</button>
      </div>
    </div>

    <div class="card">
      <div class="card-title">
        <span>💾 Respaldos Locales (100% Offline)</span>
      </div>
      <p style="font-size:0.86rem; color:var(--text-muted); margin-bottom:0.85rem;">
        Exportá toda tu base de datos (alojamientos, reservas, gastos, contratos, tickets y configuración) en un archivo JSON para resguardo o transferencia entre dispositivos.
      </p>
      <div style="display:flex; gap:0.6rem; flex-wrap:wrap;">
        <button type="button" class="btn btn-primary btn-sm" onclick="exportarBackupOffline()">⬇️ Exportar Backup JSON</button>
        <label class="btn btn-secondary btn-sm" style="cursor:pointer; margin:0;">
          ⬆️ Restaurar Backup JSON
          <input type="file" id="cfg-backup-file" accept=".json,application/json" style="display:none;" onchange="importarBackupOffline(this)" />
        </label>
      </div>
    </div>

    <div class="card">
      <div class="card-title">
        <span style="display:inline-flex;align-items:center;gap:8px;">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
          Accesos de la plataforma
        </span>
      </div>
      <p style="font-size:0.86rem; color:var(--text-muted); margin-bottom:0.85rem;">
        Abrí la portada pública de RentaRent o accedé a herramientas adicionales de tu cuenta.
      </p>
      <div style="display:flex; gap:0.6rem; flex-wrap:wrap; align-items:center;">
        <a href="index.html?landing=1" target="_blank" rel="noopener" class="btn btn-secondary btn-sm" style="display:inline-flex;align-items:center;gap:6px;text-decoration:none;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
          Abrir Landing Page
        </a>
        <span id="cfg-admin-access-slot"></span>
      </div>
    </div>
  `;

  if (typeof window.refreshCustomSelects === 'function') window.refreshCustomSelects();

  if (typeof sharedSpaceService !== 'undefined' && typeof sharedSpaceService.checkIsAdmin === 'function') {
    sharedSpaceService.checkIsAdmin().then((isAdmin) => {
      const slot = document.getElementById('cfg-admin-access-slot');
      if (!slot || !isAdmin) return;
      slot.innerHTML = `
        <a href="admin.html" target="_blank" rel="noopener" class="btn btn-primary btn-sm" style="display:inline-flex;align-items:center;gap:6px;text-decoration:none;">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>
          Panel de Administración
        </a>
      `;
    }).catch(() => {});
  }
}

export function guardarConfiguracion() {
  const emailVal = (document.getElementById('cfg-owner-email')?.value || '').trim();
  const telVal = (document.getElementById('cfg-owner-telefono')?.value || '').trim();
  const cuitVal = (document.getElementById('cfg-fiscal-cuit')?.value || '').trim();

  if (emailVal) {
    const vEmail = validarEmail(emailVal);
    if (!vEmail.ok) {
      mostrarAlerta(vEmail.message, 'Email inválido');
      return;
    }
  }
  if (telVal) {
    const vTel = validarTelefono(telVal);
    if (!vTel.ok) {
      mostrarAlerta(vTel.message, 'Teléfono inválido');
      return;
    }
  }
  if (cuitVal && /^\d[\d-]{9,12}$/.test(cuitVal)) {
    const vCuit = validarCuit(cuitVal);
    if (!vCuit.ok) {
      mostrarAlerta(vCuit.message, 'CUIT/CUIL inválido');
      return;
    }
  }

  const nextSettings = {
    theme: document.getElementById('cfg-theme')?.value || 'dark',
    currency: document.getElementById('cfg-currency')?.value || 'ARS',
    owner: {
      nombre: (document.getElementById('cfg-owner-nombre')?.value || '').trim(),
      telefono: telVal,
      email: emailVal,
      direccion: (document.getElementById('cfg-owner-direccion')?.value || '').trim()
    },
    fiscal: {
      cuit: cuitVal,
      condicionIva: document.getElementById('cfg-fiscal-iva')?.value || 'Monotributo',
      puntoVenta: (document.getElementById('cfg-fiscal-pv')?.value || '0001').trim(),
      ingresosBrutos: (document.getElementById('cfg-fiscal-iibb')?.value || '').trim()
    },
    print: {
      paperSize: document.getElementById('cfg-print-paper')?.value || 'a4',
      includeLogo: Boolean(document.getElementById('cfg-print-logo')?.checked),
      defaultFooter: (document.getElementById('cfg-print-footer')?.value || '').trim()
    }
  };

  AppState.saveSettings(nextSettings);
  storageService.save(STORAGE_KEYS.TICKET_FOOTER, nextSettings.print.defaultFooter);
  storageService.save(STORAGE_KEYS.LOCADOR, {
    nombre: nextSettings.owner.nombre,
    telefono: nextSettings.owner.telefono,
    email: nextSettings.owner.email,
    domicilio: nextSettings.owner.direccion,
    cuit: nextSettings.fiscal.cuit
  });

  applyThemePreference(nextSettings.theme);
  if (typeof window.renderDashboard === 'function') window.renderDashboard();
  mostrarAlerta('La configuración se guardó correctamente.', 'Configuración actualizada');
}

export function exportarBackupOffline() {
  const snapshot = storageService.backup();
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `RentaRent-Backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function importarBackupOffline(inputEl) {
  const file = inputEl?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || ''));
      if (!parsed || typeof parsed.data !== 'object') {
        mostrarAlerta('El archivo seleccionado no es un respaldo válido de RentaRent.', 'Error de backup');
        return;
      }
      mostrarConfirmacion(
        '¿Restaurar este respaldo? Se reemplazarán los datos actuales del dispositivo.',
        () => {
          storageService.restore(parsed);
          AppState.loadAll();
          poblarSelectsPropiedades();
          applyThemePreference(AppState.settings?.theme || 'dark');
          renderSettings();
          if (typeof window.renderDashboard === 'function') window.renderDashboard();
          mostrarAlerta('Backup restaurado correctamente.', 'Restauración completa');
        },
        'Restaurar Backup'
      );
    } catch {
      mostrarAlerta('No se pudo leer el archivo JSON seleccionado.', 'Error de lectura');
    } finally {
      inputEl.value = '';
    }
  };
  reader.readAsText(file);
}
