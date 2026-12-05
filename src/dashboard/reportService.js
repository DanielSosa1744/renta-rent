import { CHART_JS_CDN } from '../config/constants.js';
import { AppState } from '../state/appState.js';
import { formatFechaAR, toLocalISO } from '../utils/dateUtils.js';
import { downloadBlob } from '../utils/domUtils.js';

let _chartJsLoadPromise = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

export function cargarChartJS() {
  if (typeof window.Chart !== 'undefined') return Promise.resolve();
  if (_chartJsLoadPromise) return _chartJsLoadPromise;
  _chartJsLoadPromise = loadScript('js/vendor/chart.umd.min.js')
    .catch(() => loadScript(CHART_JS_CDN))
    .catch((err) => {
      _chartJsLoadPromise = null;
      throw err;
    });
  return _chartJsLoadPromise;
}

export function exportarReporteCSV() {
  const propMap = new Map(AppState.properties.map(x => [x.id, x]));
  let csv = '\uFEFFTipo;ID;Propiedad;FechaEntrada/Fecha;FechaSalida/Cat;Canal/Detalle;Importe\r\n';
  AppState.bookings
    .filter(b => b.estado !== 'cancelado')
    .forEach(b => {
      const p = propMap.get(b.propertyId);
      csv += 'Reserva;' + b.id + ';"' + (p ? p.nombre : '') + '";' + formatFechaAR(b.fechaEntrada) + ';' + formatFechaAR(b.fechaSalida) + ';' + b.canal + ';' + b.importeCobrado + '\r\n';
    });
  AppState.expenses.forEach(e => {
    const p = propMap.get(e.propertyId);
    csv += 'Gasto;' + e.id + ';"' + (p ? p.nombre : '') + '";' + formatFechaAR(e.fecha) + ';"' + e.categoria + '";"' + (e.descripcion || '') + '";' + e.importe + '\r\n';
  });
  downloadBlob(csv, 'Reporte_RentaRent_' + toLocalISO() + '.csv', 'text/csv;charset=utf-8;');
}

export function exportarPDF() {
  window.print();
}
