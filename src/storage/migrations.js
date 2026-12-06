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
      favorita: Boolean(p.favorita),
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

export function migrateSettings(rawSettings = null, legacyLocador = null, legacyTheme = null, legacyFooter = null) {
  const s = (rawSettings && typeof rawSettings === 'object') ? rawSettings : {};
  const loc = (legacyLocador && typeof legacyLocador === 'object') ? legacyLocador : {};
  return {
    theme: ['light', 'dark', 'auto'].includes(s.theme) ? s.theme : (legacyTheme === 'light' ? 'light' : 'dark'),
    currency: s.currency || 'ARS',
    owner: {
      nombre: s.owner?.nombre ?? loc.nombre ?? '',
      telefono: s.owner?.telefono ?? loc.telefono ?? '',
      email: s.owner?.email ?? loc.email ?? '',
      direccion: s.owner?.direccion ?? loc.domicilio ?? ''
    },
    fiscal: {
      cuit: s.fiscal?.cuit ?? loc.cuit ?? '',
      condicionIva: s.fiscal?.condicionIva ?? 'Monotributo',
      puntoVenta: s.fiscal?.puntoVenta ?? '0001',
      ingresosBrutos: s.fiscal?.ingresosBrutos ?? ''
    },
    print: {
      paperSize: s.print?.paperSize || 'a4',
      includeLogo: s.print?.includeLogo !== false,
      defaultFooter: s.print?.defaultFooter ?? (legacyFooter || 'Ante cualquier consulta estamos disponibles durante toda su estadía')
    },
    fechaActualizacion: s.fechaActualizacion || new Date().toISOString()
  };
}

export function migrateBillingDocuments(docs = [], legacyTickets = []) {
  const nowISO = new Date().toISOString();
  const baseDocs = Array.isArray(docs) ? docs : [];
  if (baseDocs.length > 0) {
    return baseDocs.map(d => {
      const fechaCreacion = d.fechaCreacion || nowISO;
      return {
        tipo: d.tipo || 'Ticket',
        estado: d.estado || 'Emitido',
        ...d,
        fechaCreacion,
        fechaActualizacion: d.fechaActualizacion || fechaCreacion
      };
    });
  }
  if (!Array.isArray(legacyTickets) || legacyTickets.length === 0) return [];
  return legacyTickets.map((t, idx) => ({
    id: t.id || `doc_mig_${Date.now()}_${idx}`,
    numero: t.numero || String(idx + 1).padStart(6, '0'),
    tipo: 'Ticket',
    estado: 'Emitido',
    fechaEmision: toLocalISO(),
    bookingId: t.data?.bookingId || '',
    propertyId: t.data?.propertyId || '',
    propiedadNombre: t.propiedad || '',
    propiedadDireccion: t.data?.propDireccion || '',
    cliente: t.huesped || 'Sin especificar',
    cantHuespedes: Number(t.data?.cantHuespedes || 1),
    canal: t.data?.canal || 'Directo',
    fechaEntrada: t.data?.fechaEntrada || '',
    fechaSalida: t.data?.fechaSalida || '',
    concepto: `Estadía en ${t.propiedad || 'Alojamiento'}`,
    importe: Number(t.data?.total ?? 0),
    sena: Number(t.data?.senaFinal ?? 0),
    tipoPago: t.data?.tipoPago || 'total',
    pieTicket: t.data?.pieTicket || '',
    texto: t.texto || '',
    fechaCreacion: nowISO,
    fechaActualizacion: nowISO
  }));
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

const DEMO_PROP_NAMES = {
  prop_1: 'Depto Centro 2B',
  prop_2: 'Loft Palermo Soho',
  prop_3: 'Cabaña del Lago',
  prop_4: 'Studio Recoleta',
  prop_5: 'Casa Quinta Norte',
  prop_6: 'Dúplex Puerto Madero'
};

const DEMO_BOOKING_GUESTS = {
  res_1: 'Martín Gómez',
  res_2: 'Laura Rossi',
  res_3: 'Carlos Méndez',
  res_4: 'Sofía Castro'
};

const DEMO_EXPENSE_DESCS = {
  gas_1: 'Comisión de plataforma 15%',
  gas_2: 'Limpieza check-out',
  gas_3: 'Comisión de plataforma 18%',
  gas_4: 'Wifi & Luz departamento'
};

export function isDemoSeedProperty(p) {
  if (!p || !DEMO_PROP_NAMES[p.id]) return false;
  if (p.nombre !== DEMO_PROP_NAMES[p.id]) return false;
  if (p.modalidad === 'largo_plazo' || Number(p.tarifaBase) > 0) return false;
  if (p.inquilinoNombre || p.fechaInicioContrato) return false;
  if (Array.isArray(p.icalFeeds) && p.icalFeeds.length > 0) return false;
  if (Array.isArray(p.pagosMensuales) && p.pagosMensuales.length > 0) return false;
  return true;
}

export function isDemoSeedBooking(b) {
  if (!b || !DEMO_BOOKING_GUESTS[b.id]) return false;
  return b.huesped === DEMO_BOOKING_GUESTS[b.id] && b.origen !== 'ical';
}

export function isDemoSeedExpense(e) {
  if (!e || !DEMO_EXPENSE_DESCS[e.id]) return false;
  return e.descripcion === DEMO_EXPENSE_DESCS[e.id];
}
