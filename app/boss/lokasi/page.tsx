import { requirePage } from "@/lib/auth";
import { getSetting } from "@/lib/setting";
import { OFFICE_LOCATION } from "@/lib/office";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardHeader } from "@/components/ui/Card";
import { LokasiForm } from "@/components/boss/LokasiForm";

// Desain: Ui/BOSS "Jaringan dan lokasi kantor", tanpa bagian IP kantor
// (cek IP/WiFi dihapus 16 Des 2026, ACUAN bagian 15). Absen hanya berdasarkan lokasi.
export default async function LokasiPage() {
  await requirePage("BOSS");
  const setting = await getSetting();
  const mapsUrl = `https://www.google.com/maps?q=${OFFICE_LOCATION.lat},${OFFICE_LOCATION.lng}`;

  return (
    <>
      <PageHeader title="Lokasi Kantor" subtitle="Absen hanya diterima di dalam radius dari titik kantor" />

      <Card>
        <CardHeader title="Titik & Radius">
          <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="text-[13px] font-semibold text-primary-text hover:text-primary-text-hover">
            Buka di Google Maps
          </a>
        </CardHeader>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-6">
          <div className="min-w-0 lg:flex-[3_1_0]">
            <MapIllustration radius={setting.officeRadiusM} />
          </div>
          <div className="min-w-0 lg:flex-[2_1_0]">
            <LokasiForm lat={OFFICE_LOCATION.lat} lng={OFFICE_LOCATION.lng} radius={setting.officeRadiusM} />
          </div>
        </div>
      </Card>
    </>
  );
}

/** Gambar statis lokasi + radius (ACUAN bagian 15: tanpa peta interaktif). */
function MapIllustration({ radius }: { radius: number }) {
  return (
    <div
      aria-hidden="true"
      className="relative h-60 overflow-hidden rounded-[14px] bg-map-bg lg:h-72"
      style={{
        backgroundImage:
          "linear-gradient(var(--color-map-grid) 1px, transparent 1px), linear-gradient(90deg, var(--color-map-grid) 1px, transparent 1px), linear-gradient(transparent 44%, var(--color-map-road) 44%, var(--color-map-road) 49%, transparent 49%), linear-gradient(90deg, transparent 29%, var(--color-map-road) 29%, var(--color-map-road) 31%, transparent 31%)",
        backgroundSize: "28px 28px, 28px 28px, 100% 100%, 100% 100%",
      }}
    >
      <div className="absolute top-1/2 left-1/2 h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary bg-primary/15" />
      <div className="absolute top-1/2 left-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-primary" />
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-card px-2.5 py-1 text-[11px] font-semibold text-ink">Radius {radius} m</div>
    </div>
  );
}
