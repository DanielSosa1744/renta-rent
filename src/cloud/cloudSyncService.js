import { STORAGE_KEYS, SUPABASE_CONFIG } from '../config/constants.js';
import { storageService } from '../storage/storageService.js';
import {
  migrateProperties,
  migrateBookings,
  migrateExpenses,
  migrateSettings,
  isDemoSeedProperty,
  isDemoSeedBooking,
  isDemoSeedExpense
} from '../storage/migrations.js';
import { AppState } from '../state/appState.js';
import { debounce } from '../utils/domUtils.js';

let _client = null;
let _currentUser = null;
let _isSyncing = false;
let _syncPromise = null;
let _applyingRemote = false;
let _listeners = new Set();

function notifyStatus(extra = {}) {
  const status = {
    configured: isConfigured(),
    user: _currentUser,
    online: typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
    syncing: _isSyncing,
    meta: loadMeta(),
    ...extra
  };
  _listeners.forEach(fn => {
    try { fn(status); } catch (_) {}
  });
}

function loadMeta() {
  return storageService.load(STORAGE_KEYS.SYNC_META, {
    everSynced: false,
    lastSyncAt: null,
    deletedBookingIds: [],
    deletedExpenseIds: []
  }) || {
    everSynced: false,
    lastSyncAt: null,
    deletedBookingIds: [],
    deletedExpenseIds: []
  };
}

function saveMeta(meta) {
  storageService.save(STORAGE_KEYS.SYNC_META, meta);
}

function isConfigured() {
  return Boolean(
    SUPABASE_CONFIG.url &&
    SUPABASE_CONFIG.publishableKey &&
    typeof window !== 'undefined' &&
    window.supabase &&
    typeof window.supabase.createClient === 'function'
  );
}

function getClient() {
  if (!isConfigured()) return null;
  if (!_client) {
    _client = window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
  }
  return _client;
}

function toTimestamp(iso) {
  const t = iso ? Date.parse(iso) : 0;
  return Number.isNaN(t) ? 0 : t;
}

function generateIcalToken() {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  }
  return Array.from({ length: 48 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
}

function propertyToRow(p, userId) {
  const contractData = {
    mesesContrato: p.mesesContrato || 24,
    aniosContrato: p.aniosContrato || 2,
    valorMensual: p.valorMensual || 0,
    fechaInicioContrato: p.fechaInicioContrato || '',
    fechaFinContrato: p.fechaFinContrato || '',
    ajusteFrecuencia: p.ajusteFrecuencia || 'Semestral',
    ajusteManual: p.ajusteManual ?? p.ajusteIndice ?? '',
    ajusteIndice: p.ajusteIndice || '',
    depositoGarantia: p.depositoGarantia || 0,
    inquilinoNombre: p.inquilinoNombre || '',
    inquilinoDni: p.inquilinoDni || '',
    inquilinoTel: p.inquilinoTel || '',
    inquilinoEmail: p.inquilinoEmail || '',
    ingresoPotencial: p.ingresoPotencial || 0,
    pagosMensuales: Array.isArray(p.pagosMensuales) ? p.pagosMensuales : [],
    contratosHistorial: Array.isArray(p.contratosHistorial) ? p.contratosHistorial : [],
    contratosArchivados: Array.isArray(p.contratosArchivados) ? p.contratosArchivados : [],
    contractDocument: p.contractDocument || null,
    fechaEliminacion: p.fechaEliminacion || null,
    giftcardColor: typeof p.giftcardColor === 'string' ? p.giftcardColor : '',
    giftcardOrder: typeof p.giftcardOrder === 'number' ? p.giftcardOrder : undefined
  };

  const row = {
    user_id: userId,
    id: p.id,
    nombre: p.nombre || 'Alojamiento',
    direccion: p.direccion || '',
    unidad: p.unidad || '',
    tipo: p.tipo || 'Apartamento',
    estado_operativo: p.estadoOperativo || 'activo',
    modalidad: p.modalidad === 'largo_plazo' ? 'largo_plazo' : 'temporario',
    tarifa_base: Number(p.tarifaBase) || 0,
    notas: p.notas || '',
    contract_data: contractData,
    ical_export_token: p.icalExportToken || generateIcalToken(),
    ical_export_enabled: p.icalExportEnabled !== false,
    created_at: p.fechaCreacion || new Date().toISOString(),
    updated_at: p.fechaActualizacion || p.fechaCreacion || new Date().toISOString()
  };

  return row;
}

function rowToProperty(row, feeds = []) {
  const cd = row.contract_data || {};
  const estadoOperativo = ['activo', 'mantenimiento', 'archivado'].includes(row.estado_operativo)
    ? row.estado_operativo
    : 'activo';

  return {
    id: row.id,
    nombre: row.nombre,
    direccion: row.direccion || '',
    unidad: row.unidad || '',
    tipo: row.tipo || 'Apartamento',
    estadoOperativo,
    activa: estadoOperativo === 'activo',
    modalidad: row.modalidad || 'temporario',
    tarifaBase: Number(row.tarifa_base) || 0,
    notas: row.notas || '',
    mesesContrato: cd.mesesContrato || 24,
    aniosContrato: cd.aniosContrato || 2,
    valorMensual: cd.valorMensual || 0,
    fechaInicioContrato: cd.fechaInicioContrato || '',
    fechaFinContrato: cd.fechaFinContrato || '',
    ajusteFrecuencia: cd.ajusteFrecuencia || 'Semestral',
    ajusteManual: cd.ajusteManual ?? cd.ajusteIndice ?? '',
    ajusteIndice: cd.ajusteIndice || '',
    depositoGarantia: cd.depositoGarantia || 0,
    inquilinoNombre: cd.inquilinoNombre || '',
    inquilinoDni: cd.inquilinoDni || '',
    inquilinoTel: cd.inquilinoTel || '',
    inquilinoEmail: cd.inquilinoEmail || '',
    ingresoPotencial: cd.ingresoPotencial || 0,
    pagosMensuales: Array.isArray(cd.pagosMensuales) ? cd.pagosMensuales : [],
    contratosHistorial: Array.isArray(cd.contratosHistorial) ? cd.contratosHistorial : [],
    contratosArchivados: Array.isArray(cd.contratosArchivados) ? cd.contratosArchivados : [],
    contractDocument: cd.contractDocument || null,
    fechaEliminacion: cd.fechaEliminacion || null,
    giftcardColor: typeof cd.giftcardColor === 'string' ? cd.giftcardColor : '',
    giftcardOrder: typeof cd.giftcardOrder === 'number' ? cd.giftcardOrder : undefined,
    icalExportToken: row.ical_export_token || '',
    icalExportEnabled: row.ical_export_enabled !== false,
    icalFeeds: feeds.filter(f => f.property_id === row.id),
    fechaCreacion: row.created_at,
    fechaActualizacion: row.updated_at
  };
}

function bookingToRow(b, userId) {
  return {
    user_id: userId,
    id: b.id,
    property_id: b.propertyId,
    huesped: b.huesped || '',
    cant_huespedes: Math.max(1, parseInt(b.cantHuespedes, 10) || 1),
    fecha_entrada: b.fechaEntrada,
    fecha_salida: b.fechaSalida,
    canal: b.canal || 'Directo',
    costo_total: Number(b.costoTotal) || 0,
    importe_cobrado: Number(b.importeCobrado) || 0,
    estado: b.estado === 'cancelado' ? 'cancelado' : 'confirmada',
    origen: b.origen === 'ical' ? 'ical' : 'manual',
    feed_id: b.feedId || null,
    external_uid: b.externalUid || null,
    external_summary: b.externalSummary || null,
    requiere_revision: Boolean(b.requiereRevision),
    created_at: b.fechaCreacion || new Date().toISOString(),
    updated_at: b.fechaActualizacion || b.fechaCreacion || new Date().toISOString()
  };
}

function rowToBooking(row) {
  return {
    id: row.id,
    propertyId: row.property_id,
    huesped: row.huesped || '',
    cantHuespedes: row.cant_huespedes || 1,
    fechaEntrada: row.fecha_entrada,
    fechaSalida: row.fecha_salida,
    canal: row.canal || 'Directo',
    costoTotal: Number(row.costo_total) || 0,
    importeCobrado: Number(row.importe_cobrado) || 0,
    estado: row.estado || 'confirmada',
    origen: row.origen || 'manual',
    feedId: row.feed_id || null,
    externalUid: row.external_uid || '',
    externalSummary: row.external_summary || '',
    requiereRevision: Boolean(row.requiere_revision),
    fechaCreacion: row.created_at,
    fechaActualizacion: row.updated_at
  };
}

function expenseToRow(e, userId) {
  return {
    user_id: userId,
    id: e.id,
    property_id: e.propertyId,
    booking_id: e.bookingId || '',
    categoria: e.categoria || 'Otros',
    importe: Number(e.importe) || 0,
    fecha: e.fecha,
    descripcion: e.descripcion || '',
    created_at: e.fechaCreacion || new Date().toISOString(),
    updated_at: e.fechaActualizacion || e.fechaCreacion || new Date().toISOString()
  };
}

function rowToExpense(row) {
  return {
    id: row.id,
    propertyId: row.property_id,
    bookingId: row.booking_id || '',
    categoria: row.categoria || 'Otros',
    importe: Number(row.importe) || 0,
    fecha: row.fecha,
    descripcion: row.descripcion || '',
    fechaCreacion: row.created_at,
    fechaActualizacion: row.updated_at
  };
}

function isUntouchedSeedData() {
  const seedPropIds = new Set(['prop_1', 'prop_2', 'prop_3', 'prop_4', 'prop_5', 'prop_6']);
  const seedBookIds = new Set(['res_1', 'res_2', 'res_3', 'res_4']);
  const seedExpIds = new Set(['gas_1', 'gas_2', 'gas_3', 'gas_4']);
  const onlySeedProps = AppState.properties.every(p => seedPropIds.has(p.id) && p.fechaActualizacion === p.fechaCreacion && p.modalidad !== 'largo_plazo');
  const onlySeedBooks = AppState.bookings.every(b => seedBookIds.has(b.id) && b.fechaActualizacion === b.fechaCreacion);
  const onlySeedExps = AppState.expenses.every(e => seedExpIds.has(e.id) && e.fechaActualizacion === e.fechaCreacion);
  return onlySeedProps && onlySeedBooks && onlySeedExps;
}

function mergeByTimestamp(localList, remoteList, toLocalFn, deletedIds = new Set()) {
  const map = new Map();
  remoteList.forEach(r => {
    const item = toLocalFn(r);
    if (!deletedIds.has(item.id)) map.set(item.id, item);
  });
  const toPush = [];
  localList.forEach(loc => {
    if (deletedIds.has(loc.id)) return;
    const rem = map.get(loc.id);
    if (!rem) {
      map.set(loc.id, loc);
      toPush.push(loc);
    } else if (toTimestamp(loc.fechaActualizacion) > toTimestamp(rem.fechaActualizacion)) {
      map.set(loc.id, {
        ...rem,
        ...loc,
        icalExportToken: loc.icalExportToken || rem.icalExportToken || '',
        icalFeeds: Array.isArray(rem.icalFeeds) && rem.icalFeeds.length > 0 ? rem.icalFeeds : (loc.icalFeeds || [])
      });
      toPush.push(map.get(loc.id));
    }
  });
  return { merged: Array.from(map.values()), toPush };
}

function hasOwnerOrFiscalData(s) {
  if (!s || typeof s !== 'object') return false;
  const o = s.owner || {};
  const f = s.fiscal || {};
  return Boolean(
    String(o.nombre || '').trim() ||
    String(o.telefono || '').trim() ||
    String(o.email || '').trim() ||
    String(o.direccion || '').trim() ||
    String(f.cuit || '').trim() ||
    String(f.ingresosBrutos || '').trim()
  );
}

function applyRemoteSettings(remoteSettings) {
  const migrated = migrateSettings(remoteSettings);
  _applyingRemote = true;
  AppState.settings = migrated;
  storageService.save(STORAGE_KEYS.SETTINGS, migrated);
  storageService.save(STORAGE_KEYS.TICKET_FOOTER, migrated.print?.defaultFooter || '');
  storageService.save(STORAGE_KEYS.LOCADOR, {
    nombre: migrated.owner?.nombre || '',
    telefono: migrated.owner?.telefono || '',
    email: migrated.owner?.email || '',
    domicilio: migrated.owner?.direccion || '',
    cuit: migrated.fiscal?.cuit || ''
  });
  AppState.commit('settings');
  _applyingRemote = false;
}

async function syncUserSettings(sb) {
  if (!sb || !_currentUser) return;
  try {
    let remoteUser = _currentUser;
    try {
      const { data: userRes } = await sb.auth.getUser();
      if (userRes?.user) {
        remoteUser = userRes.user;
        _currentUser = remoteUser;
      }
    } catch (_) {}

    const remoteSettings = remoteUser?.user_metadata?.rentarent_settings || null;
    const localSettings = AppState.settings || null;
    const remoteHasData = hasOwnerOrFiscalData(remoteSettings);
    const localHasData = hasOwnerOrFiscalData(localSettings);

    if (remoteSettings && (!localHasData && remoteHasData)) {
      applyRemoteSettings(remoteSettings);
      return;
    }
    if (localSettings && (localHasData && !remoteHasData)) {
      const { data: upRes } = await sb.auth.updateUser({ data: { rentarent_settings: localSettings } });
      if (upRes?.user) _currentUser = upRes.user;
      return;
    }
    if (remoteSettings && localSettings) {
      const remoteTs = toTimestamp(remoteSettings.fechaActualizacion);
      const localTs = toTimestamp(localSettings.fechaActualizacion);
      if (remoteTs > localTs) {
        applyRemoteSettings(remoteSettings);
      } else if (localTs > remoteTs) {
        const { data: upRes } = await sb.auth.updateUser({ data: { rentarent_settings: localSettings } });
        if (upRes?.user) _currentUser = upRes.user;
      }
      return;
    }
    if (!remoteSettings && localSettings && localHasData) {
      const { data: upRes } = await sb.auth.updateUser({ data: { rentarent_settings: localSettings } });
      if (upRes?.user) _currentUser = upRes.user;
    }
  } catch (_) {}
}

async function upsertBookingsWithFallback(sb, rows) {
  if (!rows || rows.length === 0) return { error: null, rejectedIds: [] };
  const { error } = await sb.from('bookings').upsert(rows, { onConflict: 'user_id,id' });
  if (!error) return { error: null, rejectedIds: [] };
  if (error.code === '23P01' || (error.message && error.message.includes('superponen'))) {
    const rejectedIds = [];
    for (const row of rows) {
      const { error: singleErr } = await sb.from('bookings').upsert(row, { onConflict: 'user_id,id' });
      if (singleErr) rejectedIds.push({ id: row.id, message: singleErr.message, code: singleErr.code });
    }
    return { error: null, rejectedIds };
  }
  return { error, rejectedIds: [] };
}

export const cloudSyncService = {
  isConfigured,
  getClient,
  getUser() {
    return _currentUser;
  },
  getMeta: loadMeta,

  subscribe(fn) {
    _listeners.add(fn);
    return () => _listeners.delete(fn);
  },

  async init() {
    const sb = getClient();
    if (!sb) {
      notifyStatus();
      return null;
    }

    try {
      const { data } = await sb.auth.getSession();
      _currentUser = data?.session?.user || null;
    } catch (_) {
      _currentUser = null;
    }

    sb.auth.onAuthStateChange((_event, session) => {
      _currentUser = session?.user || null;
      notifyStatus();
    });

    AppState.subscribe((_state, slice) => {
      if (_applyingRemote) return;
      if (slice === 'core' && _currentUser) this.pushChangesDebounced();
      if (slice === 'settings' && _currentUser) this.pushSettingsDebounced();
    });

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('online', () => {
        notifyStatus();
        if (_currentUser) this.syncAll().catch(() => {});
      });
      window.addEventListener('offline', () => notifyStatus());

      const syncOnResume = () => {
        if (!_currentUser || _isSyncing) return;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
        const meta = loadMeta();
        if (Date.now() - toTimestamp(meta.lastSyncAt) < 10000) return;
        this.syncAll().catch(() => {});
      };

      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') syncOnResume();
        });
      }
      window.addEventListener('focus', syncOnResume);
      setInterval(() => {
        if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
        syncOnResume();
      }, 3 * 60 * 1000);
    }

    notifyStatus();
    if (_currentUser && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      this.syncAll().catch(() => {});
    }
    return _currentUser;
  },

  async signIn(email, password) {
    const sb = getClient();
    if (!sb) return { ok: false, message: 'SDK de Supabase no disponible offline.' };
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return { ok: false, message: error.message };
    _currentUser = data.user;
    notifyStatus();
    const syncRes = await this.syncAll();
    return { ok: true, user: data.user, syncRes };
  },

  async signUp(email, password) {
    const sb = getClient();
    if (!sb) return { ok: false, message: 'SDK de Supabase no disponible offline.' };
    const { data, error } = await sb.auth.signUp({ email, password });
    if (error) return { ok: false, message: error.message };
    if (data.session && data.user) {
      _currentUser = data.user;
      notifyStatus();
      await this.syncAll();
      return { ok: true, user: data.user, requiresConfirmation: false };
    }
    return { ok: true, user: data.user, requiresConfirmation: true };
  },

  async signOut() {
    const sb = getClient();
    if (sb) {
      try { await sb.auth.signOut(); } catch (_) {}
    }
    _currentUser = null;
    const meta = loadMeta();
    meta.everSynced = false;
    meta.lastSyncAt = null;
    saveMeta(meta);
    notifyStatus();
  },

  async syncAll(onAfterApply = null, { waitIfBusy = false } = {}) {
    const sb = getClient();
    if (!sb || !_currentUser) return { ok: false, reason: 'unauthenticated' };
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ok: false, offline: true };
    if (_isSyncing) {
      if (!waitIfBusy || !_syncPromise) return { ok: false, reason: 'busy' };
      try { await _syncPromise; } catch (_) {}
      if (_isSyncing) return { ok: false, reason: 'busy' };
    }

    _isSyncing = true;
    notifyStatus();

    const run = (async () => {
      try {
      const userId = _currentUser.id;
      const meta = loadMeta();

      // 1. Flush pending deletions first
      if (meta.deletedBookingIds?.length) {
        await sb.from('bookings').delete().eq('user_id', userId).in('id', meta.deletedBookingIds);
        meta.deletedBookingIds = [];
      }
      if (meta.deletedExpenseIds?.length) {
        await sb.from('expenses').delete().eq('user_id', userId).in('id', meta.deletedExpenseIds);
        meta.deletedExpenseIds = [];
      }

      // 2. Fetch remote snapshot
      const [propsRes, booksRes, expsRes, feedsRes] = await Promise.all([
        sb.from('properties').select('*').eq('user_id', userId),
        sb.from('bookings').select('*').eq('user_id', userId),
        sb.from('expenses').select('*').eq('user_id', userId),
        sb.from('ical_feeds').select('*').eq('user_id', userId).order('created_at', { ascending: true })
      ]);

      if (propsRes.error) throw propsRes.error;
      if (booksRes.error) throw booksRes.error;
      if (expsRes.error) throw expsRes.error;
      if (feedsRes.error) throw feedsRes.error;

      const remoteFeeds = feedsRes.data || [];
      const rawRemoteProps = propsRes.data || [];
      const rawRemoteBooks = booksRes.data || [];
      const rawRemoteExps = expsRes.data || [];

      const demoExpIds = rawRemoteExps.filter(r => isDemoSeedExpense(rowToExpense(r))).map(r => r.id);
      const demoBookIds = rawRemoteBooks.filter(r => isDemoSeedBooking(rowToBooking(r))).map(r => r.id);
      const demoPropIds = rawRemoteProps.filter(r => isDemoSeedProperty(rowToProperty(r, remoteFeeds))).map(r => r.id);

      if (demoExpIds.length > 0) {
        await sb.from('expenses').delete().eq('user_id', userId).in('id', demoExpIds);
      }
      if (demoBookIds.length > 0) {
        await sb.from('bookings').delete().eq('user_id', userId).in('id', demoBookIds);
      }
      if (demoPropIds.length > 0) {
        await sb.from('properties').delete().eq('user_id', userId).in('id', demoPropIds);
      }

      const demoExpSet = new Set(demoExpIds);
      const demoBookSet = new Set(demoBookIds);
      const demoPropSet = new Set(demoPropIds);

      const remoteProps = rawRemoteProps.filter(r => !demoPropSet.has(r.id));
      const remoteBooks = rawRemoteBooks.filter(r => !demoBookSet.has(r.id) && !demoPropSet.has(r.property_id));
      const remoteExps = rawRemoteExps.filter(r => !demoExpSet.has(r.id) && !demoPropSet.has(r.property_id));

      const localCleanProps = AppState.properties.filter(p => !isDemoSeedProperty(p));
      const localCleanBooks = AppState.bookings.filter(b => !isDemoSeedBooking(b));
      const localCleanExps = AppState.expenses.filter(e => !isDemoSeedExpense(e));

      const replaceSeedWithCloud = !meta.everSynced && remoteProps.length > 0 && isUntouchedSeedData();

      let finalProps, finalBooks, finalExps;

      if (replaceSeedWithCloud) {
        finalProps = remoteProps.map(r => rowToProperty(r, remoteFeeds));
        finalBooks = remoteBooks.map(rowToBooking);
        finalExps = remoteExps.map(rowToExpense);
      } else {
        const pMerge = mergeByTimestamp(localCleanProps, remoteProps, r => rowToProperty(r, remoteFeeds));
        const bMerge = mergeByTimestamp(localCleanBooks, remoteBooks, rowToBooking, new Set(meta.deletedBookingIds));
        const eMerge = mergeByTimestamp(localCleanExps, remoteExps, rowToExpense, new Set(meta.deletedExpenseIds));

        if (pMerge.toPush.length > 0) {
          const { data: upProps, error: upPErr } = await sb
            .from('properties')
            .upsert(pMerge.toPush.map(p => propertyToRow(p, userId)), { onConflict: 'user_id,id' })
            .select('*');
          if (upPErr) throw upPErr;
          (upProps || []).forEach(r => {
            const idx = pMerge.merged.findIndex(x => x.id === r.id);
            if (idx !== -1) {
              pMerge.merged[idx].icalExportToken = r.ical_export_token || pMerge.merged[idx].icalExportToken;
            }
          });
        }

        if (bMerge.toPush.length > 0) {
          const validPropIds = new Set(pMerge.merged.map(p => p.id));
          const rows = bMerge.toPush.filter(b => validPropIds.has(b.propertyId)).map(b => bookingToRow(b, userId));
          const { error: upBErr } = await upsertBookingsWithFallback(sb, rows);
          if (upBErr) throw upBErr;
        }

        if (eMerge.toPush.length > 0) {
          const validPropIds = new Set(pMerge.merged.map(p => p.id));
          const rows = eMerge.toPush.filter(e => validPropIds.has(e.propertyId)).map(e => expenseToRow(e, userId));
          if (rows.length > 0) {
            const { error: upEErr } = await sb.from('expenses').upsert(rows, { onConflict: 'user_id,id' });
            if (upEErr) throw upEErr;
          }
        }

        finalProps = pMerge.merged;
        finalBooks = bMerge.merged;
        finalExps = eMerge.merged;
      }

      _applyingRemote = true;
      AppState.properties = migrateProperties(finalProps);
      AppState.bookings = migrateBookings(finalBooks);
      AppState.expenses = migrateExpenses(finalExps);
      AppState.saveCore();
      _applyingRemote = false;

      await syncUserSettings(sb);

      meta.everSynced = true;
      meta.lastSyncAt = new Date().toISOString();
      saveMeta(meta);

      if (typeof onAfterApply === 'function') onAfterApply();
      if (typeof window !== 'undefined' && typeof window.onCloudDataApplied === 'function') {
        window.onCloudDataApplied();
      }

      return { ok: true, properties: finalProps.length, bookings: finalBooks.length, expenses: finalExps.length };
      } catch (err) {
        _applyingRemote = false;
        return { ok: false, message: err instanceof Error ? err.message : String(err) };
      } finally {
        _isSyncing = false;
        _syncPromise = null;
        notifyStatus();
      }
    })();
    _syncPromise = run;
    return run;
  },

  pushChangesDebounced: debounce(function () {
    cloudSyncService.pushLocalSnapshot().catch(() => {});
  }, 1400),

  pushSettingsDebounced: debounce(function () {
    cloudSyncService.pushSettings().catch(() => {});
  }, 800),

  async pushSettings() {
    const sb = getClient();
    if (!sb || !_currentUser) return { ok: false };
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ok: false, offline: true };
    if (!AppState.settings) return { ok: false };
    try {
      const { data, error } = await sb.auth.updateUser({
        data: { rentarent_settings: AppState.settings }
      });
      if (error) return { ok: false, message: error.message };
      if (data?.user) _currentUser = data.user;
      return { ok: true };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : String(err) };
    }
  },

  async pushLocalSnapshot() {
    const sb = getClient();
    if (!sb || !_currentUser || _isSyncing) return { ok: false };
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return { ok: false, offline: true };

    const userId = _currentUser.id;
    const validPropIds = new Set(AppState.properties.map(p => p.id));

    if (AppState.properties.length > 0) {
      const { data: upProps, error: pErr } = await sb
        .from('properties')
        .upsert(AppState.properties.map(p => propertyToRow(p, userId)), { onConflict: 'user_id,id' })
        .select('id, ical_export_token');
      if (pErr) return { ok: false, message: pErr.message };
      if (upProps) {
        _applyingRemote = true;
        let changed = false;
        upProps.forEach(r => {
          const p = AppState.properties.find(x => x.id === r.id);
          if (p && !p.icalExportToken && r.ical_export_token) {
            p.icalExportToken = r.ical_export_token;
            changed = true;
          }
        });
        if (changed) AppState.saveCore();
        _applyingRemote = false;
      }
    }

    const bookingRows = AppState.bookings.filter(b => validPropIds.has(b.propertyId)).map(b => bookingToRow(b, userId));
    await upsertBookingsWithFallback(sb, bookingRows);

    const expenseRows = AppState.expenses.filter(e => validPropIds.has(e.propertyId)).map(e => expenseToRow(e, userId));
    if (expenseRows.length > 0) {
      await sb.from('expenses').upsert(expenseRows, { onConflict: 'user_id,id' });
    }

    const meta = loadMeta();
    meta.lastSyncAt = new Date().toISOString();
    meta.everSynced = true;
    saveMeta(meta);
    notifyStatus();
    return { ok: true };
  },

  async pushDeleteBooking(id) {
    const meta = loadMeta();
    const sb = getClient();
    if (sb && _currentUser && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      const { error } = await sb.from('bookings').delete().eq('user_id', _currentUser.id).eq('id', id);
      if (!error) return { ok: true };
    }
    if (!meta.deletedBookingIds.includes(id)) meta.deletedBookingIds.push(id);
    saveMeta(meta);
    return { ok: true, queued: true };
  },

  async pushDeleteExpense(id) {
    const meta = loadMeta();
    const sb = getClient();
    if (sb && _currentUser && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      const { error } = await sb.from('expenses').delete().eq('user_id', _currentUser.id).eq('id', id);
      if (!error) return { ok: true };
    }
    if (!meta.deletedExpenseIds.includes(id)) meta.deletedExpenseIds.push(id);
    saveMeta(meta);
    return { ok: true, queued: true };
  },

  getExportUrl(prop) {
    if (!prop || !prop.icalExportToken) return '';
    return `${SUPABASE_CONFIG.url}/functions/v1/ical-export/${prop.icalExportToken}.ics`;
  },

  async ensurePropertyToken(propId) {
    await this.pushLocalSnapshot();
    const p = AppState.properties.find(x => x.id === propId);
    if (p && p.icalExportToken) return p.icalExportToken;
    const sb = getClient();
    if (!sb || !_currentUser) return '';
    const { data } = await sb
      .from('properties')
      .select('ical_export_token')
      .eq('user_id', _currentUser.id)
      .eq('id', propId)
      .maybeSingle();
    if (data?.ical_export_token && p) {
      _applyingRemote = true;
      p.icalExportToken = data.ical_export_token;
      AppState.saveCore();
      _applyingRemote = false;
      return data.ical_export_token;
    }
    return '';
  },

  async addIcalFeed(propertyId, canal, nombre, icalUrl) {
    const sb = getClient();
    if (!sb || !_currentUser) return { ok: false, message: 'Iniciá sesión en la nube para vincular calendarios externos.' };
    await this.ensurePropertyToken(propertyId);

    const { data, error } = await sb
      .from('ical_feeds')
      .insert({
        user_id: _currentUser.id,
        property_id: propertyId,
        canal,
        nombre: nombre || canal,
        ical_url: icalUrl
      })
      .select('*')
      .single();

    if (error) return { ok: false, message: error.message };

    const p = AppState.properties.find(x => x.id === propertyId);
    if (p) {
      _applyingRemote = true;
      if (!Array.isArray(p.icalFeeds)) p.icalFeeds = [];
      p.icalFeeds.push(data);
      AppState.saveCore();
      _applyingRemote = false;
    }

    const syncRes = await this.triggerIcalSync(propertyId, data.id);
    return { ok: true, feed: data, syncRes };
  },

  async removeIcalFeed(feedId, propertyId) {
    const sb = getClient();
    if (!sb || !_currentUser) return { ok: false, message: 'Iniciá sesión en la nube para administrar calendarios.' };
    await sb
      .from('bookings')
      .delete()
      .eq('user_id', _currentUser.id)
      .eq('feed_id', feedId)
      .eq('origen', 'ical')
      .eq('requiere_revision', true);

    const { error } = await sb
      .from('ical_feeds')
      .delete()
      .eq('user_id', _currentUser.id)
      .eq('id', feedId);
    if (error) return { ok: false, message: error.message };

    _applyingRemote = true;
    const p = AppState.properties.find(x => x.id === propertyId);
    if (p && Array.isArray(p.icalFeeds)) {
      p.icalFeeds = p.icalFeeds.filter(f => f.id !== feedId);
    }
    AppState.bookings = AppState.bookings.filter(
      b => !(b.feedId === feedId && b.origen === 'ical' && b.requiereRevision === true)
    );
    AppState.saveCore();
    _applyingRemote = false;
    return { ok: true };
  },

  async triggerIcalSync(propertyId = null, feedId = null) {
    const sb = getClient();
    if (!sb || !_currentUser) return { ok: false, message: 'Iniciá sesión en la nube primero.' };
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { ok: false, message: 'Sin conexión a internet. Se sincronizará automáticamente al reconectar.' };
    }

    const { data: sessData } = await sb.auth.getSession();
    const token = sessData?.session?.access_token;
    if (!token) return { ok: false, message: 'Sesión expirada. Volvé a iniciar sesión.' };

    const res = await fetch(`${SUPABASE_CONFIG.url}/functions/v1/ical-sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        'apikey': SUPABASE_CONFIG.publishableKey
      },
      body: JSON.stringify({ propertyId, feedId })
    });

    const payload = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
    if (!res.ok || !payload.ok) {
      return { ok: false, message: payload.error || `Error HTTP ${res.status}` };
    }

    await this.syncAll(null, { waitIfBusy: true });
    return { ok: true, ...payload };
  }
};
