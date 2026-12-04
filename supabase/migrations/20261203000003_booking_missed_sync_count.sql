-- Track consecutive missed syncs before auto-canceling Booking.com iCal events (prevents CDN cache flapping)
alter table public.bookings
  add column if not exists missed_sync_count integer not null default 0;
