import { CsvImportService } from "../services/csvImportService.js";

const start = Date.now();
const report = new CsvImportService().importAll();
console.log("Import completo:", report, `(${Date.now() - start} ms)`);
