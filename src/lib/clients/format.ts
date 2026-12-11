// Telefones são guardados só com dígitos; a apresentação usa máscara com DDD.
export function formatPhone(digits: string): string {
  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return digits;
}

// Formata a partir do texto YYYY-MM-DD para evitar deslocamento de fuso horário.
export function formatBirthDate(isoDate: string | null): string {
  if (!isoDate) return "Não informada";
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}
