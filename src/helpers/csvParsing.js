import { readFileSync } from "node:fs";
import { parse } from "csv-parse/sync";

export function readCsv(path) {
  const content = readFileSync(path, "utf8");
  return parse(content, {
    columns: true,
    trim: true,
    skip_empty_lines: true,
    relax_column_count: true,
    bom: true,
  });
}
