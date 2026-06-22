import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Stack,
  Paper,
  Typography,
  Button,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  LinearProgress,
} from "@mui/material";
import { api } from "../api.js";
import BusyButton from "../components/BusyButton.jsx";
import TeamLabel from "../components/TeamLabel.jsx";

const pct = (v) => `${(v * 100).toFixed(1)}%`;

export default function Tournament() {
  const [config, setConfig] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [projection, setProjection] = useState(null);

  useEffect(() => {
    api.config().then(setConfig).catch(() => {});
  }, []);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      setProjection(await api.simulate({ simulations: config?.simulationCount }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack spacing={3}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={2}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          Simulación del torneo
        </Typography>
        <Stack direction="row" spacing={1}>
          <BusyButton isBusy={busy} busyText="Simulando…" onClick={run}>
            Correr simulación
          </BusyButton>
          <Button variant="outlined" component={RouterLink} to="/tournament/snapshots">
            Ver snapshots
          </Button>
        </Stack>
      </Stack>

      {busy && (
        <Paper sx={{ p: 2 }}>
          <Typography variant="body2" sx={{ mb: 1 }}>
            Corriendo {config?.simulationCount?.toLocaleString("es")} simulaciones Monte Carlo…
          </Typography>
          <LinearProgress />
        </Paper>
      )}
      {error && <Alert severity="error">{error}</Alert>}

      {projection && (
        <Paper sx={{ p: 2.5 }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {projection.simulations.toLocaleString("es")} simulaciones · hash {projection.inputSummaryHash.slice(0, 12)}
          </Typography>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Equipo</TableCell>
                <TableCell align="right">Clasifica</TableCell>
                <TableCell align="right">Octavos</TableCell>
                <TableCell align="right">Cuartos</TableCell>
                <TableCell align="right">Semis</TableCell>
                <TableCell align="right">Final</TableCell>
                <TableCell align="right">Campeón</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {projection.teams.slice(0, 32).map((t) => (
                <TableRow key={t.teamId}>
                  <TableCell>
                    <TeamLabel teamId={t.teamId} />
                  </TableCell>
                  <TableCell align="right">{pct(t.qualify)}</TableCell>
                  <TableCell align="right">{pct(t.reachRoundOf16)}</TableCell>
                  <TableCell align="right">{pct(t.reachQuarterFinal)}</TableCell>
                  <TableCell align="right">{pct(t.reachSemiFinal)}</TableCell>
                  <TableCell align="right">{pct(t.reachFinal)}</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, color: "primary.main" }}>
                    {pct(t.winTournament)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      )}
    </Stack>
  );
}
