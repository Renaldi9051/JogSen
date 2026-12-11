/** Pesan error form, warna chip "Tidak hadir". */
export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <div role="alert" className="rounded-control bg-absent-bg px-4 py-3 text-sm font-medium text-absent-fg">
      {message}
    </div>
  );
}
