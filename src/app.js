import { AppState } from './state/appState.js';
import { initLicenciaAndPWA } from './modules/licensing/licenseService.js';
import { initThemeAndDatePickers, initBackHandler, initWheelGuard } from './ui/components/modalManager.js';
import { initCustomSelects } from './ui/components/customSelect.js';
import { initCloudSyncUI } from './ui/components/cloudSyncView.js';
import { registerTabRenderers, switchTab, poblarSelectsPropiedades, poblarSelectAnios } from './ui/components/tabRouter.js';
import { renderDashboard } from './ui/components/dashboardView.js';
import { renderPropiedades } from './ui/components/propertiesView.js';
import { renderReservas } from './ui/components/rentalsView.js';
import { renderContratosTab } from './ui/components/contractsListView.js';
import { renderGastos } from './ui/components/expensesView.js';
import { renderFinanzasModulo } from './ui/components/financeTableView.js';
import { renderGraficoDashboard, renderReporte } from './ui/components/reportsView.js';
import { renderSettings, applyThemePreference } from './ui/views/settingsView.js';
import { renderBilling, nuevoDocumentoManual } from './ui/views/billingView.js';
import { registerLegacyGlobals } from './ui/legacyBridge.js';

registerTabRenderers({
  dashboard: renderDashboard,
  reservas: () => {
    if (AppState.ui.inquilinosSubtab === 'contratos') renderContratosTab();
    else renderReservas();
  },
  gastos: renderGastos,
  propiedades: renderPropiedades,
  reportes: renderReporte,
  graficos: renderGraficoDashboard,
  finanzas: renderFinanzasModulo,
  billing: nuevoDocumentoManual,
  settings: renderSettings
});

registerLegacyGlobals();
initThemeAndDatePickers();
initBackHandler(() => switchTab('dashboard'));
initWheelGuard();
initLicenciaAndPWA();

window.addEventListener('DOMContentLoaded', () => {
  AppState.loadAll();
  if (AppState.settings?.theme) applyThemePreference(AppState.settings.theme);
  poblarSelectsPropiedades();
  poblarSelectAnios();
  initCustomSelects();
  renderDashboard();
  AppState.ui.tabRenderedVersion.dashboard = AppState.ui.dataVersion;
  initCloudSyncUI();
  document.addEventListener('click', (e) => {
    const wrap = document.getElementById('dash-prop-selector');
    const btnProp = document.getElementById('btn-nav-prop-fav');
    const menu = document.getElementById('dash-prop-dropdown-menu');
    if (menu && menu.classList.contains('open') && wrap && !wrap.contains(e.target) && (!btnProp || !btnProp.contains(e.target))) {
      menu.classList.remove('open');
    }
    const sWrap = document.getElementById('header-search-wrap');
    const sRes = document.getElementById('header-search-results');
    if (sRes && sRes.classList.contains('open') && sWrap && !sWrap.contains(e.target)) {
      sRes.classList.remove('open');
    }
  });
});
