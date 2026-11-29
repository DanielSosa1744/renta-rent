(function () {
'use strict';

/* === src/config/constants.js === */
const STORAGE_KEYS = {
  PROPERTIES: 'renta_properties_v1',
  BOOKINGS: 'renta_bookings_v1',
  EXPENSES: 'renta_expenses_v1',
  TICKETS: 'rentarent_tickets_v1',
  TICKET_SEQ: 'rentarent_ticket_seq_v1',
  LOCADOR: 'rr_locador_info',
  THEME: 'rentarent_theme_v1',
  TRIAL: 'rentarent_trial_start_v1',
  LICENSE: 'rentarent_license_cr_v1',
  DEVICE: 'rentarent_device_id_v1'
};

const CONTRACT_SCHEMA_VERSION = '1.0.0';

const GIFTCARD_GRADIENTS = [
  'linear-gradient(135deg, #7fc0d6 0%, #4b94ad 100%)',
  'linear-gradient(135deg, #50A88E 0%, #37826c 100%)',
  'linear-gradient(135deg, #45B6C5 0%, #278a99 100%)',
  'linear-gradient(135deg, #247D94 0%, #16596b 100%)',
  'linear-gradient(135deg, #135069 0%, #0a3447 100%)',
  'linear-gradient(135deg, #3293a8 0%, #1d6375 100%)'
];

const INVENTORY_CATEGORIES_ES = {
  furniture: 'Mueble',
  appliance: 'Artefacto',
  fixture: 'Instalación',
  keys: 'Llaves',
  other: 'Otro'
};

const TRIAL_DAYS = 15;
const CHART_JS_CDN = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js';

/* === src/utils/dateUtils.js === */
function toLocalISO(dt = new Date()) {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseLocalDate(isoStr) {
  if (!isoStr || !isoStr.includes('-')) return null;
  const [y, m, d] = isoStr.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function calcularNoches(f1, f2) {
  const d1 = parseLocalDate(f1);
  const d2 = parseLocalDate(f2);
  if (!d1 || !d2) return 0;
  return Math.max(0, Math.round((d2 - d1) / 86400000));
}

function formatFechaAR(isoStr) {
  if (!isoStr || !isoStr.includes('-')) return isoStr || '--/--/----';
  const [y, m, d] = isoStr.split('-');
  return `${d}-${m}-${y}`;
}

function getRangoFechas(preset, customDesde, customHasta) {
  const hoy = new Date();
  const toISO = (dt) => toLocalISO(dt);
  const y = hoy.getFullYear();
  const m = hoy.getMonth();

  if (preset === 'hoy') {
    const s = toISO(hoy);
    return { desde: s, hasta: s, dias: 1 };
  }
  if (preset === 'semana') {
    const day = hoy.getDay() || 7;
    const ini = new Date(hoy);
    ini.setDate(hoy.getDate() - day + 1);
    const fin = new Date(ini);
    fin.setDate(ini.getDate() + 6);
    return { desde: toISO(ini), hasta: toISO(fin), dias: 7 };
  }
  if (preset === 'mes') {
    const ini = new Date(y, m, 1);
    const fin = new Date(y, m + 1, 0);
    return { desde: toISO(ini), hasta: toISO(fin), dias: fin.getDate() };
  }
  if (preset === 'mes_anterior') {
    const ini = new Date(y, m - 1, 1);
    const fin = new Date(y, m, 0);
    return { desde: toISO(ini), hasta: toISO(fin), dias: fin.getDate() };
  }
  if (preset === 'anio') {
    return { desde: `${y}-01-01`, hasta: `${y}-12-31`, dias: 365 };
  }
  if (preset === '12meses') {
    const ini = new Date(y, m - 11, 1);
    const fin = new Date(y, m + 1, 0);
    return { desde: toISO(ini), hasta: toISO(fin), dias: 365 };
  }
  if (preset === 'trimestre') {
    const qStart = Math.floor(m / 3) * 3;
    const ini = new Date(y, qStart, 1);
    const fin = new Date(y, qStart + 3, 0);
    return { desde: toISO(ini), hasta: toISO(fin), dias: 90 };
  }
  if (preset === 'personalizado') {
    const d1 = customDesde || '1900-01-01';
    const d2 = customHasta || '2100-12-31';
    const n = Math.max(1, calcularNoches(d1, d2) + 1);
    return { desde: d1, hasta: d2, dias: n };
  }
  return { desde: '1900-01-01', hasta: '2100-12-31', dias: 365 };
}

/* === src/utils/currencyUtils.js === */
const ARS_FMT = new Intl.NumberFormat('es-AR');

function fmtMonto(amount) {
  return '$' + ARS_FMT.format(Math.round(amount || 0));
}

/* === src/utils/ordinalUtils.js === */
const ORDINAL_UNITS = ['', 'PRIMERA', 'SEGUNDA', 'TERCERA', 'CUARTA', 'QUINTA', 'SEXTA', 'SÉPTIMA', 'OCTAVA', 'NOVENA'];
const ORDINAL_TENS = ['', 'DÉCIMA', 'VIGÉSIMA', 'TRIGÉSIMA', 'CUADRAGÉSIMA'];

function ordinalEspanol(num1Based) {
  if (num1Based <= 0 || num1Based > 49) return `CLÁUSULA ${num1Based}°`;
  const ten = Math.floor(num1Based / 10);
  const unit = num1Based % 10;
  return (ORDINAL_TENS[ten] + (ten && unit ? ' ' : '') + ORDINAL_UNITS[unit]).trim();
}

/* === src/utils/domUtils.js === */
function debounce(fn, delay = 150) {
  let t;
  return function (...args) {
    clearTimeout(t);
    t = setTimeout(() => fn.apply(this, args), delay);
  };
}

function downloadBlob(content, filename, mimeType) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* === src/storage/storageService.js === */
const storageService = {
  save(key, value) {
    try {
      const serialized = typeof value === 'string' ? value : JSON.stringify(value);
      localStorage.setItem(key, serialized);
      return true;
    } catch (err) {
      console.error('[storageService.save]', key, err);
      return false;
    }
  },

  load(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch {
      const rawStr = localStorage.getItem(key);
      return rawStr !== null ? rawStr : fallback;
    }
  },

  loadRaw(key, fallback = null) {
    try {
      const val = localStorage.getItem(key);
      return val !== null ? val : fallback;
    } catch {
      return fallback;
    }
  },

  remove(key) {
    try {
      localStorage.removeItem(key);
      return true;
    } catch {
      return false;
    }
  },

  backup() {
    const data = {};
    Object.values(STORAGE_KEYS).forEach((k) => {
      const val = this.load(k, null);
      if (val !== null) data[k] = val;
    });
    return {
      schemaVersion: '1.0.0',
      exportedAt: new Date().toISOString(),
      data
    };
  },

  restore(snapshot) {
    if (!snapshot || typeof snapshot.data !== 'object') {
      throw new Error('Respaldo inválido');
    }
    const allowed = new Set(Object.values(STORAGE_KEYS));
    Object.entries(snapshot.data).forEach(([k, v]) => {
      if (allowed.has(k)) this.save(k, v);
    });
  }
};

/* === src/storage/migrations.js === */
function migrateProperties(props = []) {
  return (Array.isArray(props) ? props : []).map(p => ({
    activa: true,
    tarifaBase: 0,
    notas: '',
    ...p
  }));
}

function migrateBookings(bookings = []) {
  return (Array.isArray(bookings) ? bookings : []).map(b => ({
    estado: 'confirmada',
    ...b
  }));
}

function createSeedData() {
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

/* === src/state/appState.js === */
const AppState = {
  properties: [],
  bookings: [],
  expenses: [],
  tickets: [],

  filters: {
    periodoFiltro: 'mes',
    globalFilter: {
      preset: 'mes',
      desde: '',
      hasta: '',
      propertyId: ''
    },
    excelSortCol: 'fecha',
    excelSortDir: 'desc'
  },

  ui: {
    activeTab: 'dashboard',
    propDetalleActualId: null,
    calFechaActual: new Date(),
    highlightedBookingId: null,
    contratoPropIdActual: null,
    resCalFecha: new Date(),
    resSelectStep: 0,
    tipoPagoReserva: 'total',
    chartDashInstance: null,
    lastTicketCanvas: null,
    dataVersion: 1,
    tabRenderedVersion: {}
  },

  _subscribers: new Set(),

  get rentals() {
    return this.bookings;
  },

  get contracts() {
    return this.properties.filter(p => p.contractDocument).map(p => p.contractDocument);
  },

  get inventory() {
    return this.properties.flatMap(p =>
      (p.contractDocument?.inventory?.items || []).map(it => ({ ...it, propertyId: p.id }))
    );
  },

  subscribe(fn) {
    this._subscribers.add(fn);
    return () => this._subscribers.delete(fn);
  },

  commit(slice = '*') {
    this.ui.dataVersion++;
    this._subscribers.forEach(fn => {
      try { fn(this, slice); } catch (e) { console.error('[AppState subscriber]', e); }
    });
  },

  loadAll() {
    const props = storageService.load(STORAGE_KEYS.PROPERTIES, []);
    const books = storageService.load(STORAGE_KEYS.BOOKINGS, []);
    const exps = storageService.load(STORAGE_KEYS.EXPENSES, []);

    this.properties = migrateProperties(Array.isArray(props) ? props : []);
    this.bookings = migrateBookings(Array.isArray(books) ? books : []);
    this.expenses = Array.isArray(exps) ? exps : [];
    this.tickets = storageService.load(STORAGE_KEYS.TICKETS, []) || [];

    if (this.properties.length === 0) {
      const seed = createSeedData();
      this.properties = seed.properties;
      this.bookings = seed.bookings;
      this.expenses = seed.expenses;
      this.saveCore();
    }
  },

  saveCore() {
    this.ui.dataVersion++;
    storageService.save(STORAGE_KEYS.PROPERTIES, this.properties);
    storageService.save(STORAGE_KEYS.BOOKINGS, this.bookings);
    storageService.save(STORAGE_KEYS.EXPENSES, this.expenses);
    this._subscribers.forEach(fn => {
      try { fn(this, 'core'); } catch (e) {}
    });
  },

  saveCoreDebounced: debounce(function () {
    AppState.saveCore();
  }, 250)
};

/* === src/inventory/inventoryService.js === */
const inventoryService = {
  getCategoryLabel(category) {
    return INVENTORY_CATEGORIES_ES[category] || category;
  },

  normalizeItem(raw = {}, idx = 0) {
    return {
      itemId: raw.itemId || `inv_${idx + 1}`,
      name: (raw.name || '').trim(),
      category: raw.category || 'furniture',
      quantity: Math.max(1, parseInt(raw.quantity, 10) || 1),
      condition: raw.condition || 'Muy bueno',
      loaned: Boolean(raw.loaned),
      returnNoticeDays: Math.max(1, parseInt(raw.returnNoticeDays, 10) || 10)
    };
  },

  getLoanedItems(items = []) {
    return items.filter(x => x.loaned);
  },

  formatAnnexText(items = []) {
    if (!items || items.length === 0) return '';
    return '\n\nANEXO I — INVENTARIO DEL INMUEBLE Y BIENES EN COMODATO:\n' + items.map((it, i) =>
      `  ${i + 1}. ${it.name} (${this.getCategoryLabel(it.category)}) — Estado: ${it.condition}${it.loaned ? ' [COMODATO - restitución ' + it.returnNoticeDays + ' días]' : ''}`
    ).join('\n');
  },

  formatActInventoryText(items = []) {
    if (!items || items.length === 0) return '  (Sin ítems registrados en inventario)';
    return items.map((it, i) =>
      `  ${i + 1}. ${it.name} (${this.getCategoryLabel(it.category)}) — Estado: ${it.condition}${it.loaned ? ' [EN COMODATO - restitución ' + it.returnNoticeDays + 'd]' : ''}`
    ).join('\n');
  }
};

/* === src/contracts/templates/contractTemplates.js === */
const LEASE_BASE_CLAUSES = [
  'OBJECT_USE',
  'TERM',
  'RENT_PRICE',
  'RENT_ADJUSTMENT',
  'PAYMENT_METHOD',
  'LATE_INTEREST',
  'PROHIBITIONS',
  'TAXES_UTILITIES',
  'PROPERTY_CONDITION',
  'BREACH',
  'NON_PAYMENT',
  'KEY_RETURN',
  'EARLY_TERMINATION',
  'DOMICILES',
  'JURISDICTION'
];

const CONTRACT_TEMPLATES = {
  LEASE_RESIDENTIAL: {
    templateId: 'tpl_ar_lease_residential',
    version: '2.1.0',
    legalFramework: 'CCYCN_DNU_70_2023',
    title: 'CONTRATO DE LOCACIÓN DE VIVIENDA — CCyCN / DNU N.° 70/2023',
    baseClauses: LEASE_BASE_CLAUSES,
    isAct: false
  },
  LEASE_COMMERCIAL: {
    templateId: 'tpl_ar_lease_commercial',
    version: '2.1.0',
    legalFramework: 'CCYCN_DNU_70_2023',
    title: 'CONTRATO DE LOCACIÓN COMERCIAL — CCyCN / DNU N.° 70/2023',
    baseClauses: LEASE_BASE_CLAUSES,
    isAct: false
  },
  LEASE_TEMPORARY: {
    templateId: 'tpl_ar_lease_temporary',
    version: '2.1.0',
    legalFramework: 'CCYCN_TEMP',
    title: 'CONTRATO DE LOCACIÓN TEMPORARIA — CCyCN',
    baseClauses: LEASE_BASE_CLAUSES,
    isAct: false
  },
  HANDOVER_ACT: {
    templateId: 'tpl_ar_handover_act',
    version: '1.0.0',
    legalFramework: 'CCYCN',
    title: 'ACTA DE ENTREGA DE INMUEBLE E INVENTARIO',
    baseClauses: [],
    isAct: true
  },
  RETURN_ACT: {
    templateId: 'tpl_ar_return_act',
    version: '1.0.0',
    legalFramework: 'CCYCN',
    title: 'ACTA DE DEVOLUCIÓN DE INMUEBLE Y LLAVES',
    baseClauses: [],
    isAct: true
  }
};

/* === src/contracts/clauses/baseClauses.js === */
const BASE_CLAUSES = {
  OBJECT_USE: {
    render: (doc) => ({
      titulo: 'OBJETO / DESTINO',
      body: `El/La "LOCADOR/A" cede en locación al "LOCATARIO/A", quien acepta ocupar en tal carácter, el inmueble ubicado en ${doc.property.address.street} ("${doc.property.name}"). El/La LOCATARIO/A se obliga a destinar el inmueble locado exclusivamente para ${doc.contractConfig.permittedUse}, no pudiendo ello ser modificado, ni aún en forma temporaria, sin el consentimiento expreso y por escrito del/la "LOCADOR/A".`
    })
  },
  TERM: {
    render: (doc, ctx) => ({
      titulo: 'PLAZO',
      body: `Las partes acuerdan que el plazo de vigencia de la locación será de ${doc.contractConfig.term.durationMonths} meses, a contar desde el día ${ctx.fIni}, por lo que su vencimiento se producirá de pleno derecho e indefectiblemente el día ${ctx.fFin}.`
    })
  },
  RENT_PRICE: {
    render: (doc, ctx) => ({
      titulo: 'PRECIO',
      body: `Las partes convienen un canon locativo de ${ctx.canon} mensuales, pagaderos por mes entero y adelantado entre el día ${ctx.pw.fromDay} y el día ${ctx.pw.toDay} de cada mes.`
    })
  },
  RENT_ADJUSTMENT: {
    render: (doc) => ({
      titulo: 'AJUSTE',
      body: `El canon locativo se actualizará de forma ${doc.financials.adjustment.frequency} según ${doc.financials.adjustment.index}, conforme lo libremente acordado entre las partes en los términos del DNU N.° 70/2023. El nuevo valor se calculará multiplicando el canon vigente por la variación acumulada del índice en el período de actualización, tomando los valores publicados por el organismo oficial competente correspondientes al período inmediato anterior al ajuste. En caso de que el índice no hubiera sido publicado a la fecha de vencimiento del período, se aplicará el último valor disponible, ajustándose retroactivamente una vez publicado el definitivo.`
    })
  },
  PAYMENT_METHOD: {
    render: (doc, ctx) => ({
      titulo: 'FECHA Y LUGAR DE PAGO',
      body: `El/La LOCATARIO/A se obliga a abonar el alquiler convenido por mes entero, entre el día ${ctx.pw.fromDay} y el día ${ctx.pw.toDay} de cada mes. El pago se efectuará por transferencia electrónica a la cuenta de titularidad del/la LOCADOR/A: ${ctx.pm.bankName}, CUIT ${ctx.pm.holderTaxId}, CBU/CVU/Alias ${ctx.pm.cbuOrCvu}. El/La LOCATARIO/A deberá enviar el comprobante de transferencia al correo electrónico declarado en el presente por el/la LOCADOR/A (${ctx.pm.receiptEmail}). En contrapartida, el/la LOCADOR/A extenderá el comprobante o factura electrónica correspondiente dentro de las 72 hs. (Res. N° 4004-E AFIP).`
    })
  },
  LATE_INTEREST: {
    render: (doc, ctx) => {
      const li = ctx.li;
      const pw = ctx.pw;
      let body = '';
      if (li.type === 'NONE') {
        body = `La mora en el pago de los alquileres se producirá de forma automática por el mero transcurso del tiempo a partir del día ${pw.toDay + 1} de cada mes y sin necesidad de interpelación previa. Las partes acuerdan expresamente que no se aplicarán intereses moratorios ni punitorios adicionales por atraso en el pago.`;
      } else if (li.type === 'DAILY_05' || li.type === 'DAILY_1') {
        const pctTxt = li.type === 'DAILY_05' ? 'cero coma cinco por ciento (0,5%)' : 'uno por ciento (1%)';
        body = `La mora en el pago de los alquileres se producirá de forma automática por el mero transcurso del tiempo y sin necesidad de interpelación ni gestión previa de ninguna naturaleza. Producida la mora, el/la LOCATARIO/A abonará los alquileres adeudados con más un interés punitorio equivalente al ${pctTxt} diario sobre el saldo adeudado, calculado desde el día 1° del mes en mora por cada día de atraso. Se otorga un plazo de gracia hasta el día ${pw.toDay} del mes en mora. El/La LOCADOR/A podrá rehusar el cobro del alquiler en mora sin el pago conjunto de este interés (Arts. 768, 790 y cc. CCyCN).`;
      } else {
        body = `La mora en el pago de los alquileres se producirá de forma automática por el mero transcurso del tiempo y sin necesidad de interpelación ni gestión previa de ninguna naturaleza. Producida la mora, el/la LOCATARIO/A abonará los alquileres adeudados con más un interés moratorio equivalente a la tasa activa para préstamos del Banco de la Nación Argentina, calculado desde el día 1° del mes en mora por cada día de atraso. Se otorga un plazo de gracia hasta el día ${pw.toDay} del mes en mora. El/La LOCADOR/A podrá rehusar el cobro del alquiler en mora sin el pago conjunto de este interés (Arts. 768, 790 y cc. CCyCN).`;
      }
      return { titulo: 'INTERESES', body };
    }
  },
  PROHIBITIONS: {
    render: () => ({
      titulo: 'PROHIBICIONES / INTRANSFERIBILIDAD',
      body: `El presente contrato de locación es intransferible. Le queda prohibido al LOCATARIO/A cederlo o subarrendarlo total o parcialmente, sin consentimiento del/la LOCADOR/A, ya sea en forma gratuita u onerosa, ni se podrá dar el inmueble en préstamo de uso, aunque sea gratuito, ni permitir su ocupación por terceros en ningún carácter —dicha restricción no alcanza a las modificaciones en la conformación del grupo familiar del/la LOCATARIO/A que pudieran suceder durante la relación locativa—. Asimismo, queda estrictamente prohibido usarlo indebidamente contrariando las leyes, ni darle otro destino que el establecido en los términos del artículo 1194 del Código Civil y Comercial de la Nación sin el consentimiento expreso del/la LOCADOR/A.`
    })
  },
  TAXES_UTILITIES: {
    render: (doc, ctx) => ({
      titulo: ctx.hasCondo ? 'IMPUESTOS / SERVICIOS / EXPENSAS' : 'IMPUESTOS Y SERVICIOS',
      body: ctx.hasCondo
        ? `Son obligaciones del/la LOCATARIO/A: a) El pago de los servicios públicos (luz, gas, agua, internet); b) Las expensas ordinarias; c) Transferir la titularidad de los servicios a su nombre dentro de los sesenta (60) días corridos desde la firma, y abonarlos hasta la fecha de entrega del inmueble. Son obligaciones del/la LOCADOR/A: a) Las expensas extraordinarias; b) El impuesto inmobiliario y tasas municipales que graven la propiedad; c) Las reparaciones necesarias para el normal uso del inmueble, salvo las ocasionadas por culpa del LOCATARIO/A; d) Notificar al LOCATARIO/A, con al menos 72 hs. de antelación, cualquier visita que quiera realizar al inmueble.`
        : `Son obligaciones del/la LOCATARIO/A: a) El pago de los servicios públicos (luz, gas, agua, internet); b) Transferir la titularidad de los servicios a su nombre dentro de los sesenta (60) días corridos desde la firma, y abonarlos hasta la fecha de entrega del inmueble. Son obligaciones del/la LOCADOR/A: a) El impuesto inmobiliario y cualquier otro tributo que grave la propiedad; b) Las reparaciones necesarias para el normal uso del inmueble, salvo las ocasionadas por culpa del LOCATARIO/A; c) Notificar al LOCATARIO/A, con al menos 72 hs. de antelación, cualquier visita que quiera realizar al inmueble.`
    })
  },
  PROPERTY_CONDITION: {
    render: (doc, ctx) => ({
      titulo: 'ESTADO DEL INMUEBLE',
      body: `El/La LOCATARIO/A declara que ha visitado el inmueble y comprobado que el mismo se encuentra desocupado y en buen estado de conservación. El/La LOCATARIO/A se obliga a preservar el inmueble y a restituirlo en iguales condiciones a las de recepción, salvo por el desgaste que se produzca por el normal uso de la cosa, en concordancia con los Arts. 1206 y 1207 del CCyCN. Serán a exclusivo cargo del/la LOCATARIO/A todas las reparaciones, reconstrucciones y/o refacciones que fueran menester realizar por su culpa o uso indebido, salvo las ocasionadas por fuerza mayor, hechos de terceros, vicios redhibitorios o por el normal uso de la cosa, que estarán a cargo del/la LOCADOR/A.${ctx.hasCondo ? ' El/La LOCATARIO/A declara conocer y aceptar el reglamento de copropiedad y su falta de cumplimiento será causal de rescisión.' : ''}`
    })
  },
  BREACH: {
    render: () => ({
      titulo: 'INCUMPLIMIENTO',
      body: `La violación por parte del/la LOCATARIO/A de cualquiera de las obligaciones que asume en el presente dará derecho al/la LOCADOR/A para optar entre exigir su cabal cumplimiento o dar por resuelto el presente contrato y exigir el inmediato desalojo del inmueble con el pago de los daños y perjuicios pertinentes.`
    })
  },
  NON_PAYMENT: {
    render: () => ({
      titulo: 'FALTA DE PAGO',
      body: `La falta de pago de dos (2) meses de alquiler consecutivos dará derecho al/la LOCADOR/A a considerar irrevocablemente rescindido el presente contrato de locación, pudiendo pedir el desalojo del bien y con derecho a reclamar las pérdidas e intereses que ocasione el incumplimiento.`
    })
  },
  KEY_RETURN: {
    render: () => ({
      titulo: 'ENTREGA DE LLAVES',
      body: `Al vencimiento del contrato, el/la LOCATARIO/A deberá devolver las llaves al/la LOCADOR/A. La recepción por parte del/la LOCADOR/A del inmueble locado, aún sin reserva alguna de su parte, no importará conformidad con el estado del inmueble, por lo que el/la LOCATARIO/A deberá requerir comprobante escrito de recepción en el que conste expresamente dicha circunstancia para su liberación.`
    })
  },
  EARLY_TERMINATION: {
    render: () => ({
      titulo: 'RESOLUCIÓN ANTICIPADA',
      body: `De acuerdo a lo establecido en el art. 1220 del Código Civil y Comercial de la Nación, el/la LOCATARIO/A puede resolver el contrato en cualquier momento, sin costo alguno de su parte, si el/la LOCADOR/A incumple la obligación de conservar el inmueble con aptitud para el uso y goce convenido, salvo cuando el daño haya sido ocasionado directa o indirectamente por el locatario; o por la garantía de evicción o la de vicios redhibitorios. Asimismo, el/la LOCATARIO/A podrá resolver la contratación en cualquier momento, mediante notificación fehaciente al/la LOCADOR/A, abonando en concepto de indemnización el equivalente al diez por ciento (10%) del saldo del canon locativo futuro, calculado desde la fecha de la notificación de la rescisión hasta la fecha de finalización pactada en el presente contrato (art. 1221 CCyCN, texto según DNU N.° 70/2023).`
    })
  },
  DOMICILES: {
    render: (doc, ctx) => ({
      titulo: 'DOMICILIOS DE LAS PARTES',
      body: `Las partes establecen los siguientes domicilios para todo lo relativo al presente contrato: a) LOCADOR/A — ${ctx.loc.legalAddress}; correo electrónico: ${ctx.loc.email}; b) LOCATARIO/A — en el inmueble locado; correo electrónico: ${ctx.inq.email}. Asimismo, LAS PARTES acuerdan habilitar las notificaciones por correo electrónico con acuse de recibo dirigido a las casillas declaradas, reconociéndoles plena validez cuando el remitente conserve constancia de envío y recepción.`
    })
  },
  JURISDICTION: {
    render: (doc, ctx) => ({
      titulo: 'JURISDICCIÓN',
      body: `Las partes se someten a la jurisdicción y competencia de los Tribunales Ordinarios con asiento en la jurisdicción del inmueble locado (${ctx.ciudad}), con expresa renuncia a cualquier otro fuero y/o jurisdicción que pudiera corresponderles.`
    })
  }
};

/* === src/contracts/clauses/clauseLibrary.js === */
const CLAUSE_LIBRARY = {
  SECURITY_DEPOSIT: {
    priority: 100,
    render: (doc, v) => ({
      titulo: 'DEPÓSITO EN GARANTÍA',
      body: `En garantía de las obligaciones contraídas mediante este contrato, el/la LOCATARIO/A da en depósito al/la LOCADOR/A la suma equivalente a ${fmtMonto(v.amount || 0)}, la cual será restituida al finalizar la locación previa verificación del estado del inmueble, cancelación de los servicios públicos y cumplimiento de todas las obligaciones a su cargo.`
    })
  },
  MAX_OCCUPANTS: {
    priority: 110,
    render: (doc, v) => ({
      titulo: 'OCUPANTES',
      body: `El inmueble será habitado únicamente por el/la LOCATARIO/A y su grupo familiar conviviente, hasta un máximo de ${v.maxOccupants || 3} ocupantes. Cualquier cambio en la composición del grupo conviviente deberá ser notificado fehacientemente al/la LOCADOR/A.`
    })
  },
  AUTO_RENEWAL: {
    priority: 120,
    render: (doc, v) => ({
      titulo: 'PRÓRROGA',
      body: `Si al vencimiento ninguna de las partes hubiere notificado fehacientemente su voluntad de no renovar con ${v.nonRenewalNoticeDays || 60} días de anticipación como mínimo, el contrato podrá prorrogarse de común acuerdo por escrito bajo las mismas condiciones, salvo el precio, que se actualizará conforme a la pauta pactada entre las partes.`
    })
  },
  CONDOMINIUM_RULES: {
    priority: 125,
    affectsBase: true
  },
  INVENTORY: {
    priority: 130,
    render: () => ({
      titulo: 'INVENTARIO',
      body: `Como Anexo I del presente contrato se adjunta inventario detallado del estado del inmueble y bienes muebles incluidos en la locación, el cual forma parte integrante del presente instrumento y es suscripto por ambas partes. El/La LOCATARIO/A se obliga a devolver el inmueble y los bienes en el estado consignado en dicho inventario, salvo el deterioro propio del uso normal y el transcurso del tiempo.`
    })
  },
  COMMODITY_LOAN: {
    priority: 140,
    render: (doc, v) => {
      const loanedNames = doc.inventory.items.filter(x => x.loaned).map(x => x.name).join(', ') || 'los bienes detallados como comodato en el Anexo I';
      return {
        titulo: 'BIENES ENTREGADOS EN PRÉSTAMO DE USO (COMODATO)',
        body: `Las partes dejan expresa constancia de que ${loanedNames} son entregados por el/la LOCADOR/A en carácter de préstamo de uso gratuito o comodato, manteniendo éste en todo momento su exclusiva propiedad. El/La LOCADOR/A podrá requerir su restitución durante la vigencia del contrato mediante notificación fehaciente, debiendo el/la LOCATARIO/A entregarlos dentro de los ${v.defaultReturnNoticeDays || 10} días corridos de recibida la comunicación.`
      };
    }
  },
  PROPERTY_FOR_SALE: {
    priority: 150,
    render: (doc, v) => ({
      titulo: 'INMUEBLE OFRECIDO EN VENTA',
      body: `El/La LOCATARIO/A declara conocer y aceptar que el inmueble se encuentra actualmente ofrecido en venta. En caso de concretarse una operación de compraventa durante la vigencia del presente contrato, las partes acuerdan expresamente que la locación quedará resuelta, obligándose el/la LOCATARIO/A a restituir el inmueble libre de ocupantes y efectos personales dentro del plazo de ${v.noticeDays || 60} días corridos de recibida la notificación fehaciente correspondiente.`
    })
  },
  PRECARIOUS_PARKING: {
    priority: 160,
    render: (doc, v) => ({
      titulo: 'USO DE ESPACIO PARA ESTACIONAMIENTO',
      body: `Las partes dejan expresa constancia de que el inmueble locado no posee cochera propia ni derecho alguno de uso exclusivo sobre espacio destinado a estacionamiento. No obstante ello, el/la LOCADOR/A autoriza al/la LOCATARIO/A, en carácter de préstamo gratuito y precario, el uso de un espacio lindante al inmueble. Dicho permiso no integra el objeto de la locación ni constituye derecho adquirido alguno, pudiendo el/la LOCADOR/A revocarlo en cualquier momento mediante simple notificación, debiendo liberarse el espacio dentro del plazo máximo de ${v.revokeHours || 48} horas de recibida la comunicación.`
    })
  },
  PETS_ALLOWED: {
    priority: 170,
    render: () => ({
      titulo: 'TENENCIA DE MASCOTAS',
      body: `El/La LOCADOR/A autoriza expresamente la tenencia de mascota doméstica en el inmueble locado, asumiendo el/la LOCATARIO/A total y exclusiva responsabilidad por cualquier daño material en el inmueble, higiene, olores o ruidos molestos hacia vecinos o consorcistas.`
    })
  },
  PETS_PROHIBITED: {
    priority: 171,
    render: () => ({
      titulo: 'PROHIBICIÓN DE MASCOTAS',
      body: `Queda expresamente prohibida la tenencia permanente o transitoria de todo tipo de mascotas o animales en el inmueble locado, siendo su incumplimiento causal suficiente de resolución contractual por culpa del/la LOCATARIO/A.`
    })
  },
  NO_SMOKING: {
    priority: 180,
    render: () => ({
      titulo: 'PROHIBICIÓN DE FUMAR',
      body: `Queda estrictamente prohibido fumar tabaco o sustancias similares dentro de los ambientes cerrados del inmueble locado, obligándose el/la LOCATARIO/A a responder por los daños en paredes, cortinados o mobiliario derivados de su incumplimiento.`
    })
  },
  POOL_MAINTENANCE: {
    priority: 190,
    render: () => ({
      titulo: 'MANTENIMIENTO DE PISCINA',
      body: `Durante toda la vigencia de la locación, el mantenimiento químico, filtrado y limpieza periódica de la piscina correrá por exclusiva cuenta y cargo del/la LOCATARIO/A, debiendo mantener el agua en condiciones óptimas y evitar daños en el sistema de bombeo.`
    })
  },
  GARDEN_MAINTENANCE: {
    priority: 195,
    render: () => ({
      titulo: 'MANTENIMIENTO DE JARDÍN',
      body: `El cuidado, riego y corte periódico de césped del jardín, parque y espacios verdes del inmueble estará a exclusivo cargo del/la LOCATARIO/A durante toda la vigencia contractual.`
    })
  },
  GUARANTOR_PERSON: {
    priority: 200,
    render: (doc) => {
      const g = doc.parties.guarantors[0];
      return {
        titulo: 'FIADOR PERSONAL',
        body: `Se constituye en fiador solidario, liso, llano y principal pagador de todas las obligaciones emergentes del presente contrato ${g ? g.fullName + ' (DNI ' + (g.taxIds[0]?.value || '') + ', con domicilio en ' + g.legalAddress + ')' : '[NOMBRE Y DNI DEL FIADOR]'}, con expresa renuncia a los beneficios de excusión, división e interpelación previa, subsistiendo su fianza aún después de vencido el plazo hasta la efectiva restitución del inmueble.`
      };
    }
  },
  GUARANTY_PROPERTY: {
    priority: 210,
    render: (doc) => {
      const g = doc.parties.guarantors[0];
      return {
        titulo: 'GARANTÍA PROPIETARIA',
        body: `En respaldo del fiel cumplimiento de todas las obligaciones locativas, el garante afecta el inmueble de su propiedad sito en ${g?.legalAddress || '[DIRECCIÓN / MATRÍCULA CATASTRAL EN GARANTÍA]'}, obligándose a no enajenarlo, gravarlo ni disminuir su solvencia patrimonial durante la vigencia del contrato y hasta la total restitución del bien locado.`
      };
    }
  },
  ELECTRONIC_SIGNATURE: {
    priority: 220,
    render: (doc, v) => ({
      titulo: 'FIRMA ELECTRÓNICA Y DOMICILIO ELECTRÓNICO',
      body: `Las Partes reconocen y aceptan expresamente que el presente contrato queda perfeccionado mediante firma electrónica, en los términos de los ${v.ccycnRef || 'artículos 286 y 288 del Código Civil y Comercial de la Nación'} y de la ${v.lawRef || 'Ley N.° 25.506 (art. 5)'}. A todos los efectos del presente contrato —incluidas notificaciones, intimaciones y comunicaciones fehacientes—, se tiene por constituido el domicilio electrónico de cada Parte en las direcciones de correo electrónico declaradas, reputándose válidas y subsistentes mientras no se notifique fehacientemente su modificación.`
    })
  },
  CUSTOM_CLAUSE: {
    priority: 300,
    render: (doc, v) => ({
      titulo: (v?.title || 'CLÁUSULA ADICIONAL').toUpperCase(),
      body: v?.body || '[COMPLETAR]'
    })
  }
};

/* === src/contracts/generators/contractBuilder.js === */
function buildContractDocument(p, formInput) {
  const docType = formInput.docType || 'LEASE_RESIDENTIAL';
  const tpl = CONTRACT_TEMPLATES[docType] || CONTRACT_TEMPLATES.LEASE_RESIDENTIAL;
  const loc = formInput.locador || {};
  const inq = formInput.inquilino || {};
  const fiador = formInput.fiador || {};
  const pagoDesde = Math.max(1, parseInt(formInput.pagoDesde, 10) || 1);
  const pagoHasta = Math.max(pagoDesde, parseInt(formInput.pagoHasta, 10) || 10);
  const ocupantes = Math.max(1, parseInt(formInput.ocupantes, 10) || 3);
  const tipoIntereses = formInput.tipoIntereses || 'BNA_ACTIVE_RATE';
  const invItems = Array.isArray(formInput.inventoryItems) ? formInput.inventoryItems : [];
  const checkboxClauses = Array.isArray(formInput.checkboxClauses) ? formInput.checkboxClauses : [];
  const customClauses = Array.isArray(formInput.customClauses) ? formInput.customClauses : [];

  const hasCondo = checkboxClauses.find(c => c.clauseId === 'CONDOMINIUM_RULES')?.enabled ?? true;
  const hasInvClause = checkboxClauses.find(c => c.clauseId === 'INVENTORY')?.enabled || invItems.length > 0;
  const hasElecSig = checkboxClauses.find(c => c.clauseId === 'ELECTRONIC_SIGNATURE')?.enabled || false;
  const prevVer = p.contractDocument?.metadata?.version || 0;

  return {
    schemaVersion: CONTRACT_SCHEMA_VERSION,
    metadata: {
      documentId: p.contractDocument?.metadata?.documentId || ('doc_' + p.id),
      documentType: docType,
      documentNumber: 'RR-' + new Date().getFullYear() + '-' + String(p.id).replace(/[^0-9]/g, '').slice(-4).padStart(4, '0'),
      version: prevVer + 1,
      status: 'DRAFT',
      templateRef: {
        templateId: tpl.templateId,
        templateVersion: tpl.version,
        legalFramework: tpl.legalFramework
      },
      jurisdiction: {
        country: 'AR',
        province: '',
        city: loc.ciudad || '[CIUDAD / JURISDICCIÓN]'
      },
      createdAt: p.contractDocument?.metadata?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      documentHash: null
    },
    parties: {
      landlords: [{
        partyId: 'pty_loc_1',
        personType: 'INDIVIDUAL',
        fullName: loc.nombre || '[NOMBRE Y APELLIDO DEL LOCADOR/A]',
        taxIds: [
          { type: 'DNI', value: loc.dni || '[DNI LOCADOR]' },
          { type: 'CUIT', value: loc.cuit || '[CUIT/CUIL LOCADOR]' }
        ],
        legalAddress: loc.domicilio || '[DOMICILIO LEGAL LOCADOR]',
        email: loc.email || '[EMAIL LOCADOR]'
      }],
      tenants: [{
        partyId: 'pty_inq_1',
        personType: 'INDIVIDUAL',
        fullName: p.inquilinoNombre || '[NOMBRE Y APELLIDO DEL LOCATARIO/A]',
        taxIds: [
          { type: 'DNI', value: p.inquilinoDni || '[DNI LOCATARIO]' },
          { type: 'CUIT', value: inq.cuit || '[CUIT/CUIL LOCATARIO]' }
        ],
        legalAddress: 'Inmueble locado',
        email: inq.email || p.inquilinoEmail || '[EMAIL LOCATARIO]'
      }],
      guarantors: fiador.nombre ? [{
        partyId: 'pty_fia_1',
        personType: 'INDIVIDUAL',
        fullName: fiador.nombre,
        taxIds: [{ type: 'DNI', value: fiador.dni || '[DNI FIADOR]' }],
        legalAddress: fiador.domicilio || '[DOMICILIO / INMUEBLE EN GARANTÍA]',
        email: '',
        guarantyType: checkboxClauses.find(c => c.clauseId === 'GUARANTY_PROPERTY')?.enabled ? 'REAL_ESTATE' : 'PERSONAL_SURETY'
      }] : []
    },
    property: {
      propertyId: p.id,
      name: p.nombre,
      type: p.tipo || 'Apartamento',
      address: { street: p.direccion || '[DIRECCIÓN DEL INMUEBLE]', number: '', city: loc.ciudad || '', province: '', country: 'AR' },
      hasCondominium: hasCondo
    },
    financials: {
      currency: 'ARS',
      monthlyRent: p.valorMensual || 0,
      paymentWindow: { fromDay: pagoDesde, toDay: pagoHasta },
      paymentMethod: {
        type: 'BANK_TRANSFER',
        bankName: loc.banco || '[BANCO / BILLETERA]',
        holderTaxId: loc.cuit || '[CUIT LOCADOR]',
        cbuOrCvu: loc.cbu || '[CBU / CVU / ALIAS]',
        receiptEmail: loc.email || '[EMAIL LOCADOR]'
      },
      adjustment: {
        enabled: true,
        frequency: (p.ajusteFrecuencia || 'Semestral').toLowerCase(),
        index: p.ajusteIndice || 'ICL'
      },
      lateInterest: {
        type: tipoIntereses,
        ratePct: tipoIntereses === 'DAILY_05' ? 0.5 : (tipoIntereses === 'DAILY_1' ? 1 : null),
        graceDaysUntil: pagoHasta
      }
    },
    contractConfig: {
      term: {
        startDate: p.fechaInicioContrato || '',
        endDate: p.fechaFinContrato || '',
        durationMonths: p.mesesContrato || ((p.aniosContrato || 2) * 12)
      },
      permittedUse: docType === 'LEASE_COMMERCIAL' ? 'uso comercial o profesional' : (docType === 'LEASE_TEMPORARY' ? 'alojamiento temporario turístico' : 'vivienda familiar'),
      maxOccupants: ocupantes,
      earlyTermination: { enabled: true, penaltyPctRemaining: 10, legalBasis: 'ART_1221_CCYCN_DNU_70_2023' },
      breachDefaultMonths: 2,
      landlordInspectionNoticeHours: 72,
      electronicNotifications: true
    },
    inventory: {
      enabled: hasInvClause,
      generalCondition: 'Bueno',
      items: invItems,
      photos: []
    },
    clauses: [...checkboxClauses, ...customClauses],
    annexes: hasInvClause ? [{ annexId: 'anx_1', type: 'INVENTORY', title: 'Anexo I — Inventario y Bienes en Comodato', included: true }] : [],
    signatures: {
      mode: hasElecSig ? 'ELECTRONIC' : 'HANDWRITTEN',
      status: 'PENDING',
      signers: [
        { signerId: 'sig_1', partyId: 'pty_loc_1', role: 'LANDLORD', fullName: loc.nombre || '[LOCADOR/A]', taxId: loc.dni || '[DNI]', signatureStatus: 'PENDING' },
        { signerId: 'sig_2', partyId: 'pty_inq_1', role: 'TENANT', fullName: p.inquilinoNombre || '[LOCATARIO/A]', taxId: p.inquilinoDni || '[DNI]', signatureStatus: 'PENDING' }
      ]
    }
  };
}

/* === src/contracts/generators/documentRenderer.js === */
const DOCUMENT_RENDERER = {
  renderAct(doc, tpl, ctx) {
    const isReturn = doc.metadata.documentType === 'RETURN_ACT';
    const invTxt = inventoryService.formatActInventoryText(doc.inventory.items);
    return `${tpl.title}
Doc. N° ${doc.metadata.documentNumber} (v${doc.metadata.version})

En la Ciudad de ${ctx.ciudad}, a los ${ctx.diaHoy} días del mes de ${ctx.mesHoy} del año ${ctx.anioHoy}, entre ${ctx.loc.fullName}, DNI N° ${ctx.locDni}, CUIT/CUIL ${ctx.locCuit}, con domicilio en ${ctx.loc.legalAddress}, en lo sucesivo denominado/a "LOCADOR/A", y ${ctx.inq.fullName}, DNI N° ${ctx.inqDni}, CUIT/CUIL ${ctx.inqCuit}, en adelante denominado/a "LOCATARIO/A", respecto del inmueble sito en ${doc.property.address.street} ("${doc.property.name}"), dejan formal constancia de la ${isReturn ? 'RESTITUCIÓN DEL INMUEBLE Y ENTREGA DE LLAVES' : 'ENTREGA DE POSESIÓN Y LLAVES'} en estado general "${doc.inventory.generalCondition}".

DETALLE DE INVENTARIO Y ESTADO VERIFICADO:
${invTxt}

${isReturn
  ? 'La recepción del inmueble y sus llaves por parte del/la LOCADOR/A no importará conformidad definitiva hasta tanto se verifiquen los consumos de servicios públicos pendientes de facturación y el funcionamiento integral de las instalaciones.'
  : 'El/La LOCATARIO/A declara haber verificado el estado del inmueble, sus instalaciones y los bienes detallados precedentemente, recibiéndolos de plena conformidad y obligándose a restituirlos en iguales condiciones al finalizar la locación, salvo el desgaste normal por el buen uso y el transcurso del tiempo.'}

En prueba de conformidad, se firman dos (2) ejemplares de un mismo tenor y a un solo efecto.

LOCADOR/A: ${ctx.loc.fullName} — DNI ${ctx.locDni}
Firma: ______________________________

LOCATARIO/A: ${ctx.inq.fullName} — DNI ${ctx.inqDni}
Firma: ______________________________`;
  },

  render(doc) {
    const loc = doc.parties.landlords[0];
    const inq = doc.parties.tenants[0];
    const hoy = new Date();
    const ctx = {
      loc,
      inq,
      locDni: loc.taxIds.find(t => t.type === 'DNI')?.value || '',
      locCuit: loc.taxIds.find(t => t.type === 'CUIT')?.value || '',
      inqDni: inq.taxIds.find(t => t.type === 'DNI')?.value || '',
      inqCuit: inq.taxIds.find(t => t.type === 'CUIT')?.value || '',
      ciudad: doc.metadata.jurisdiction.city,
      fIni: doc.contractConfig.term.startDate ? formatFechaAR(doc.contractConfig.term.startDate) : '[FECHA INICIO]',
      fFin: doc.contractConfig.term.endDate ? formatFechaAR(doc.contractConfig.term.endDate) : '[FECHA FIN]',
      canon: doc.financials.monthlyRent ? fmtMonto(doc.financials.monthlyRent) : '$ [VALOR MENSUAL]',
      pw: doc.financials.paymentWindow,
      pm: doc.financials.paymentMethod,
      li: doc.financials.lateInterest,
      hasCondo: doc.property.hasCondominium,
      diaHoy: hoy.getDate(),
      mesHoy: hoy.toLocaleDateString('es-AR', { month: 'long' }),
      anioHoy: hoy.getFullYear()
    };

    const tpl = CONTRACT_TEMPLATES[doc.metadata.documentType] || CONTRACT_TEMPLATES.LEASE_RESIDENTIAL;
    if (tpl.isAct) return this.renderAct(doc, tpl, ctx);

    const clausulas = tpl.baseClauses.map(id => BASE_CLAUSES[id].render(doc, ctx));

    doc.clauses.forEach(c => {
      if (!c.enabled) return;
      const def = CLAUSE_LIBRARY[c.clauseId];
      if (!def || def.affectsBase) return;
      if (c.clauseId === 'CUSTOM_CLAUSE' && !c.variables?.title && !c.variables?.body) return;
      clausulas.push(def.render(doc, c.variables || {}));
    });

    const bodyNumerado = clausulas
      .map((cl, idx) => `${ordinalEspanol(idx + 1)} (${cl.titulo}): ${cl.body}`)
      .join('\n\n');

    const anexoTxt = inventoryService.formatAnnexText(doc.inventory.items);

    return `${tpl.title}
Doc. N° ${doc.metadata.documentNumber} (v${doc.metadata.version})

En la Ciudad de ${ctx.ciudad}, a los ${ctx.diaHoy} días del mes de ${ctx.mesHoy} del año ${ctx.anioHoy}, entre ${loc.fullName}, DNI N° ${ctx.locDni}, CUIT/CUIL ${ctx.locCuit}, con domicilio en ${loc.legalAddress}, correo electrónico ${loc.email}, en lo sucesivo denominado/a como "LOCADOR/A" por una parte, y por la otra ${inq.fullName}, DNI N° ${ctx.inqDni}, CUIT/CUIL ${ctx.inqCuit}, con domicilio en el inmueble locado, correo electrónico ${inq.email}, en adelante denominado/a como "LOCATARIO/A", convienen en celebrar el presente contrato de LOCACIÓN, sujeto a las siguientes cláusulas y a las disposiciones del Código Civil y Comercial de la Nación:

${bodyNumerado}${anexoTxt}

En prueba de conformidad, previa lectura y ratificación, se firman ejemplares de un mismo tenor y a un solo efecto, en ${ctx.ciudad} a los ${ctx.diaHoy} días del mes de ${ctx.mesHoy} del año ${ctx.anioHoy}.

LOCADOR/A: ${loc.fullName} — DNI ${ctx.locDni} — CUIT/CUIL ${ctx.locCuit}
Firma: ______________________________

LOCATARIO/A: ${inq.fullName} — DNI ${ctx.inqDni} — CUIT/CUIL ${ctx.inqCuit}
Firma: ______________________________`;
  }
};

/* === src/contracts/generators/pdfExporter.js === */
const pdfExporter = {
  copyText(text, onSuccess, fallbackFn) {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        if (onSuccess) onSuccess();
      }).catch(() => {
        if (fallbackFn) fallbackFn();
      });
    } else if (fallbackFn) {
      fallbackFn();
    }
  },

  downloadTxt(text, propName) {
    const safeName = (propName || 'Alquiler').replace(/[^a-zA-Z0-9_-]/g, '_');
    downloadBlob(text, `Contrato_${safeName}.txt`, 'text/plain;charset=utf-8');
  },

  downloadJson(doc, propName) {
    const safeName = (propName || 'RentaRent').replace(/[^a-zA-Z0-9_-]/g, '_');
    downloadBlob(JSON.stringify(doc, null, 2), `Contrato_${safeName}_v${doc.metadata.version}.json`, 'application/json;charset=utf-8');
  },

  printPdf(text) {
    const w = window.open('', '_blank', 'width=800,height=900');
    if (!w) return;
    const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    w.document.write(`<!DOCTYPE html><html><head><title>Contrato de Alquiler</title><style>body{font-family:Georgia,serif;padding:36px;line-height:1.55;font-size:13px;color:#111;white-space:pre-wrap;}</style></head><body>${escaped}<script>window.onload=function(){window.print();}<\/script></body></html>`);
    w.document.close();
  }
};

/* === src/properties/propertyValidations.js === */
function diaEnContratoLargoPlazo(propId, dateStr) {
  if (!propId || !dateStr) return null;
  const p = AppState.properties.find(x => x.id === propId);
  if (!p || p.modalidad !== 'largo_plazo') return null;
  const ini = p.fechaInicioContrato || '0000-01-01';
  const fin = p.fechaFinContrato || '9999-12-31';
  return (dateStr >= ini && dateStr <= fin) ? p : null;
}

function conflictoLargoPlazo(propId, fechaEntrada, fechaSalida) {
  if (!propId || !fechaEntrada || !fechaSalida) return null;
  const p = AppState.properties.find(x => x.id === propId);
  if (!p || p.modalidad !== 'largo_plazo') return null;
  const ini = p.fechaInicioContrato || '0000-01-01';
  const fin = p.fechaFinContrato || '9999-12-31';
  if (fechaEntrada <= fin && fechaSalida > ini) {
    return { property: p, ini: p.fechaInicioContrato || '', fin: p.fechaFinContrato || '' };
  }
  return null;
}

function validarFechasContratoLP(modalidad, fIni, fFin) {
  if (modalidad === 'largo_plazo' && fIni && fFin && fFin <= fIni) {
    return false;
  }
  return true;
}

/* === src/properties/propertyService.js === */
const propertyService = {
  getById(id) {
    return AppState.properties.find(x => x.id === id) || null;
  },

  upsert(data) {
    const idx = AppState.properties.findIndex(p => p.id === data.id);
    if (idx !== -1) AppState.properties[idx] = data;
    else AppState.properties.push(data);
    AppState.saveCore();
  },

  removeCascade(id) {
    AppState.properties = AppState.properties.filter(p => p.id !== id);
    AppState.bookings = AppState.bookings.filter(b => b.propertyId !== id);
    AppState.expenses = AppState.expenses.filter(e => e.propertyId !== id);
    AppState.saveCore();
  },

  duplicate(id) {
    const p = this.getById(id);
    if (!p) return null;
    const copia = { ...p, id: 'prop_' + Date.now(), nombre: p.nombre + ' (Copia)' };
    AppState.properties.push(copia);
    AppState.saveCore();
    return copia;
  },

  toggleActive(id) {
    const p = this.getById(id);
    if (!p) return null;
    p.activa = (p.activa === false);
    AppState.saveCore();
    return p;
  },

  setBaseRate(id, val) {
    const p = this.getById(id);
    if (!p) return null;
    p.tarifaBase = Math.max(0, parseFloat(val) || 0);
    AppState.saveCore();
    return p;
  },

  addMonthlyPayment(propId, mes, monto, nota) {
    const p = this.getById(propId);
    if (!p) return null;
    if (!Array.isArray(p.pagosMensuales)) p.pagosMensuales = [];
    const payment = {
      id: 'pago_' + Date.now(),
      mes,
      monto,
      nota,
      fechaPago: toLocalISO()
    };
    p.pagosMensuales.push(payment);
    AppState.saveCore();
    return p;
  },

  removeMonthlyPayment(propId, pagoId) {
    const p = this.getById(propId);
    if (!p || !Array.isArray(p.pagosMensuales)) return null;
    p.pagosMensuales = p.pagosMensuales.filter(pg => pg.id !== pagoId);
    AppState.saveCore();
    return p;
  }
};

/* === src/rentals/calendarEngine.js === */
const calendarEngine = {
  buildMonthGrid(gridEl, labelEl, fechaRef, buildDayCellFn) {
    if (!gridEl || !labelEl) return;
    const year = fechaRef.getFullYear();
    const month = fechaRef.getMonth();
    labelEl.textContent = fechaRef.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });

    const firstDay = new Date(year, month, 1).getDay();
    const offset = (firstDay === 0 ? 6 : firstDay - 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const hoyStr = toLocalISO();

    const frag = document.createDocumentFragment();
    for (let i = 0; i < offset; i++) {
      const empty = document.createElement('div');
      empty.className = 'cal-day empty';
      frag.appendChild(empty);
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      frag.appendChild(buildDayCellFn(d, dateStr, hoyStr));
    }

    gridEl.innerHTML = '';
    gridEl.appendChild(frag);
  }
};

/* === src/rentals/rentalService.js === */
const rentalService = {
  hasOverlap(propertyId, fechaEntrada, fechaSalida, excludeId = '') {
    return AppState.bookings.some(
      b => b.propertyId === propertyId && b.id !== excludeId && fechaEntrada < b.fechaSalida && fechaSalida > b.fechaEntrada
    );
  },

  validateBooking(propertyId, fechaEntrada, fechaSalida, excludeId = '') {
    if (!fechaEntrada || !fechaSalida || fechaSalida <= fechaEntrada) {
      return { ok: false, title: 'Fechas inválidas', message: 'La fecha de salida debe ser posterior a la fecha de entrada.' };
    }
    if (conflictoLargoPlazo(propertyId, fechaEntrada, fechaSalida)) {
      return {
        ok: false,
        title: 'Alojamiento alquilado',
        message: 'No se puede crear una reserva temporaria porque el alojamiento tiene un contrato de largo plazo vigente en esas fechas.'
      };
    }
    if (this.hasOverlap(propertyId, fechaEntrada, fechaSalida, excludeId)) {
      return { ok: false, title: 'Fechas ocupadas', message: 'Las fechas seleccionadas se superponen con otra reserva existente.' };
    }
    return { ok: true };
  },

  upsert(data) {
    const idx = AppState.bookings.findIndex(b => b.id === data.id);
    if (idx !== -1) AppState.bookings[idx] = data;
    else AppState.bookings.push(data);
    AppState.saveCore();
  },

  remove(id) {
    AppState.bookings = AppState.bookings.filter(b => b.id !== id);
    AppState.expenses.forEach(e => {
      if (e.bookingId === id) e.bookingId = '';
    });
    AppState.saveCore();
  }
};

/* === src/rentals/ticketService.js === */
const ticketService = {
  obtenerArchivoTickets() {
    const data = storageService.load(STORAGE_KEYS.TICKETS, []);
    return Array.isArray(data) ? data : [];
  },

  guardarTicketEnArchivo(numero, propiedad, huesped, fechaEntrada, texto) {
    const lista = this.obtenerArchivoTickets();
    lista.unshift({
      id: 'tkt_' + Date.now(),
      numero,
      propiedad,
      huesped: huesped || 'Sin especificar',
      fechaEntrada: formatFechaAR(fechaEntrada),
      fechaCreacion: new Date().toLocaleDateString('es-AR'),
      texto
    });
    storageService.save(STORAGE_KEYS.TICKETS, lista);
  },

  eliminarTicketArchivo(id) {
    const lista = this.obtenerArchivoTickets().filter(x => x.id !== id);
    storageService.save(STORAGE_KEYS.TICKETS, lista);
    return lista;
  },

  obtenerSiguienteNroTicket() {
    const current = parseInt(storageService.loadRaw(STORAGE_KEYS.TICKET_SEQ, '0'), 10) || 0;
    const seq = current + 1;
    storageService.save(STORAGE_KEYS.TICKET_SEQ, String(seq));
    return String(seq).padStart(6, '0');
  },

  obtenerFechaHoraTicket() {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}-${mm}-${yyyy} ${hh}:${min}`;
  },

  buildTicketText({ compNum, fechaHora, propNombre, propDireccion, huesped, cantHuespedes, noches, fechaEntrada, fechaSalida, canal, total, senaFinal }) {
    const restaFinal = Math.max(0, total - senaFinal);
    return [
      `*RentaRent*`,
      ``,
      `COMPROBANTE DE RESERVA N° ${compNum}`,
      `${fechaHora}`,
      `----------------------------------------`,
      `Alojamiento: ${propNombre || 'Propiedad'}`,
      propDireccion ? `Dirección: ${propDireccion}` : null,
      `Huésped: ${huesped || 'Sin especificar'} (${cantHuespedes || 1} pers.)`,
      ` (${noches} ${noches === 1 ? 'noche' : 'noches'})`,
      `Check-in:  ${formatFechaAR(fechaEntrada)}`,
      `Check-out: ${formatFechaAR(fechaSalida)}`,
      `Canal: ${canal}`,
      'Estado: Confirmado',
      `----------------------------------------`,
      `Costo Total: ${fmtMonto(total)}`,
      restaFinal === 0 ? `PAGADO` : `Seña: ${fmtMonto(senaFinal)}`,
      restaFinal > 0 ? `Resta Pagar: ${fmtMonto(restaFinal)}` : null
    ].filter(Boolean).join('\n');
  },

  renderTicketCanvas(texto) {
    const lines = texto.split('\n');
    const w = 420;
    const lineH = 24;
    const zigH = 12;
    const h = Math.max(500, 155 + lines.length * lineH + 58 + zigH);

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h - zigH);
    const step = 14;
    for (let x = w; x > 0; x -= step) {
      ctx.lineTo(x - step / 2, h);
      ctx.lineTo(x - step, h - zigH);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, 0, 8, h - zigH);

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.028)';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    for (let y = 140; y < h - 30; y += 140) {
      ctx.save();
      ctx.translate(w / 2, y);
      ctx.rotate(-0.35);
      ctx.fillText('RentaRent', 0, 0);
      ctx.restore();
    }
    ctx.restore();

    const cx = w / 2;
    ctx.save();
    ctx.translate(cx - 24, 14);
    ctx.scale(0.42, 0.42);
    ctx.fillStyle = 'rgba(179,207,229,0.5)';
    ctx.beginPath(); ctx.moveTo(16, 56); ctx.lineTo(60, 18); ctx.lineTo(104, 56); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(74,127,167,0.5)';
    ctx.fillRect(26, 56, 34, 44);
    ctx.fillStyle = 'rgba(80,168,142,0.5)';
    ctx.fillRect(60, 56, 34, 44);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 6;
    ctx.strokeStyle = '#1A3D63';
    ctx.beginPath(); ctx.moveTo(14, 56); ctx.lineTo(60, 18); ctx.lineTo(106, 56); ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = '#4A7FA7';
    ctx.beginPath(); ctx.moveTo(26, 56); ctx.lineTo(26, 100); ctx.lineTo(94, 100); ctx.lineTo(94, 56); ctx.stroke();
    ctx.fillStyle = '#0A1931'; ctx.fillRect(50, 74, 20, 26);
    ctx.fillStyle = '#FFC64F'; ctx.fillRect(53, 37, 14, 14);
    ctx.restore();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RentaRent', w / 2, 78);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText('GESTIÓN DE ALQUILERES TEMPORARIOS', w / 2, 96);

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(24, 110);
    ctx.lineTo(w - 20, 110);
    ctx.stroke();

    let yPos = 136;
    lines.forEach((ln) => {
      const clean = ln.replace(/\*/g, '').trim();
      if (!clean) { yPos += 10; return; }
      if (clean.startsWith('----')) {
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(24, yPos - 6);
        ctx.lineTo(w - 20, yPos - 6);
        ctx.stroke();
        yPos += 14;
        return;
      }
      if (clean === 'RentaRent') return;

      const isBold = clean.startsWith('COMPROBANTE') || clean.startsWith('Alojamiento:') || clean.startsWith('Dirección:') || clean.startsWith('Estado:') || clean.startsWith('Costo Total') || clean === 'PAGADO' || clean.startsWith('Resta Pagar');
      ctx.font = (isBold ? 'bold ' : '') + '15px monospace';
      ctx.fillStyle = (clean === 'PAGADO' || clean.startsWith('Estado:')) ? '#047857' : '#0f172a';

      const colonIdx = clean.indexOf(':');
      if (colonIdx > 0 && !clean.match(/^\d{2}-\d{2}-\d{4}/)) {
        const k = clean.substring(0, colonIdx + 1);
        const v = clean.substring(colonIdx + 1).trim();
        ctx.textAlign = 'left';
        ctx.fillText(k, 26, yPos);
        ctx.textAlign = 'right';
        ctx.fillText(v, w - 24, yPos);
      } else {
        ctx.textAlign = 'center';
        ctx.fillText(clean, w / 2, yPos);
      }
      yPos += lineH;
    });

    ctx.fillStyle = '#64748b';
    ctx.font = '13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('********************************', w / 2, h - zigH - 34);
    ctx.fillText('Gracias por su reserva!', w / 2, h - zigH - 14);

    return canvas;
  }
};

/* === src/guests/guestService.js === */
const guestService = {
  listAll() {
    const map = new Map();
    AppState.bookings.forEach(b => {
      const name = (b.huesped || '').trim();
      if (!name) return;
      if (!map.has(name.toLowerCase())) {
        map.set(name.toLowerCase(), { name, type: 'TEMPORARY_GUEST', email: '', dni: '' });
      }
    });
    AppState.properties.forEach(p => {
      const name = (p.inquilinoNombre || '').trim();
      if (!name) return;
      map.set(name.toLowerCase(), {
        name,
        type: 'LONG_TERM_TENANT',
        dni: p.inquilinoDni || '',
        email: p.inquilinoEmail || '',
        phone: p.inquilinoTel || ''
      });
    });
    return Array.from(map.values());
  }
};

/* === src/dashboard/financeEngine.js === */
function calcularRentabilidadReserva(reservaId, bookingMap, expByBookingMap) {
  const b = bookingMap ? bookingMap.get(reservaId) : AppState.bookings.find(x => x.id === reservaId);
  if (!b) return { bruto: 0, comisiones: 0, limpieza: 0, otrosGastos: 0, totalGastos: 0, neto: 0, margen: 0 };

  const bruto = b.importeCobrado || 0;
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

function calcularResumenPropiedad(propId, desde, hasta, diasPeriodo = 30) {
  const res = AppState.bookings.filter(b => b.propertyId === propId && b.fechaEntrada >= desde && b.fechaEntrada <= hasta);
  const gas = AppState.expenses.filter(e => e.propertyId === propId && e.fecha >= desde && e.fecha <= hasta);

  let nochesOcupadas = 0;
  let ingresosBrutos = 0;
  let comisiones = 0;
  res.forEach(b => {
    nochesOcupadas += calcularNoches(b.fechaEntrada, b.fechaSalida);
    ingresosBrutos += (b.importeCobrado || 0);
  });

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
    ingresosBrutos, comisiones, ingresosNetos,
    gastosTotales, gastosPorCategoria,
    balanceNeto, rentabilidadPct
  };
}

function exportarExcelCSVData(propFiltro = '', canalFiltro = '') {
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
    const rent = calcularRentabilidadReserva(b.id, bookMap, expByBooking);
    const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);
    const total = b.costoTotal || b.importeCobrado || 0;
    const pagado = b.importeCobrado || 0;
    const estado = (total > 0 && pagado < total) ? 'Seña' : 'Pagado';
    csv += `${formatFechaAR(b.fechaEntrada)};"${p ? p.nombre : 'Propiedad'}";"${b.huesped || 'Sin nombre'}";${b.canal};${formatFechaAR(b.fechaEntrada)};${formatFechaAR(b.fechaSalida)};${noches};${rent.bruto};${rent.totalGastos};${rent.neto};${estado}\r\n`;
  });

  downloadBlob(csv, `Planilla_Finanzas_RentaRent_${toLocalISO()}.csv`, 'text/csv;charset=utf-8;');
}

/* === src/dashboard/reportService.js === */
let _chartJsLoadPromise = null;

function cargarChartJS() {
  if (typeof window.Chart !== 'undefined') return Promise.resolve();
  if (_chartJsLoadPromise) return _chartJsLoadPromise;
  _chartJsLoadPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = CHART_JS_CDN;
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
  return _chartJsLoadPromise;
}

function exportarReporteCSV() {
  const propMap = new Map(AppState.properties.map(x => [x.id, x]));
  let csv = '\uFEFFTipo;ID;Propiedad;FechaEntrada/Fecha;FechaSalida/Cat;Canal/Detalle;Importe\r\n';
  AppState.bookings.forEach(b => {
    const p = propMap.get(b.propertyId);
    csv += 'Reserva;' + b.id + ';"' + (p ? p.nombre : '') + '";' + formatFechaAR(b.fechaEntrada) + ';' + formatFechaAR(b.fechaSalida) + ';' + b.canal + ';' + b.importeCobrado + '\r\n';
  });
  AppState.expenses.forEach(e => {
    const p = propMap.get(e.propertyId);
    csv += 'Gasto;' + e.id + ';"' + (p ? p.nombre : '') + '";' + formatFechaAR(e.fecha) + ';"' + e.categoria + '";"' + (e.descripcion || '') + '";' + e.importe + '\r\n';
  });
  downloadBlob(csv, 'Reporte_RentaRent_' + toLocalISO() + '.csv', 'text/csv;charset=utf-8;');
}

function exportarPDF() {
  window.print();
}

/* === src/modules/expenses/expenseService.js === */
const expenseService = {
  upsert(data) {
    const idx = AppState.expenses.findIndex(x => x.id === data.id);
    if (idx !== -1) AppState.expenses[idx] = data;
    else AppState.expenses.push(data);
    AppState.saveCore();
  },

  remove(id) {
    AppState.expenses = AppState.expenses.filter(e => e.id !== id);
    AppState.saveCore();
  }
};

/* === src/modules/licensing/licenseService.js === */
let deferredInstallPrompt = null;

function mostrarModalLicencia(bloqueado, remainingDays, deviceId) {
  if (document.getElementById('cr-license-overlay')) return;
  const overlay = document.createElement('div');
  overlay.id = 'cr-license-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(10,25,49,0.96);display:flex;align-items:center;justify-content:center;padding:20px;';
  overlay.innerHTML = `
    <div style="background:#1A3D63;border:1px solid rgba(179,207,229,0.22);border-radius:20px;padding:28px 24px;max-width:380px;width:100%;text-align:center;box-shadow:0 16px 36px rgba(0,0,0,0.55);">
      <h2 style="color:#F6FAFD;font-size:1.25rem;margin-bottom:8px;font-weight:800;">Activación RentaRent</h2>
      <p style="color:#B3CFE5;font-size:0.88rem;margin-bottom:14px;">
        ${bloqueado ? 'El período de prueba de 15 días ha finalizado. Ingresa tu clave CR para continuar.' : `Te quedan ${remainingDays} días de prueba. Ingresa tu clave CR para activar.`}
      </p>
      <div style="background:#0A1931;border:1px solid rgba(179,207,229,0.2);border-radius:12px;padding:10px 12px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <div style="text-align:left;">
          <div style="font-size:0.7rem;color:#B3CFE5;text-transform:uppercase;">Nº de Equipo</div>
          <div id="cr-device-id" style="font-family:monospace;font-size:0.95rem;font-weight:800;color:#F6FAFD;">${deviceId}</div>
        </div>
        <button type="button" id="cr-copy-device" style="padding:6px 10px;border-radius:8px;border:1px solid rgba(179,207,229,0.25);background:#1A3D63;color:#F6FAFD;font-size:0.78rem;font-weight:600;cursor:pointer;">Copiar</button>
      </div>
      <input id="cr-key-input" type="text" placeholder="Clave CR (ej. CR-XXXXXX)" style="width:100%;padding:12px 14px;border-radius:12px;border:1px solid rgba(179,207,229,0.25);background:#0A1931;color:#F6FAFD;font-size:1rem;margin-bottom:10px;outline:none;box-sizing:border-box;text-transform:uppercase;" />
      <div id="cr-key-error" style="color:#f87171;font-size:0.82rem;margin-bottom:10px;display:none;">Ingresa una clave CR válida (mínimo 6 caracteres, iniciando con CR).</div>
      <button id="cr-key-btn" style="width:100%;padding:12px;border-radius:12px;border:none;background:#10b981;color:#fff;font-size:0.95rem;font-weight:700;cursor:pointer;">Activar Licencia</button>
      ${bloqueado ? '' : '<button id="cr-key-later" style="width:100%;margin-top:8px;padding:10px;border-radius:12px;border:1px solid rgba(179,207,229,0.25);background:transparent;color:#B3CFE5;font-size:0.85rem;cursor:pointer;">Continuar en prueba</button>'}
    </div>
  `;
  document.body.appendChild(overlay);

  const inp = document.getElementById('cr-key-input');
  const btn = document.getElementById('cr-key-btn');
  const err = document.getElementById('cr-key-error');
  const later = document.getElementById('cr-key-later');
  const copyDevBtn = document.getElementById('cr-copy-device');
  if (copyDevBtn) {
    copyDevBtn.addEventListener('click', () => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(deviceId).then(() => { copyDevBtn.textContent = 'Copiado'; });
      }
    });
  }

  function validar() {
    const val = (inp.value || '').trim().toUpperCase();
    if (val.startsWith('CR') && val.length >= 6) {
      storageService.save(STORAGE_KEYS.LICENSE, val);
      overlay.remove();
      const badge = document.getElementById('trial-badge-btn');
      if (badge) badge.remove();
    } else {
      err.style.display = 'block';
      inp.focus();
    }
  }

  btn.addEventListener('click', validar);
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') validar(); });
  if (later) later.addEventListener('click', () => overlay.remove());
  setTimeout(() => inp.focus(), 100);
}

function initLicenciaAndPWA() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const btn = document.getElementById('install-pwa-btn');
    const themeBtn = document.getElementById('theme-toggle-btn');
    if (btn) {
      btn.style.display = 'inline-flex';
      if (themeBtn) themeBtn.style.marginLeft = '0';
    }
  });

  if (storageService.loadRaw(STORAGE_KEYS.LICENSE)) return;

  let deviceId = storageService.loadRaw(STORAGE_KEYS.DEVICE);
  if (!deviceId) {
    deviceId = 'RR-' + Math.random().toString(36).substring(2, 6).toUpperCase() + '-' + Math.random().toString(36).substring(2, 6).toUpperCase();
    storageService.save(STORAGE_KEYS.DEVICE, deviceId);
  }

  let start = parseInt(storageService.loadRaw(STORAGE_KEYS.TRIAL), 10);
  if (!start || isNaN(start)) {
    start = Date.now();
    storageService.save(STORAGE_KEYS.TRIAL, String(start));
  }

  const elapsedDays = Math.floor((Date.now() - start) / 86400000);
  const remainingDays = Math.max(0, TRIAL_DAYS - elapsedDays);

  if (remainingDays <= 0) {
    mostrarModalLicencia(true, remainingDays, deviceId);
  } else {
    const themeBtn = document.getElementById('theme-toggle-btn');
    const header = themeBtn ? themeBtn.parentElement : document.querySelector('.app-header');
    if (header) {
      const badge = document.createElement('button');
      badge.id = 'trial-badge-btn';
      badge.className = 'btn btn-secondary btn-sm';
      badge.style.cssText = 'font-size:0.75rem; padding:0.35rem 0.65rem; margin-left:0.4rem; white-space:nowrap;';
      badge.textContent = `Prueba: ${remainingDays}d`;
      badge.title = 'Activar con clave CR';
      badge.onclick = () => mostrarModalLicencia(false, remainingDays, deviceId);
      header.appendChild(badge);
    }
  }
}

function instalarPWA() {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    deferredInstallPrompt.userChoice.then(() => {
      deferredInstallPrompt = null;
      const btn = document.getElementById('install-pwa-btn');
      if (btn) btn.style.display = 'none';
    });
  } else {
    alert('Para instalar en tu teléfono:\n\n• En Android (Chrome): Toca el menú ⋮ → "Instalar aplicación".\n• En iPhone (Safari): Toca Compartir → "Agregar a pantalla de inicio".');
  }
}

/* === src/ui/components/modalManager.js === */
function cerrarModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('open');
}

function mostrarAlerta(mensaje, titulo = 'Aviso') {
  document.getElementById('app-dialog-title').textContent = titulo;
  document.getElementById('app-dialog-msg').textContent = mensaje;
  document.getElementById('app-dialog-cancel').style.display = 'none';
  const okBtn = document.getElementById('app-dialog-ok');
  okBtn.className = 'btn btn-primary';
  okBtn.textContent = 'Aceptar';
  okBtn.onclick = () => cerrarModal('modal-app-dialog');
  document.getElementById('modal-app-dialog').classList.add('open');
}

function mostrarConfirmacion(mensaje, onConfirm, titulo = 'Confirmar acción') {
  document.getElementById('app-dialog-title').textContent = titulo;
  document.getElementById('app-dialog-msg').textContent = mensaje;
  document.getElementById('app-dialog-cancel').style.display = 'inline-flex';
  const okBtn = document.getElementById('app-dialog-ok');
  okBtn.className = 'btn btn-danger';
  okBtn.textContent = 'Confirmar';
  okBtn.onclick = () => {
    cerrarModal('modal-app-dialog');
    if (onConfirm) onConfirm();
  };
  document.getElementById('modal-app-dialog').classList.add('open');
}

function toggleTheme() {
  const isLight = document.body.classList.toggle('light-mode');
  storageService.save(STORAGE_KEYS.THEME, isLight ? 'light' : 'dark');
  const btn = document.getElementById('theme-toggle-btn');
  if (btn) btn.textContent = isLight ? '🌙' : '☀️';
}

function initThemeAndDatePickers() {
  if (storageService.loadRaw(STORAGE_KEYS.THEME) === 'light') {
    document.body.classList.add('light-mode');
    const btn = document.getElementById('theme-toggle-btn');
    if (btn) btn.textContent = '🌙';
  }
  document.querySelectorAll('input[type="date"]').forEach(inp => {
    const openCal = () => {
      if (typeof inp.showPicker === 'function') {
        try { inp.showPicker(); } catch (e) {}
      }
    };
    inp.addEventListener('click', openCal);
    inp.addEventListener('focus', openCal);
  });
}

function initBackHandler(onSwitchDashboard) {
  history.replaceState({ root: true }, '');
  history.pushState({ app: true }, '');
  document.addEventListener('click', (e) => {
    if (e.target.closest('.giftcard') || e.target.closest('[onclick*="abrirModal"]') || e.target.closest('[onclick*="abrirHistorial"]')) {
      history.pushState({ modal: true }, '');
    }
  });
  window.addEventListener('popstate', () => {
    const openModals = Array.from(document.querySelectorAll('.modal-overlay.open'));
    if (openModals.length > 0) {
      openModals[openModals.length - 1].classList.remove('open');
      history.pushState({ app: true }, '');
      return;
    }
    const activeTab = document.querySelector('.tab-content.active');
    if (activeTab && activeTab.id !== 'tab-dashboard') {
      if (typeof onSwitchDashboard === 'function') onSwitchDashboard();
      history.pushState({ app: true }, '');
      return;
    }
    history.pushState({ app: true }, '');
  });
}

function initWheelGuard() {
  document.addEventListener('wheel', (e) => {
    const active = document.activeElement;
    if (active && active.tagName === 'INPUT' && active.type === 'number') {
      active.blur();
    }
    if (e.target && e.target.tagName === 'INPUT' && e.target.type === 'number') {
      e.preventDefault();
    }
  }, { passive: false });
}

/* === src/ui/components/tabRouter.js === */
let _tabRenderers = {};

function registerTabRenderers(renderersMap) {
  _tabRenderers = renderersMap || {};
}

function switchTab(tabId, btnEl) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));

  const tabEl = document.getElementById('tab-' + tabId);
  if (tabEl) tabEl.classList.add('active');
  AppState.ui.activeTab = tabId;

  if (btnEl) {
    btnEl.classList.add('active');
  } else {
    const navBtns = document.querySelectorAll('.nav-item');
    const tabNames = ['dashboard', 'reservas', 'gastos', 'propiedades', 'reportes'];
    const idx = tabNames.indexOf(tabId);
    if (idx !== -1 && navBtns[idx]) navBtns[idx].classList.add('active');
  }

  if (AppState.ui.tabRenderedVersion[tabId] === AppState.ui.dataVersion) return;

  const fn = _tabRenderers[tabId];
  if (typeof fn === 'function') fn();
  AppState.ui.tabRenderedVersion[tabId] = AppState.ui.dataVersion;
}

function renderIfActive(tabId, fn) {
  const el = document.getElementById('tab-' + tabId);
  if (el && el.classList.contains('active') && typeof fn === 'function') {
    fn();
    AppState.ui.tabRenderedVersion[tabId] = AppState.ui.dataVersion;
  }
}

function actualizarSelectReservaGasto() {
  const propSel = document.getElementById('gas-propiedad');
  const resSel = document.getElementById('gas-reserva');
  if (!propSel || !resSel) return;
  const propId = propSel.value;
  let html = '<option value="">-- Gasto General de Propiedad --</option>';
  const propBookings = AppState.bookings.filter(b => b.propertyId === propId);
  propBookings.forEach(b => {
    html += `<option value="${b.id}">Reserva: ${b.huesped || 'Huésped'} (${formatFechaAR(b.fechaEntrada)} a ${formatFechaAR(b.fechaSalida)})</option>`;
  });
  resSel.innerHTML = html;
}

function poblarSelectsPropiedades() {
  const selects = ['res-propiedad', 'gas-propiedad', 'filtro-reserva-prop', 'filtro-gasto-prop', 'rep-prop', 'fin-prop-filtro'];
  selects.forEach(id => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const val = sel.value;
    let html = (id.startsWith('filtro') || id.startsWith('rep') || id.startsWith('fin')) ? '<option value="">Todas las propiedades</option>' : '';
    AppState.properties.forEach(p => {
      html += `<option value="${p.id}">${p.nombre} (${p.tipo})</option>`;
    });
    sel.innerHTML = html;
    if (val) sel.value = val;
  });
  actualizarSelectReservaGasto();
}

function poblarSelectAnios() {
  const repSel = document.getElementById('rep-anio');
  if (!repSel) return;
  const currentYear = new Date().getFullYear();
  let html = '';
  for (let y = currentYear; y >= currentYear - 3; y--) {
    html += `<option value="${y}">${y}</option>`;
  }
  repSel.innerHTML = html;
}

/* === src/ui/components/dashboardView.js === */
function renderGiftcards() {
  const grid = document.getElementById('dash-giftcards-grid');
  if (!grid) return;
  grid.innerHTML = '';

  if (AppState.properties.length === 0) {
    grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:var(--text-muted);padding:1rem;">No hay alojamientos. Crea uno con "+ Nuevo Alojamiento".</div>';
    return;
  }

  const mesActual = toLocalISO().substring(0, 7);
  const hoyG = toLocalISO();

  AppState.properties.forEach((p, idx) => {
    const card = document.createElement('div');
    card.onclick = () => { if (typeof window.abrirModalPropDetalle === 'function') window.abrirModalPropDetalle(p.id); };

    if (p.modalidad === 'largo_plazo') {
      const meses = p.mesesContrato || ((p.aniosContrato || 2) * 12);
      const pagos = Array.isArray(p.pagosMensuales) ? p.pagosMensuales : [];
      const mesPagado = pagos.some(pg => pg.mes === mesActual);
      const mensual = p.valorMensual || 0;
      card.className = 'giftcard giftcard-lp';
      card.innerHTML = `
        <div>
          <div class="giftcard-top">
            <span class="giftcard-badge giftcard-lp-badge">🏢 LARGO PLAZO • ${meses}m</span>
            <button type="button" class="giftcard-lp-btn" onclick="event.stopPropagation(); abrirModalContratoLP('${p.id}')">📄 Contrato</button>
          </div>
          <div class="giftcard-title">${p.nombre}</div>
          <div class="giftcard-sub">${p.direccion || 'Sin dirección'}</div>
          <div class="giftcard-lp-tenant">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">👤 ${p.inquilinoNombre || 'Sin inquilino asignado'}</span>
            <span style="font-weight:700;color:${mesPagado ? '#34d399' : '#fbbf24'};white-space:nowrap;">${mesPagado ? '✅ Mes al día' : '⏳ Pendiente'}</span>
          </div>
        </div>
        <div class="giftcard-stats" style="border-top-color:rgba(255,198,79,0.22);">
          <span>Cobros: ${pagos.length}/${meses} • ${p.ajusteFrecuencia || 'Semestral'} (${p.ajusteIndice || 'ICL'})</span>
          <span class="giftcard-amount" style="color:#ffd470;">${fmtMonto(mensual)}/mes</span>
        </div>
      `;
    } else {
      const propBookings = AppState.bookings.filter(b => b.propertyId === p.id && b.fechaSalida >= hoyG);
      const totalIng = propBookings.reduce((s, b) => s + (b.importeCobrado || 0), 0);
      const grad = GIFTCARD_GRADIENTS[idx % GIFTCARD_GRADIENTS.length];
      card.className = 'giftcard';
      card.style.background = grad;
      card.innerHTML = `
        <div>
          <div class="giftcard-top">
            <span class="giftcard-badge">${p.tipo || 'Alojamiento'}</span>
            <span style="font-size:0.75rem;opacity:0.9;">📅</span>
          </div>
          <div class="giftcard-title">${p.nombre}</div>
          <div class="giftcard-sub">${p.direccion || 'Sin dirección'}</div>
        </div>
        <div class="giftcard-stats">
          <span>${propBookings.length} reserva${propBookings.length === 1 ? '' : 's'}</span>
          <span class="giftcard-amount">${fmtMonto(totalIng)}</span>
        </div>
      `;
    }
    grid.appendChild(card);
  });
}

function renderDashboard(opts) {
  if (!(opts && opts.skipGiftcards)) renderGiftcards();
  const hoy = new Date();
  const mesActual = toLocalISO(hoy).substring(0, 7);
  const anioActual = hoy.getFullYear();
  const periodoFiltro = AppState.filters.periodoFiltro;

  let resFiltradas = AppState.bookings.slice();
  let expFiltradas = AppState.expenses.slice();

  if (periodoFiltro === 'mes') {
    resFiltradas = resFiltradas.filter(b => b.fechaEntrada.startsWith(mesActual));
    expFiltradas = expFiltradas.filter(e => e.fecha.startsWith(mesActual));
  } else if (periodoFiltro === 'anio') {
    resFiltradas = resFiltradas.filter(b => b.fechaEntrada.startsWith(anioActual.toString()));
    expFiltradas = expFiltradas.filter(e => e.fecha.startsWith(anioActual.toString()));
  } else if (periodoFiltro === 'trimestre') {
    const mesNum = hoy.getMonth() + 1;
    const qMeses = mesNum <= 3 ? ['01', '02', '03'] : mesNum <= 6 ? ['04', '05', '06'] : mesNum <= 9 ? ['07', '08', '09'] : ['10', '11', '12'];
    resFiltradas = resFiltradas.filter(b => qMeses.some(m => b.fechaEntrada.startsWith(`${anioActual}-${m}`)));
    expFiltradas = expFiltradas.filter(e => qMeses.some(m => e.fecha.startsWith(`${anioActual}-${m}`)));
  }

  const totalIngresos = resFiltradas.reduce((s, b) => s + b.importeCobrado, 0);
  const totalGastos = expFiltradas.reduce((s, e) => s + e.importe, 0);
  const beneficioNeto = totalIngresos - totalGastos;

  let diasOcupados = 0;
  resFiltradas.forEach(b => {
    diasOcupados += calcularNoches(b.fechaEntrada, b.fechaSalida);
  });

  const diasPeriodo = periodoFiltro === 'mes' ? 30 : periodoFiltro === 'trimestre' ? 90 : 365;
  const capacidadTotalDias = Math.max(1, AppState.properties.length) * diasPeriodo;
  const ocupacionPct = Math.min(100, Math.round((diasOcupados / capacidadTotalDias) * 100));
  const adr = diasOcupados > 0 ? Math.round(totalIngresos / diasOcupados) : 0;

  document.getElementById('dash-neto').textContent = fmtMonto(beneficioNeto);
  document.getElementById('dash-ingresos').textContent = fmtMonto(totalIngresos);
  document.getElementById('dash-gastos').textContent = fmtMonto(totalGastos);
  document.getElementById('dash-res-cant').textContent = `${resFiltradas.length} reservas`;
  document.getElementById('dash-ocupacion').textContent = `${ocupacionPct}%`;
  document.getElementById('dash-dias-sub').textContent = `${diasOcupados} noches reservadas`;
  document.getElementById('dash-adr').textContent = fmtMonto(adr);

  const listEl = document.getElementById('dash-reservas-list');
  const hoyStr = toLocalISO();
  const ultimas = AppState.bookings
    .filter(b => b.fechaSalida >= hoyStr)
    .sort((a, b) => a.fechaEntrada.localeCompare(b.fechaEntrada))
    .slice(0, 6);

  if (ultimas.length === 0) {
    listEl.innerHTML = '<div class="empty-state">No hay próximas reservas. Tocá + para agregar una.</div>';
  } else {
    const propMap = new Map(AppState.properties.map(p => [p.id, p]));
    listEl.innerHTML = ultimas.map(b => {
      const prop = propMap.get(b.propertyId);
      return `
        <div class="list-card" onclick="editarReserva('${b.id}')" style="cursor:pointer; padding:0.85rem 1rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
            <div>
              <div class="list-card-title" style="font-size:0.95rem;">${prop ? prop.nombre : 'Propiedad'}</div>
              <div class="list-card-sub" style="margin-top:0.15rem;">${b.huesped || 'Reserva sin nombre'}</div>
            </div>
            <div style="text-align:right; font-size:0.8rem; font-weight:700; color:var(--accent-primary);">
              ${formatFechaAR(b.fechaEntrada)}<br><span style="color:var(--text-muted); font-weight:500;">al ${formatFechaAR(b.fechaSalida)}</span>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }
}

function cambiarPeriodo(periodo, el) {
  AppState.filters.periodoFiltro = periodo;
  document.querySelectorAll('.period-btn').forEach(b => b.classList.remove('active'));
  if (el) el.classList.add('active');
  renderDashboard({ skipGiftcards: true });
}

/* === src/ui/components/financeTableView.js === */
function renderGrillaExcel() {
  const tbody = document.getElementById('fin-excel-tbody');
  const consTotEl = document.getElementById('fin-consolidado-totales');
  if (!tbody) return;

  const gf = AppState.filters.globalFilter;
  const rango = getRangoFechas(gf.preset, gf.desde, gf.hasta);
  const propFiltro = document.getElementById('fin-prop-filtro')?.value || '';
  const q = (document.getElementById('fin-excel-search')?.value || '').trim().toLowerCase();
  const canalFiltro = document.getElementById('fin-canal-filtro')?.value || '';

  const propMap = new Map(AppState.properties.map(x => [x.id, x]));
  const bookMap = new Map();
  const expByBooking = new Map();
  AppState.expenses.forEach(e => {
    if (!e.bookingId) return;
    let arr = expByBooking.get(e.bookingId);
    if (!arr) { arr = []; expByBooking.set(e.bookingId, arr); }
    arr.push(e);
  });

  let rows = AppState.bookings
    .filter(b => b.fechaEntrada >= rango.desde && b.fechaEntrada <= rango.hasta)
    .filter(b => !propFiltro || b.propertyId === propFiltro)
    .filter(b => !canalFiltro || b.canal === canalFiltro)
    .map(b => {
      bookMap.set(b.id, b);
      const p = propMap.get(b.propertyId);
      const rent = calcularRentabilidadReserva(b.id, bookMap, expByBooking);
      const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);
      const total = b.costoTotal || b.importeCobrado || 0;
      const pagado = b.importeCobrado || 0;
      const estado = (total > 0 && pagado < total) ? 'Seña' : 'Pagado';
      return {
        id: b.id,
        fecha: b.fechaEntrada,
        propiedad: p ? p.nombre : 'Propiedad',
        huesped: b.huesped || 'Sin nombre',
        canal: b.canal || '-',
        checkin: b.fechaEntrada,
        checkout: b.fechaSalida,
        noches,
        ingreso: rent.bruto,
        gasto: rent.totalGastos,
        resultado: rent.neto,
        estado
      };
    });

  if (q) {
    rows = rows.filter(r =>
      r.propiedad.toLowerCase().includes(q) ||
      r.huesped.toLowerCase().includes(q) ||
      r.canal.toLowerCase().includes(q) ||
      formatFechaAR(r.fecha).includes(q)
    );
  }

  const sortCol = AppState.filters.excelSortCol;
  const sortDir = AppState.filters.excelSortDir;
  rows.sort((a, b) => {
    const va = a[sortCol], vb = b[sortCol];
    const cmp = (typeof va === 'number') ? (va - vb) : String(va).localeCompare(String(vb));
    return sortDir === 'asc' ? cmp : -cmp;
  });

  if (consTotEl) {
    const sumIng = rows.reduce((s, r) => s + r.ingreso, 0);
    const sumGas = rows.reduce((s, r) => s + r.gasto, 0);
    const sumRes = rows.reduce((s, r) => s + r.resultado, 0);
    const sumNoches = rows.reduce((s, r) => s + r.noches, 0);
    consTotEl.innerHTML = `Reservas: <strong>${rows.length}</strong> | Noches: <strong>${sumNoches}</strong> | Ingresos: <strong style="color:#38bdf8;">${fmtMonto(sumIng)}</strong> | Gastos: <strong style="color:#f87171;">-${fmtMonto(sumGas)}</strong> | Neto: <strong style="color:var(--accent-primary);">${fmtMonto(sumRes)}</strong>`;
  }

  if (rows.length === 0) {
    tbody.innerHTML = '<tr><td colspan="11" style="text-align:center;color:var(--text-muted);padding:1rem;">Sin registros para los filtros seleccionados.</td></tr>';
    return;
  }

  tbody.innerHTML = rows.map(r => `
    <tr>
      <td>${formatFechaAR(r.fecha)}</td>
      <td>${r.propiedad}</td>
      <td>${r.huesped}</td>
      <td>${r.canal}</td>
      <td>${formatFechaAR(r.checkin)}</td>
      <td>${formatFechaAR(r.checkout)}</td>
      <td>${r.noches}</td>
      <td style="color:#38bdf8;font-weight:700;">${fmtMonto(r.ingreso)}</td>
      <td style="color:#f87171;">-${fmtMonto(r.gasto)}</td>
      <td style="color:var(--accent-primary);font-weight:800;">${fmtMonto(r.resultado)}</td>
      <td>${r.estado}</td>
      <td style="display:flex;gap:0.3rem;"><button type="button" class="btn btn-secondary btn-sm" style="padding:0.2rem 0.5rem;font-size:0.72rem;" onclick="generarTicketReserva('${r.id}')">Ver</button><button type="button" class="btn btn-danger btn-sm" style="padding:0.2rem 0.45rem;font-size:0.72rem;" onclick="eliminarReserva('${r.id}')">X</button></td>
    </tr>
  `).join('');
}

const debouncedRenderGrillaExcel = debounce(() => renderGrillaExcel(), 150);

function renderFinanzasModulo() {
  const gf = AppState.filters.globalFilter;
  const rango = getRangoFechas(gf.preset, gf.desde, gf.hasta);
  const propFiltro = document.getElementById('fin-prop-filtro')?.value || '';

  const consEl = document.getElementById('fin-consolidado-list');
  if (consEl) {
    let totIng = 0, totGas = 0, totRes = 0;
    const props = propFiltro ? AppState.properties.filter(p => p.id === propFiltro) : AppState.properties;
    let html = props.map(p => {
      const r = calcularResumenPropiedad(p.id, rango.desde, rango.hasta, rango.dias);
      totIng += r.ingresosBrutos;
      totGas += r.gastosTotales;
      totRes += r.balanceNeto;
      return `
        <div class="list-card" style="padding:0.9rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.4rem;">
            <strong style="font-size:0.95rem;">${p.nombre}</strong>
            <span class="prop-status-badge ${p.activa === false ? 'inactiva' : 'activa'}">${p.activa === false ? 'Inactiva' : 'Activa'}</span>
          </div>
          <div class="profit-breakdown" style="margin-top:0.25rem;">
            <div class="profit-row"><span>Ingresos (${r.cantidadReservas} res / ${r.nochesOcupadas}n • ${r.ocupacionPct}% ocup.):</span><span style="color:#38bdf8;font-weight:700;">${fmtMonto(r.ingresosBrutos)}</span></div>
            <div class="profit-row"><span>Gastos totales:</span><span style="color:#f87171;">-${fmtMonto(r.gastosTotales)}</span></div>
            <div class="profit-row net"><span>Resultado Neto (${r.rentabilidadPct}%):</span><span>${fmtMonto(r.balanceNeto)}</span></div>
          </div>
        </div>
      `;
    }).join('');

    if (!propFiltro) {
      const genGas = AppState.expenses
        .filter(e => !e.propertyId && e.fecha >= rango.desde && e.fecha <= rango.hasta)
        .reduce((s, e) => s + (e.importe || 0), 0);
      if (genGas > 0) {
        totGas += genGas;
        totRes -= genGas;
        html += `<div class="list-card" style="padding:0.75rem;"><div class="profit-row"><span>Gastos Generales (sin propiedad):</span><span style="color:#f87171;">-${fmtMonto(genGas)}</span></div></div>`;
      }
    }

    html += `
      <div class="metric-card highlight" style="margin-top:0.5rem;">
        <div class="metric-label">TOTAL GENERAL (${formatFechaAR(rango.desde)} al ${formatFechaAR(rango.hasta)})</div>
        <div style="display:flex;justify-content:space-between;margin-top:0.4rem;font-size:0.85rem;">
          <span>Ingresos: <strong style="color:#38bdf8;">${fmtMonto(totIng)}</strong></span>
          <span>Gastos: <strong style="color:#f87171;">-${fmtMonto(totGas)}</strong></span>
        </div>
        <div class="metric-value net" style="margin-top:0.3rem;">${fmtMonto(totRes)}</div>
      </div>
    `;
    consEl.innerHTML = html;
  }

  renderGrillaExcel();
}

function aplicarFiltroGlobalFinanzas(preset, btnEl) {
  const gf = AppState.filters.globalFilter;
  gf.preset = preset;
  if (btnEl) {
    document.querySelectorAll('#fin-filter-bar .period-btn').forEach(b => b.classList.remove('active'));
    btnEl.classList.add('active');
  }
  const customWrap = document.getElementById('fin-custom-dates');
  if (customWrap) customWrap.style.display = (preset === 'personalizado') ? 'flex' : 'none';
  if (preset === 'personalizado') {
    gf.desde = document.getElementById('fin-desde')?.value || '';
    gf.hasta = document.getElementById('fin-hasta')?.value || '';
  }
  renderFinanzasModulo();
}

function ordenarExcelPor(col) {
  if (AppState.filters.excelSortCol === col) {
    AppState.filters.excelSortDir = (AppState.filters.excelSortDir === 'asc' ? 'desc' : 'asc');
  } else {
    AppState.filters.excelSortCol = col;
    AppState.filters.excelSortDir = 'asc';
  }
  renderGrillaExcel();
}

function exportarExcelCSV() {
  const propFiltro = document.getElementById('fin-prop-filtro')?.value || '';
  const canalFiltro = document.getElementById('fin-canal-filtro')?.value || '';
  exportarExcelCSVData(propFiltro, canalFiltro);
}

/* === src/ui/components/expensesView.js === */
function renderGastos() {
  const listEl = document.getElementById('gastos-list');
  if (!listEl) return;
  const propFiltro = document.getElementById('filtro-gasto-prop').value;
  const catFiltro = document.getElementById('filtro-gasto-cat').value;

  let list = AppState.expenses.slice();
  if (propFiltro) list = list.filter(e => e.propertyId === propFiltro);
  if (catFiltro) list = list.filter(e => e.categoria === catFiltro);

  if (list.length === 0) {
    listEl.innerHTML = '<div class="empty-state">No hay gastos registrados con estos filtros.</div>';
    return;
  }

  const propMap = new Map(AppState.properties.map(p => [p.id, p]));
  const bookMap = new Map(AppState.bookings.map(b => [b.id, b]));

  listEl.innerHTML = list.reverse().map(e => {
    const prop = propMap.get(e.propertyId);
    const res = e.bookingId ? bookMap.get(e.bookingId) : null;
    return `
      <div class="list-card">
        <div class="list-card-header">
          <div>
            <div class="list-card-title">${e.categoria} - ${fmtMonto(e.importe)}</div>
            <div class="list-card-sub">${prop ? prop.nombre : 'Propiedad general'} &bull; ${formatFechaAR(e.fecha)}</div>
            ${e.descripcion ? `<div style="font-size:0.78rem; color:#cbd5e1; margin-top:0.2rem;">${e.descripcion}</div>` : ''}
            ${res ? `<div style="font-size:0.75rem; color:#a78bfa; margin-top:0.2rem;"> Asoc. a reserva: ${res.huesped || 'Reserva'} (${res.fechaEntrada})</div>` : '<div style="font-size:0.75rem; color:var(--text-muted); margin-top:0.2rem;">Gasto Fijo / General</div>'}
          </div>
          <button class="btn btn-danger btn-sm" onclick="eliminarGasto('${e.id}')">X</button>
        </div>
      </div>
    `;
  }).join('');
}

function abrirModalGasto() {
  if (AppState.properties.length === 0) {
    alert('Debés crear al menos un alojamiento antes de registrar gastos.');
    switchTab('propiedades');
    return;
  }
  document.getElementById('gas-id').value = '';
  document.getElementById('gas-importe').value = '';
  document.getElementById('gas-fecha').value = toLocalISO();
  document.getElementById('gas-desc').value = '';
  document.getElementById('gasto-modal-title').textContent = 'Registrar Gasto';
  actualizarSelectReservaGasto();
  document.getElementById('modal-gasto').classList.add('open');
}

function asociarGastoReserva(bookingId, propertyId) {
  abrirModalGasto();
  document.getElementById('gas-propiedad').value = propertyId;
  actualizarSelectReservaGasto();
  document.getElementById('gas-reserva').value = bookingId;
}

function guardarGasto(e) {
  e.preventDefault();
  const id = document.getElementById('gas-id').value || 'gas_' + Date.now();
  const propertyId = document.getElementById('gas-propiedad').value;
  const bookingId = document.getElementById('gas-reserva').value;
  const categoria = document.getElementById('gas-categoria').value;
  const importe = parseFloat(document.getElementById('gas-importe').value) || 0;
  const fecha = document.getElementById('gas-fecha').value;
  const descripcion = document.getElementById('gas-desc').value.trim();

  if (!fecha || importe <= 0) {
    mostrarAlerta('Ingresá una fecha y un importe mayor a 0.', 'Datos inválidos');
    return;
  }

  expenseService.upsert({ id, propertyId, bookingId, categoria, importe, fecha, descripcion });
  cerrarModal('modal-gasto');
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('gastos', renderGastos);
  if (typeof window.renderReservas === 'function') renderIfActive('reservas', window.renderReservas);
}

function eliminarGasto(id) {
  mostrarConfirmacion('¿Eliminar este gasto?', () => {
    expenseService.remove(id);
    renderIfActive('dashboard', renderDashboard);
    renderIfActive('gastos', renderGastos);
    if (typeof window.renderReservas === 'function') renderIfActive('reservas', window.renderReservas);
  }, 'Eliminar Gasto');
}

/* === src/ui/components/reportsView.js === */
function renderGraficoDashboard() {
  if (typeof window.Chart === 'undefined') {
    cargarChartJS().then(() => renderGraficoDashboard()).catch(() => {});
    return;
  }
  const ctx = document.getElementById('chartDashboard');
  if (!ctx) return;

  const mesesLabels = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const currentYear = new Date().getFullYear();
  const ingPorMes = new Array(12).fill(0);
  const gasPorMes = new Array(12).fill(0);
  const netoPorMes = new Array(12).fill(0);

  AppState.bookings.forEach(b => {
    if (b.fechaEntrada.startsWith(currentYear.toString())) {
      const m = parseInt(b.fechaEntrada.substring(5, 7), 10) - 1;
      if (m >= 0 && m < 12) ingPorMes[m] += b.importeCobrado;
    }
  });

  AppState.expenses.forEach(e => {
    if (e.fecha.startsWith(currentYear.toString())) {
      const m = parseInt(e.fecha.substring(5, 7), 10) - 1;
      if (m >= 0 && m < 12) gasPorMes[m] += e.importe;
    }
  });

  for (let i = 0; i < 12; i++) netoPorMes[i] = ingPorMes[i] - gasPorMes[i];

  if (AppState.ui.chartDashInstance) AppState.ui.chartDashInstance.destroy();

  AppState.ui.chartDashInstance = new window.Chart(ctx, {
    type: 'bar',
    data: {
      labels: mesesLabels,
      datasets: [
        { label: 'Ganancia Neta', data: netoPorMes, backgroundColor: '#10b981', borderRadius: 6 },
        { label: 'Gastos', data: gasPorMes, backgroundColor: '#ef4444', borderRadius: 6 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: { legend: { labels: { color: '#94a3b8', font: { size: 11 } } } },
      scales: {
        x: { ticks: { color: '#94a3b8' }, grid: { display: false } },
        y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.05)' } }
      }
    }
  });
}

function renderReporte() {
  const anio = document.getElementById('rep-anio').value || new Date().getFullYear().toString();
  const propId = document.getElementById('rep-prop').value;

  let bList = AppState.bookings.filter(b => b.fechaEntrada.startsWith(anio));
  let eList = AppState.expenses.filter(e => e.fecha.startsWith(anio));

  if (propId) {
    bList = bList.filter(b => b.propertyId === propId);
    eList = eList.filter(e => e.propertyId === propId);
  }

  const ing = bList.reduce((s, b) => s + b.importeCobrado, 0);
  const gas = eList.reduce((s, e) => s + e.importe, 0);
  const neto = ing - gas;

  document.getElementById('rep-total-ingres').textContent = fmtMonto(ing);
  document.getElementById('rep-total-gastos').textContent = fmtMonto(gas);
  document.getElementById('rep-total-neto').textContent = fmtMonto(neto);

  const catTotals = {};
  eList.forEach(e => {
    catTotals[e.categoria] = (catTotals[e.categoria] || 0) + e.importe;
  });

  const desgloseEl = document.getElementById('rep-cat-desglose');
  const cats = Object.keys(catTotals);
  if (cats.length === 0) {
    desgloseEl.innerHTML = '<div class="empty-state">Sin gastos registrados en este período.</div>';
  } else {
    desgloseEl.innerHTML = cats.map(c => {
      const m = catTotals[c];
      const pct = gas > 0 ? ((m / gas) * 100).toFixed(1) : 0;
      return `
        <div style="background:rgba(15,23,42,0.4); padding:0.6rem 0.8rem; border-radius:8px; margin-bottom:0.4rem;">
          <div style="display:flex; justify-content:space-between; font-size:0.85rem; font-weight:700;">
            <span>${c}</span>
            <span>${fmtMonto(m)} (${pct}%)</span>
          </div>
          <div style="height:6px; background:rgba(255,255,255,0.1); border-radius:3px; margin-top:0.4rem; overflow:hidden;">
            <div style="width:${pct}%; height:100%; background:var(--accent-primary);"></div>
          </div>
        </div>
      `;
    }).join('');
  }
}

const exportarCSV = exportarReporteCSV;

/* === src/ui/components/rentalsView.js === */
function renderReservas() {
  const listEl = document.getElementById('reservas-list');
  if (!listEl) return;
  const propFiltro = document.getElementById('filtro-reserva-prop').value;

  const hoyStr = toLocalISO();
  let list = AppState.bookings.filter(b => b.fechaSalida >= hoyStr);
  if (propFiltro) list = list.filter(b => b.propertyId === propFiltro);

  if (list.length === 0) {
    listEl.innerHTML = '<div class="empty-state">No hay reservas creadas para los filtros seleccionados.</div>';
    return;
  }

  const propMap = new Map(AppState.properties.map(p => [p.id, p]));
  const bookMap = new Map();
  const expByBooking = new Map();
  AppState.expenses.forEach(e => {
    if (!e.bookingId) return;
    let arr = expByBooking.get(e.bookingId);
    if (!arr) { arr = []; expByBooking.set(e.bookingId, arr); }
    arr.push(e);
  });

  listEl.innerHTML = list.sort((a, b) => a.fechaEntrada.localeCompare(b.fechaEntrada)).map(b => {
    bookMap.set(b.id, b);
    const prop = propMap.get(b.propertyId);
    const rent = calcularRentabilidadReserva(b.id, bookMap, expByBooking);
    const canalClass = `channel-${b.canal.toLowerCase()}`;
    const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);

    return `
      <div class="list-card">
        <div class="list-card-header">
          <div>
            <div class="list-card-title">${prop ? prop.nombre : 'Propiedad'}</div>
            <div class="list-card-sub" style="font-weight:600; color:var(--text-main); margin-top:2px;">${b.huesped || 'Reserva sin nombre'}</div>
            <div class="list-card-sub" style="margin-top:2px;">${formatFechaAR(b.fechaEntrada)} a ${formatFechaAR(b.fechaSalida)} (${noches} noches)</div>
          </div>
          <span class="channel-badge ${canalClass}">${b.canal}</span>
        </div>
        <div class="profit-breakdown">
          <div class="profit-row"><span>Costo Total Reserva:</span> <span>${fmtMonto(b.costoTotal || rent.bruto)}</span></div>
          <div class="profit-row"><span>Seña / Pagado:</span> <span style="color:var(--accent-primary);">${fmtMonto(rent.bruto)}</span></div>
          <div class="profit-row"><span>Resta Pagar:</span> <span style="color:var(--accent-warning); font-weight:700;">${fmtMonto(Math.max(0, (b.costoTotal || rent.bruto) - rent.bruto))}</span></div>
          <div class="profit-row"><span>Comisión Canal:</span> <span style="color:#f87171;">-${fmtMonto(rent.comisiones)}</span></div>
          <div class="profit-row"><span>Limpieza / Lavandería:</span> <span style="color:#f87171;">-${fmtMonto(rent.limpieza)}</span></div>
          ${rent.otrosGastos > 0 ? `<div class="profit-row"><span>Otros Gastos Reserva:</span> <span style="color:#f87171;">-${fmtMonto(rent.otrosGastos)}</span></div>` : ''}
          <div class="profit-row net">
            <span>Ganancia Real de la Reserva:</span>
            <span>${fmtMonto(rent.neto)}</span>
          </div>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:0.4rem; margin-top:0.4rem;">
          <button class="btn btn-secondary btn-sm" onclick="asociarGastoReserva('${b.id}', '${b.propertyId}')">+ Gasto</button>
          <button class="btn btn-secondary btn-sm" onclick="editarReserva('${b.id}')">Editar</button>
          <button class="btn btn-danger btn-sm" onclick="eliminarReserva('${b.id}')">Eliminar</button>
        </div>
      </div>
    `;
  }).join('');
}

function actualizarRestaPagar() {
  const inpTotal = document.getElementById('res-costo-total');
  const inpSena = document.getElementById('res-importe');
  let total = parseFloat(inpTotal.value) || 0;
  let sena = parseFloat(inpSena.value) || 0;
  if (total < 0) { total = 0; inpTotal.value = ''; }
  if (sena < 0) { sena = 0; inpSena.value = ''; }
  if (total > 0 && sena > total) {
    sena = total;
    inpSena.value = total;
  }
  const resta = Math.max(0, total - sena);
  const grp = document.getElementById('res-resta-group');
  const el = document.getElementById('res-resta-pagar');
  if (grp) grp.style.display = (total > 0 && sena < total) ? 'block' : 'none';
  if (el) el.textContent = fmtMonto(resta);
}

function recalcularCostoReservaPorNoches(actualizarTotal = true) {
  const ent = document.getElementById('res-entrada')?.value;
  const sal = document.getElementById('res-salida')?.value;
  const noches = (ent && sal && sal > ent) ? calcularNoches(ent, sal) : 0;
  const inpNoches = document.getElementById('res-noches');
  if (inpNoches) inpNoches.value = noches;

  if (actualizarTotal) {
    const precio = Math.max(0, parseFloat(document.getElementById('res-precio-noche')?.value) || 0);
    const inpTotal = document.getElementById('res-costo-total');
    if (inpTotal && noches > 0 && precio > 0) inpTotal.value = noches * precio;
    else if (inpTotal && noches === 0) inpTotal.value = '';
    actualizarRestaPagar();
  }
}

function actualizarTarifaSugeridaReserva() {
  const propId = document.getElementById('res-propiedad')?.value;
  const p = AppState.properties.find(x => x.id === propId);
  const inpPrecio = document.getElementById('res-precio-noche');
  if (inpPrecio) inpPrecio.value = (p && p.tarifaBase) ? p.tarifaBase : '';
  recalcularCostoReservaPorNoches(true);
}

function setTipoPagoReserva(tipo) {
  AppState.ui.tipoPagoReserva = tipo;
  const btnT = document.getElementById('btn-pago-total');
  const btnP = document.getElementById('btn-pago-parcial');
  const row = document.getElementById('res-pago-parcial-row');
  if (btnT) btnT.classList.toggle('active', tipo === 'total');
  if (btnP) btnP.classList.toggle('active', tipo === 'parcial');
  if (row) row.style.display = (tipo === 'parcial') ? 'grid' : 'none';
  const total = Math.max(0, parseFloat(document.getElementById('res-costo-total').value) || 0);
  if (tipo === 'total') {
    document.getElementById('res-importe').value = total || '';
  } else if (tipo === 'parcial') {
    const cur = parseFloat(document.getElementById('res-importe').value) || 0;
    if (total > 0 && (cur === 0 || cur >= total)) {
      document.getElementById('res-importe').value = Math.round(total * 0.30);
    }
  }
  actualizarRestaPagar();
}

function renderResCalendario() {
  const grid = document.getElementById('res-cal-grid');
  const label = document.getElementById('res-cal-month-label');
  if (!grid || !label) return;

  const ent = document.getElementById('res-entrada').value;
  const sal = document.getElementById('res-salida').value;
  const propId = document.getElementById('res-propiedad').value;
  const editId = document.getElementById('res-id').value;
  const propBookings = AppState.bookings.filter(b => b.propertyId === propId && b.id !== editId);

  calendarEngine.buildMonthGrid(grid, label, AppState.ui.resCalFecha, (d, dateStr, hoyStr) => {
    const cell = document.createElement('div');
    cell.className = 'cal-day' + (dateStr < hoyStr ? ' past' : ' clickable');
    if (dateStr === hoyStr) cell.classList.add('today');

    const existingIn = propBookings.some(b => b.fechaEntrada === dateStr);
    const existingOut = propBookings.some(b => b.fechaSalida === dateStr);
    const existingBook = propBookings.find(b => dateStr >= b.fechaEntrada && dateStr < b.fechaSalida);

    const hasIn = existingIn || (ent && dateStr === ent);
    const hasOut = existingOut || (sal && dateStr === sal);

    if (hasIn && hasOut) cell.classList.add('checkin-checkout');
    else if (hasIn) cell.classList.add('checkin');
    else if (hasOut) cell.classList.add('checkout');
    else if (ent && sal && dateStr > ent && dateStr < sal) cell.classList.add('in-range');
    else if (existingBook) {
      const ch = (existingBook.canal || '').toLowerCase();
      if (ch.includes('airbnb')) cell.classList.add('booked-airbnb');
      else if (ch.includes('booking')) cell.classList.add('booked-booking');
      else cell.classList.add('booked-directo');
    }

    const enLP = diaEnContratoLargoPlazo(propId, dateStr);
    if (enLP) {
      cell.classList.add('booked-directo');
      cell.title = 'Ocupado: Contrato Largo Plazo';
    } else if (existingBook) {
      cell.title = `Ocupado: ${existingBook.huesped} (${existingBook.canal})`;
    }
    cell.textContent = d;
    if (dateStr >= hoyStr && !enLP) cell.onclick = () => seleccionarFechaRes(dateStr);
    return cell;
  });
}

function seleccionarFechaRes(dateStr) {
  const inpIn = document.getElementById('res-entrada');
  const inpOut = document.getElementById('res-salida');
  const propId = document.getElementById('res-propiedad').value;
  const editId = document.getElementById('res-id').value;
  const propBookings = AppState.bookings.filter(b => b.propertyId === propId && b.id !== editId);

  if (diaEnContratoLargoPlazo(propId, dateStr)) {
    mostrarAlerta('Esa fecha pertenece a un contrato de alquiler a largo plazo vigente.', 'Alojamiento alquilado');
    return;
  }

  if (AppState.ui.resSelectStep === 0 || !inpIn.value || dateStr <= inpIn.value) {
    inpIn.value = dateStr;
    inpOut.value = '';
    AppState.ui.resSelectStep = 1;
  } else {
    if (conflictoLargoPlazo(propId, inpIn.value, dateStr)) {
      mostrarAlerta('El rango seleccionado se superpone con el contrato de largo plazo vigente de este alojamiento.', 'Alojamiento alquilado');
      return;
    }
    const haySuperposicion = propBookings.some(b => inpIn.value < b.fechaSalida && dateStr > b.fechaEntrada);
    if (haySuperposicion) {
      mostrarAlerta('Las fechas seleccionadas se superponen con una reserva existente de este alojamiento.', 'Fechas ocupadas');
      return;
    }
    inpOut.value = dateStr;
    AppState.ui.resSelectStep = 0;
  }
  document.getElementById('res-entrada-lbl').textContent = formatFechaAR(inpIn.value);
  document.getElementById('res-salida-lbl').textContent = formatFechaAR(inpOut.value);
  renderResCalendario();
  recalcularCostoReservaPorNoches(true);
}

function cambiarMesResCal(delta) {
  AppState.ui.resCalFecha.setMonth(AppState.ui.resCalFecha.getMonth() + delta);
  renderResCalendario();
  recalcularCostoReservaPorNoches(true);
}

function renderCalendarioPropiedad() {
  const grid = document.getElementById('prop-det-calendario');
  const label = document.getElementById('cal-month-label');
  if (!grid || !label) return;

  const propBookings = AppState.bookings.filter(b => b.propertyId === AppState.ui.propDetalleActualId);
  const hlId = AppState.ui.highlightedBookingId;

  calendarEngine.buildMonthGrid(grid, label, AppState.ui.calFechaActual, (d, dateStr, hoyStr) => {
    const cell = document.createElement('div');
    cell.className = 'cal-day' + (dateStr < hoyStr ? ' past' : '');
    if (dateStr === hoyStr) cell.classList.add('today');

    const isCheckIn = propBookings.some(b => b.fechaEntrada === dateStr);
    const isCheckOut = propBookings.some(b => b.fechaSalida === dateStr);
    const booking = propBookings.find(b => dateStr >= b.fechaEntrada && dateStr < b.fechaSalida);

    if (isCheckIn && isCheckOut) cell.classList.add('checkin-checkout');
    else if (isCheckIn) cell.classList.add('checkin');
    else if (isCheckOut) cell.classList.add('checkout');
    else if (booking) {
      const ch = (booking.canal || '').toLowerCase();
      if (ch.includes('airbnb')) cell.classList.add('booked-airbnb');
      else if (ch.includes('booking')) cell.classList.add('booked-booking');
      else cell.classList.add('booked-directo');
    }
    if (booking) cell.title = `${booking.huesped} (${booking.canal})`;

    if (hlId) {
      const hb = propBookings.find(b => b.id === hlId);
      if (hb && dateStr >= hb.fechaEntrada && dateStr <= hb.fechaSalida) cell.classList.add('highlighted-booking');
      else cell.classList.add('dimmed');
    }

    cell.textContent = d;
    return cell;
  });
}

function cambiarMesCalendario(delta) {
  AppState.ui.calFechaActual.setMonth(AppState.ui.calFechaActual.getMonth() + delta);
  renderCalendarioPropiedad();
}

function destacarReservaEnCalendario(bookingId) {
  AppState.ui.highlightedBookingId = (AppState.ui.highlightedBookingId === bookingId) ? null : bookingId;
  if (AppState.ui.highlightedBookingId) {
    const b = AppState.bookings.find(x => x.id === AppState.ui.highlightedBookingId);
    if (b && b.fechaEntrada) {
      const [y, m] = b.fechaEntrada.split('-');
      AppState.ui.calFechaActual = new Date(parseInt(y, 10), parseInt(m, 10) - 1, 1);
    }
  }
  renderCalendarioPropiedad();
  if (typeof window.renderReservasPropiedad === 'function') window.renderReservasPropiedad();
}

function abrirModalReserva() {
  if (AppState.properties.length === 0) {
    alert('Debés crear al menos un alojamiento antes de registrar una reserva.');
    switchTab('propiedades');
    return;
  }
  document.getElementById('res-id').value = '';
  document.getElementById('res-huesped').value = '';
  document.getElementById('res-canal').value = '';
  document.getElementById('res-entrada').value = '';
  document.getElementById('res-salida').value = '';
  const inpCH = document.getElementById('res-cant-huespedes');
  if (inpCH) inpCH.value = 1;
  document.getElementById('res-importe').value = '';
  document.getElementById('reserva-modal-title').textContent = 'Nueva Reserva';
  AppState.ui.resCalFecha = new Date();
  AppState.ui.resCalFecha.setDate(1);
  AppState.ui.resSelectStep = 0;
  document.getElementById('res-entrada-lbl').textContent = formatFechaAR('');
  document.getElementById('res-salida-lbl').textContent = formatFechaAR('');
  renderResCalendario();
  document.getElementById('res-costo-total').value = '';
  setTipoPagoReserva('total');
  actualizarTarifaSugeridaReserva();
  document.getElementById('modal-reserva').classList.add('open');
}

function guardarReserva(e) {
  e.preventDefault();
  const id = document.getElementById('res-id').value || 'res_' + Date.now();
  const propertyId = document.getElementById('res-propiedad').value;
  const huesped = document.getElementById('res-huesped').value.trim();
  const cantHuespedes = Math.max(1, parseInt(document.getElementById('res-cant-huespedes')?.value, 10) || 1);
  const fechaEntrada = document.getElementById('res-entrada').value;
  const fechaSalida = document.getElementById('res-salida').value;
  const canal = document.getElementById('res-canal').value;
  if (!canal) { mostrarAlerta('Por favor elegí un canal.', 'Canal requerido'); return; }

  const costoTotal = Math.max(0, parseFloat(document.getElementById('res-costo-total').value) || 0);
  let importeCobrado = (AppState.ui.tipoPagoReserva === 'total')
    ? costoTotal
    : Math.max(0, parseFloat(document.getElementById('res-importe').value) || 0);
  if (costoTotal > 0 && importeCobrado > costoTotal) importeCobrado = costoTotal;

  const check = rentalService.validateBooking(propertyId, fechaEntrada, fechaSalida, id);
  if (!check.ok) { mostrarAlerta(check.message, check.title); return; }

  rentalService.upsert({ id, propertyId, huesped, cantHuespedes, fechaEntrada, fechaSalida, canal, costoTotal, importeCobrado });
  cerrarModal('modal-reserva');
  poblarSelectsPropiedades();
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('reservas', renderReservas);
  renderIfActive('finanzas', renderFinanzasModulo);
}

function editarReserva(id) {
  const b = AppState.bookings.find(x => x.id === id);
  if (!b) return;
  document.getElementById('res-id').value = b.id;
  document.getElementById('res-propiedad').value = b.propertyId;
  document.getElementById('res-huesped').value = b.huesped || '';
  const inpCH = document.getElementById('res-cant-huespedes');
  if (inpCH) inpCH.value = b.cantHuespedes || 1;
  document.getElementById('res-entrada').value = b.fechaEntrada;
  document.getElementById('res-salida').value = b.fechaSalida;
  document.getElementById('res-entrada-lbl').textContent = formatFechaAR(b.fechaEntrada);
  document.getElementById('res-salida-lbl').textContent = formatFechaAR(b.fechaSalida);
  if (b.fechaEntrada) {
    const [y, m] = b.fechaEntrada.split('-');
    AppState.ui.resCalFecha = new Date(parseInt(y, 10), parseInt(m, 10) - 1, 1);
  }
  renderResCalendario();
  document.getElementById('res-canal').value = b.canal;
  document.getElementById('res-costo-total').value = b.costoTotal || '';
  document.getElementById('res-importe').value = b.importeCobrado || '';
  const nEd = (b.fechaEntrada && b.fechaSalida) ? calcularNoches(b.fechaEntrada, b.fechaSalida) : 0;
  const inpN = document.getElementById('res-noches');
  if (inpN) inpN.value = nEd;
  const pEd = AppState.properties.find(x => x.id === b.propertyId);
  const inpPr = document.getElementById('res-precio-noche');
  if (inpPr) inpPr.value = (pEd && pEd.tarifaBase) ? pEd.tarifaBase : (nEd > 0 && b.costoTotal ? Math.round(b.costoTotal / nEd) : '');
  const esParcial = (b.costoTotal > 0 && (b.importeCobrado || 0) < b.costoTotal);
  setTipoPagoReserva(esParcial ? 'parcial' : 'total');
  document.getElementById('reserva-modal-title').textContent = 'Editar Reserva';
  AppState.ui.resSelectStep = 0;
  document.getElementById('modal-reserva').classList.add('open');
}

function eliminarReserva(id) {
  mostrarConfirmacion('¿Eliminar esta reserva? Se conservarán los gastos pero se desvincularán.', () => {
    rentalService.remove(id);
    poblarSelectsPropiedades();
    renderIfActive('dashboard', renderDashboard);
    renderIfActive('reservas', renderReservas);
    renderIfActive('finanzas', renderFinanzasModulo);
  }, 'Eliminar Reserva');
}

function renderArchivoTickets() {
  const listEl = document.getElementById('archivo-tickets-list');
  if (!listEl) return;
  const q = (document.getElementById('buscar-ticket-input')?.value || '').trim().toLowerCase();
  const lista = ticketService.obtenerArchivoTickets().filter(t => {
    if (!q) return true;
    return (t.numero || '').toLowerCase().includes(q) ||
      (t.huesped || '').toLowerCase().includes(q) ||
      (t.propiedad || '').toLowerCase().includes(q) ||
      (t.fechaEntrada || '').toLowerCase().includes(q) ||
      (t.texto || '').toLowerCase().includes(q);
  });

  if (lista.length === 0) {
    listEl.innerHTML = '<div class="empty-state" style="padding:1.5rem;">No se encontraron tickets archivados.</div>';
    return;
  }

  listEl.innerHTML = lista.map(t => `
    <div class="list-card" style="padding:0.8rem;">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:0.5rem;">
        <div>
          <div style="font-weight:800; font-size:0.9rem; color:var(--text-main);">Comprobante N° ${t.numero}</div>
          <div style="font-size:0.78rem; color:var(--text-muted);">${t.propiedad} • ${t.huesped}</div>
          <div style="font-size:0.74rem; color:var(--text-muted);">Entrada: ${t.fechaEntrada} • Emitido: ${t.fechaCreacion}</div>
        </div>
        <div style="display:flex; gap:0.35rem;">
          <button type="button" class="btn btn-secondary btn-sm" onclick="verTicketArchivo('${t.id}')">Ver</button><button type="button" class="btn btn-secondary btn-sm" onclick="copiarTicketArchivo('${t.id}', this)">Copiar</button>
          <button type="button" class="btn btn-danger btn-sm" onclick="eliminarTicketArchivo('${t.id}')">X</button>
        </div>
      </div>
    </div>
  `).join('');
}

const debouncedRenderArchivoTickets = debounce(() => renderArchivoTickets(), 150);

function abrirArchivoTickets() {
  const inp = document.getElementById('buscar-ticket-input');
  if (inp) inp.value = '';
  renderArchivoTickets();
  document.getElementById('modal-archivo-tickets').classList.add('open');
}

function verTicketArchivo(id) {
  const t = ticketService.obtenerArchivoTickets().find(x => x.id === id);
  if (!t) return;
  document.getElementById('ticket-texto').value = t.texto;
  const btn = document.getElementById('btn-copiar-ticket');
  if (btn) btn.textContent = 'Copiar Ticket';
  document.getElementById('modal-ticket').classList.add('open');
}

function copiarTicketArchivo(id, btnEl) {
  const t = ticketService.obtenerArchivoTickets().find(x => x.id === id);
  if (!t) return;
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(t.texto).then(() => { if (btnEl) btnEl.textContent = 'Copiado'; });
  }
}

function eliminarTicketArchivo(id) {
  ticketService.eliminarTicketArchivo(id);
  renderArchivoTickets();
}

function generarTicketDesdeForm() {
  const id = document.getElementById('res-id').value || 'res_' + Date.now();
  const propId = document.getElementById('res-propiedad').value;
  const p = AppState.properties.find(x => x.id === propId);
  const huesped = document.getElementById('res-huesped').value.trim();
  const cantHuespedes = Math.max(1, parseInt(document.getElementById('res-cant-huespedes')?.value, 10) || 1);
  const fechaEntrada = document.getElementById('res-entrada').value;
  const fechaSalida = document.getElementById('res-salida').value;
  const canal = document.getElementById('res-canal').value;
  const total = parseFloat(document.getElementById('res-costo-total').value) || 0;
  const sena = parseFloat(document.getElementById('res-importe').value) || 0;
  const noches = (fechaEntrada && fechaSalida) ? calcularNoches(fechaEntrada, fechaSalida) : 0;

  if (fechaEntrada && fechaSalida && fechaSalida > fechaEntrada) {
    const check = rentalService.validateBooking(propId, fechaEntrada, fechaSalida, id);
    if (!check.ok) {
      mostrarAlerta(check.message, check.title);
      return;
    }
    rentalService.upsert({ id, propertyId: propId, huesped, cantHuespedes, fechaEntrada, fechaSalida, canal, costoTotal: total, importeCobrado: sena });
    poblarSelectsPropiedades();
    renderIfActive('dashboard', renderDashboard);
    renderIfActive('reservas', renderReservas);
    renderIfActive('finanzas', renderFinanzasModulo);
  }
  cerrarModal('modal-reserva');

  const compNum = ticketService.obtenerSiguienteNroTicket();
  const fechaHora = ticketService.obtenerFechaHoraTicket();
  const senaFinal = (AppState.ui.tipoPagoReserva === 'total') ? total : sena;
  const texto = ticketService.buildTicketText({
    compNum,
    fechaHora,
    propNombre: p ? p.nombre : 'Propiedad',
    propDireccion: p && p.direccion ? p.direccion : '',
    huesped,
    cantHuespedes,
    noches,
    fechaEntrada,
    fechaSalida,
    canal,
    total,
    senaFinal
  });

  document.getElementById('ticket-texto').value = texto;
  ticketService.guardarTicketEnArchivo(compNum, p ? p.nombre : 'Propiedad', huesped, fechaEntrada, texto);
  const btn = document.getElementById('btn-copiar-ticket');
  if (btn) btn.textContent = 'Copiar Ticket';
  document.getElementById('modal-ticket').classList.add('open');
}

function generarTicketReserva(id) {
  const b = AppState.bookings.find(x => x.id === id);
  if (!b) return;
  const p = AppState.properties.find(x => x.id === b.propertyId);
  const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);
  const total = b.costoTotal || b.importeCobrado || 0;
  const sena = b.importeCobrado || 0;

  const compNum = ticketService.obtenerSiguienteNroTicket();
  const fechaHora = ticketService.obtenerFechaHoraTicket();
  const texto = ticketService.buildTicketText({
    compNum,
    fechaHora,
    propNombre: p ? p.nombre : 'Propiedad',
    propDireccion: p && p.direccion ? p.direccion : '',
    huesped: b.huesped,
    cantHuespedes: b.cantHuespedes || 1,
    noches,
    fechaEntrada: b.fechaEntrada,
    fechaSalida: b.fechaSalida,
    canal: b.canal,
    total,
    senaFinal: sena
  });

  document.getElementById('ticket-texto').value = texto;
  ticketService.guardarTicketEnArchivo(compNum, p ? p.nombre : 'Propiedad', b.huesped, b.fechaEntrada, texto);
  const btn = document.getElementById('btn-copiar-ticket');
  if (btn) btn.textContent = 'Copiar Ticket';
  document.getElementById('modal-ticket').classList.add('open');
}

function copiarTicket() {
  const ta = document.getElementById('ticket-texto');
  const btn = document.getElementById('btn-copiar-ticket');
  if (!ta) return;
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(ta.value).then(() => { if (btn) btn.textContent = 'Ticket Copiado'; });
  } else {
    ta.select();
    document.execCommand('copy');
    if (btn) btn.textContent = 'Ticket Copiado';
  }
}

function abrirHistorialReservas(propIdFiltro = null) {
  const listEl = document.getElementById('historial-reservas-list');
  if (!listEl) return;
  const hoyStr = toLocalISO();
  const pasadas = AppState.bookings
    .filter(b => b.fechaSalida < hoyStr && (!propIdFiltro || b.propertyId === propIdFiltro))
    .sort((a, b) => b.fechaSalida.localeCompare(a.fechaSalida));
  const totalHist = pasadas.reduce((s, b) => s + (b.importeCobrado || 0), 0);

  if (pasadas.length === 0) {
    listEl.innerHTML = '<div class="empty-state" style="padding:1.5rem;">No hay reservas pasadas en el historial.</div>';
  } else {
    const propMap = new Map(AppState.properties.map(x => [x.id, x]));
    listEl.innerHTML = '<div style="font-size:0.85rem;font-weight:700;color:var(--accent-primary);margin-bottom:0.65rem;">Total histórico (' + pasadas.length + ' reservas): ' + fmtMonto(totalHist) + '</div>' + pasadas.map(b => {
      const p = propMap.get(b.propertyId);
      const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);
      return '<div class="list-card" style="padding:0.8rem;"><div style="display:flex;justify-content:space-between;align-items:center;"><div><div style="font-weight:800;font-size:0.9rem;color:var(--text-main);">' + (p ? p.nombre : 'Propiedad') + '</div><div style="font-size:0.78rem;color:var(--text-muted);">' + (b.huesped || 'Reserva sin nombre') + ' • ' + b.canal + '</div><div style="font-size:0.74rem;color:var(--text-muted);">' + formatFechaAR(b.fechaEntrada) + ' a ' + formatFechaAR(b.fechaSalida) + ' (' + noches + 'n)</div></div><div style="display:flex;align-items:center;gap:0.45rem;"><div style="font-weight:800;color:var(--accent-primary);font-size:0.95rem;">' + fmtMonto(b.importeCobrado || 0) + '</div><button type="button" class="btn btn-danger btn-sm" style="padding:0.2rem 0.45rem;font-size:0.72rem;" onclick="cerrarModal(\'modal-historial-reservas\');eliminarReserva(\'' + b.id + '\')">X</button></div></div></div>';
    }).join('');
  }
  document.getElementById('modal-historial-reservas').classList.add('open');
}

function descargarTicketImagen() {
  const texto = document.getElementById('ticket-texto')?.value || '';
  if (!texto) return;
  const canvas = ticketService.renderTicketCanvas(texto);
  AppState.ui.lastTicketCanvas = canvas;
  const imgEl = document.getElementById('ticket-img-preview');
  if (imgEl) imgEl.src = canvas.toDataURL('image/png');
  const btnCp = document.getElementById('btn-copiar-img-ticket');
  if (btnCp) btnCp.textContent = 'Copiar Imagen';
  document.getElementById('modal-ticket-imagen').classList.add('open');
}

function bajarTicketImagen() {
  const canvas = AppState.ui.lastTicketCanvas;
  if (!canvas) return;
  const link = document.createElement('a');
  link.download = 'Ticket_RentaRent_' + Date.now().toString().slice(-6) + '.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function copiarTicketImagen(btnEl) {
  const canvas = AppState.ui.lastTicketCanvas;
  if (!canvas) return;
  canvas.toBlob((blob) => {
    if (blob && navigator.clipboard && window.ClipboardItem) {
      navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
        .then(() => { if (btnEl) btnEl.textContent = 'Imagen Copiada'; })
        .catch(() => { bajarTicketImagen(); if (btnEl) btnEl.textContent = 'Descargada (PNG)'; });
    } else {
      bajarTicketImagen();
      if (btnEl) btnEl.textContent = 'Descargada (PNG)';
    }
  }, 'image/png');
}

/* === src/ui/components/propertiesView.js === */
function renderReservasPropiedad() {
  const list = document.getElementById('prop-det-reservas');
  if (!list) return;
  const hoyStr = toLocalISO();
  const propBookings = AppState.bookings
    .filter(b => b.propertyId === AppState.ui.propDetalleActualId && b.fechaSalida >= hoyStr)
    .sort((a, b) => a.fechaEntrada.localeCompare(b.fechaEntrada));

  if (propBookings.length === 0) {
    list.innerHTML = '<div style="text-align:center;color:var(--text-muted);padding:1rem;font-size:0.85rem;">Sin reservas registradas para este alojamiento.</div>';
    return;
  }

  list.innerHTML = propBookings.map(b => {
    const noches = calcularNoches(b.fechaEntrada, b.fechaSalida);
    const isSel = b.id === AppState.ui.highlightedBookingId;
    return `
      <div class="list-item" onclick="destacarReservaEnCalendario('${b.id}')" style="padding:0.65rem 0.8rem; cursor:pointer; ${isSel ? 'border:1px solid #FFC64F; background:rgba(255,198,79,0.12);' : ''}">
        <div>
          <div style="font-weight:700;font-size:0.88rem;color:var(--text-main);">${b.huesped || 'Reserva sin nombre'}</div>
          <div style="font-size:0.75rem;color:var(--text-muted);">${formatFechaAR(b.fechaEntrada)} → ${formatFechaAR(b.fechaSalida)} (${noches}n) • ${b.canal}</div>
        </div>
        <div style="font-weight:800;color:var(--accent-primary);font-size:0.9rem;">${fmtMonto(b.importeCobrado)}</div>
      </div>
    `;
  }).join('');
}

function renderPropiedades() {
  const listEl = document.getElementById('propiedades-list');
  if (!listEl) return;
  if (AppState.properties.length === 0) {
    listEl.innerHTML = '<div class="empty-state">No tenés alojamientos registrados. Creá tu primera propiedad para empezar.</div>';
    return;
  }

  const hoyG = toLocalISO();
  const bookStats = new Map();
  AppState.bookings.forEach(b => {
    if (b.fechaSalida < hoyG) return;
    const st = bookStats.get(b.propertyId) || { count: 0, ing: 0 };
    st.count++;
    st.ing += (b.importeCobrado || 0);
    bookStats.set(b.propertyId, st);
  });
  const expStats = new Map();
  AppState.expenses.forEach(e => {
    expStats.set(e.propertyId, (expStats.get(e.propertyId) || 0) + (e.importe || 0));
  });

  listEl.innerHTML = AppState.properties.map(p => {
    const bs = bookStats.get(p.id) || { count: 0, ing: 0 };
    const totalIng = bs.ing;
    const totalGas = expStats.get(p.id) || 0;
    const neto = totalIng - totalGas;

    return `
      <div class="list-card">
        <div class="list-card-header">
          <div>
            <div class="list-card-title">${p.nombre}</div>
            <div class="list-card-sub">${p.tipo} &bull; ${p.direccion}</div>
          </div>
          <span class="channel-badge" style="background:rgba(16,185,129,0.2); color:#10b981;">Activo</span>
        </div>
        <div class="profit-breakdown">
          <div class="profit-row"><span>Reservas Totales:</span> <span>${bs.count}</span></div>
          <div class="profit-row"><span>Ingresos Totales:</span> <span>${fmtMonto(totalIng)}</span></div>
          <div class="profit-row"><span>Gastos Acumulados:</span> <span style="color:#f87171;">-${fmtMonto(totalGas)}</span></div>
          <div class="profit-row net"><span>Ganancia Histórica Neta:</span> <span>${fmtMonto(neto)}</span></div>
        </div>
        <div style="display:flex; justify-content:flex-end; gap:0.4rem; margin-top:0.4rem;">
          <button class="btn btn-secondary btn-sm" onclick="editarPropiedad('${p.id}')">Editar</button>
          <button class="btn btn-danger btn-sm" onclick="eliminarPropiedad('${p.id}')">Eliminar</button>
        </div>
      </div>
    `;
  }).join('');
}

function renderDetalleLargoPlazo(p) {
  const inqBox = document.getElementById('lp-det-inquilino-box');
  const meses = p.mesesContrato || ((p.aniosContrato || 2) * 12);
  const pagos = Array.isArray(p.pagosMensuales) ? p.pagosMensuales : [];
  const totalCobrado = pagos.reduce((s, pg) => s + (pg.monto || 0), 0);
  const potencial = p.ingresoPotencial || ((p.valorMensual || 0) * meses);

  if (inqBox) {
    inqBox.innerHTML = `
      <div class="profit-row"><span>Inquilino:</span><strong>${p.inquilinoNombre || 'Sin asignar'} ${p.inquilinoDni ? '(' + p.inquilinoDni + ')' : ''}</strong></div>
      <div class="profit-row"><span>Contacto:</span><span>${p.inquilinoTel || 'Sin tel.'}${p.inquilinoEmail ? ' • ' + p.inquilinoEmail : ''}</span></div>
      <div class="profit-row"><span>Período (${meses} meses):</span><span>${p.fechaInicioContrato ? formatFechaAR(p.fechaInicioContrato) : '-'} → ${p.fechaFinContrato ? formatFechaAR(p.fechaFinContrato) : '-'}</span></div>
      <div class="profit-row"><span>Ajuste / Depósito:</span><span>${p.ajusteFrecuencia || 'Semestral'} (${p.ajusteIndice || 'ICL'}) • Dep: ${fmtMonto(p.depositoGarantia || 0)}</span></div>
      <div class="profit-row net"><span>Cobrado vs Potencial:</span><span>${fmtMonto(totalCobrado)} / ${fmtMonto(potencial)}</span></div>
    `;
  }

  const mesInp = document.getElementById('lp-pago-mes');
  const montoInp = document.getElementById('lp-pago-monto');
  if (mesInp && !mesInp.value) mesInp.value = toLocalISO().substring(0, 7);
  if (montoInp) montoInp.value = p.valorMensual || '';

  const listEl = document.getElementById('lp-pagos-list');
  if (!listEl) return;
  if (pagos.length === 0) {
    listEl.innerHTML = '<div style="text-align:center;color:var(--text-muted);padding:0.9rem;font-size:0.82rem;">Aún no registraste cobros mensuales para este contrato.</div>';
    return;
  }
  const sorted = [...pagos].sort((a, b) => (b.mes || '').localeCompare(a.mes || ''));
  listEl.innerHTML = sorted.map(pg => `
    <div class="list-item" style="padding:0.55rem 0.75rem;">
      <div>
        <div style="font-weight:700;font-size:0.85rem;color:var(--text-main);">Mes ${pg.mes}</div>
        <div style="font-size:0.74rem;color:var(--text-muted);">Cobrado: ${pg.fechaPago ? formatFechaAR(pg.fechaPago) : '-'}${pg.nota ? ' • ' + pg.nota : ''}</div>
      </div>
      <div style="display:flex;align-items:center;gap:0.5rem;">
        <span style="font-weight:800;color:#34d399;font-size:0.9rem;">${fmtMonto(pg.monto || 0)}</span>
        <button type="button" class="btn btn-danger btn-sm" style="padding:0.15rem 0.45rem;" onclick="eliminarPagoMensualLP('${p.id}','${pg.id}')">&times;</button>
      </div>
    </div>
  `).join('');
}

function abrirModalPropDetalle(propId) {
  const p = propertyService.getById(propId);
  if (!p) return;
  AppState.ui.propDetalleActualId = propId;
  AppState.ui.highlightedBookingId = null;
  AppState.ui.calFechaActual = new Date();
  AppState.ui.calFechaActual.setDate(1);

  document.getElementById('prop-det-nombre').textContent = p.nombre;
  document.getElementById('prop-det-sub').innerHTML = `${p.tipo || 'Alojamiento'} • ${p.direccion || 'Sin dirección'} <span class="prop-status-badge ${p.activa === false ? 'inactiva' : 'activa'}">${p.activa === false ? 'Inactiva' : 'Activa'}</span>`;

  const informeEl = document.getElementById('prop-det-informe');
  if (informeEl) {
    const gf = AppState.filters.globalFilter;
    const rango = getRangoFechas(gf.preset, gf.desde, gf.hasta);
    const r = calcularResumenPropiedad(propId, rango.desde, rango.hasta, rango.dias);
    informeEl.innerHTML = `
      <div class="profit-breakdown" style="margin-bottom:0.75rem;">
        ${p.modalidad === 'largo_plazo' ? `<div class="profit-row" style="color:var(--accent-primary);"><span>Contrato Largo Plazo (${p.aniosContrato || 2} años):</span><strong>${fmtMonto(p.valorMensual || 0)}/mes • Potencial: ${fmtMonto(p.ingresoPotencial || ((p.valorMensual || 0) * 12 * (p.aniosContrato || 2)))}</strong></div>` : ''}
        <div class="profit-row"><span>Reservas / Noches / Prom.:</span><strong>${r.cantidadReservas} res • ${r.nochesOcupadas}n (${r.promedioEstadia}n/res)</strong></div>
        <div class="profit-row"><span>Ocupación / Rentabilidad:</span><strong>${r.ocupacionPct}% ocup. • ${r.rentabilidadPct}% rent.</strong></div>
        <div class="profit-row"><span>Ingresos Brutos / Comis.:</span><span>${fmtMonto(r.ingresosBrutos)} / -${fmtMonto(r.comisiones)}</span></div>
        <div class="profit-row"><span>Gastos Totales:</span><span style="color:#f87171;">-${fmtMonto(r.gastosTotales)}</span></div>
        ${Object.entries(r.gastosPorCategoria).map(([cat, val]) => `<div class="profit-row" style="font-size:0.76rem;padding-left:0.5rem;"><span>• ${cat}:</span><span style="color:#f87171;">-${fmtMonto(val)}</span></div>`).join('')}<div class="profit-row net"><span>Balance Neto:</span><span>${fmtMonto(r.balanceNeto)}</span></div>
      </div>
      <div style="display:flex;gap:0.35rem;flex-wrap:wrap;margin-bottom:0.75rem;">
        <button type="button" class="btn btn-secondary btn-sm" onclick="cerrarModal('modal-prop-detalle');editarPropiedad('${propId}')">Editar</button>
        <button type="button" class="btn btn-secondary btn-sm" onclick="duplicarPropiedad('${propId}');cerrarModal('modal-prop-detalle')">Duplicar</button>
        <button type="button" class="btn btn-secondary btn-sm" onclick="toggleEstadoPropiedad('${propId}')">${p.activa === false ? 'Activar' : 'Desactivar'}</button>
        <button type="button" class="btn btn-danger btn-sm" onclick="cerrarModal('modal-prop-detalle');eliminarPropiedad('${propId}')">Eliminar</button>
      </div>
    `;
  }

  const btnNueva = document.getElementById('prop-det-nueva-res');
  btnNueva.onclick = () => {
    cerrarModal('modal-prop-detalle');
    abrirModalReserva();
    const sel = document.getElementById('res-propiedad');
    if (sel) sel.value = propId;
  };

  const btnDel = document.getElementById('prop-det-eliminar');
  if (btnDel) {
    btnDel.onclick = () => {
      cerrarModal('modal-prop-detalle');
      eliminarPropiedad(propId);
    };
  }

  const tempWrap = document.getElementById('prop-det-temporario-wrap');
  const lpWrap = document.getElementById('prop-det-largo-plazo-wrap');
  if (p.modalidad === 'largo_plazo') {
    if (tempWrap) tempWrap.style.display = 'none';
    if (lpWrap) lpWrap.style.display = 'block';
    renderDetalleLargoPlazo(p);
  } else {
    if (tempWrap) tempWrap.style.display = 'block';
    if (lpWrap) lpWrap.style.display = 'none';
    renderCalendarioPropiedad();
    renderReservasPropiedad();
  }
  document.getElementById('modal-prop-detalle').classList.add('open');
}

function calcularMesesContratoPropiedad() {
  const mesesInput = Math.max(1, parseInt(document.getElementById('prop-meses-contrato')?.value, 10) || 1);
  const fIni = document.getElementById('prop-fecha-inicio')?.value;
  const fFin = document.getElementById('prop-fecha-fin')?.value;
  if (fIni && fFin && fFin > fIni) {
    const [y1, m1, d1] = fIni.split('-').map(Number);
    const [y2, m2, d2] = fFin.split('-').map(Number);
    const meses = (y2 - y1) * 12 + (m2 - m1) + (d2 >= d1 ? 0 : -1);
    if (meses >= 1) return meses;
  }
  return mesesInput;
}

function recalcularIngresoPotencialLargoPlazo(recalcFin = false) {
  const mesesInput = Math.max(1, parseInt(document.getElementById('prop-meses-contrato')?.value, 10) || 1);
  const mensual = Math.max(0, parseFloat(document.getElementById('prop-valor-mensual')?.value) || 0);
  const fIniEl = document.getElementById('prop-fecha-inicio');
  const fFinEl = document.getElementById('prop-fecha-fin');

  if (recalcFin && fIniEl && fIniEl.value && fFinEl) {
    const [y, m, d] = fIniEl.value.split('-').map(Number);
    const finDate = new Date(y, (m - 1) + mesesInput, d);
    const yyyy = finDate.getFullYear();
    const mm = String(finDate.getMonth() + 1).padStart(2, '0');
    const dd = String(finDate.getDate()).padStart(2, '0');
    fFinEl.value = `${yyyy}-${mm}-${dd}`;
  }

  const meses = recalcFin ? mesesInput : calcularMesesContratoPropiedad();
  const ingresoAnual = mensual * Math.min(12, meses);
  const ingresoTotal = mensual * meses;

  const mesesEl = document.getElementById('prop-pot-meses');
  const anualEl = document.getElementById('prop-pot-anual');
  const totalEl = document.getElementById('prop-pot-total');
  const labelAnios = meses >= 12 ? ` (${(meses / 12).toFixed(meses % 12 === 0 ? 0 : 1)} años)` : '';
  if (mesesEl) mesesEl.textContent = `${meses} ${meses === 1 ? 'mes' : 'meses'}${labelAnios}`;
  if (anualEl) anualEl.textContent = fmtMonto(ingresoAnual);
  if (totalEl) totalEl.textContent = fmtMonto(ingresoTotal);
}

function toggleCamposLargoPlazo() {
  const mod = document.getElementById('prop-modalidad')?.value || 'temporario';
  const box = document.getElementById('prop-largo-plazo-fields');
  if (box) box.style.display = (mod === 'largo_plazo') ? 'block' : 'none';
  if (mod === 'largo_plazo') {
    const fIni = document.getElementById('prop-fecha-inicio');
    const fFin = document.getElementById('prop-fecha-fin');
    const recalcFin = fIni && fIni.value && (!fFin || !fFin.value);
    recalcularIngresoPotencialLargoPlazo(recalcFin);
  }
}

function abrirModalPropiedad() {
  document.getElementById('prop-id').value = '';
  document.getElementById('prop-nombre').value = '';
  document.getElementById('prop-direccion').value = '';
  document.getElementById('prop-tipo').value = 'Apartamento';
  const mSel = document.getElementById('prop-modalidad'); if (mSel) mSel.value = 'temporario';
  const mesInp = document.getElementById('prop-meses-contrato'); if (mesInp) mesInp.value = 24;
  const vInp = document.getElementById('prop-valor-mensual'); if (vInp) vInp.value = '';
  const fIni = document.getElementById('prop-fecha-inicio'); if (fIni) fIni.value = toLocalISO();
  const fFin = document.getElementById('prop-fecha-fin'); if (fFin) fFin.value = '';
  const ajSel = document.getElementById('prop-ajuste-frecuencia'); if (ajSel) ajSel.value = 'Semestral';
  const indSel = document.getElementById('prop-ajuste-indice'); if (indSel) indSel.value = 'ICL';
  const depInp = document.getElementById('prop-deposito'); if (depInp) depInp.value = '';
  const iNom = document.getElementById('prop-inq-nombre'); if (iNom) iNom.value = '';
  const iDni = document.getElementById('prop-inq-dni'); if (iDni) iDni.value = '';
  const iTel = document.getElementById('prop-inq-tel'); if (iTel) iTel.value = '';
  const iMail = document.getElementById('prop-inq-email'); if (iMail) iMail.value = '';
  toggleCamposLargoPlazo();
  document.getElementById('prop-modal-title').textContent = 'Nuevo Alojamiento';
  document.getElementById('modal-propiedad').classList.add('open');
}

function guardarPropiedad(e) {
  e.preventDefault();
  const id = document.getElementById('prop-id').value || 'prop_' + Date.now();
  const nombre = document.getElementById('prop-nombre').value.trim();
  const direccion = document.getElementById('prop-direccion').value.trim();
  const tipo = document.getElementById('prop-tipo').value;
  const modalidad = document.getElementById('prop-modalidad')?.value || 'temporario';
  const mesesContrato = Math.max(1, parseInt(document.getElementById('prop-meses-contrato')?.value, 10) || 1);
  const valorMensual = Math.max(0, parseFloat(document.getElementById('prop-valor-mensual')?.value) || 0);
  const fechaInicioContrato = document.getElementById('prop-fecha-inicio')?.value || '';
  const fechaFinContrato = document.getElementById('prop-fecha-fin')?.value || '';
  const ajusteFrecuencia = document.getElementById('prop-ajuste-frecuencia')?.value || 'Semestral';
  const ajusteIndice = document.getElementById('prop-ajuste-indice')?.value || 'ICL';
  const depositoGarantia = Math.max(0, parseFloat(document.getElementById('prop-deposito')?.value) || 0);
  const inquilinoNombre = (document.getElementById('prop-inq-nombre')?.value || '').trim();
  const inquilinoDni = (document.getElementById('prop-inq-dni')?.value || '').trim();
  const inquilinoTel = (document.getElementById('prop-inq-tel')?.value || '').trim();
  const inquilinoEmail = (document.getElementById('prop-inq-email')?.value || '').trim();

  if (!validarFechasContratoLP(modalidad, fechaInicioContrato, fechaFinContrato)) {
    mostrarAlerta('La fecha de fin del contrato debe ser posterior a la fecha de inicio.', 'Fechas inválidas');
    return;
  }

  const meses = calcularMesesContratoPropiedad();
  const ingresoPotencial = modalidad === 'largo_plazo' ? valorMensual * meses : 0;
  const existing = propertyService.getById(id) || {};

  propertyService.upsert({
    activa: true,
    tarifaBase: 0,
    notas: '',
    pagosMensuales: [],
    ...existing,
    id,
    nombre,
    direccion,
    tipo,
    modalidad,
    mesesContrato,
    aniosContrato: Math.max(1, Math.round(mesesContrato / 12)),
    valorMensual,
    fechaInicioContrato,
    fechaFinContrato,
    ajusteFrecuencia,
    ajusteIndice,
    depositoGarantia,
    inquilinoNombre,
    inquilinoDni,
    inquilinoTel,
    inquilinoEmail,
    ingresoPotencial
  });

  cerrarModal('modal-propiedad');
  poblarSelectsPropiedades();
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('propiedades', renderPropiedades);
}

function editarPropiedad(id) {
  const p = propertyService.getById(id);
  if (!p) return;
  const mesesDef = p.mesesContrato || ((p.aniosContrato || 2) * 12);
  document.getElementById('prop-id').value = p.id;
  document.getElementById('prop-nombre').value = p.nombre;
  document.getElementById('prop-direccion').value = p.direccion || '';
  document.getElementById('prop-tipo').value = p.tipo || 'Apartamento';
  const mSel = document.getElementById('prop-modalidad'); if (mSel) mSel.value = p.modalidad || 'temporario';
  const mesInp = document.getElementById('prop-meses-contrato'); if (mesInp) mesInp.value = mesesDef;
  const vInp = document.getElementById('prop-valor-mensual'); if (vInp) vInp.value = p.valorMensual || '';
  const fIni = document.getElementById('prop-fecha-inicio'); if (fIni) fIni.value = p.fechaInicioContrato || toLocalISO();
  const fFin = document.getElementById('prop-fecha-fin'); if (fFin) fFin.value = p.fechaFinContrato || '';
  const ajSel = document.getElementById('prop-ajuste-frecuencia'); if (ajSel) ajSel.value = p.ajusteFrecuencia || 'Semestral';
  const indSel = document.getElementById('prop-ajuste-indice'); if (indSel) indSel.value = p.ajusteIndice || 'ICL';
  const depInp = document.getElementById('prop-deposito'); if (depInp) depInp.value = p.depositoGarantia || '';
  const iNom = document.getElementById('prop-inq-nombre'); if (iNom) iNom.value = p.inquilinoNombre || '';
  const iDni = document.getElementById('prop-inq-dni'); if (iDni) iDni.value = p.inquilinoDni || '';
  const iTel = document.getElementById('prop-inq-tel'); if (iTel) iTel.value = p.inquilinoTel || '';
  const iMail = document.getElementById('prop-inq-email'); if (iMail) iMail.value = p.inquilinoEmail || '';
  toggleCamposLargoPlazo();
  recalcularIngresoPotencialLargoPlazo(!p.fechaFinContrato);
  document.getElementById('prop-modal-title').textContent = 'Editar Alojamiento';
  document.getElementById('modal-propiedad').classList.add('open');
}

function eliminarPropiedad(id) {
  mostrarConfirmacion('¿Eliminar esta propiedad? Se eliminarán también todas sus reservas y gastos vinculados.', () => {
    propertyService.removeCascade(id);
    poblarSelectsPropiedades();
    renderIfActive('dashboard', renderDashboard);
    renderIfActive('propiedades', renderPropiedades);
  }, 'Eliminar Alojamiento');
}

function duplicarPropiedad(id) {
  propertyService.duplicate(id);
  poblarSelectsPropiedades();
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('propiedades', renderPropiedades);
}

function toggleEstadoPropiedad(id) {
  propertyService.toggleActive(id);
  poblarSelectsPropiedades();
  renderIfActive('dashboard', renderDashboard);
  renderIfActive('propiedades', renderPropiedades);
  abrirModalPropDetalle(id);
}

function guardarTarifaPropiedad() {
  const val = document.getElementById('prop-det-tarifa')?.value;
  const p = propertyService.setBaseRate(AppState.ui.propDetalleActualId, val);
  if (!p) return;
  mostrarAlerta('Tarifa sugerida guardada: ' + fmtMonto(p.tarifaBase) + ' / noche', 'Tarifa Actualizada');
}

function registrarPagoMensualLP() {
  const mes = document.getElementById('lp-pago-mes')?.value;
  const monto = Math.max(0, parseFloat(document.getElementById('lp-pago-monto')?.value) || 0);
  const nota = (document.getElementById('lp-pago-nota')?.value || '').trim();
  if (!mes || monto <= 0) {
    mostrarAlerta('Ingresá un mes y un monto válido.', 'Datos incompletos');
    return;
  }
  const p = propertyService.addMonthlyPayment(AppState.ui.propDetalleActualId, mes, monto, nota);
  if (!p) return;
  const notaInp = document.getElementById('lp-pago-nota');
  if (notaInp) notaInp.value = '';
  renderDetalleLargoPlazo(p);
  renderGiftcards();
  renderPropiedades();
}

function eliminarPagoMensualLP(propId, pagoId) {
  const p = propertyService.removeMonthlyPayment(propId, pagoId);
  if (!p) return;
  renderDetalleLargoPlazo(p);
  renderGiftcards();
  renderPropiedades();
}

/* === src/ui/components/contractBuilderView.js === */
function leerClausulasAdicionalesUI() {
  const wrap = document.getElementById('con-clausulas-extra-list');
  if (!wrap) return [];
  return Array.from(wrap.querySelectorAll('.con-extra-item')).map(el => ({
    clauseId: 'CUSTOM_CLAUSE',
    enabled: true,
    variables: {
      title: (el.querySelector('.con-extra-titulo')?.value || '').trim(),
      body: (el.querySelector('.con-extra-texto')?.value || '').trim()
    }
  }));
}

function leerInventoryItemsUI() {
  const wrap = document.getElementById('con-inventory-list');
  if (!wrap) return [];
  return Array.from(wrap.querySelectorAll('.con-inv-item')).map((row, idx) =>
    inventoryService.normalizeItem({
      name: row.querySelector('.con-inv-name')?.value,
      category: row.querySelector('.con-inv-cat')?.value,
      condition: row.querySelector('.con-inv-cond')?.value,
      loaned: row.querySelector('.con-inv-loaned')?.checked,
      returnNoticeDays: row.querySelector('.con-inv-days')?.value
    }, idx)
  ).filter(it => it.name);
}

function leerFormContratoUI(p) {
  const getV = (id) => (document.getElementById(id)?.value || '').trim();
  const pagoDesde = Math.max(1, parseInt(getV('con-pago-desde'), 10) || 1);
  const pagoHasta = Math.max(pagoDesde, parseInt(getV('con-pago-hasta'), 10) || 10);
  const ocupantes = Math.max(1, parseInt(getV('con-ocupantes'), 10) || 3);

  const locador = {
    ciudad: getV('con-ciudad'),
    nombre: getV('con-locador-nombre'),
    dni: getV('con-locador-dni'),
    cuit: getV('con-locador-cuit'),
    domicilio: getV('con-locador-domicilio'),
    email: getV('con-locador-email'),
    banco: getV('con-banco'),
    cbu: getV('con-cbu')
  };
  storageService.save(STORAGE_KEYS.LOCADOR, locador);

  const checkboxClauses = Array.from(document.querySelectorAll('.con-clause-chk')).map(chk => {
    const cid = chk.dataset.clause;
    const vars = {};
    if (cid === 'MAX_OCCUPANTS') vars.maxOccupants = ocupantes;
    if (cid === 'SECURITY_DEPOSIT') { vars.amount = p.depositoGarantia || 0; vars.currency = 'ARS'; }
    if (cid === 'PROPERTY_FOR_SALE') vars.noticeDays = 60;
    if (cid === 'PRECARIOUS_PARKING') vars.revokeHours = 48;
    if (cid === 'COMMODITY_LOAN') vars.defaultReturnNoticeDays = 10;
    if (cid === 'AUTO_RENEWAL') vars.nonRenewalNoticeDays = 60;
    if (cid === 'ELECTRONIC_SIGNATURE') { vars.lawRef = 'Ley 25.506 Art. 5'; vars.ccycnRef = 'Arts. 286 y 288'; }
    return { clauseId: cid, enabled: chk.checked, variables: vars };
  });

  const fiadorBox = document.getElementById('con-fiador-box');
  if (fiadorBox) {
    const hasGar = checkboxClauses.some(c => (c.clauseId === 'GUARANTOR_PERSON' || c.clauseId === 'GUARANTY_PROPERTY') && c.enabled);
    fiadorBox.style.display = hasGar ? 'block' : 'none';
  }

  return {
    docType: getV('con-tipo') || 'LEASE_RESIDENTIAL',
    tipoIntereses: getV('con-intereses') || 'BNA_ACTIVE_RATE',
    pagoDesde,
    pagoHasta,
    ocupantes,
    locador,
    inquilino: { cuit: getV('con-inq-cuit'), email: getV('con-inq-email') },
    fiador: { nombre: getV('con-fiador-nombre'), dni: getV('con-fiador-dni'), domicilio: getV('con-fiador-domicilio') },
    checkboxClauses,
    customClauses: leerClausulasAdicionalesUI(),
    inventoryItems: leerInventoryItemsUI()
  };
}

function setContractStatus(text, isUnsaved = false) {
  const el = document.getElementById('con-saved-status');
  if (!el) return;
  el.textContent = text || '';
  el.style.color = isUnsaved ? '#fbbf24' : 'var(--accent-primary)';
}

function marcarContratoEditadoManualLP() {
  setContractStatus('● Cambios sin guardar', true);
}

function generarTextoContratoLP(immediateSave = false, forceResetManual = false) {
  const p = propertyService.getById(AppState.ui.contratoPropIdActual);
  if (!p) return;
  const formInput = leerFormContratoUI(p);
  const doc = buildContractDocument(p, formInput);
  doc.hasManualEdits = false;
  doc.renderedText = DOCUMENT_RENDERER.render(doc);
  p.contractDocument = doc;
  if (immediateSave) AppState.saveCore();
  else AppState.saveCoreDebounced();

  const ta = document.getElementById('contrato-lp-texto');
  if (ta) ta.value = doc.renderedText;
  setContractStatus(forceResetManual ? '✓ Regenerado desde plantilla' : '', false);
}

function guardarCambiosContratoLP() {
  const p = propertyService.getById(AppState.ui.contratoPropIdActual);
  const ta = document.getElementById('contrato-lp-texto');
  if (!p || !ta) return;

  const doc = buildContractDocument(p, leerFormContratoUI(p));
  doc.renderedText = ta.value;
  doc.hasManualEdits = true;
  doc.metadata.updatedAt = new Date().toISOString();
  p.contractDocument = doc;
  AppState.saveCore();

  setContractStatus('✓ Cambios guardados', false);
  mostrarAlerta('Los cambios del contrato se guardaron correctamente.', 'Contrato guardado');
}

function agregarClausulaAdicionalLP(titulo = '', texto = '', regen = true) {
  const wrap = document.getElementById('con-clausulas-extra-list');
  if (!wrap) return;
  const item = document.createElement('div');
  item.className = 'con-extra-item';
  item.style.cssText = 'border:1px solid var(--border-color); border-radius:8px; padding:0.5rem; background:rgba(10,25,49,0.5);';
  item.innerHTML = `
    <div style="display:flex; gap:0.4rem; align-items:center; margin-bottom:0.4rem;">
      <input type="text" class="form-control con-extra-titulo" placeholder="Título opcional (ej: MASCOTAS, COCHERA)" style="font-size:0.78rem;" />
      <button type="button" class="btn btn-danger btn-sm" onclick="quitarClausulaAdicionalLP(this)" title="Quitar cláusula">✕</button>
    </div>
    <textarea class="form-control con-extra-texto" rows="2" placeholder="Escribí aquí el contenido de la cláusula adicional..." style="font-size:0.78rem; resize:vertical;"></textarea>
  `;
  const tInp = item.querySelector('.con-extra-titulo');
  const txtInp = item.querySelector('.con-extra-texto');
  if (tInp) { tInp.value = titulo; tInp.addEventListener('input', () => generarTextoContratoLP()); }
  if (txtInp) { txtInp.value = texto; txtInp.addEventListener('input', () => generarTextoContratoLP()); }
  wrap.appendChild(item);
  if (regen) generarTextoContratoLP();
}

function quitarClausulaAdicionalLP(btn) {
  const item = btn?.closest('.con-extra-item');
  if (item) item.remove();
  generarTextoContratoLP();
}

function agregarItemInventarioLP(preset = {}, regen = true) {
  const wrap = document.getElementById('con-inventory-list');
  if (!wrap) return;
  const row = document.createElement('div');
  row.className = 'con-inv-item';
  row.style.cssText = 'border:1px solid var(--border-color); border-radius:8px; padding:0.45rem; background:rgba(10,25,49,0.5);';
  row.innerHTML = `
    <div style="display:flex; gap:0.35rem; align-items:center; flex-wrap:wrap;">
      <input type="text" class="form-control con-inv-name" placeholder="Ej: Cocina Morelli / Mesa comedor" style="flex:2; min-width:140px; font-size:0.78rem;" />
      <select class="form-control con-inv-cat" style="flex:1; min-width:105px; font-size:0.76rem;">
        <option value="furniture">Mueble</option>
        <option value="appliance">Artefacto</option>
        <option value="fixture">Instalación</option>
        <option value="keys">Llaves</option>
        <option value="other">Otro</option>
      </select>
      <select class="form-control con-inv-cond" style="flex:1; min-width:95px; font-size:0.76rem;">
        <option value="Muy bueno">Muy bueno</option>
        <option value="Excelente">Excelente</option>
        <option value="Bueno">Bueno</option>
        <option value="Regular">Regular</option>
      </select>
      <button type="button" class="btn btn-danger btn-sm" onclick="quitarItemInventarioLP(this)">✕</button>
    </div>
    <div style="display:flex; gap:0.6rem; align-items:center; margin-top:0.35rem; font-size:0.75rem; color:var(--text-muted);">
      <label style="display:flex; align-items:center; gap:0.35rem; cursor:pointer;">
        <input type="checkbox" class="con-inv-loaned" /> En comodato (préstamo de uso)
      </label>
      <label style="display:flex; align-items:center; gap:0.3rem;">
        Restitución (días): <input type="number" min="1" max="90" class="form-control con-inv-days" value="10" style="width:60px; padding:0.2rem 0.35rem; font-size:0.75rem;" />
      </label>
    </div>
  `;
  row.querySelector('.con-inv-name').value = preset.name || '';
  row.querySelector('.con-inv-cat').value = preset.category || 'furniture';
  row.querySelector('.con-inv-cond').value = preset.condition || 'Muy bueno';
  row.querySelector('.con-inv-loaned').checked = Boolean(preset.loaned);
  row.querySelector('.con-inv-days').value = preset.returnNoticeDays || 10;

  row.querySelectorAll('input, select').forEach(el => {
    el.addEventListener(el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input', () => generarTextoContratoLP());
  });
  wrap.appendChild(row);
  if (regen) generarTextoContratoLP();
}

function quitarItemInventarioLP(btn) {
  const row = btn?.closest('.con-inv-item');
  if (row) row.remove();
  generarTextoContratoLP();
}

function abrirModalContratoLP(propId) {
  AppState.ui.contratoPropIdActual = propId || AppState.ui.propDetalleActualId;
  const p = propertyService.getById(AppState.ui.contratoPropIdActual);
  if (!p) return;

  const savedLoc = storageService.load(STORAGE_KEYS.LOCADOR, {}) || {};
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
  setVal('con-ciudad', savedLoc.ciudad);
  setVal('con-locador-nombre', savedLoc.nombre);
  setVal('con-locador-dni', savedLoc.dni);
  setVal('con-locador-cuit', savedLoc.cuit);
  setVal('con-locador-domicilio', savedLoc.domicilio);
  setVal('con-locador-email', savedLoc.email);
  setVal('con-banco', savedLoc.banco);
  setVal('con-cbu', savedLoc.cbu);

  const doc = p.contractDocument || null;
  const setEl = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };

  const invWrap = document.getElementById('con-inventory-list');
  const extWrap = document.getElementById('con-clausulas-extra-list');
  if (invWrap) invWrap.innerHTML = '';
  if (extWrap) extWrap.innerHTML = '';

  if (doc) {
    setEl('con-tipo', doc.metadata?.documentType || 'LEASE_RESIDENTIAL');
    setEl('con-intereses', doc.financials?.lateInterest?.type || 'BNA_ACTIVE_RATE');
    const ten = doc.parties?.tenants?.[0];
    const tenCuit = ten?.taxIds?.find(t => t.type === 'CUIT' || t.type === 'CUIL')?.value || '';
    setEl('con-inq-cuit', tenCuit);
    setEl('con-inq-email', ten?.email || p.inquilinoEmail || '');
    setEl('con-pago-desde', doc.financials?.paymentWindow?.fromDay || 1);
    setEl('con-pago-hasta', doc.financials?.paymentWindow?.toDay || 10);
    const maxOccClause = (doc.clauses || []).find(c => c.clauseId === 'MAX_OCCUPANTS');
    setEl('con-ocupantes', maxOccClause?.variables?.maxOccupants || 3);

    const gParty = doc.parties?.guarantors?.[0];
    setEl('con-fiador-nombre', gParty?.fullName || '');
    setEl('con-fiador-dni', gParty?.taxIds?.[0]?.value || '');
    setEl('con-fiador-domicilio', gParty?.legalAddress || '');

    const enabledMap = new Map((doc.clauses || []).filter(c => c.clauseId !== 'CUSTOM_CLAUSE').map(c => [c.clauseId, Boolean(c.enabled)]));
    document.querySelectorAll('.con-clause-chk').forEach(chk => {
      const cid = chk.dataset.clause;
      if (enabledMap.has(cid)) chk.checked = enabledMap.get(cid);
    });
    (doc.inventory?.items || []).forEach(it => agregarItemInventarioLP(it, false));
    (doc.clauses || []).filter(c => c.clauseId === 'CUSTOM_CLAUSE').forEach(c =>
      agregarClausulaAdicionalLP(c.variables?.title || '', c.variables?.body || '', false)
    );
  } else {
    setEl('con-tipo', 'LEASE_RESIDENTIAL');
    setEl('con-intereses', 'BNA_ACTIVE_RATE');
    setEl('con-inq-cuit', '');
    setEl('con-inq-email', p.inquilinoEmail || '');
    setEl('con-pago-desde', 1);
    setEl('con-pago-hasta', 10);
    setEl('con-ocupantes', 3);
  }

  if (doc && doc.hasManualEdits && typeof doc.renderedText === 'string' && doc.renderedText.trim()) {
    const fiadorBox = document.getElementById('con-fiador-box');
    if (fiadorBox) {
      const hasGar = (doc.clauses || []).some(c => (c.clauseId === 'GUARANTOR_PERSON' || c.clauseId === 'GUARANTY_PROPERTY') && c.enabled);
      fiadorBox.style.display = hasGar ? 'block' : 'none';
    }
    const ta = document.getElementById('contrato-lp-texto');
    if (ta) ta.value = doc.renderedText;
    setContractStatus('✓ Texto personalizado guardado', false);
  } else {
    generarTextoContratoLP(true, false);
  }
  document.getElementById('modal-contrato-lp').classList.add('open');
}

function exportarContratoJSON() {
  const p = propertyService.getById(AppState.ui.contratoPropIdActual);
  if (!p) return;
  const ta = document.getElementById('contrato-lp-texto');
  if (p.contractDocument?.hasManualEdits && ta) {
    const doc = buildContractDocument(p, leerFormContratoUI(p));
    doc.renderedText = ta.value;
    doc.hasManualEdits = true;
    p.contractDocument = doc;
    AppState.saveCore();
  } else {
    generarTextoContratoLP(true, false);
  }
  pdfExporter.downloadJson(p.contractDocument, p.nombre);
}

function copiarContratoLP() {
  const ta = document.getElementById('contrato-lp-texto');
  if (!ta) return;
  pdfExporter.copyText(
    ta.value,
    () => mostrarAlerta('Contrato copiado al portapapeles.', 'Copiado'),
    () => { ta.select(); document.execCommand('copy'); }
  );
}

function descargarContratoLP() {
  const ta = document.getElementById('contrato-lp-texto');
  const p = propertyService.getById(AppState.ui.contratoPropIdActual);
  if (!ta) return;
  pdfExporter.downloadTxt(ta.value, p?.nombre);
}

function imprimirContratoLP() {
  const ta = document.getElementById('contrato-lp-texto');
  if (!ta) return;
  pdfExporter.printPdf(ta.value);
}

/* === src/ui/legacyBridge.js === */
function registerLegacyGlobals() {
  const api = {
    // Core & Utils
    toLocalISO, parseLocalDate, calcularNoches, formatFechaAR, getRangoFechas, fmtMonto, ordinalEspanol,
    // Modals & Theme
    cerrarModal, mostrarAlerta, mostrarConfirmacion, toggleTheme,
    // Navigation & Selects
    switchTab, renderIfActive, poblarSelectsPropiedades, actualizarSelectReservaGasto, poblarSelectAnios,
    // Dashboard
    renderDashboard, renderGiftcards, cambiarPeriodo,
    // Properties & Largo Plazo
    abrirModalPropDetalle, renderReservasPropiedad, renderPropiedades,
    toggleCamposLargoPlazo, calcularMesesContratoPropiedad, recalcularIngresoPotencialLargoPlazo,
    abrirModalPropiedad, guardarPropiedad, editarPropiedad, eliminarPropiedad,
    duplicarPropiedad, toggleEstadoPropiedad, guardarTarifaPropiedad,
    renderDetalleLargoPlazo, registrarPagoMensualLP, eliminarPagoMensualLP,
    // Contracts & Inventory
    abrirModalContratoLP, generarTextoContratoLP, guardarCambiosContratoLP, marcarContratoEditadoManualLP, agregarClausulaAdicionalLP,
    quitarClausulaAdicionalLP, agregarItemInventarioLP, quitarItemInventarioLP,
    exportarContratoJSON, copiarContratoLP, descargarContratoLP, imprimirContratoLP,
    // Rentals, Calendar & Tickets
    renderReservas, actualizarTarifaSugeridaReserva, recalcularCostoReservaPorNoches,
    abrirModalReserva, guardarReserva, editarReserva, eliminarReserva,
    setTipoPagoReserva, actualizarRestaPagar,
    abrirArchivoTickets, renderArchivoTickets, debouncedRenderArchivoTickets,
    verTicketArchivo, copiarTicketArchivo, eliminarTicketArchivo,
    generarTicketDesdeForm, generarTicketReserva, copiarTicket,
    abrirHistorialReservas, descargarTicketImagen, bajarTicketImagen, copiarTicketImagen,
    renderResCalendario, renderCalendarioPropiedad, cambiarMesCalendario, cambiarMesResCal,
    seleccionarFechaRes, destacarReservaEnCalendario,
    // Expenses
    renderGastos, abrirModalGasto, asociarGastoReserva, guardarGasto, eliminarGasto,
    // Finance & Reports
    aplicarFiltroGlobalFinanzas, ordenarExcelPor, renderFinanzasModulo,
    renderGrillaExcel, debouncedRenderGrillaExcel, exportarExcelCSV,
    renderGraficoDashboard, renderReporte, exportarCSV, exportarPDF,
    // Licensing
    instalarPWA
  };

  Object.assign(window, api);

  window.RentaRent = {
    AppState,
    storageService,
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

/* === src/app.js === */
registerTabRenderers({
  dashboard: renderDashboard,
  reservas: renderReservas,
  gastos: renderGastos,
  propiedades: renderPropiedades,
  reportes: renderReporte,
  graficos: renderGraficoDashboard,
  finanzas: renderFinanzasModulo
});

registerLegacyGlobals();
initThemeAndDatePickers();
initBackHandler(() => switchTab('dashboard'));
initWheelGuard();
initLicenciaAndPWA();

window.addEventListener('DOMContentLoaded', () => {
  AppState.loadAll();
  poblarSelectsPropiedades();
  poblarSelectAnios();
  renderDashboard();
  AppState.ui.tabRenderedVersion.dashboard = AppState.ui.dataVersion;
});

})();
