export const PDF_LOCKED_MESSAGE =
  "PDF ini terkunci sandi. BerkasLokal belum bisa membuka PDF ber-sandi.";
export const PDF_INVALID_MESSAGE = "Berkas ini bukan PDF yang valid, atau filenya rusak.";

export function isLockedPdfError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const name = "name" in error ? String(error.name) : "";
  const message = "message" in error ? String(error.message) : "";
  return name === "PasswordException" || /encrypt|password/i.test(message);
}
