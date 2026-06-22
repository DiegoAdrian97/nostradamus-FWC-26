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
  Chip,
} from "@mui/material";
import { api } from "../api.js";
import TeamLabel from "../components/TeamLabel.jsx";

const pct = (v) => `${(v * 100).toFixed(1)}%`;

export default function TournamentSnapshots() {
  const [snapshots, setSnapshots] = useState([]);
  const [projection, setProjection] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [error, setError] = useState(null);

  const load = () => api.tournamentSnapshots().then(setSnapshots).catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  const view = async (id) => {
    setActiveId(id);
    try {
      const r = await api.loadTournamentSnapshot(id);
      if (r.isValid) setProjection(r.projection);
      else setError(r.error);
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <Stack spacing={3}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={2}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          Snapshots de torneo
        </Typography>
        <Button variant="outlined" component={RouterLink} to="/tournament">
          Volver al torneo
        </Button>
      </Stack>

      {error && <Alert severity="error" onClose={() => setError(null)}>{error}</Alert>}

      <Paper sx={{ p: 2 }}>
        {snapshots.length === 0 ? (
          <Alert severity="info">No hay snapshots de torneo guardados. Corré una simulación primero.</Alert>
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Fecha</TableCell>
                <TableCell>Modelo</TableCell>
                <TableCell align="right">Simulaciones</TableCell>
                <TableCell>Hash</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {snapshots.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>{new Date(s.createdAt).toLocaleString("es")}</TableCell>
                  <TableCell>{s.modelName}</TableCell>
                  <TableCell align="right">{s.simulations?.toLocaleString("es") ?? "—"}</TableCell>
                  <TableCell>
                    <Chip size="small" label={s.inputSummaryHash.slice(0, 8)} variant="outlined" />
                  </TableCell>
                  <TableCell>
                    <Button size="small" onClick={() => view(s.id)} disabled={!s.isValid}>
                      {activeId === s.id ? "Viendo" : "Ver"}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Paper>

      {projection && (
        <Paper sx={{ p: 2.5 }}>
          <Typography variant="h6" sx={{ mb: 2 }}>
            Probabilidades ({projection.simulations.toLocaleString("es")} sims)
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
