import { useEffect, useState } from "react";
import {
  Stack,
  Paper,
  Typography,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@mui/material";
import Grid from "@mui/material/Grid2";
import { api } from "../api.js";
import { useTeams } from "../TeamsContext.jsx";
import BusyButton from "../components/BusyButton.jsx";
import TeamLabel from "../components/TeamLabel.jsx";

export default function DataAdmin() {
  const { teamsById } = useTeams();
  const [stats, setStats] = useState(null);
  const [ratings, setRatings] = useState([]);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);

  const load = () => {
    api.stats().then(setStats).catch(() => {});
    api.ratings(40).then(setRatings).catch(() => {});
  };
  useEffect(() => {
    load();
  }, []);

  const name = (id) => teamsById.get(id)?.name ?? id;

  const importCsv = async () => {
    setBusy(true);
    setError(null);
    try {
      setReport(await api.importCsv());
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack spacing={3}>
      <Typography variant="h4" sx={{ fontWeight: 700 }}>
        Datos
      </Typography>
      {error && <Alert severity="error" onClose={() => setError(null)}>{error}</Alert>}

      <Paper sx={{ p: 2.5 }}>
        <Stack direction="row" spacing={1} flexWrap="wrap" gap={1}>
          <BusyButton isBusy={busy} busyText="Importando…" onClick={importCsv}>
            Reimportar CSV
          </BusyButton>
        </Stack>
        {report && (
          <Alert severity="success" sx={{ mt: 2 }}>
            Importado: {report.teams} equipos, {report.groups} grupos, {report.ratings} ratings,{" "}
            {report.results?.toLocaleString("es")} resultados, {report.fixtures} fixtures.
          </Alert>
        )}
        <Alert severity="info" sx={{ mt: 2 }}>
          Las acciones de refresco externo (API-Football, rankings, disponibilidad) están pendientes de portar
          (requieren claves de API).
        </Alert>
      </Paper>

      <Grid container spacing={2}>
        <Grid size={{ xs: 4 }}>
          <Paper sx={{ p: 2, textAlign: "center" }}>
            <Typography variant="h5" sx={{ fontWeight: 700, color: "primary.main" }}>
              {stats?.teams ?? "—"}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Equipos
            </Typography>
          </Paper>
        </Grid>
        <Grid size={{ xs: 4 }}>
          <Paper sx={{ p: 2, textAlign: "center" }}>
            <Typography variant="h5" sx={{ fontWeight: 700, color: "primary.main" }}>
              {stats?.fixtures ?? "—"}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Partidos
            </Typography>
          </Paper>
        </Grid>
        <Grid size={{ xs: 4 }}>
          <Paper sx={{ p: 2, textAlign: "center" }}>
            <Typography variant="h5" sx={{ fontWeight: 700, color: "primary.main" }}>
              {stats?.ratings ?? "—"}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Ratings
            </Typography>
          </Paper>
        </Grid>
      </Grid>

      <Paper sx={{ p: 2 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
          Top ratings
        </Typography>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Equipo</TableCell>
              <TableCell>Tipo</TableCell>
              <TableCell align="right">Valor</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {ratings.map((r) => (
              <TableRow key={r.id}>
                <TableCell>
                  <TeamLabel teamId={r.teamId} name={name(r.teamId)} />
                </TableCell>
                <TableCell>{r.type === 1 ? "Elo" : "FIFA"}</TableCell>
                <TableCell align="right">{r.value}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </Stack>
  );
}
