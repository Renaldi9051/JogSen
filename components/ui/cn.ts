/** Gabungkan className, abaikan nilai kosong. */
export function cn(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}
