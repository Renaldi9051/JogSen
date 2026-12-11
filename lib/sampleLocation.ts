// Dipakai di client component (tombol absen). Mengambil sampel GPS selama
// ±6 detik lalu semuanya dikirim ke server action untuk divalidasi.
//
// Beda dari contoh ACUAN: jendela 6 detik baru dimulai setelah lokasi PERTAMA
// didapat (maks. tunggu `firstFixTimeoutMs`). Kalau tidak, waktu karyawan membaca
// dialog izin lokasi ikut memakan jendela 6 detik dan absen gagal "timeout".
import type { Sample } from "@/lib/geo";

export type LocationErrorCode = "denied" | "unavailable" | "timeout" | "unsupported" | "insecure";

export class LocationError extends Error {
  constructor(public code: LocationErrorCode) {
    super(code);
  }
}

export function sampleLocation({ durationMs = 6000, firstFixTimeoutMs = 20000 } = {}): Promise<Sample[]> {
  return new Promise((resolve, reject) => {
    if (!window.isSecureContext) return reject(new LocationError("insecure"));
    if (!("geolocation" in navigator)) return reject(new LocationError("unsupported"));

    const samples: Sample[] = [];
    let done = false;
    let timer: ReturnType<typeof setTimeout>;

    const finish = (err?: LocationError) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      navigator.geolocation.clearWatch(id);
      if (err) reject(err);
      else if (samples.length) resolve(samples);
      else reject(new LocationError("timeout"));
    };

    // Belum ada lokasi pertama dalam batas waktu -> timeout.
    timer = setTimeout(() => finish(), firstFixTimeoutMs);

    const id = navigator.geolocation.watchPosition(
      (p) => {
        if (done) return;
        samples.push({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy });
        if (samples.length === 1) {
          // Lokasi pertama didapat: kumpulkan sampel ±6 detik lagi.
          clearTimeout(timer);
          timer = setTimeout(() => finish(), durationMs);
        }
      },
      (err) => {
        // Error di tengah sampling (setelah ada sampel) tidak menggagalkan: pakai yang ada.
        if (samples.length && err.code !== err.PERMISSION_DENIED) return finish();
        finish(
          new LocationError(
            err.code === err.PERMISSION_DENIED ? "denied" : err.code === err.TIMEOUT ? "timeout" : "unavailable",
          ),
        );
      },
      { enableHighAccuracy: true, maximumAge: 0 },
    );
  });
}
