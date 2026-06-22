import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Stack,
  Paper,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Chip,
} from "@mui/material";
import Grid from "@mui/material/Grid2";
import { api } from "../api.js";

const LADDER = [
  { level: "L0", model: "Modelo base", signal: "Probabilidad uniforme" },
  { level: "L1", model: "Ranking FIFA", signal: "Puntos FIFA" },
  { level: "L2", model: "Elo", signal: "Rating Elo" },
  { level: "L3", model: "Forma reciente", signal: "Elo + últimos resultados" },
  { level: "L4", model: "Modelo de goles (Poisson)", signal: "Ataque/defensa Dixon-Coles" },
  { level: "L5", model: "Goles + contexto reciente", signal: "Disponibilidad de jugadores" },
  { level: "Final", model: "Oráculo final", signal: "Escalón usable + calibración" },
];

function StatCard({ label, value }) {
  return (
    <Paper sx={{ p: 2.5, textAlign: "center" }}>
      <Typography variant="h4" sx={{ fontWeight: 700, color: "primary.main" }}>
        {value ?? "—"}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
    </Paper>
  );
}

export default function Home() {
  const [stats, setStats] = useState(null);
  const [config, setConfig] = useState(null);

  useEffect(() => {
    api.stats().then(setStats).catch(() => {});
    api.config().then(setConfig).catch(() => {});
  }, []);

  return (
    <Stack spacing={3}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={2}>
        <div>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>
            Nostradamus
          </Typography>
          <Typography color="text.secondary">
            Predictor del Mundial 2026 — una escalera de modelos estadísticos y simulación Monte Carlo.
          </Typography>
        </div>
        <Button variant="contained" component={RouterLink} to="/lab">
          Abrir laboratorio
        </Button>
      </Stack>

      <Grid container spacing={2}>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard label="Equipos" value={stats?.teams} />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard label="Partidos" value={stats?.fixtures} />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard label="Resultados" value={stats?.results?.toLocaleString("es")} />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard label="Simulaciones" value={config?.simulationCount?.toLocaleString("es")} />
        </Grid>
      </Grid>

      <Paper sx={{ p: 2.5 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>
          La escalera de modelos
        </Typography>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Nivel</TableCell>
              <TableCell>Modelo</TableCell>
              <TableCell>Señal</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {LADDER.map((row) => (
              <TableRow key={row.level}>
                <TableCell>
                  <Chip size="small" label={row.level} variant="outlined" />
                </TableCell>
                <TableCell>{row.model}</TableCell>
                <TableCell>{row.signal}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </Stack>
  );
}
