import { STORAGE_KEYS } from '../config/constants.js';
import { storageService } from '../storage/storageService.js';
import {
  migrateProperties,
  migrateBookings,
  migrateExpenses,
  migrateSettings,
  migrateBillingDocuments,
  isDemoSeedProperty,
  isDemoSeedBooking,
  isDemoSeedExpense
} from '../storage/migrations.js';
import { debounce } from '../utils/domUtils.js';

export const AppState = {
  properties: [],
  bookings: [],
  expenses: [],
  tickets: [],
  billingDocuments: [],
  freeContracts: [],
  settings: null,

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
    editingArchivedContractId: null,
    resCalFecha: new Date(),
    resSelectStep: 0,
    tipoPagoReserva: 'total',
    tipoPagoTicket: 'total',
    currentTicketData: null,
    currentTicketId: null,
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
    const rawFreeContracts = storageService.load(STORAGE_KEYS.FREE_CONTRACTS, []);
    this.freeContracts = Array.isArray(rawFreeContracts) ? rawFreeContracts : [];
    const rawSettings = storageService.load(STORAGE_KEYS.SETTINGS, null);
    const legacyLocador = storageService.load(STORAGE_KEYS.LOCADOR, null);
    const legacyTheme = storageService.loadRaw(STORAGE_KEYS.THEME, null);
    const legacyFooter = storageService.loadRaw(STORAGE_KEYS.TICKET_FOOTER, null);
    this.settings = migrateSettings(rawSettings, legacyLocador, legacyTheme, legacyFooter);
    if (!rawSettings) storageService.save(STORAGE_KEYS.SETTINGS, this.settings);

    const rawBilling = storageService.load(STORAGE_KEYS.BILLING_DOCS, []);
    this.billingDocuments = migrateBillingDocuments(rawBilling, this.tickets);
    if ((!Array.isArray(rawBilling) || rawBilling.length === 0) && this.billingDocuments.length > 0) {
      storageService.save(STORAGE_KEYS.BILLING_DOCS, this.billingDocuments);
    }

    if (this._isUntouchedLegacySeed()) {
      this.properties = [];
      this.bookings = [];
      this.expenses = [];
      this.saveCore();
    } else {
      const cleanProps = this.properties.filter(p => !isDemoSeedProperty(p));
      const cleanBooks = this.bookings.filter(b => !isDemoSeedBooking(b));
      const cleanExps = this.expenses.filter(e => !isDemoSeedExpense(e));
      if (
        cleanProps.length !== this.properties.length ||
        cleanBooks.length !== this.bookings.length ||
        cleanExps.length !== this.expenses.length
      ) {
        this.properties = cleanProps;
        this.bookings = cleanBooks;
        this.expenses = cleanExps;
        this.saveCore();
      }
    }
  },

  _isUntouchedLegacySeed() {
    if (this.properties.length === 0) return false;
    const seedPropIds = new Set(['prop_1', 'prop_2', 'prop_3', 'prop_4', 'prop_5', 'prop_6']);
    const seedBookIds = new Set(['res_1', 'res_2', 'res_3', 'res_4']);
    const seedExpIds = new Set(['gas_1', 'gas_2', 'gas_3', 'gas_4']);
    const onlySeedProps = this.properties.every(
      p => seedPropIds.has(p.id) && p.fechaActualizacion === p.fechaCreacion && p.modalidad !== 'largo_plazo'
    );
    const onlySeedBooks = this.bookings.every(
      b => seedBookIds.has(b.id) && b.fechaActualizacion === b.fechaCreacion
    );
    const onlySeedExps = this.expenses.every(
      e => seedExpIds.has(e.id) && e.fechaActualizacion === e.fechaCreacion
    );
    return onlySeedProps && onlySeedBooks && onlySeedExps;
  },

  saveSettings(newSettings) {
    this.settings = {
      ...(this.settings || {}),
      ...newSettings,
      fechaActualizacion: new Date().toISOString()
    };
    storageService.save(STORAGE_KEYS.SETTINGS, this.settings);
    this.commit('settings');
  },

  saveBilling() {
    storageService.save(STORAGE_KEYS.BILLING_DOCS, this.billingDocuments);
    this.commit('billing');
  },

  saveFreeContracts() {
    storageService.save(STORAGE_KEYS.FREE_CONTRACTS, this.freeContracts);
    this.commit('freeContracts');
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
