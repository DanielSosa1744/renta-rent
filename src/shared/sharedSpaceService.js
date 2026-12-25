import { SUPABASE_CONFIG } from '../config/constants.js';
import { AppState } from '../state/appState.js';
import { cloudSyncService } from '../cloud/cloudSyncService.js';
import { rentalService } from '../rentals/rentalService.js';

export const SHARED_POLICY_PRESETS = {
  flexible: {
    label: 'Flexible',
    short: 'Devolución 100% hasta 7 días antes',
    text: 'Con más de 7 días de anticipación se devuelve el 100% de la seña o se reprograma sin costo. Con menos de 7 días se puede reprogramar según disponibilidad; en caso de no presentado no corresponde devolución.'
  },
  moderada: {
    label: 'Moderada',
    short: 'Devolución 100% hasta 15 días antes',
    text: 'Con más de 15 días de anticipación se devuelve el 100% de la seña o se reprograma sin costo. Con menos de 15 días se puede ceder o reprogramar según disponibilidad; en caso de no presentado no corresponde devolución.'
  },
  estricta: {
    label: 'Solo reprogramación',
    short: 'Seña no reembolsable, reprogramable',
    text: 'La seña bloquea las fechas de forma exclusiva. Si el huésped cancela con aviso previo puede reprogramar según disponibilidad; en caso de no presentado no corresponde devolución.'
  }
};

export const DEFAULT_HOST_COMMITMENT =
  'Entregar el alojamiento en las condiciones y horarios pactados. Si ocurriera un imprevisto grave de fuerza mayor, se devuelve el 100% de la seña de inmediato y se asiste en reubicación.';

function sanitizeFileName(name) {
  return String(name || 'archivo')
    .replace(/[/\\]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 72) || 'archivo';
}

function generateDailyVerificationCode() {
  const digits = String(Math.floor(1000 + Math.random() * 9000));
  return `RENTARENT-${digits}`;
}

function generateSpaceCode() {
  const year = new Date().getFullYear();
  const num = String(Math.floor(1000 + Math.random() * 9000));
  return `RR-${year}-${num}`;
}

function getAuthenticatedContext() {
  const sb = cloudSyncService.getClient();
  const user = cloudSyncService.getUser();
  if (!sb || !user) {
    return {
      ok: false,
      message: 'Iniciá sesión en la nube para usar el Espacio Compartido.'
    };
  }
  return { ok: true, sb, user };
}

export const sharedSpaceService = {
  generateDailyVerificationCode,

  buildShareUrl(shareToken) {
    try {
      const base = new URL('espacio.html', window.location.href);
      base.searchParams.set('token', shareToken);
      return base.toString();
    } catch (_) {
      return `espacio.html?token=${encodeURIComponent(shareToken)}`;
    }
  },

  buildWhatsAppShareUrl(space, propName, guestName = '') {
    const link = this.buildShareUrl(space.share_token);
    const saludo = guestName ? `¡Hola ${guestName}!` : '¡Hola!';
    const text =
      `${saludo} Te comparto el Espacio Compartido de nuestra reserva en ${propName} (${space.code}). ` +
      `Ahí podés ver mis datos verificados, fechas bloqueadas, reglas claras y cargar tu comprobante de seña: ${link}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  },

  async checkIsAdmin() {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok) return false;
    const { data, error } = await ctx.sb
      .from('admin_users')
      .select('user_id')
      .eq('user_id', ctx.user.id)
      .maybeSingle();
    return !error && Boolean(data);
  },

  async getMyPlan() {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok) {
      return { plan: 'free', maxProperties: 1, expiresAt: null, isAdmin: false, email: '' };
    }
    const isAdmin = await this.checkIsAdmin();
    if (isAdmin) {
      return { plan: 'ilimitado', maxProperties: 999, expiresAt: null, isAdmin: true, email: ctx.user.email || '' };
    }
    const { data, error } = await ctx.sb
      .from('user_plans')
      .select('plan, max_properties, expires_at')
      .eq('user_id', ctx.user.id)
      .maybeSingle();

    if (error || !data) {
      return { plan: 'free', maxProperties: 1, expiresAt: null, isAdmin: false, email: ctx.user.email || '' };
    }
    const isExpired = Boolean(data.expires_at) && new Date(data.expires_at).getTime() < Date.now();
    if (isExpired) {
      return { plan: 'free', maxProperties: 1, expiresAt: data.expires_at, expired: true, isAdmin: false, email: ctx.user.email || '' };
    }
    return {
      plan: data.plan || 'free',
      maxProperties: Number(data.max_properties) || 1,
      expiresAt: data.expires_at || null,
      isAdmin: false,
      email: ctx.user.email || ''
    };
  },

  async getPropertyVerification(propertyId) {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok) return { ok: false, message: ctx.message };

    const { data, error } = await ctx.sb
      .from('property_verifications')
      .select('*')
      .eq('user_id', ctx.user.id)
      .eq('property_id', propertyId)
      .maybeSingle();

    if (error) return { ok: false, message: error.message };
    return { ok: true, verification: data || null };
  },

  async listPropertyVerifications() {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok) return { ok: false, message: ctx.message, items: [] };

    const { data, error } = await ctx.sb
      .from('property_verifications')
      .select('*')
      .eq('user_id', ctx.user.id);

    if (error) return { ok: false, message: error.message, items: [] };
    return { ok: true, items: data || [] };
  },

  async uploadVerificationVideo(propertyId, file) {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok) return { ok: false, message: ctx.message };
    if (!file) return { ok: false, message: 'Seleccioná o grabá un video primero.' };
    if (file.size > 50 * 1024 * 1024) {
      return { ok: false, message: 'El video supera los 50 MB. Grabá un video corto de hasta 20 segundos.' };
    }

    const path = `${ctx.user.id}/${propertyId}/${Date.now()}_${sanitizeFileName(file.name || 'verificacion.mp4')}`;
    const { error } = await ctx.sb.storage
      .from('verification-videos')
      .upload(path, file, { upsert: true, contentType: file.type || 'video/mp4' });

    if (error) return { ok: false, message: `No se pudo subir el video: ${error.message}` };
    return { ok: true, path };
  },

  async submitPropertyVerification(propertyId, payload) {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok) return { ok: false, message: ctx.message };

    // Ensure property exists in Supabase before inserting FK row
    await cloudSyncService.syncAll(null, { waitIfBusy: true });

    const nowISO = new Date().toISOString();
    const row = {
      user_id: ctx.user.id,
      property_id: propertyId,
      status: 'pending',
      owner_full_name: String(payload.ownerFullName || '').trim(),
      owner_cuit: String(payload.ownerCuit || '').trim(),
      owner_whatsapp: String(payload.ownerWhatsapp || '').trim(),
      bank_name: String(payload.bankName || '').trim(),
      bank_alias_or_cbu: String(payload.bankAliasOrCbu || '').trim(),
      public_location_label: String(payload.publicLocationLabel || '').trim(),
      show_exact_address_after_confirm: payload.showExactAddressAfterConfirm !== false,
      google_maps_url: String(payload.googleMapsUrl || '').trim(),
      social_handle: String(payload.socialHandle || '').trim(),
      default_deposit_pct: Number(payload.defaultDepositPct) || 30,
      default_policy_preset: payload.defaultPolicyPreset || 'moderada',
      default_cancellation_policy: String(payload.defaultCancellationPolicy || '').trim(),
      default_included_items: Array.isArray(payload.defaultIncludedItems) ? payload.defaultIncludedItems : [],
      default_excluded_items: Array.isArray(payload.defaultExcludedItems) ? payload.defaultExcludedItems : [],
      verification_code: String(payload.verificationCode || '').trim(),
      verification_video_path: payload.verificationVideoPath || null,
      policy_accepted_at: payload.policyAcceptedAt || nowISO,
      submitted_at: nowISO
    };

    const { data, error } = await ctx.sb
      .from('property_verifications')
      .upsert(row, { onConflict: 'user_id,property_id' })
      .select('*')
      .single();

    if (error) return { ok: false, message: error.message };
    return { ok: true, verification: data };
  },

  async getSharedSpaceByBooking(bookingId) {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok) return { ok: false, message: ctx.message };

    const { data, error } = await ctx.sb
      .from('booking_shared_spaces')
      .select('*')
      .eq('user_id', ctx.user.id)
      .eq('booking_id', bookingId)
      .maybeSingle();

    if (error) return { ok: false, message: error.message };
    return { ok: true, space: data || null };
  },

  async createSharedSpace(booking, options) {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok) return { ok: false, message: ctx.message };

    // Ensure booking is synced in Supabase before creating shared space
    await cloudSyncService.syncAll(null, { waitIfBusy: true });

    const nowISO = new Date().toISOString();
    const hoursLock = Number(options.lockHours) || 24;
    const expiresAt = new Date(Date.now() + hoursLock * 3600 * 1000).toISOString();
    const total = Number(options.totalAmount ?? booking.costoTotal ?? 0) || 0;
    const deposit = Number(options.depositAmount ?? 0) || 0;
    const balance = Math.max(0, total - deposit);

    const row = {
      user_id: ctx.user.id,
      property_id: booking.propertyId,
      booking_id: booking.id,
      code: generateSpaceCode(),
      status: 'propuesta',
      expires_at: expiresAt,
      guest_name: String(options.guestName || booking.huesped || '').trim(),
      guest_count: Number(options.guestCount || booking.cantHuespedes || 1) || 1,
      checkin_time: String(options.checkInTime || '15:00').trim(),
      checkout_time: String(options.checkOutTime || '10:00').trim(),
      currency: options.currency === 'USD' ? 'USD' : 'ARS',
      total_amount: total,
      deposit_amount: deposit,
      balance_amount: balance,
      cancellation_policy: String(options.cancellationPolicy || SHARED_POLICY_PRESETS.moderada.text).trim(),
      host_commitment: String(options.hostCommitment || DEFAULT_HOST_COMMITMENT).trim(),
      included_items: Array.isArray(options.includedItems) ? options.includedItems : [],
      excluded_items: Array.isArray(options.excludedItems) ? options.excludedItems : [],
      events: [
        {
          at: nowISO,
          actor: 'owner',
          action: 'created',
          label: `Espacio Compartido creado. Fechas bloqueadas por ${hoursLock} hs para confirmación.`
        }
      ]
    };

    const { data, error } = await ctx.sb
      .from('booking_shared_spaces')
      .insert(row)
      .select('*')
      .single();

    if (error) return { ok: false, message: error.message };
    return { ok: true, space: data };
  },

  async getProofSignedUrl(proofPath) {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok || !proofPath) return null;
    const { data } = await ctx.sb.storage
      .from('deposit-proofs')
      .createSignedUrl(proofPath, 300);
    return data?.signedUrl || null;
  },

  async confirmDepositReceived(space, booking) {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok) return { ok: false, message: ctx.message };

    const nowISO = new Date().toISOString();
    const events = Array.isArray(space.events) ? [...space.events] : [];
    events.push({
      at: nowISO,
      actor: 'owner',
      action: 'deposit_confirmed',
      label: `El anfitrión confirmó la acreditación bancaria de la seña (${space.currency} ${Number(space.deposit_amount || 0).toLocaleString('es-AR')}). Reserva confirmada.`
    });

    const { data, error } = await ctx.sb
      .from('booking_shared_spaces')
      .update({
        status: 'confirmada',
        deposit_confirmed_at: nowISO,
        events
      })
      .eq('id', space.id)
      .eq('user_id', ctx.user.id)
      .select('*')
      .single();

    if (error) return { ok: false, message: error.message };

    // Reflect accredited deposit in booking accounting without duplicating if already recorded
    if (booking) {
      const currentPaid = Number(booking.importeCobrado || 0);
      const depAmount = Number(space.deposit_amount || 0);
      if (depAmount > currentPaid) {
        rentalService.upsert({
          ...booking,
          importeCobrado: depAmount,
          costoTotal: Number(booking.costoTotal || space.total_amount || 0)
        });
        await cloudSyncService.syncAll(null, { waitIfBusy: true });
      }
    }

    return { ok: true, space: data };
  },

  async rejectDepositProof(space, reason = '') {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok) return { ok: false, message: ctx.message };

    const nowISO = new Date().toISOString();
    const events = Array.isArray(space.events) ? [...space.events] : [];
    const note = String(reason || '').trim();
    events.push({
      at: nowISO,
      actor: 'owner',
      action: 'deposit_not_received',
      label: note
        ? `El anfitrión indicó que la transferencia no se acreditó (${note}). Pendiente de nueva verificación.`
        : 'El anfitrión indicó que la transferencia aún no se acreditó en su banco. Pendiente de verificación.'
    });

    const { data, error } = await ctx.sb
      .from('booking_shared_spaces')
      .update({
        status: 'acordado',
        proof_storage_path: null,
        proof_filename: '',
        proof_uploaded_at: null,
        events
      })
      .eq('id', space.id)
      .eq('user_id', ctx.user.id)
      .select('*')
      .single();

    if (error) return { ok: false, message: error.message };
    return { ok: true, space: data };
  },

  async revokeSharedSpace(spaceId) {
    const ctx = getAuthenticatedContext();
    if (!ctx.ok) return { ok: false, message: ctx.message };

    const { error } = await ctx.sb
      .from('booking_shared_spaces')
      .update({
        status: 'cancelada',
        revoked_at: new Date().toISOString()
      })
      .eq('id', spaceId)
      .eq('user_id', ctx.user.id);

    if (error) return { ok: false, message: error.message };
    return { ok: true };
  },

  getEdgeFunctionBaseUrl() {
    return `${SUPABASE_CONFIG.url}/functions/v1/shared-space`;
  }
};
