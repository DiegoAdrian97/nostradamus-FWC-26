
import { parse } from "@babel/parser";
import { readFileSync, writeFileSync } from "node:fs";

const files = process.argv.slice(2);
let totalRemoved = 0;

for (const file of files) {
  const code = readFileSync(file, "utf8");
  let ast;
  try {
    ast = parse(code, {
      sourceType: "module",
      plugins: ["jsx"],
      attachComment: true,
      ranges: true,
      errorRecovery: false,
    });
  } catch (e) {
    console.error(`✗ ${file}: error de parseo, SE OMITE — ${e.message}`);
    continue;
  }

  const comments = ast.comments ?? [];
  if (comments.length === 0) {
    console.log(`· ${file}: 0 comentarios`);
    continue;
  }

  const ranges = comments.map((c) => ({ start: c.start, end: c.end })).sort((a, b) => a.start - b.start);

  let out = "";
  let cursor = 0;
  for (const r of ranges) {
    let lineStart = r.start;
    while (lineStart > 0 && code[lineStart - 1] !== "\n") lineStart--;
    const before = code.slice(lineStart, r.start);
    let lineEnd = r.end;
    while (lineEnd < code.length && code[lineEnd] !== "\n") lineEnd++;
    const after = code.slice(r.end, lineEnd);
    const aloneOnLine = before.trim() === "" && after.trim() === "";

    if (aloneOnLine) {
      out += code.slice(cursor, lineStart);
      cursor = lineEnd < code.length ? lineEnd + 1 : lineEnd;
    } else {
      out += code.slice(cursor, r.start);
      out = out.replace(/[ \t]+$/, "");
      cursor = r.end;
    }
  }
  out += code.slice(cursor);

  out = out.replace(/\n{3,}/g, "\n\n");

  writeFileSync(file, out, "utf8");
  totalRemoved += comments.length;
  console.log(`✓ ${file}: ${comments.length} comentarios eliminados`);
}

console.log(`\nTotal: ${totalRemoved} comentarios eliminados de ${files.length} archivos`);
