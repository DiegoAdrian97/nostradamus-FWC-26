import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { CsvImportService } from "./services/csvImportService.js";

const config = loadConfig();

new CsvImportService().importIfNeeded();

const app = createApp(config);
const port = Number(process.env.PORT ?? 5235);

app.listen(port, () => {
  console.log(`Nostradamus (Express) escuchando en http://localhost:${port}`);
  console.log(`Health: http://localhost:${port}/health`);
});
