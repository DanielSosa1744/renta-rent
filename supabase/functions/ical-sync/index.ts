import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

function getSecretKey(): string {
  try {
    const raw = Deno.env.get('SUPABASE_SECRET_KEYS');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.default) return parsed.default;
    }
  } catch (_) {}
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

function getPublishableKey(): string {
  try {
    const raw = Deno.env.get('SUPABASE_PUBLISHABLE_KEYS');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.default) return parsed.default;
    }
  } catch (_) {}
  return Deno.env.get('SUPABASE_ANON_KEY') ?? '';
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
  });
}

function isPrivateOrBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost') ||
    host === '::1' ||
    host.startsWith('fe80:') ||
    host.startsWith('fc00:') ||
    host.startsWith('fd')
  ) {
    return true;
  }

  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [, a, b] = ipv4.map(Number);
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    ) {
      return true;
    }
  }
  return false;
}

function validateSafeUrl(rawUrl: string): URL {
  const u = new URL(rawUrl);
  if (u.protocol !== 'https:' && u.protocol !== 'http:') {
    throw new Error('La URL iCal debe usar http:// o https://');
  }
  if (u.username || u.password) {
    throw new Error('No se permiten credenciales embebidas en la URL');
  }
  if (isPrivateOrBlockedHost(u.hostname)) {
    throw new Error('Host no permitido por seguridad');
  }
  return u;
}

function addDaysISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function daysBetweenISO(startISO: string, endISO: string): number {
  const a = Date.parse(`${startISO}T00:00:00Z`);
  const b = Date.parse(`${endISO}T00:00:00Z`);
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

function parseIcalDate(rawVal: string): string | null {
  const val = rawVal.trim();
  const m = val.match(/^(\d{4})(\d{2})(\d{2})/);
  if (!m) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

function unescapeIcalText(str: string): string {
  return str
    .replace(/\\n/gi, ' ')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

interface ParsedEvent {
  uid: string;
  start: string;
  end: string;
  summary: string;
  status: string;
  isGenericBlock: boolean;
}

function parseIcsEvents(icsText: string): ParsedEvent[] {
  const unfolded = icsText.replace(/\r?\n[ \t]/g, '');
  const rawLines = unfolded.split(/\r?\n/);
  const events: ParsedEvent[] = [];

  let inEvent = false;
  let cur: Record<string, string> = {};

  for (const line of rawLines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed === 'BEGIN:VEVENT') {
      inEvent = true;
      cur = {};
      continue;
    }
    if (trimmed === 'END:VEVENT') {
      if (inEvent && cur.UID && cur.DTSTART) {
        const start = parseIcalDate(cur.DTSTART);
        if (start) {
          let end = cur.DTEND ? parseIcalDate(cur.DTEND) : null;
          if (!end || end <= start) end = addDaysISO(start, 1);
          const summary = unescapeIcalText(cur.SUMMARY || '');
          const status = (cur.STATUS || 'CONFIRMED').toUpperCase();
          const uid = cur.UID.trim();

          // Anti-echo: ignore events originally exported by RentaRent
          if (!uid.includes('@rentarent.app') && !summary.includes('[RentaRent]')) {
            const sumLow = summary.toLowerCase();
            const isGenericBlock =
              !sumLow ||
              sumLow.includes('not available') ||
              sumLow.includes('no disponible') ||
              sumLow.includes('closed') ||
              sumLow.includes('blocked') ||
              sumLow.includes('unavailable');
            events.push({ uid, start, end, summary, status, isGenericBlock });
          }
        }
      }
      inEvent = false;
      cur = {};
      continue;
    }
    if (!inEvent) continue;

    const colonIdx = trimmed.indexOf(':');
    if (colonIdx === -1) continue;
    const keyPart = trimmed.slice(0, colonIdx);
    const valPart = trimmed.slice(colonIdx + 1);
    const baseKey = keyPart.split(';')[0].toUpperCase();
    cur[baseKey] = valPart;
  }

  return events;
}

async function shortHash(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .slice(0, 10)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function buildGuestLabel(ev: ParsedEvent, canal: string): string {
  const s = ev.summary.trim();
  const low = s.toLowerCase();
  if (
    !s ||
    low === 'reserved' ||
    low.includes('not available') ||
    low.includes('no disponible') ||
    low.includes('closed') ||
    low.includes('blocked') ||
    low.includes('unavailable')
  ) {
    return `Reservado por ${canal}`;
  }
  return `${s} (${canal})`;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const secretKey = getSecretKey();
  const pubKey = getPublishableKey();
  if (!supabaseUrl || !secretKey) {
    return jsonResponse({ ok: false, error: 'Server configuration error' }, 500);
  }

  const supabaseAdmin = createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  let userIdFilter: string | null = null;
  let isCron = false;

  const cronSecret = req.headers.get('x-cron-secret') || '';
  if (cronSecret) {
    const { data: validCron, error: cronErr } = await supabaseAdmin.rpc('verify_cron_secret', { candidate: cronSecret });
    if (cronErr || !validCron) {
      return jsonResponse({ ok: false, error: 'Unauthorized cron caller' }, 401);
    }
    isCron = true;
  } else {
    const authHeader = req.headers.get('authorization') || '';
    const jwt = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!jwt || !pubKey) {
      return jsonResponse({ ok: false, error: 'Missing Authorization token' }, 401);
    }
    const userClient = createClient(supabaseUrl, pubKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser(jwt);
    if (userErr || !userData?.user?.id) {
      return jsonResponse({ ok: false, error: 'Invalid user token' }, 401);
    }
    userIdFilter = userData.user.id;
  }

  let body: { propertyId?: string; feedId?: string } = {};
  try {
    body = await req.json();
  } catch (_) {}

  let feedsQuery = supabaseAdmin
    .from('ical_feeds')
    .select('id, user_id, property_id, canal, nombre, ical_url, enabled, last_synced_at, properties!inner(estado_operativo, modalidad)')
    .eq('enabled', true)
    .eq('properties.estado_operativo', 'activo');

  if (!isCron && userIdFilter) {
    feedsQuery = feedsQuery.eq('user_id', userIdFilter);
  }
  if (body.propertyId) {
    feedsQuery = feedsQuery.eq('property_id', body.propertyId);
  }
  if (body.feedId) {
    feedsQuery = feedsQuery.eq('id', body.feedId);
  }

  const { data: feeds, error: feedsErr } = await feedsQuery;
  if (feedsErr) {
    return jsonResponse({ ok: false, error: feedsErr.message }, 500);
  }

  const todayISO = new Date().toISOString().slice(0, 10);
  const pastCutoffISO = addDaysISO(todayISO, -7);
  const futureCutoffISO = addDaysISO(todayISO, 365);

  let totalImported = 0;
  let totalUpdated = 0;
  let totalCanceled = 0;
  const results: Array<Record<string, unknown>> = [];

  for (const feed of feeds || []) {
    if (isCron && feed.ical_url.toLowerCase().includes('booking.com') && feed.last_synced_at) {
      const elapsedMs = Date.now() - Date.parse(feed.last_synced_at);
      if (!Number.isNaN(elapsedMs) && elapsedMs < 25 * 60 * 1000) {
        results.push({ feedId: feed.id, propertyId: feed.property_id, canal: feed.canal, status: 'skipped_rate_limit' });
        continue;
      }
    }

    const nowISO = new Date().toISOString();
    let imported = 0;
    let updated = 0;
    let canceled = 0;

    try {
      const safeUrl = validateSafeUrl(feed.ical_url);
      const res = await fetch(safeUrl.toString(), {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; RentaRentCalendar/1.1)',
          Accept: 'text/calendar, text/plain, */*',
          'Cache-Control': 'no-cache'
        },
        signal: AbortSignal.timeout(12000)
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status} al descargar calendario`);
      }

      const icsText = await res.text();
      if (icsText.length > 2_000_000) {
        throw new Error('El archivo .ics supera el tamaño máximo permitido (2 MB)');
      }
      if (!icsText.includes('BEGIN:VCALENDAR')) {
        throw new Error('La respuesta no contiene un formato iCalendar (.ics) válido');
      }

      const events = parseIcsEvents(icsText);

      // Load existing bookings for this property
      const { data: propBookings, error: bkErr } = await supabaseAdmin
        .from('bookings')
        .select('*')
        .eq('user_id', feed.user_id)
        .eq('property_id', feed.property_id);

      if (bkErr) throw new Error(bkErr.message);

      const byFeedUid = new Map<string, any>();
      const activeRanges: Array<{ fecha_entrada: string; fecha_salida: string }> = [];
      for (const b of propBookings || []) {
        if (b.feed_id === feed.id && b.external_uid) {
          byFeedUid.set(b.external_uid, b);
        }
        if (b.estado !== 'cancelado') {
          activeRanges.push({ fecha_entrada: b.fecha_entrada, fecha_salida: b.fecha_salida });
        }
      }
      // Re-claim orphaned iCal bookings on the same property & channel (e.g. feed_id became NULL after feed re-link)
      for (const b of propBookings || []) {
        if (
          b.feed_id === null &&
          b.origen === 'ical' &&
          b.canal === feed.canal &&
          b.external_uid &&
          !byFeedUid.has(b.external_uid)
        ) {
          byFeedUid.set(b.external_uid, b);
        }
      }

      const seenUids = new Set<string>();

      const isAirbnbFeed = feed.canal === 'Airbnb' || feed.ical_url.toLowerCase().includes('airbnb.');

      for (const ev of events) {
        const isAirbnbBlock = isAirbnbFeed && ev.isGenericBlock;
        const isUnopenedHorizonBlock =
          ev.isGenericBlock &&
          (ev.start > futureCutoffISO || daysBetweenISO(ev.start, ev.end) >= 60);

        const existing = byFeedUid.get(ev.uid);

        if (existing) {
          seenUids.add(ev.uid);
          const shouldCancelGenericBlock =
            (isUnopenedHorizonBlock || isAirbnbBlock) &&
            existing.requiere_revision &&
            (existing.importe_cobrado ?? 0) === 0;
          if (ev.status === 'CANCELLED' || shouldCancelGenericBlock) {
            if (existing.estado !== 'cancelado') {
              await supabaseAdmin
                .from('bookings')
                .update({ estado: 'cancelado', missed_sync_count: 0, updated_at: nowISO })
                .eq('user_id', feed.user_id)
                .eq('id', existing.id);
              canceled++;
            }
          } else if (
            existing.fecha_entrada !== ev.start ||
            existing.fecha_salida !== ev.end ||
            existing.estado !== 'confirmada' ||
            existing.external_summary !== ev.summary ||
            existing.feed_id !== feed.id
          ) {
            await supabaseAdmin
              .from('bookings')
              .update({
                fecha_entrada: ev.start,
                fecha_salida: ev.end,
                estado: 'confirmada',
                external_summary: ev.summary,
                feed_id: feed.id,
                missed_sync_count: 0,
                updated_at: nowISO
              })
              .eq('user_id', feed.user_id)
              .eq('id', existing.id);
            updated++;
          } else if ((existing.missed_sync_count ?? 0) > 0) {
            await supabaseAdmin
              .from('bookings')
              .update({ missed_sync_count: 0 })
              .eq('user_id', feed.user_id)
              .eq('id', existing.id);
          }
          continue;
        }

        if (ev.status === 'CANCELLED' || ev.end < pastCutoffISO || isUnopenedHorizonBlock || isAirbnbBlock) {
          continue;
        }
        seenUids.add(ev.uid);

        // Prevent echo bounce / duplicate generic blocks already covered by any active booking in RentaRent
        const coveredByActive = activeRanges.some(
          b => b.fecha_entrada <= ev.start && b.fecha_salida >= ev.end
        );
        if (coveredByActive && ev.isGenericBlock) {
          continue;
        }

        const hash = await shortHash(`${feed.id}:${ev.uid}`);
        const newId = `ical_${hash}`;
        const guestLabel = buildGuestLabel(ev, feed.canal);

        const { error: insErr } = await supabaseAdmin.from('bookings').upsert({
          user_id: feed.user_id,
          id: newId,
          property_id: feed.property_id,
          huesped: guestLabel,
          cant_huespedes: 1,
          fecha_entrada: ev.start,
          fecha_salida: ev.end,
          canal: feed.canal,
          costo_total: 0,
          importe_cobrado: 0,
          estado: 'confirmada',
          origen: 'ical',
          feed_id: feed.id,
          external_uid: ev.uid,
          external_summary: ev.summary,
          requiere_revision: true,
          created_at: nowISO,
          updated_at: nowISO
        }, { onConflict: 'user_id,id' });

        if (insErr) throw new Error(insErr.message);
        imported++;
      }

      // Guard against ongoing stays (OTAs omit events whose DTSTART already started)
      // and transient empty VCALENDAR responses (especially from Booking.com rate-limits)
      const cancelCutoffISO = todayISO;
      const futureActiveInFeed = Array.from(byFeedUid.values()).filter(
        b => b.estado === 'confirmada' && b.fecha_entrada > cancelCutoffISO
      );

      const isBookingFeed = feed.ical_url.toLowerCase().includes('booking.com');
      let skipCancellationGuard = false;
      let emptyGuardReason: string | null = null;
      if (events.length === 0 && futureActiveInFeed.length > 0) {
        const { data: recentLogs } = await supabaseAdmin
          .from('ical_sync_logs')
          .select('status, message')
          .eq('feed_id', feed.id)
          .eq('status', 'ok')
          .order('created_at', { ascending: false })
          .limit(2);
        const isEmptyLogMsg = (m: unknown) =>
          m === 'Eventos procesados: 0' ||
          (typeof m === 'string' && m.startsWith('Respuesta vacía puntual ignorada'));
        const bothPrevEmpty = Array.isArray(recentLogs) && recentLogs.length >= 2 && recentLogs.every(l => isEmptyLogMsg(l.message));
        if (!bothPrevEmpty) {
          skipCancellationGuard = true;
          emptyGuardReason = 'Respuesta vacía puntual ignorada (reservas activas preservadas)';
        }
      }

      if (!skipCancellationGuard) {
        const bookingMissThreshold = isCron ? 2 : 1;
        for (const [uid, existing] of byFeedUid.entries()) {
          if (!seenUids.has(uid) && existing.estado === 'confirmada' && existing.fecha_entrada > cancelCutoffISO) {
            if (isBookingFeed) {
              const nextMisses = (existing.missed_sync_count ?? 0) + 1;
              if (nextMisses >= bookingMissThreshold) {
                await supabaseAdmin
                  .from('bookings')
                  .update({ estado: 'cancelado', missed_sync_count: nextMisses, updated_at: nowISO })
                  .eq('user_id', feed.user_id)
                  .eq('id', existing.id);
                canceled++;
              } else {
                await supabaseAdmin
                  .from('bookings')
                  .update({ missed_sync_count: nextMisses })
                  .eq('user_id', feed.user_id)
                  .eq('id', existing.id);
              }
            } else {
              await supabaseAdmin
                .from('bookings')
                .update({ estado: 'cancelado', updated_at: nowISO })
                .eq('user_id', feed.user_id)
                .eq('id', existing.id);
              canceled++;
            }
          }
        }
      }

      await supabaseAdmin
        .from('ical_feeds')
        .update({
          last_synced_at: nowISO,
          last_status: 'ok',
          last_error: null,
          events_imported_count: seenUids.size,
          updated_at: nowISO
        })
        .eq('id', feed.id);

      await supabaseAdmin.from('ical_sync_logs').insert({
        user_id: feed.user_id,
        feed_id: feed.id,
        property_id: feed.property_id,
        status: 'ok',
        imported_count: imported,
        updated_count: updated,
        canceled_count: canceled,
        message: emptyGuardReason || `Eventos procesados: ${seenUids.size}`
      });

      totalImported += imported;
      totalUpdated += updated;
      totalCanceled += canceled;
      results.push({ feedId: feed.id, propertyId: feed.property_id, canal: feed.canal, status: 'ok', imported, updated, canceled });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await supabaseAdmin
        .from('ical_feeds')
        .update({
          last_synced_at: nowISO,
          last_status: 'error',
          last_error: msg,
          updated_at: nowISO
        })
        .eq('id', feed.id);

      await supabaseAdmin.from('ical_sync_logs').insert({
        user_id: feed.user_id,
        feed_id: feed.id,
        property_id: feed.property_id,
        status: 'error',
        imported_count: 0,
        updated_count: 0,
        canceled_count: 0,
        message: msg
      });

      results.push({ feedId: feed.id, propertyId: feed.property_id, canal: feed.canal, status: 'error', error: msg });
    }
  }

  return jsonResponse({
    ok: true,
    syncedFeeds: (feeds || []).length,
    imported: totalImported,
    updated: totalUpdated,
    canceled: totalCanceled,
    results
  });
});
