export type Sample = { lat: number; lng: number; accuracy: number };

/** Absen ditolak kalau akurasi sampel terbaik lebih buruk dari ini (ACUAN bagian 4). */
export const MAX_ACCURACY_M = 200;

/** Jarak dua titik dalam meter (haversine). */
export function distanceM(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371000,
    rad = (d: number) => (d * Math.PI) / 180;
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** Pola fake GPS. Tidak menolak absen, hanya mengisi `flags` untuk dicek boss. */
export function suspiciousReasons(samples: Sample[], last?: { lat: number; lng: number }) {
  const r: string[] = [];
  const first = samples[0];
  if (samples.length >= 3 && samples.every((s) => s.lat === first.lat && s.lng === first.lng))
    r.push("Koordinat tidak bergerak sama sekali");
  if (samples.every((s) => Number.isInteger(s.accuracy) && s.accuracy <= 5))
    r.push("Akurasi terlalu sempurna");
  if (last && last.lat === first.lat && last.lng === first.lng)
    r.push("Koordinat sama persis dengan absen sebelumnya");
  return r;
}

/** Validasi bentuk data sampel dari client (jangan percaya input). */
export function isValidSamples(v: unknown): v is Sample[] {
  return (
    Array.isArray(v) &&
    v.length > 0 &&
    v.length <= 100 &&
    v.every(
      (s) =>
        s !== null &&
        typeof s === "object" &&
        Number.isFinite(s.lat) &&
        Number.isFinite(s.lng) &&
        Number.isFinite(s.accuracy) &&
        Math.abs(s.lat) <= 90 &&
        Math.abs(s.lng) <= 180 &&
        s.accuracy >= 0,
    )
  );
}
