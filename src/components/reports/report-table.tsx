"use client";

import { useMemo, useState } from "react";
import { Download, Search } from "lucide-react";
import { toCsv, type CsvCell } from "@/lib/reports/csv";

export type ReportColumn = { label: string; numeric?: boolean };

// `text` é exibido; `sort` ordena (padrão: text); `csv` exporta valores numéricos sem formatação.
export type ReportCell = { text: string; sort?: number | string; csv?: CsvCell };

export type ReportRow = { id: string; cells: ReportCell[] };

type Props = {
  title: string;
  description?: string;
  columns: ReportColumn[];
  rows: ReportRow[];
  exportName: string;
  emptyText?: string;
};

type SortState = { column: number; direction: "asc" | "desc" } | null;

function compare(a: ReportCell, b: ReportCell): number {
  const left = a.sort ?? a.text;
  const right = b.sort ?? b.text;
  if (typeof left === "number" && typeof right === "number") return left - right;
  return String(left).localeCompare(String(right), "pt-BR", { numeric: true });
}

export function ReportTable({ title, description, columns, rows, exportName, emptyText = "Nenhum registro no período." }: Props) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortState>(null);

  const visibleRows = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("pt-BR");
    const filtered = term
      ? rows.filter((row) => row.cells.some((cell) => cell.text.toLocaleLowerCase("pt-BR").includes(term)))
      : rows;
    if (!sort) return filtered;
    const sign = sort.direction === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => sign * compare(a.cells[sort.column], b.cells[sort.column]));
  }, [rows, query, sort]);

  function toggleSort(column: number) {
    setSort((current) => {
      if (!current || current.column !== column) return { column, direction: "desc" };
      return current.direction === "desc" ? { column, direction: "asc" } : null;
    });
  }

  function exportCsv() {
    const csv = toCsv(
      columns.map((column) => column.label),
      visibleRows.map((row) => row.cells.map((cell) => cell.csv ?? cell.text)),
    );
    // BOM UTF-8 para o Excel reconhecer acentos.
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${exportName}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const headerButton =
    "inline-flex items-center gap-1 rounded px-1 py-0.5 text-xs font-semibold uppercase tracking-wide text-zinc-400 transition-colors hover:text-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400";

  return (
    <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-semibold text-zinc-100">{title}</h2>
          {description && <p className="mt-1 text-sm text-zinc-500">{description}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <label className="relative">
            <span className="sr-only">Pesquisar em {title}</span>
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Pesquisar"
              className="w-44 rounded-lg border border-zinc-800 bg-zinc-950 py-2 pl-8 pr-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-amber-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            />
          </label>
          <button
            type="button"
            onClick={exportCsv}
            disabled={visibleRows.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 px-3 py-2 text-sm text-zinc-200 transition-colors hover:bg-zinc-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            CSV
          </button>
        </div>
      </div>

      {visibleRows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-800 p-6 text-center text-sm text-zinc-500">
          {rows.length === 0 ? emptyText : "Nenhum resultado para a pesquisa."}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[32rem] border-collapse text-sm">
            <thead>
              <tr className="border-b border-zinc-800">
                {columns.map((column, index) => {
                  const direction = sort && sort.column === index ? sort.direction : null;
                  const ariaSort = direction === null ? "none" : direction === "asc" ? "ascending" : "descending";
                  return (
                    <th
                      key={column.label}
                      scope="col"
                      aria-sort={ariaSort}
                      className={`px-3 py-2 ${column.numeric ? "text-right" : "text-left"}`}
                    >
                      <button type="button" onClick={() => toggleSort(index)} className={headerButton}>
                        {column.label}
                        <span aria-hidden="true" className="text-amber-400">
                          {direction === null ? "" : direction === "asc" ? "▲" : "▼"}
                        </span>
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => (
                <tr key={row.id} className="border-b border-zinc-800/60 transition-colors hover:bg-zinc-800/40">
                  {row.cells.map((cell, index) => (
                    <td
                      key={`${row.id}-${index}`}
                      className={`px-3 py-2.5 text-zinc-200 ${columns[index]?.numeric ? "text-right tabular-nums" : ""}`}
                    >
                      {cell.text}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
