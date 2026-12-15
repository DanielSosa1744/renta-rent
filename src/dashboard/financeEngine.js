import { AppState } from '../state/appState.js';
import { propertyService } from '../properties/propertyService.js';
import { billingService } from '../services/billingService.js';
import { calcularNoches, formatFechaAR, getRangoFechas, toLocalISO } from '../utils/dateUtils.js';
import { downloadBlob } from '../utils/domUtils.js';

export function calcularRentabilidadReserva(reservaId, bookingMap, expByBookingMap) {
  const b = bookingMap ? bookingMap.get(reservaId) : AppState.bookings.find(x => x.id === reservaId);
  if (!b) return { bruto: 0, comisiones: 0, limpieza: 0, otrosGastos: 0, totalGastos: 0, neto: 0, margen: 0 };

  const bruto = b.estado === 'cancelado' ? 0 : (b.importeCobrado || 0);
  const relExpenses = expByBookingMap
    ? (expByBookingMap.get(reservaId) || [])
    : AppState.expenses.filter(e => e.bookingId === reservaId);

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

export function calcularResumenPropiedad(propId, desde, hasta, diasPeriodo = 30) {
  const res = AppState.bookings.filter(
    b => b.propertyId === propId &&
      b.estado !== 'cancelado' &&
      b.fechaEntrada >= desde &&
      b.fechaEntrada <= hasta
  );
  const gas = AppState.expenses.filter(e => e.propertyId === propId && e.fecha >= desde && e.fecha <= hasta);

  let nochesOcupadas = 0;
  let ingresosTemporarios = 0;
  let comisiones = 0;
  res.forEach(b => {
    nochesOcupadas += calcularNoches(b.fechaEntrada, b.fechaSalida);
    ingresosTemporarios += (b.importeCobrado || 0);
  });
  (AppState.billingDocuments || []).forEach(d => {
    if (
      d.propertyId === propId &&
      billingService.isRefund(d) &&
      d.estado !== 'Anulado' &&
      (!desde || (d.fechaEmision || '') >= desde) &&
      (!hasta || (d.fechaEmision || '') <= hasta)
    ) {
      ingresosTemporarios -= billingService.getRefundAmount(d);
    }
  });

  const prop = propertyService.getById(propId);
  const ymDesde = (desde || '').substring(0, 7);
  const ymHasta = (hasta || '').substring(0, 7);
  const pagosLP = propertyService.getAllMonthlyPayments(prop).filter(pg => {
    const mes = pg.mes || (pg.fechaPago ? pg.fechaPago.substring(0, 7) : '');
    if (!mes) return false;
    return (!ymDesde || mes >= ymDesde) && (!ymHasta || mes <= ymHasta);
  });
  const ingresosContractuales = pagosLP.reduce((s, pg) => s + (pg.monto || 0), 0);
  const ingresosBrutos = ingresosTemporarios + ingresosContractuales;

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
    ingresosBrutos, ingresosTemporarios, ingresosContractuales, cobrosContractuales: pagosLP.length,
    comisiones, ingresosNetos,
    gastosTotales, gastosPorCategoria,
    balanceNeto, rentabilidadPct
  };
}

export function exportarExcelCSVData(propFiltro = '', canalFiltro = '') {
  const gf = AppState.filters.globalFilter;
  const rango = getRangoFechas(gf.preset, gf.desde, gf.hasta);
  const propMap = new Map(AppState.properties.map(x => [x.id, x]));
  const bookMap = new Map();
  const expByBooking = new Map();
  AppState.expenses.forEach(e => {
    if (!e.bookingId) return;
    let arr = expByBooking.get(e.bookingId);
    if (!arr) { arr = []; expByBooking.set(e.bookingId, arr); }
    arr.push(e);
  });

  const rows = AppState.bookings
    .filter(b => b.fechaEntrada >= rango.desde && b.fechaEntrada <= rango.hasta)
    .filter(b => !propFiltro || b.propertyId === propFiltro)
    .filter(b => !canalFiltro || b.canal === canalFiltro);

  let csv = '\uFEFFFecha;Propiedad;Huésped;Canal;Check-in;Check-out;Noches;Ingreso;Gasto;Resultado;Estado\r\n';
  rows.forEach(b => {
    bookMap.set(b.id, b);
    const p = propMap.get(b.propertyId);
    const esCancelada = b.estado === 'cancelado';
    const rent = calcularRentabilidadReserva(b.id, bookMap, expByBooking);
    const noches = esCancelada ? 0 : calcularNoches(b.fechaEntrada, b.fechaSalida);
    const total = b.costoTotal || b.importeCobrado || 0;
    const pagado = esCancelada ? 0 : (b.importeCobrado || 0);
    const estado = esCancelada ? 'Cancelado' : ((total > 0 && pagado < total) ? 'Seña' : 'Pagado');
    const propLabel = p ? (p.estadoOperativo === 'archivado' ? `${p.nombre} (Archivado)` : p.nombre) : 'Propiedad';
    csv += `${formatFechaAR(b.fechaEntrada)};"${propLabel}";"${b.huesped || 'Sin nombre'}";${b.canal};${formatFechaAR(b.fechaEntrada)};${formatFechaAR(b.fechaSalida)};${noches};${pagado};${rent.totalGastos};${pagado - rent.totalGastos};${estado}\r\n`;
  });

  downloadBlob(csv, `Planilla_Finanzas_RentaRent_${toLocalISO()}.csv`, 'text/csv;charset=utf-8;');
}
