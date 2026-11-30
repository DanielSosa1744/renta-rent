import { AppState } from '../state/appState.js';

export function diaEnContratoLargoPlazo(propId, dateStr) {
  if (!propId || !dateStr) return null;
  const p = AppState.properties.find(x => x.id === propId);
  if (!p || p.estadoOperativo === 'archivado' || p.modalidad !== 'largo_plazo') return null;
  const ini = p.fechaInicioContrato || '0000-01-01';
  const fin = p.fechaFinContrato || '9999-12-31';
  return (dateStr >= ini && dateStr <= fin) ? p : null;
}

export function conflictoLargoPlazo(propId, fechaEntrada, fechaSalida) {
  if (!propId || !fechaEntrada || !fechaSalida) return null;
  const p = AppState.properties.find(x => x.id === propId);
  if (!p || p.estadoOperativo === 'archivado' || p.modalidad !== 'largo_plazo') return null;
  const ini = p.fechaInicioContrato || '0000-01-01';
  const fin = p.fechaFinContrato || '9999-12-31';
  if (fechaEntrada <= fin && fechaSalida > ini) {
    return { property: p, ini: p.fechaInicioContrato || '', fin: p.fechaFinContrato || '' };
  }
  return null;
}

export function conflictoReservasEnContrato(propId, fIni, fFin) {
  if (!propId) return [];
  const ini = fIni || '0000-01-01';
  const fin = fFin || '9999-12-31';
  return AppState.bookings.filter(b =>
    b.propertyId === propId &&
    b.estado !== 'cancelado' &&
    b.fechaEntrada <= fin &&
    b.fechaSalida > ini
  );
}

export function validarFechasContratoLP(modalidad, fIni, fFin) {
  if (modalidad === 'largo_plazo' && fIni && fFin && fFin <= fIni) {
    return false;
  }
  return true;
}
