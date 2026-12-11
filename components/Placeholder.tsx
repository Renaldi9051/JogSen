import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";

/** SEMENTARA: halaman yang isinya dibuat di fase berikutnya. */
export function Placeholder({ title, fase, children }: { title: string; fase: number; children?: React.ReactNode }) {
  return (
    <>
      <PageHeader title={title} subtitle={`Halaman ini dibuat di fase ${fase}.`} />
      <Card>
        <p className="text-sm text-muted">Belum ada isi.</p>
        {children}
      </Card>
    </>
  );
}
