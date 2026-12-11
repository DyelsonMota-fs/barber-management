export type CsvCell = string | number | null;

const SEPARATOR = ";";

// Valores numéricos usam vírgula decimal (padrão pt-BR), e o separador ";" evita conflito com o Excel brasileiro.
function formatCell(cell: CsvCell): string {
  if (cell === null) return "";
  const text = typeof cell === "number" ? cell.toFixed(2).replace(".", ",") : cell;
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(headers: string[], rows: CsvCell[][]): string {
  const lines = [headers, ...rows].map((line) => line.map(formatCell).join(SEPARATOR));
  return lines.join("\r\n");
}
