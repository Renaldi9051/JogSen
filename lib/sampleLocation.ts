// Dipakai di client component (tombol absen). Mengambil sampel GPS selama
// ±6 detik lalu semuanya dikirim ke server action untuk divalidasi.
import type { Sample } from "@/lib/geo";

export function sampleLocation(durationMs = 6000): Promise<Sample[]> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) return reject(new Error("Browser tidak mendukung lokasi"));
    const samples: Sample[] = [];
    const id = navigator.geolocation.watchPosition(
      (p) => samples.push({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      (err) => {
        navigator.geolocation.clearWatch(id);
        reject(err);
      },
      { enableHighAccuracy: true, maximumAge: 0 },
    );
    setTimeout(() => {
      navigator.geolocation.clearWatch(id);
      if (samples.length) resolve(samples);
      else reject(new Error("Lokasi tidak didapat"));
    }, durationMs);
  });
}
