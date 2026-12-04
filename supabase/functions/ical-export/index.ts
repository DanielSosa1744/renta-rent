import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS'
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

function escapeIcalText(str: string): string {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function toIcalDate(isoDate: string): string {
  return String(isoDate || '').replace(/-/g, '').slice(0, 8);
}

function addDaysISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function extractToken(reqUrl: string): string {
  const url = new URL(reqUrl);
  const queryToken = (url.searchParams.get('token') || '').trim();
  if (queryToken) return queryToken.replace(/\.ics$/i, '');

  const parts = url.pathname.split('/').filter(Boolean);
  const last = parts[parts.length - 1] || '';
  if (last && last !== 'ical-export') {
    return last.replace(/\.ics$/i, '');
  }
  return '';
}

function isGenericIcalBlock(b: { origen?: string | null; external_summary?: string | null; huesped?: string | null }): boolean {
  if (b.origen !== 'ical') return false;
  const sum = String(b.external_summary || '').toLowerCase();
  const guest = String(b.huesped || '').toLowerCase();
  if ((guest.startsWith('bloqueo ') && guest.includes('(ical)')) || guest.startsWith('reservado por ')) return true;
  return (
    !sum ||
    sum.includes('not available') ||
    sum.includes('no disponible') ||
    sum.includes('closed') ||
    sum.includes('blocked') ||
    sum.includes('unavailable')
  );
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405, headers: CORS_HEADERS });
  }

  const token = extractToken(req.url);
  if (!/^[a-f0-9]{16,128}$/i.test(token)) {
    return new Response('Invalid or missing calendar token', { status: 404, headers: CORS_HEADERS });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const secretKey = getSecretKey();
  if (!supabaseUrl || !secretKey) {
    return new Response('Server misconfigured', { status: 500, headers: CORS_HEADERS });
  }

  const supabaseAdmin = createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  const { data: prop, error: propErr } = await supabaseAdmin
    .from('properties')
    .select('user_id, id, nombre, estado_operativo, modalidad, contract_data, ical_export_enabled')
    .eq('ical_export_token', token)
    .maybeSingle();

  if (propErr || !prop || !prop.ical_export_enabled || prop.estado_operativo === 'archivado') {
    return new Response('Calendar not found', { status: 404, headers: CORS_HEADERS });
  }

  const now = new Date();
  const todayISO = now.toISOString().slice(0, 10);
  const cutoffISO = addDaysISO(todayISO, -30);
  const dtStamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'PRODID:-//RentaRent//Calendar Sync 1.0//ES',
    'VERSION:2.0',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcalText(`RentaRent - ${prop.nombre}`)}`
  ];

  if (prop.estado_operativo === 'mantenimiento') {
    const endISO = addDaysISO(todayISO, 365);
    lines.push(
      'BEGIN:VEVENT',
      `UID:rentarent-maint-${prop.id}@rentarent.app`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;VALUE=DATE:${toIcalDate(todayISO)}`,
      `DTEND;VALUE=DATE:${toIcalDate(endISO)}`,
      `SUMMARY:${escapeIcalText('[RentaRent] Bloqueado por Mantenimiento')}`,
      'STATUS:CONFIRMED',
      'TRANSP:OPAQUE',
      'END:VEVENT'
    );
  } else if (prop.modalidad === 'largo_plazo') {
    const cd = (prop.contract_data || {}) as Record<string, unknown>;
    const startISO = typeof cd.fechaInicioContrato === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(cd.fechaInicioContrato)
      ? cd.fechaInicioContrato
      : todayISO;
    const rawEnd = typeof cd.fechaFinContrato === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(cd.fechaFinContrato)
      ? cd.fechaFinContrato
      : addDaysISO(todayISO, 365);
    const endISO = rawEnd > startISO ? rawEnd : addDaysISO(startISO, 365);

    lines.push(
      'BEGIN:VEVENT',
      `UID:rentarent-lp-${prop.id}@rentarent.app`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;VALUE=DATE:${toIcalDate(startISO)}`,
      `DTEND;VALUE=DATE:${toIcalDate(endISO)}`,
      `SUMMARY:${escapeIcalText('[RentaRent] Ocupado por Contrato Vigente')}`,
      'STATUS:CONFIRMED',
      'TRANSP:OPAQUE',
      'END:VEVENT'
    );
  } else {
    const { data: bookings } = await supabaseAdmin
      .from('bookings')
      .select('id, fecha_entrada, fecha_salida, canal, huesped, estado, origen, external_summary')
      .eq('user_id', prop.user_id)
      .eq('property_id', prop.id)
      .neq('estado', 'cancelado')
      .gte('fecha_salida', cutoffISO)
      .order('fecha_entrada', { ascending: true });

    for (const b of bookings || []) {
      if (!b.fecha_entrada || !b.fecha_salida || b.fecha_salida <= b.fecha_entrada) continue;
      if (isGenericIcalBlock(b)) continue;
      const summary = `[RentaRent] Reservado (${b.canal || 'Directo'})`;
      lines.push(
        'BEGIN:VEVENT',
        `UID:rentarent-${b.id}@rentarent.app`,
        `DTSTAMP:${dtStamp}`,
        `DTSTART;VALUE=DATE:${toIcalDate(b.fecha_entrada)}`,
        `DTEND;VALUE=DATE:${toIcalDate(b.fecha_salida)}`,
        `SUMMARY:${escapeIcalText(summary)}`,
        'STATUS:CONFIRMED',
        'TRANSP:OPAQUE',
        'END:VEVENT'
      );
    }
  }

  lines.push('END:VCALENDAR');
  const body = lines.join('\r\n') + '\r\n';

  return new Response(req.method === 'HEAD' ? null : body, {
    status: 200,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `inline; filename="rentarent-${prop.id}.ics"`,
      'Cache-Control': 'no-store, max-age=0'
    }
  });
});
