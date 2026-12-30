import { AppState } from '../state/appState.js';
import { storageService } from '../storage/storageService.js';
import { toLocalISO, parseLocalDate, calcularNoches, formatFechaAR, getRangoFechas } from '../utils/dateUtils.js';
import { fmtMonto } from '../utils/currencyUtils.js';
import { ordinalEspanol } from '../utils/ordinalUtils.js';
import { CONTRACT_TEMPLATES } from '../contracts/templates/contractTemplates.js';
import { CLAUSE_LIBRARY } from '../contracts/clauses/clauseLibrary.js';
import { DOCUMENT_RENDERER } from '../contracts/generators/documentRenderer.js';
import { calcularRentabilidadReserva, calcularResumenPropiedad } from '../dashboard/financeEngine.js';
import { guestService } from '../guests/guestService.js';
import { inventoryService } from '../inventory/inventoryService.js';
import { ticketService } from '../rentals/ticketService.js';
import { instalarPWA } from '../modules/licensing/licenseService.js';

import { cerrarModal, mostrarAlerta, mostrarConfirmacion, toggleTheme } from './components/modalManager.js';
import { refreshCustomSelects } from './components/customSelect.js';
import {
  switchTab, renderIfActive, poblarSelectsPropiedades, actualizarSelectReservaGasto, poblarSelectAnios,
  onHeaderGlobalSearch, closeHeaderSearch
} from './components/tabRouter.js';
import {
  renderDashboard, renderGiftcards, cambiarPeriodo,
  renderMovimientosAlert, dismissMovimientosAlert,
  renderDashPropSelector, toggleDashPropDropdown, cerrarDashPropDropdown, toggleFavoritaDash,
  toggleGiftcardsCustomize, moverGiftcardPaso, iniciarIntercambioGiftcard,
  abrirModalColorGiftcard, setGiftcardColorMode, onGiftcardCustomColorInput,
  resetGiftcardColor, saveGiftcardColor
} from './components/dashboardView.js';
import {
  abrirModalPropDetalle, renderReservasPropiedad, renderInformePropiedad, renderPropiedades,
  toggleCamposLargoPlazo, calcularMesesContratoPropiedad, recalcularIngresoPotencialLargoPlazo,
  abrirModalPropiedad, guardarPropiedad, editarPropiedad, eliminarPropiedad,
  cambiarEstadoOperativoPropiedad, toggleEstadoPropiedad, guardarTarifaPropiedad,
  renderDetalleLargoPlazo, registrarPagoMensualLP, eliminarPagoMensualLP, mostrarInfoAjusteManual
} from './components/propertiesView.js';
import {
  switchInquilinosSubtab, renderContratosTab, abrirModalRescindirContrato, confirmarRescisionContrato
} from './components/contractsListView.js';
import {
  abrirModalContratoLP, generarTextoContratoLP, guardarCambiosContratoLP, marcarContratoEditadoManualLP,
  toggleBloqueoContratoLP, agregarClausulaAdicionalLP, quitarClausulaAdicionalLP, agregarItemInventarioLP, quitarItemInventarioLP,
  exportarContratoJSON, copiarContratoLP, descargarContratoLP, imprimirContratoLP,
  abrirContratoArchivadoPDF, modificarContratoArchivado, abrirModalPdfContrato, abrirContratoDesdeGiftcard,
  agregarAdjuntosContratoLP, quitarAdjuntoContratoLP, verAdjuntoContratoLP, renderAdjuntosContratoLP,
  abrirMotorContratosLibre, onCambioPropiedadContratoLP
} from './components/contractBuilderView.js';
import {
  renderReservas, irAReservaDesdeDashboard, actualizarTarifaSugeridaReserva, recalcularCostoReservaPorNoches,
  abrirModalReserva, guardarReserva, editarReserva, cancelarReserva, eliminarReserva,
  setTipoPagoReserva, actualizarRestaPagar,
  abrirArchivoTickets, renderArchivoTickets, debouncedRenderArchivoTickets,
  verTicketArchivo, copiarTicketArchivo, eliminarTicketArchivo,
  generarTicketDesdeForm, generarTicketReserva, copiarTicket,
  setTipoPagoTicket, actualizarMontoAnticipoTicket, actualizarPieTicket,
  abrirHistorialReservas, descargarTicketImagen, bajarTicketImagen, copiarTicketImagen,
  renderResCalendario, renderCalendarioPropiedad, cambiarMesCalendario, cambiarMesResCal,
  irAMesAnioCalendario, irAHoyCalendario,
  seleccionarFechaRes, onCambioPropiedadReserva, destacarReservaEnCalendario
} from './components/rentalsView.js';
import { renderGastos, abrirModalGasto, editarGasto, asociarGastoReserva, guardarGasto, eliminarGasto } from './components/expensesView.js';
import {
  aplicarFiltroGlobalFinanzas, ordenarExcelPor, renderFinanzasModulo,
  renderGrillaExcel, debouncedRenderGrillaExcel, exportarExcelCSV
} from './components/financeTableView.js';
import { renderGraficoDashboard, aplicarFiltroEstadisticas, renderTablaMovimientosEstadisticas, ordenarMovimientosEstPor, renderReporte, exportarCSV, exportarPDF } from './components/reportsView.js';
import { cloudSyncService } from '../cloud/cloudSyncService.js';
import {
  abrirModalCloudAuth, switchCloudAuthMode, submitCloudAuth,
  sincronizarNubeManual, cerrarSesionCloud,
  abrirModalIcalSync, renderIcalSyncPanel, copiarUrlExportIcal,
  agregarFeedIcal, sincronizarIcalPropiedad, eliminarFeedIcal
} from './components/cloudSyncView.js';
import {
  renderSettings, applyThemePreference, guardarConfiguracion, exportarBackupOffline, importarBackupOffline
} from './views/settingsView.js';
import {
  renderBilling, renderBillingHistory, refreshBillingLivePreview, toggleSenaBillingRow, precargarDocumentoDesdeReserva,
  precargarDocumentoDesdeLargoPlazo, onCambioCuotaLargoPlazo, onCambioTipoConceptoLP, nuevoDocumentoManual,
  cancelarEdicionDocumento, guardarDocumentoBilling, editarDocumentoBilling, verDocumentoBilling,
  abrirModalTicketBilling, rehacerDocumentoBilling,
  copiarTextoBilling, copiarImagenBilling, enviarWhatsappBilling, switchBillingMobilePane,
  syncBillingQuickPills, seleccionarModoRapidoBilling, seleccionarFormatoBilling,
  descargarImagenBilling, descargarDocumentoBilling, duplicarDocumentoBilling,
  eliminarDocumentoBilling, imprimirFacturaBilling
} from './views/billingView.js';
import {
  abrirVerificacionPropiedad, abrirEspacioCompartido, closeSharedModal, abrirModalPlanAnual
} from './components/sharedSpaceView.js';
import { sharedSpaceService } from '../shared/sharedSpaceService.js';

export function registerLegacyGlobals() {
  const api = {
    // Core & Utils
    toLocalISO, parseLocalDate, calcularNoches, formatFechaAR, getRangoFechas, fmtMonto, ordinalEspanol,
    // Modals & Theme
    cerrarModal, mostrarAlerta, mostrarConfirmacion, toggleTheme, refreshCustomSelects,
    // Navigation & Selects
    switchTab, renderIfActive, poblarSelectsPropiedades, actualizarSelectReservaGasto, poblarSelectAnios,
    onHeaderGlobalSearch, closeHeaderSearch,
    // Dashboard
    renderDashboard, renderGiftcards, cambiarPeriodo,
  renderMovimientosAlert, dismissMovimientosAlert,
    renderDashPropSelector, toggleDashPropDropdown, cerrarDashPropDropdown, toggleFavoritaDash,
    toggleGiftcardsCustomize, moverGiftcardPaso, iniciarIntercambioGiftcard,
    abrirModalColorGiftcard, setGiftcardColorMode, onGiftcardCustomColorInput,
    resetGiftcardColor, saveGiftcardColor,
    // Properties & Largo Plazo
    abrirModalPropDetalle, renderReservasPropiedad, renderInformePropiedad, renderPropiedades,
    toggleCamposLargoPlazo, calcularMesesContratoPropiedad, recalcularIngresoPotencialLargoPlazo,
    abrirModalPropiedad, guardarPropiedad, editarPropiedad, eliminarPropiedad,
    cambiarEstadoOperativoPropiedad, toggleEstadoPropiedad, guardarTarifaPropiedad,
    renderDetalleLargoPlazo, registrarPagoMensualLP, eliminarPagoMensualLP, generarTicketPagoLP, onCambioTipoPagoLP, mostrarInfoAjusteManual,
    switchInquilinosSubtab, renderContratosTab, abrirModalRescindirContrato, confirmarRescisionContrato,
    // Contracts & Inventory
    abrirModalContratoLP, generarTextoContratoLP, guardarCambiosContratoLP, marcarContratoEditadoManualLP, toggleBloqueoContratoLP, agregarClausulaAdicionalLP,
    quitarClausulaAdicionalLP, agregarItemInventarioLP, quitarItemInventarioLP,
    exportarContratoJSON, copiarContratoLP, descargarContratoLP, imprimirContratoLP,
    abrirContratoArchivadoPDF, modificarContratoArchivado, abrirModalPdfContrato, abrirContratoDesdeGiftcard,
    agregarAdjuntosContratoLP, quitarAdjuntoContratoLP, verAdjuntoContratoLP, renderAdjuntosContratoLP,
    abrirMotorContratosLibre, onCambioPropiedadContratoLP,
    // Rentals, Calendar & Tickets
    renderReservas, irAReservaDesdeDashboard, actualizarTarifaSugeridaReserva, recalcularCostoReservaPorNoches,
    abrirModalReserva, guardarReserva, editarReserva, cancelarReserva, eliminarReserva,
    setTipoPagoReserva, actualizarRestaPagar,
    abrirArchivoTickets, renderArchivoTickets, debouncedRenderArchivoTickets,
    verTicketArchivo, copiarTicketArchivo, eliminarTicketArchivo,
    generarTicketDesdeForm, generarTicketReserva, copiarTicket,
    setTipoPagoTicket, actualizarMontoAnticipoTicket, actualizarPieTicket,
    abrirHistorialReservas, descargarTicketImagen, bajarTicketImagen, copiarTicketImagen,
    renderResCalendario, renderCalendarioPropiedad, cambiarMesCalendario, cambiarMesResCal,
  irAMesAnioCalendario, irAHoyCalendario,
    seleccionarFechaRes, onCambioPropiedadReserva, destacarReservaEnCalendario,
    // Expenses
    renderGastos, abrirModalGasto, editarGasto, asociarGastoReserva, guardarGasto, eliminarGasto,
    // Finance & Reports
    aplicarFiltroGlobalFinanzas, ordenarExcelPor, renderFinanzasModulo,
    renderGrillaExcel, debouncedRenderGrillaExcel, exportarExcelCSV,
    renderGraficoDashboard, aplicarFiltroEstadisticas, renderTablaMovimientosEstadisticas, ordenarMovimientosEstPor, renderReporte, exportarCSV, exportarPDF,
    // Licensing & Cloud Sync
    instalarPWA,
    abrirModalCloudAuth, switchCloudAuthMode, submitCloudAuth,
    sincronizarNubeManual, cerrarSesionCloud,
    abrirModalIcalSync, renderIcalSyncPanel, copiarUrlExportIcal,
    agregarFeedIcal, sincronizarIcalPropiedad, eliminarFeedIcal,
    // Shared Spaces & Property Verification
    abrirVerificacionPropiedad, abrirEspacioCompartido, closeSharedModal, abrirModalPlanAnual,
    // Settings & Billing
    renderSettings, applyThemePreference, guardarConfiguracion, exportarBackupOffline, importarBackupOffline,
    renderBilling, renderBillingHistory, refreshBillingLivePreview, toggleSenaBillingRow, precargarDocumentoDesdeReserva,
    precargarDocumentoDesdeLargoPlazo, onCambioCuotaLargoPlazo, onCambioTipoConceptoLP, nuevoDocumentoManual,
    cancelarEdicionDocumento, guardarDocumentoBilling, editarDocumentoBilling, verDocumentoBilling,
    abrirModalTicketBilling, rehacerDocumentoBilling,
    copiarTextoBilling, copiarImagenBilling, enviarWhatsappBilling, switchBillingMobilePane,
    syncBillingQuickPills, seleccionarModoRapidoBilling, seleccionarFormatoBilling,
    descargarImagenBilling, descargarDocumentoBilling, duplicarDocumentoBilling,
    eliminarDocumentoBilling, imprimirFacturaBilling
  };

  Object.assign(window, api);

  window.RentaRent = {
    AppState,
    storageService,
    cloudSyncService,
    guestService,
    inventoryService,
    ticketService,
    CONTRACT_TEMPLATES,
    CLAUSE_LIBRARY,
    DOCUMENT_RENDERER,
    core: { fmtMonto, calcularNoches, formatFechaAR, getRangoFechas, toggleTheme, globalFilter: AppState.filters.globalFilter },
    storage: {
      loadAll: () => AppState.loadAll(),
      saveCore: () => AppState.saveCore(),
      obtenerArchivoTickets: () => ticketService.obtenerArchivoTickets(),
      guardarTicketEnArchivo: (...args) => ticketService.guardarTicketEnArchivo(...args)
    },
    finanzas: { calcularRentabilidadReserva, calcularResumenPropiedad, aplicarFiltroGlobalFinanzas, ordenarExcelPor, renderFinanzasModulo, renderGrillaExcel, exportarExcelCSV },
    ...api
  };
}
