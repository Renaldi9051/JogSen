import { fmtTanggalJam } from "@/lib/format";
import { HARI_INFO_USERNAME, type perubahanUsernameTerbaru } from "@/lib/boss";
import { Card, CardHeader } from "@/components/ui/Card";

type Item = Awaited<ReturnType<typeof perubahanUsernameTerbaru>>[number];

/** Dashboard boss: karyawan yang mengganti username dalam 7 hari terakhir. Tidak tampil kalau kosong. */
export function PerubahanUsernameCard({ list }: { list: Item[] }) {
  if (list.length === 0) return null;
  return (
    <Card>
      <div>
        <CardHeader title="Perubahan Username" href="/boss/karyawan" linkLabel="Karyawan" />
        <p className="mt-1 text-[13px] text-muted">Karyawan yang mengganti username login dalam {HARI_INFO_USERNAME} hari terakhir.</p>
      </div>
      <ul>
        {list.map((p) => (
          <li key={p.id} className="flex flex-col gap-1 border-b border-divider py-3 first:pt-0 last:border-b-0 last:pb-0">
            <span className="text-sm font-semibold">{p.user.name}</span>
            <span className="text-[13px] break-all">
              <span className="text-muted line-through decoration-muted/60">@{p.usernameLama}</span>
              <span className="px-1.5 text-muted">→</span>
              <span className="font-semibold text-primary-text">@{p.usernameBaru}</span>
            </span>
            <span className="text-xs text-muted">{fmtTanggalJam(p.createdAt)} WIB</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

