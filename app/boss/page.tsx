import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/setting";
import { addMinutesHHMM, todayWIB } from "@/lib/time";
import { isWorkDay } from "@/lib/workday";
import { dayKind, isTidakMasuk, izinSelect, type DayRow } from "@/lib/rekap";
import { attBossSelect, kehadiranMingguIni, perubahanUsernameTerbaru, pulangCepatDashboard } from "@/lib/boss";
import { fmtHariPendek, fmtHHMM, fmtJam, fmtJarak, fmtNama, fmtTanggalPanjang } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { Logo } from "@/components/Logo";
import { Avatar, UserPill } from "@/components/ui/Avatar";
import { Card, CardHeader } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { Table } from "@/components/ui/Table";
import { cn } from "@/components/ui/cn";
import { BossDayChip, FlagNote } from "@/components/boss/parts";
import { IzinNote } from "@/components/DayChip";
import { ringkasLaporan } from "@/lib/laporan";
import { ReviewButtons } from "@/components/boss/ReviewButtons";
import { PerubahanUsernameCard } from "@/components/boss/PerubahanUsernameCard";
import { PulangCepatCard } from "@/components/boss/PulangCepatCard";
import { PulangNote } from "@/components/PulangNote";

// Desain: Ui/BOSS "Dashboard boss" (PC) dan "Beranda boss (HP)".
export default async function BossDashboard() {
  const me = await requirePage("BOSS");
  const setting = await getSetting();
  const now = new Date();
  const today = todayWIB(now);

  const [karyawan, atts, izinHariIni, libur, workday, laporan, minggu, gantiUsername, pulang] = await Promise.all([
    db.user
      .findMany({
        where: { role: "KARYAWAN", isActive: true },
        select: { id: true, name: true, jabatan: true, createdAt: true },
        orderBy: { name: "asc" },
      })
      .then((list) => list.map((u) => ({ ...u, name: fmtNama(u.name) }))),
    db.attendance.findMany({ where: { date: today }, select: attBossSelect }),
    db.izin.findMany({ where: { date: today }, select: { ...izinSelect, userId: true } }),
    db.hariLibur.findUnique({ where: { date: today } }),
    isWorkDay(today, setting.hariKerja),
    db.progressReport
      .findMany({
        where: { date: today },
        orderBy: { createdAt: "desc" },
        take: 3,
        select: { id: true, pekerjaan: true, createdAt: true, user: { select: { name: true } } },
      })
      .then((list) => list.map((l) => ({ ...l, user: { name: fmtNama(l.user.name) } }))),
    kehadiranMingguIni(setting.hariKerja, today),
    perubahanUsernameTerbaru(),
    pulangCepatDashboard(today),
  ]);
  const pulangBy = new Map(pulang.filter((p) => p.date === today).map((p) => [p.user.id, p]));

  const attBy = new Map(atts.map((a) => [a.userId, a]));
  const izinBy = new Map(izinHariIni.map((i) => [i.userId, i]));
  const rows = karyawan
    .map((u) => {
      const att = attBy.get(u.id);
      const found = izinBy.get(u.id);
      // Izin telat tetap ikut walau sudah absen (alasannya ditampilkan).
      const izin = found && (!att || found.jenis === "TELAT") ? found : undefined;
      const row: DayRow | null =
        att || isTidakMasuk(izin) || workday
          ? { date: today, att, izin, kind: workday ? dayKind(today, today, "boss", att, izin) : "libur" }
          : null;
      return { u, att, izin, row, pulang: pulangBy.get(u.id) };
    })
    // Perlu dicek di atas, lalu urut jam masuk, lalu sakit/izin, lalu izin telat yang belum tiba, lalu belum absen.
    .sort((a, b) => {
      const rank = (x: typeof a) =>
        x.row?.kind === "dicek" ? 0 : x.att ? 1 : isTidakMasuk(x.izin) ? 2 : x.izin ? 3 : 4;
      return rank(a) - rank(b) || (a.att && b.att ? a.att.checkInAt.getTime() - b.att.checkInAt.getTime() : 0);
    });

  const total = karyawan.length;
  // Hari ini dijadikan libur setelah ada yang absen: tidak dihitung (kind "libur").
  const hadir = rows.filter((r) => r.att && r.row?.kind !== "libur" && r.att.reviewStatus !== "DITOLAK").length;
  const telat = rows.filter((r) => r.row?.kind === "telat").length;
  const dicek = rows.filter((r) => r.row?.kind === "dicek").length;
  const izin = workday ? rows.filter((r) => isTidakMasuk(r.izin)).length : 0;
  const izinTelat = workday ? rows.filter((r) => r.izin?.jenis === "TELAT").length : 0;
  const belum = workday ? rows.filter((r) => !r.att && !isTidakMasuk(r.izin)).length : 0;
  const batasTelat = fmtHHMM(addMinutesHHMM(setting.jamMasuk, setting.toleransiMenit));
  const pct = total ? Math.round((hadir / total) * 100) : 0;

  return (
    <>
      <Logo className="lg:hidden" />
      <PageHeader
        title={
          <>
            <span className="lg:hidden">Halo, {me.name.split(" ")[0]}</span>
            <span className="hidden lg:inline">Dashboard</span>
          </>
        }
        subtitle={
          <>
            {fmtTanggalPanjang(now)}
            <span className="hidden lg:inline"> · Jam masuk {fmtHHMM(setting.jamMasuk)}</span>
          </>
        }
        actions={<UserPill name={me.name} tone="dark" />}
      />

      {!workday && (
        <div role="status" className="rounded-control bg-panel px-4 py-3 text-sm text-body">
          Hari ini bukan hari kerja{libur ? ` (libur: ${libur.keterangan})` : ""}. Karyawan tidak bisa absen hari ini.
        </div>
      )}

      {/* ===== HP: ringkasan ===== */}
      <div className="flex flex-col gap-3 lg:hidden">
        <div className="flex flex-col gap-3 rounded-[20px] bg-primary p-[18px] text-white">
          <div className="text-[13px] opacity-90">Hadir hari ini</div>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-bold">{hadir}</span>
            <span className="text-[15px] font-semibold opacity-90">dari {total} karyawan</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/25">
            <div className="h-full rounded-full bg-white" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {[
            { n: telat, label: "Telat", c: "text-late-fg", sub: izinTelat > 0 && `+${izinTelat} izin telat` },
            { n: dicek, label: "Perlu dicek", c: "text-check-fg" },
            { n: izin, label: "Sakit / izin", c: "text-izin-fg" },
            { n: belum, label: "Belum absen", c: "text-absent-fg" },
          ].map((t) => (
            <div key={t.label} className="rounded-2xl bg-card p-3.5">
              <div className={cn("text-[22px] font-bold", t.c)}>{t.n}</div>
              <div className="text-xs text-muted">{t.label}</div>
              {t.sub && <div className="mt-0.5 text-xs font-semibold text-izintelat-fg">{t.sub}</div>}
            </div>
          ))}
        </div>
        <PulangCepatCard list={pulang} today={today} />
        <PerubahanUsernameCard list={gantiUsername} />
      </div>

      {/* ===== PC: 4 kartu ===== */}
      <div className="hidden grid-cols-5 gap-3 lg:grid">
        <div className="flex flex-col gap-2 rounded-card bg-card p-[18px]">
          <div className="text-[13px] text-muted">Hadir hari ini</div>
          <div className="text-[30px] font-bold">
            {hadir} <span className="text-[15px] font-semibold text-muted">/ {total}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-divider">
            <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
          </div>
        </div>
        {[
          {
            label: "Telat",
            n: telat,
            chip: (
              <div className="flex flex-wrap gap-1.5">
                <Chip tone="late">lewat {batasTelat}</Chip>
                {izinTelat > 0 && <Chip tone="izinTelat">+{izinTelat} izin telat</Chip>}
              </div>
            ),
          },
          { label: "Perlu dicek", n: dicek, chip: <Chip tone="check">pola GPS janggal</Chip> },
          { label: "Sakit / izin", n: izin, chip: <Chip tone="izin">diajukan karyawan</Chip> },
          { label: "Belum absen", n: belum, chip: <Chip tone="absent">sampai saat ini</Chip> },
        ].map((t) => (
          <div key={t.label} className="flex flex-col items-start gap-2 rounded-card bg-card p-[18px]">
            <div className="text-[13px] text-muted">{t.label}</div>
            <div className="text-[30px] font-bold">{t.n}</div>
            {t.chip}
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        {/* ===== Absen hari ini ===== */}
        <Card className="min-w-0 lg:flex-[2_1_520px]">
          <CardHeader title="Absen Hari Ini" href="/boss/rekap" linkLabel="Lihat rekap" />
          {rows.length === 0 ? (
            <p className="text-sm text-muted">Belum ada akun karyawan aktif. Tambahkan dari menu Karyawan.</p>
          ) : (
            <>
              {/* HP: daftar */}
              <ul className="flex flex-col lg:hidden">
                {rows.map((r) => (
                  <li key={r.u.id} className="flex flex-col gap-2 border-b border-divider py-3 last:border-b-0">
                    <div className="flex items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <Link href={`/boss/rekap/${r.u.id}`} className="text-sm font-semibold">
                          {r.u.name}
                        </Link>
                        <div className="text-xs text-muted tabular-nums">
                          {r.att
                            ? `${fmtJam(r.att.checkInAt)} · ${fmtJarak(r.att.checkInDistanceM)}`
                            : isTidakMasuk(r.izin)
                              ? "Tidak masuk"
                              : r.izin
                                ? "Belum tiba"
                                : "Belum ada data"}
                        </div>
                      </div>
                      {r.row ? <BossDayChip row={r.row} setting={setting} short /> : <Chip tone="inactive">Libur</Chip>}
                    </div>
                    {r.izin && <IzinNote alasan={r.izin.alasan} />}
                    {r.att && <FlagNote flags={r.att.flags} reviewStatus={r.att.reviewStatus} />}
                    {r.pulang && <PulangNote p={r.pulang} />}
                    {r.att && r.row?.kind === "dicek" && <ReviewButtons id={r.att.id} name={r.u.name} tanggal="hari ini" />}
                  </li>
                ))}
              </ul>

              {/* PC: tabel */}
              <div className="hidden lg:block">
                <Table minWidth={620}>
                  <thead>
                    <tr>
                      <th>Nama</th>
                      <th>Masuk</th>
                      <th>Jarak</th>
                      <th>Status</th>
                      {dicek > 0 && <th>Aksi</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.u.id}>
                        <td>
                          <Link href={`/boss/rekap/${r.u.id}`} className="flex items-center gap-2.5 font-semibold hover:text-primary-text">
                            <Avatar name={r.u.name} size={32} />
                            {r.u.name}
                          </Link>
                        </td>
                        <td className="tabular-nums">{r.att ? fmtJam(r.att.checkInAt) : "-"}</td>
                        <td>{r.att ? fmtJarak(r.att.checkInDistanceM) : "-"}</td>
                        <td>
                          <div className="flex flex-col items-start gap-1.5">
                            {r.row ? <BossDayChip row={r.row} setting={setting} /> : <Chip tone="inactive">Libur</Chip>}
                            {r.att && <FlagNote flags={r.att.flags} reviewStatus={r.att.reviewStatus} />}
                            {r.izin && <IzinNote alasan={r.izin.alasan} />}
                            {r.pulang && <PulangNote p={r.pulang} />}
                          </div>
                        </td>
                        {dicek > 0 && (
                          <td>{r.att && r.row?.kind === "dicek" && <ReviewButtons id={r.att.id} name={r.u.name} tanggal="hari ini" />}</td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            </>
          )}
        </Card>

        <div className="flex min-w-0 flex-col gap-4 lg:flex-[1_1_300px]">
          {/* ===== Permintaan pulang cepat (PC) ===== */}
          {pulang.length > 0 && (
            <div className="hidden lg:block">
              <PulangCepatCard list={pulang} today={today} />
            </div>
          )}

          {/* ===== Perubahan username karyawan, 7 hari (PC) ===== */}
          {gantiUsername.length > 0 && (
            <div className="hidden lg:block">
              <PerubahanUsernameCard list={gantiUsername} />
            </div>
          )}

          {/* ===== Kehadiran minggu ini (PC) ===== */}
          <div className="hidden lg:block">
            <Card>
              <CardHeader title="Kehadiran Minggu Ini" />
              {/* Layar pendek (mis. laptop dengan skala 125%): grafik dipendekkan supaya dashboard kosong tidak perlu di-scroll. */}
              <div className="flex h-44 items-end gap-2.5 [@media(max-height:820px)]:h-32">
                {minggu.map((b) => (
                  <div key={b.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                    <span className="text-xs font-semibold">
                      {b.state === "persen" ? `${b.persen}%` : b.state === "berjalan" ? "Berjalan" : b.state === "libur" ? "Libur" : b.state === "kosong" ? "-" : ""}
                    </span>
                    <div
                      className={cn(
                        "w-full rounded-t-[10px] rounded-b-[4px]",
                        b.state === "persen" && ((b.persen ?? 0) >= 85 ? "bg-bar-good" : "bg-bar-warn"),
                        b.state === "berjalan" && "border-2 border-dashed border-line bg-thead",
                        (b.state === "libur" || b.state === "nanti" || b.state === "kosong") && "bg-divider",
                      )}
                      style={{ height: b.state === "persen" ? `${Math.max(b.persen ?? 0, 4)}%` : b.state === "berjalan" ? "70%" : "10%" }}
                    />
                    <span className={cn("text-xs text-muted", b.date === today && "font-semibold text-ink")}>{fmtHariPendek(b.date)}</span>
                  </div>
                ))}
              </div>
              {minggu.some((b) => b.state === "berjalan") && (
                <p className="text-xs leading-relaxed text-muted">Hari ini masih berjalan; persennya muncul besok. Angka hadir hari ini ada di kartu atas.</p>
              )}
            </Card>
          </div>

          {/* ===== Laporan terbaru (PC) ===== */}
          <div className="hidden lg:block">
            <Card>
              <CardHeader title="Laporan Terbaru" href="/boss/laporan" linkLabel="Semua" />
              {laporan.length === 0 ? (
                <p className="text-sm text-muted">Belum ada laporan hari ini.</p>
              ) : (
                <ul>
                  {laporan.map((l) => (
                    <li key={l.id} className="flex flex-col gap-1 border-b border-divider py-3 first:pt-0 last:border-b-0 last:pb-0">
                      <span className="text-sm font-semibold">{ringkasLaporan(l)}</span>
                      <span className="text-xs text-muted">
                        {l.user.name} · {fmtJam(l.createdAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      </div>
    </>
  );
}
