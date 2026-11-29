import { toLocalISO } from '../utils/dateUtils.js';

export function migrateProperties(props = []) {
  return (Array.isArray(props) ? props : []).map(p => ({
    activa: true,
    tarifaBase: 0,
    notas: '',
    ...p
  }));
}

export function migrateBookings(bookings = []) {
  return (Array.isArray(bookings) ? bookings : []).map(b => ({
    estado: 'confirmada',
    ...b
  }));
}

export function createSeedData() {
  const mesActual = toLocalISO().substring(0, 7);

  const properties = [
    { id: 'prop_1', nombre: 'Depto Centro 2B', direccion: 'Av. Libertador 1200, 2B', tipo: 'Apartamento', activa: true, tarifaBase: 0, notas: '' },
    { id: 'prop_2', nombre: 'Loft Palermo Soho', direccion: 'Honduras 4850', tipo: 'Loft', activa: true, tarifaBase: 0, notas: '' },
    { id: 'prop_3', nombre: 'Cabaña del Lago', direccion: 'Ruta 40 Km 12', tipo: 'Cabaña', activa: true, tarifaBase: 0, notas: '' },
    { id: 'prop_4', nombre: 'Studio Recoleta', direccion: 'Av. Alvear 1890', tipo: 'Estudio', activa: true, tarifaBase: 0, notas: '' },
    { id: 'prop_5', nombre: 'Casa Quinta Norte', direccion: 'Los Robles 340', tipo: 'Casa', activa: true, tarifaBase: 0, notas: '' },
    { id: 'prop_6', nombre: 'Dúplex Puerto Madero', direccion: 'Juana Manso 750', tipo: 'Dúplex', activa: true, tarifaBase: 0, notas: '' }
  ];

  const bookings = [
    { id: 'res_1', propertyId: 'prop_1', huesped: 'Martín Gómez', fechaEntrada: `${mesActual}-05`, fechaSalida: `${mesActual}-10`, canal: 'Airbnb', importeCobrado: 450000, estado: 'confirmada' },
    { id: 'res_2', propertyId: 'prop_1', huesped: 'Laura Rossi', fechaEntrada: `${mesActual}-12`, fechaSalida: `${mesActual}-17`, canal: 'Booking', importeCobrado: 520000, estado: 'confirmada' },
    { id: 'res_3', propertyId: 'prop_2', huesped: 'Carlos Méndez', fechaEntrada: `${mesActual}-08`, fechaSalida: `${mesActual}-14`, canal: 'Directo', importeCobrado: 390000, estado: 'confirmada' },
    { id: 'res_4', propertyId: 'prop_3', huesped: 'Sofía Castro', fechaEntrada: `${mesActual}-18`, fechaSalida: `${mesActual}-23`, canal: 'Airbnb', importeCobrado: 610000, estado: 'confirmada' }
  ];

  const expenses = [
    { id: 'gas_1', propertyId: 'prop_1', bookingId: 'res_1', fecha: `${mesActual}-05`, categoria: 'Comisión Airbnb', importe: 67500, descripcion: 'Comisión de plataforma 15%' },
    { id: 'gas_2', propertyId: 'prop_1', bookingId: 'res_1', fecha: `${mesActual}-10`, categoria: 'Limpieza', importe: 25000, descripcion: 'Limpieza check-out' },
    { id: 'gas_3', propertyId: 'prop_1', bookingId: 'res_2', fecha: `${mesActual}-12`, categoria: 'Comisión Booking', importe: 93600, descripcion: 'Comisión de plataforma 18%' },
    { id: 'gas_4', propertyId: 'prop_1', bookingId: '', fecha: `${mesActual}-01`, categoria: 'Servicios', importe: 35000, descripcion: 'Wifi & Luz departamento' }
  ];

  return { properties, bookings, expenses };
}
