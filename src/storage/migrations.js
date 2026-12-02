import { toLocalISO } from '../utils/dateUtils.js';

export function migrateProperties(props = []) {
  const nowISO = new Date().toISOString();
  const migrated = (Array.isArray(props) ? props : []).map(p => {
    const estadoOperativo = ['activo', 'mantenimiento', 'archivado'].includes(p.estadoOperativo)
      ? p.estadoOperativo
      : (p.eliminado === true ? 'archivado' : (p.activa === false ? 'mantenimiento' : 'activo'));
    const fechaCreacion = p.fechaCreacion || nowISO;
    return {
      tarifaBase: 0,
      notas: '',
      ...p,
      unidad: p.unidad || '',
      estadoOperativo,
      activa: estadoOperativo === 'activo',
      contratosHistorial: Array.isArray(p.contratosHistorial) ? p.contratosHistorial : [],
      ajusteManual: p.ajusteManual ?? p.ajusteIndice ?? '',
      icalExportToken: p.icalExportToken || '',
      icalExportEnabled: p.icalExportEnabled !== false,
      icalFeeds: Array.isArray(p.icalFeeds) ? p.icalFeeds : [],
      giftcardColor: typeof p.giftcardColor === 'string' ? p.giftcardColor : '',
      giftcardOrder: typeof p.giftcardOrder === 'number' ? p.giftcardOrder : undefined,
      fechaCreacion,
      fechaActualizacion: p.fechaActualizacion || fechaCreacion
    };
  });

  if (migrated.some(p => typeof p.giftcardOrder === 'number')) {
    return migrated
      .map((p, idx) => ({ p, idx }))
      .sort((a, b) => {
        const oa = typeof a.p.giftcardOrder === 'number' ? a.p.giftcardOrder : 100000 + a.idx;
        const ob = typeof b.p.giftcardOrder === 'number' ? b.p.giftcardOrder : 100000 + b.idx;
        return oa - ob;
      })
      .map(entry => entry.p);
  }
  return migrated;
}

export function migrateBookings(bookings = []) {
  const nowISO = new Date().toISOString();
  return (Array.isArray(bookings) ? bookings : []).map(b => {
    const fechaCreacion = b.fechaCreacion || nowISO;
    return {
      estado: 'confirmada',
      ...b,
      origen: b.origen || 'manual',
      feedId: b.feedId || null,
      externalUid: b.externalUid || '',
      externalSummary: b.externalSummary || '',
      requiereRevision: Boolean(b.requiereRevision),
      fechaCreacion,
      fechaActualizacion: b.fechaActualizacion || fechaCreacion
    };
  });
}

export function migrateExpenses(expenses = []) {
  const nowISO = new Date().toISOString();
  return (Array.isArray(expenses) ? expenses : []).map(e => {
    const fechaCreacion = e.fechaCreacion || nowISO;
    return {
      ...e,
      fechaCreacion,
      fechaActualizacion: e.fechaActualizacion || fechaCreacion
    };
  });
}

export function createSeedData() {
  const mesActual = toLocalISO().substring(0, 7);
  const nowISO = new Date().toISOString();

  const properties = [
    { id: 'prop_1', nombre: 'Depto Centro 2B', direccion: 'Av. Libertador 1200', unidad: '2B', tipo: 'Apartamento', activa: true, estadoOperativo: 'activo', tarifaBase: 0, notas: '', contratosHistorial: [], fechaCreacion: nowISO, fechaActualizacion: nowISO },
    { id: 'prop_2', nombre: 'Loft Palermo Soho', direccion: 'Honduras 4850', unidad: '', tipo: 'Loft', activa: true, estadoOperativo: 'activo', tarifaBase: 0, notas: '', contratosHistorial: [], fechaCreacion: nowISO, fechaActualizacion: nowISO },
    { id: 'prop_3', nombre: 'Cabaña del Lago', direccion: 'Ruta 40 Km 12', unidad: '', tipo: 'Cabaña', activa: true, estadoOperativo: 'activo', tarifaBase: 0, notas: '', contratosHistorial: [], fechaCreacion: nowISO, fechaActualizacion: nowISO },
    { id: 'prop_4', nombre: 'Studio Recoleta', direccion: 'Av. Alvear 1890', unidad: '', tipo: 'Estudio', activa: true, estadoOperativo: 'activo', tarifaBase: 0, notas: '', contratosHistorial: [], fechaCreacion: nowISO, fechaActualizacion: nowISO },
    { id: 'prop_5', nombre: 'Casa Quinta Norte', direccion: 'Los Robles 340', unidad: '', tipo: 'Casa', activa: true, estadoOperativo: 'activo', tarifaBase: 0, notas: '', contratosHistorial: [], fechaCreacion: nowISO, fechaActualizacion: nowISO },
    { id: 'prop_6', nombre: 'Dúplex Puerto Madero', direccion: 'Juana Manso 750', unidad: '', tipo: 'Dúplex', activa: true, estadoOperativo: 'activo', tarifaBase: 0, notas: '', contratosHistorial: [], fechaCreacion: nowISO, fechaActualizacion: nowISO }
  ];

  const bookings = [
    { id: 'res_1', propertyId: 'prop_1', huesped: 'Martín Gómez', fechaEntrada: `${mesActual}-05`, fechaSalida: `${mesActual}-10`, canal: 'Airbnb', importeCobrado: 450000, estado: 'confirmada', fechaCreacion: nowISO, fechaActualizacion: nowISO },
    { id: 'res_2', propertyId: 'prop_1', huesped: 'Laura Rossi', fechaEntrada: `${mesActual}-12`, fechaSalida: `${mesActual}-17`, canal: 'Booking', importeCobrado: 520000, estado: 'confirmada', fechaCreacion: nowISO, fechaActualizacion: nowISO },
    { id: 'res_3', propertyId: 'prop_2', huesped: 'Carlos Méndez', fechaEntrada: `${mesActual}-08`, fechaSalida: `${mesActual}-14`, canal: 'Directo', importeCobrado: 390000, estado: 'confirmada', fechaCreacion: nowISO, fechaActualizacion: nowISO },
    { id: 'res_4', propertyId: 'prop_3', huesped: 'Sofía Castro', fechaEntrada: `${mesActual}-18`, fechaSalida: `${mesActual}-23`, canal: 'Airbnb', importeCobrado: 610000, estado: 'confirmada', fechaCreacion: nowISO, fechaActualizacion: nowISO }
  ];

  const expenses = [
    { id: 'gas_1', propertyId: 'prop_1', bookingId: 'res_1', fecha: `${mesActual}-05`, categoria: 'Comisión Airbnb', importe: 67500, descripcion: 'Comisión de plataforma 15%', fechaCreacion: nowISO, fechaActualizacion: nowISO },
    { id: 'gas_2', propertyId: 'prop_1', bookingId: 'res_1', fecha: `${mesActual}-10`, categoria: 'Limpieza', importe: 25000, descripcion: 'Limpieza check-out', fechaCreacion: nowISO, fechaActualizacion: nowISO },
    { id: 'gas_3', propertyId: 'prop_1', bookingId: 'res_2', fecha: `${mesActual}-12`, categoria: 'Comisión Booking', importe: 93600, descripcion: 'Comisión de plataforma 18%', fechaCreacion: nowISO, fechaActualizacion: nowISO },
    { id: 'gas_4', propertyId: 'prop_1', bookingId: '', fecha: `${mesActual}-01`, categoria: 'Servicios', importe: 35000, descripcion: 'Wifi & Luz departamento', fechaCreacion: nowISO, fechaActualizacion: nowISO }
  ];

  return { properties, bookings, expenses };
}
