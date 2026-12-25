import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
};

const ALLOWED_PROOF_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf'
]);

const TOKEN_RE = /^[a-f0-9]{32,128}$/i;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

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

function sanitizeFilename(name: string): string {
  const base = String(name || 'comprobante')
    .replace(/[/\\]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 80);
  return base || 'comprobante';
}

function addDaysISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

interface SpaceEvent {
  at: string;
  actor: 'owner' | 'guest' | 'system';
  action: string;
  label: string;
}

async function loadSpaceBundle(supabaseAdmin: SupabaseClient, token: string) {
  const { data: space, error: spaceErr } = await supabaseAdmin
    .from('booking_shared_spaces')
    .select('*')
    .eq('share_token', token)
    .maybeSingle();

  if (spaceErr || !space) return null;

  const [{ data: booking }, { data: prop }, { data: verif }] = await Promise.all([
    supabaseAdmin
      .from('bookings')
      .select('id, fecha_entrada, fecha_salida, estado, cant_huespedes')
      .eq('user_id', space.user_id)
      .eq('id', space.booking_id)
      .maybeSingle(),
    supabaseAdmin
      .from('properties')
      .select('id, nombre, direccion, unidad, tipo, estado_operativo')
      .eq('user_id', space.user_id)
      .eq('id', space.property_id)
      .maybeSingle(),
    supabaseAdmin
      .from('property_verifications')
      .select(
        'status, owner_full_name, owner_cuit, owner_whatsapp, bank_name, bank_alias_or_cbu, public_location_label, show_exact_address_after_confirm, google_maps_url, social_handle, verified_at'
      )
      .eq('user_id', space.user_id)
      .eq('property_id', space.property_id)
      .maybeSingle()
  ]);

  if (!booking || !prop || !verif) return null;

  // Count confirmed historical bookings for transparency signal (count only, no PII)
  const { count: confirmedBookingsCount } = await supabaseAdmin
    .from('bookings')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', space.user_id)
    .eq('property_id', space.property_id)
    .neq('estado', 'cancelado');

  // Anonymized occupied ranges covering the full calendar month(s) of this stay
  const [y1, m1] = booking.fecha_entrada.split('-').map(Number);
  const [y2, m2] = booking.fecha_salida.split('-').map(Number);
  const windowStart = `${y1}-${String(m1).padStart(2, '0')}-01`;
  const lastDayOut = new Date(Date.UTC(y2, m2, 0)).getUTCDate();
  const windowEnd = addDaysISO(`${y2}-${String(m2).padStart(2, '0')}-${String(lastDayOut).padStart(2, '0')}`, 1);
  const { data: nearbyBookings } = await supabaseAdmin
    .from('bookings')
    .select('id, fecha_entrada, fecha_salida')
    .eq('user_id', space.user_id)
    .eq('property_id', space.property_id)
    .neq('estado', 'cancelado')
    .lt('fecha_entrada', windowEnd)
    .gt('fecha_salida', windowStart);

  const calendarBlocks = (nearbyBookings || []).map((b) => ({
    from: b.fecha_entrada,
    to: b.fecha_salida,
    isCurrent: b.id === booking.id
  }));

  return {
    space,
    booking,
    prop,
    verif,
    confirmedBookingsCount: confirmedBookingsCount || 0,
    calendarBlocks
  };
}

async function buildPublicPayload(
  supabaseAdmin: SupabaseClient,
  bundle: NonNullable<Awaited<ReturnType<typeof loadSpaceBundle>>>
) {
  const { space, booking, prop, verif, confirmedBookingsCount, calendarBlocks } = bundle;

  const isSuspended =
    Boolean(space.revoked_at) ||
    space.status === 'suspendida' ||
    verif.status === 'suspended' ||
    prop.estado_operativo === 'archivado';

  if (isSuspended) {
    return {
      suspended: true,
      code: space.code,
      message: 'Este Espacio Compartido no se encuentra disponible actualmente.'
    };
  }

  const now = Date.now();
  const isExpired =
    Boolean(space.expires_at) &&
    new Date(space.expires_at).getTime() < now &&
    (space.status === 'propuesta' || space.status === 'acordado');

  const effectiveStatus =
    booking.estado === 'cancelado'
      ? 'cancelada'
      : isExpired
        ? 'expirada'
        : space.status;

  const isAgreed = Boolean(space.guest_agreed_at);
  const isConfirmed = effectiveStatus === 'confirmada';

  let proofSignedUrl: string | null = null;
  if (space.proof_storage_path) {
    const { data: signed } = await supabaseAdmin.storage
      .from('deposit-proofs')
      .createSignedUrl(space.proof_storage_path, 300);
    proofSignedUrl = signed?.signedUrl ?? null;
  }

  const exactAddress = prop.unidad ? `${prop.direccion}, ${prop.unidad}` : prop.direccion;
  const visibleAddress =
    isConfirmed || !verif.show_exact_address_after_confirm
      ? exactAddress || verif.public_location_label
      : verif.public_location_label || 'Ubicación exacta disponible al confirmar la reserva';

  return {
    suspended: false,
    code: space.code,
    status: effectiveStatus,
    expiresAt: space.expires_at,
    property: {
      name: prop.nombre,
      type: prop.tipo,
      locationLabel: verif.public_location_label || prop.direccion,
      visibleAddress
    },
    stay: {
      guestName: space.guest_name,
      guestCount: space.guest_count || booking.cant_huespedes || 1,
      checkIn: booking.fecha_entrada,
      checkOut: booking.fecha_salida,
      checkInTime: space.checkin_time,
      checkOutTime: space.checkout_time
    },
    financial: {
      currency: space.currency,
      totalAmount: Number(space.total_amount || 0),
      depositAmount: Number(space.deposit_amount || 0),
      balanceAmount: Number(space.balance_amount || 0)
    },
    rules: {
      cancellationPolicy: space.cancellation_policy,
      hostCommitment: space.host_commitment,
      includedItems: Array.isArray(space.included_items) ? space.included_items : [],
      excludedItems: Array.isArray(space.excluded_items) ? space.excluded_items : []
    },
    transparency: {
      verified: verif.status === 'approved',
      verifiedAt: verif.verified_at,
      ownerFullName: verif.owner_full_name,
      ownerCuit: verif.owner_cuit,
      ownerWhatsapp: verif.owner_whatsapp,
      googleMapsUrl: verif.google_maps_url,
      socialHandle: verif.social_handle,
      confirmedBookingsCount
    },
    // Bank details are unlocked only after the guest explicitly accepts the terms
    paymentDetails: isAgreed
      ? {
          holderName: verif.owner_full_name,
          holderCuit: verif.owner_cuit,
          bankName: verif.bank_name,
          aliasOrCbu: verif.bank_alias_or_cbu
        }
      : null,
    agreement: {
      guestAgreedAt: space.guest_agreed_at,
      proofFilename: space.proof_filename || null,
      proofUploadedAt: space.proof_uploaded_at,
      proofSignedUrl,
      depositConfirmedAt: space.deposit_confirmed_at
    },
    calendarBlocks,
    events: Array.isArray(space.events) ? space.events : []
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const secretKey = getSecretKey();
  if (!supabaseUrl || !secretKey) {
    return jsonResponse({ error: 'Servidor no configurado correctamente.' }, 500);
  }

  const supabaseAdmin = createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  // GET: Read public shared space by token
  if (req.method === 'GET') {
    const url = new URL(req.url);
    const token = (url.searchParams.get('token') || '').trim();
    if (!TOKEN_RE.test(token)) {
      return jsonResponse({ error: 'Enlace inválido o incompleto.' }, 404);
    }

    const bundle = await loadSpaceBundle(supabaseAdmin, token);
    if (!bundle) {
      return jsonResponse({ error: 'Espacio Compartido no encontrado.' }, 404);
    }

    const payload = await buildPublicPayload(supabaseAdmin, bundle);
    return jsonResponse(payload, 200);
  }

  // POST: Guest actions (agree, request_proof_upload, confirm_proof_uploaded, report)
  if (req.method === 'POST') {
    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch (_) {
      return jsonResponse({ error: 'Cuerpo JSON inválido.' }, 400);
    }

    const token = String(body?.token || '').trim();
    const action = String(body?.action || '').trim();

    if (!TOKEN_RE.test(token)) {
      return jsonResponse({ error: 'Enlace inválido.' }, 404);
    }

    const bundle = await loadSpaceBundle(supabaseAdmin, token);
    if (!bundle) {
      return jsonResponse({ error: 'Espacio Compartido no encontrado.' }, 404);
    }

    const { space, booking, verif } = bundle;
    if (space.revoked_at || space.status === 'suspendida' || verif.status === 'suspended') {
      return jsonResponse({ error: 'Este Espacio Compartido está suspendido.' }, 403);
    }
    if (booking.estado === 'cancelado' || space.status === 'cancelada') {
      return jsonResponse({ error: 'Esta reserva fue cancelada.' }, 409);
    }

    const nowISO = new Date().toISOString();
    const currentEvents: SpaceEvent[] = Array.isArray(space.events) ? [...space.events] : [];

    // 1. Guest accepts rules & unlocks bank details
    if (action === 'agree') {
      if (space.status === 'confirmada') {
        const payload = await buildPublicPayload(supabaseAdmin, bundle);
        return jsonResponse(payload, 200);
      }

      if (!space.guest_agreed_at) {
        currentEvents.push({
          at: nowISO,
          actor: 'guest',
          action: 'agreed',
          label: `${space.guest_name || 'El huésped'} revisó y aceptó las condiciones de la reserva.`
        });

        const nextStatus = space.status === 'propuesta' ? 'acordado' : space.status;
        const { error: updErr } = await supabaseAdmin
          .from('booking_shared_spaces')
          .update({
            guest_agreed_at: nowISO,
            status: nextStatus,
            events: currentEvents
          })
          .eq('id', space.id);

        if (updErr) {
          return jsonResponse({ error: 'No se pudo registrar la aceptación.' }, 500);
        }
      }

      const refreshed = await loadSpaceBundle(supabaseAdmin, token);
      return jsonResponse(await buildPublicPayload(supabaseAdmin, refreshed!), 200);
    }

    // 1b. Guest notifies transfer without uploading an attachment (optional proof)
    if (action === 'notify_transfer') {
      if (!space.guest_agreed_at) {
        return jsonResponse({ error: 'Primero debés aceptar las condiciones de la reserva.' }, 400);
      }
      if (space.status === 'confirmada') {
        const payload = await buildPublicPayload(supabaseAdmin, bundle);
        return jsonResponse(payload, 200);
      }

      currentEvents.push({
        at: nowISO,
        actor: 'guest',
        action: 'transfer_notified',
        label: `${space.guest_name || 'El huésped'} informó que realizó la transferencia (pendiente de verificación bancaria del anfitrión).`
      });

      const { error: updErr } = await supabaseAdmin
        .from('booking_shared_spaces')
        .update({
          status: 'comprobante_enviado',
          events: currentEvents
        })
        .eq('id', space.id);

      if (updErr) {
        return jsonResponse({ error: 'No se pudo registrar el aviso de transferencia.' }, 500);
      }

      const refreshed = await loadSpaceBundle(supabaseAdmin, token);
      return jsonResponse(await buildPublicPayload(supabaseAdmin, refreshed!), 200);
    }

    // 2. Request signed upload URL for deposit proof
    if (action === 'request_proof_upload') {
      if (!space.guest_agreed_at) {
        return jsonResponse({ error: 'Primero debés aceptar las condiciones de la reserva.' }, 400);
      }
      if (space.status === 'confirmada') {
        return jsonResponse({ error: 'La reserva ya está confirmada.' }, 409);
      }

      const contentType = String(body?.contentType || '').toLowerCase().trim();
      if (!ALLOWED_PROOF_MIMES.has(contentType)) {
        return jsonResponse({ error: 'Formato no permitido. Subí JPG, PNG, WEBP o PDF.' }, 400);
      }

      const safeName = sanitizeFilename(String(body?.filename || 'comprobante'));
      const objectPath = `${space.user_id}/${space.id}/${Date.now()}_${safeName}`;

      const { data: signed, error: signErr } = await supabaseAdmin.storage
        .from('deposit-proofs')
        .createSignedUploadUrl(objectPath);

      if (signErr || !signed) {
        return jsonResponse({ error: 'No se pudo preparar la carga del comprobante.' }, 500);
      }

      return jsonResponse({
        path: objectPath,
        signedUrl: signed.signedUrl,
        token: signed.token
      }, 200);
    }

    // 3. Confirm proof uploaded into expected path
    if (action === 'confirm_proof_uploaded') {
      if (!space.guest_agreed_at) {
        return jsonResponse({ error: 'Primero debés aceptar las condiciones de la reserva.' }, 400);
      }

      const path = String(body?.path || '').trim();
      const expectedPrefix = `${space.user_id}/${space.id}/`;
      if (!path.startsWith(expectedPrefix) || path.includes('..')) {
        return jsonResponse({ error: 'Ruta de comprobante inválida.' }, 400);
      }

      const filename = sanitizeFilename(String(body?.filename || path.split('/').pop() || 'comprobante'));

      currentEvents.push({
        at: nowISO,
        actor: 'guest',
        action: 'proof_uploaded',
        label: `${space.guest_name || 'El huésped'} cargó el comprobante de seña (${filename}).`
      });

      const { error: updErr } = await supabaseAdmin
        .from('booking_shared_spaces')
        .update({
          proof_storage_path: path,
          proof_filename: filename,
          proof_uploaded_at: nowISO,
          status: 'comprobante_enviado',
          events: currentEvents
        })
        .eq('id', space.id);

      if (updErr) {
        return jsonResponse({ error: 'No se pudo registrar el comprobante.' }, 500);
      }

      const refreshed = await loadSpaceBundle(supabaseAdmin, token);
      return jsonResponse(await buildPublicPayload(supabaseAdmin, refreshed!), 200);
    }

    // 4. Report irregularity / fraud
    if (action === 'report') {
      const reason = String(body?.reason || '').trim();
      const contact = String(body?.contact || '').trim().slice(0, 160);
      if (reason.length < 5 || reason.length > 1000) {
        return jsonResponse({ error: 'Describí el motivo del reporte (entre 5 y 1000 caracteres).' }, 400);
      }

      const { error: repErr } = await supabaseAdmin
        .from('shared_space_reports')
        .insert({
          space_id: space.id,
          owner_user_id: space.user_id,
          property_id: space.property_id,
          reporter_contact: contact,
          reason
        });

      if (repErr) {
        return jsonResponse({ error: 'No se pudo enviar el reporte.' }, 500);
      }

      return jsonResponse({ ok: true, message: 'Reporte enviado al equipo de RentaRent para revisión.' }, 201);
    }

    return jsonResponse({ error: 'Acción no reconocida.' }, 400);
  }

  return jsonResponse({ error: 'Método no permitido.' }, 405);
});
