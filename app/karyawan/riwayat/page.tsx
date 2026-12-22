import { requirePage } from "@/lib/auth";
import { getSetting } from "@/lib/setting";
import { isValidMonth, monthsBetween, todayWIB } from "@/lib/time";
import { ringkasanBulanKaryawan } from "@/lib/karyawan";
import {
  fmtBulan,
  fmtHariPendek,
  fmtHariTanggal,
  fmtJam,
  fmtJarak,
} from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Table } from "@/components/ui/Table";
import { DayChip, IzinNote } from "@/components/DayChip";
import { MonthSelect } from "@/components/MonthSelect";

// Desain: Ui/KARYAWAN "Riwayat absen" (PC) dan "Riwayat absen (HP)".
// Karyawan tidak melihat flags/reviewStatus: status hanya Tepat waktu / Telat / Tidak hadir
// (+ Sakit / Izin yang diajukan sendiri, ACUAN bagian 15).
export default async function RiwayatPage({
  searchParams,
}: PageProps<"/karyawan/riwayat">) {
  const me = await requirePage("KARYAWAN");
  const setting = await getSetting();
  const today = todayWIB();
  const thisMonth = today.slice(0, 7);
  const firstMonth = todayWIB(me.createdAt).slice(0, 7);

  const q = (await searchParams).bulan;
  const req = typeof q === "string" && isValidMonth(q) ? q : thisMonth;
  const month =
    req > thisMonth ? thisMonth : req < firstMonth ? firstMonth : req;

  const s = await ringkasanBulanKaryawan(me, month, setting.hariKerja, today);
  const options = monthsBetween(firstMonth, thisMonth).map((m) => {
    const label = fmtBulan(m);
    return { value: m, label, short: `${label.slice(0, 3)} ${m.slice(0, 4)}` };
  });

  return (
    <>
      <PageHeader
        title="Riwayat Absen"
        subtitle={
          <span className="hidden lg:inline">
            Semua absen kamu, waktu dari server kantor
          </span>
        }
        actions={<MonthSelect value={month} options={options} />}
      />

      {/* HP: ringkasan */}
      <div className="grid grid-cols-3 gap-x-1.5 gap-y-3 rounded-card bg-primary p-4 text-center text-white lg:hidden">
        {[
          { n: s.tepat, label: "Tepat waktu" },
          { n: s.telat, label: "Telat" },
          { n: s.izinTelat, label: "Izin telat" },
          { n: s.tidakHadir, label: "Tidak hadir" },
          { n: s.sakit + s.izin, label: "Sakit / izin" },
          { n: s.cuti, label: "Cuti" },
        ].map((t) => (
          <div key={t.label}>
            <div className="text-[22px] font-bold">{t.n}</div>
            <div className="text-[11px] opacity-90">{t.label}</div>
          </div>
        ))}
      </div>

      {/* PC: ringkasan */}
      <div className="hidden grid-cols-7 gap-3 lg:grid">
        {[
          {
            label: "Kehadiran",
            value: s.persen === null ? "-" : `${s.persen}%`,
            color: "",
          },
          { label: "Tepat waktu", value: s.tepat, color: "" },
          { label: "Telat", value: s.telat, color: "text-late-fg" },
          { label: "Izin telat", value: s.izinTelat, color: "text-izintelat-fg" },
          {
            label: "Tidak hadir",
            value: s.tidakHadir,
            color: "text-absent-fg",
          },
          { label: "Sakit / izin", value: s.sakit + s.izin, color: "text-izin-fg" },
          { label: "Cuti", value: s.cuti, color: "text-cuti-fg" },
        ].map((t) => (
          <div key={t.label} className="rounded-card bg-card p-[18px]">
            <div className="text-[13px] text-muted">{t.label}</div>
            <div className={`mt-1 text-[28px] font-bold ${t.color}`}>
              {t.value}
            </div>
          </div>
        ))}
      </div>

      {s.rows.length === 0 ? (
        <Card>
          <p className="text-sm text-muted">
            Belum ada data absen di {fmtBulan(month)}.
          </p>
        </Card>
      ) : (
        <>
          {/* HP: daftar */}
          <div className="flex flex-col rounded-2xl bg-card px-4 py-1 lg:hidden">
            {s.rows.map((r) => (
              <div
                key={r.date}
                className="flex items-center gap-3 border-b border-divider py-3 last:border-b-0"
              >
                <div className="w-11 text-center">
                  <div className="text-lg font-bold">
                    {Number(r.date.slice(8))}
                  </div>
                  <div className="text-[11px] text-muted">
                    {fmtHariPendek(r.date)}
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold tabular-nums">
                    {r.att ? fmtJam(r.att.checkInAt) : "-"}
                  </div>
                  <div className="line-clamp-2 text-xs break-words text-muted">
                    {r.att
                      ? `${fmtJarak(r.att.checkInDistanceM)} dari kantor${r.izin ? ` · ${r.izin.alasan}` : ""}`
                      : r.izin
                        ? r.izin.alasan
                        : r.kind === "belumAbsen"
                        ? "Belum absen hari ini"
                        : "Tidak ada data absen"}
                  </div>
                </div>
                <DayChip row={r} setting={setting} short />
              </div>
            ))}
          </div>

          {/* PC: tabel */}
          <div className="hidden lg:block">
            <Card>
              <Table minWidth={560}>
                <thead>
                  <tr>
                    <th className="w-[34%]">Tanggal</th>
                    <th className="w-[20%]">Jam masuk</th>
                    <th className="w-[18%]">Jarak</th>
                    <th className="w-[28%]">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {s.rows.map((r) => (
                    <tr key={r.date}>
                      <td className="font-medium">{fmtHariTanggal(r.date)}</td>
                      <td className="tabular-nums">
                        {r.att ? fmtJam(r.att.checkInAt) : "-"}
                      </td>
                      <td>{r.att ? fmtJarak(r.att.checkInDistanceM) : "-"}</td>
                      <td>
                        <div className="flex flex-col items-start gap-1.5">
                          <DayChip row={r} setting={setting} />
                          {r.izin && <IzinNote alasan={r.izin.alasan} />}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          </div>
        </>
      )}
    </>
  );
}
