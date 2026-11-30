import { STORAGE_KEYS } from '../config/constants.js';
import { storageService } from '../storage/storageService.js';
import { migrateProperties, migrateBookings, migrateExpenses, createSeedData } from '../storage/migrations.js';
import { debounce } from '../utils/domUtils.js';

export const AppState = {
  properties: [],
  bookings: [],
  expenses: [],
  tickets: [],

  filters: {
    periodoFiltro: 'mes',
    estadisticasFilter: {
      preset: 'anio',
      desde: '',
      hasta: ''
    },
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
    chartInstances: {},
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
    this.expenses = migrateExpenses(Array.isArray(exps) ? exps : []);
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
