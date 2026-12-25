import * as XLSX from 'xlsx';
import { downloadTextFile, toCSV } from './utils';

export function exportRowsToCSV(
  filename: string,
  rows: Record<string, string | number | boolean | null | undefined>[]
) {
  const csv = toCSV(rows);
  downloadTextFile(filename.endsWith('.csv') ? filename : `${filename}.csv`, csv, 'text/csv;charset=utf-8');
}

export function exportRowsToExcel(
  filename: string,
  sheetName: string,
  rows: Record<string, string | number | boolean | null | undefined>[]
) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function exportJsonBackup(filename: string, data: unknown) {
  downloadTextFile(
    filename.endsWith('.json') ? filename : `${filename}.json`,
    JSON.stringify(data, null, 2),
    'application/json;charset=utf-8'
  );
}
