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
import TeamLabel from "../components/TeamLabel.jsx";

export default function Performance() {
  const { teamsById } = useTeams();
  const [perf, setPerf] = useState([]);
  const [best, setBest] = useState([]);
  const [worst, setWorst] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    Promise.all([api.performance(), api.bestCalls(), api.worstCalls()])
      .then(([p, b, w]) => {
        setPerf(p);
        setBest(b);
        setWorst(w);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoaded(true));
  }, []);

  const name = (id) => teamsById.get(id)?.name ?? id;

  const evalTable = (title, rows) => (
    <Paper sx={{ p: 2 }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
        {title}
      </Typography>
      {rows.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          Sin datos todavía.
        </Typography>
      ) : (
        <Table size="small">
          <TableBody>
            {rows.map((e) => (
              <TableRow key={e.id}>
                <TableCell>
                  {name(e.homeTeamId)} {e.homeGoals}-{e.awayGoals} {name(e.awayTeamId)}
                </TableCell>
                <TableCell align="right">RPS {e.rankedProbabilityScore.toFixed(3)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Paper>
  );

  return (
    <Stack spacing={3}>
      <Typography variant="h4" sx={{ fontWeight: 700 }}>
        Rendimiento del modelo
      </Typography>
      {error && <Alert severity="error">{error}</Alert>}
      {loaded && perf.length === 0 && (
        <Alert severity="info">
          Todavía no hay evaluaciones. Guardá una predicción en "Partidos", cargá el resultado real y evaluala.
        </Alert>
      )}

      {perf.length > 0 && (
        <Paper sx={{ p: 2 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
            Puntajes por modelo
          </Typography>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Modelo</TableCell>
                <TableCell align="right">N</TableCell>
                <TableCell align="right">Favorito %</TableCell>
                <TableCell align="right">RPS</TableCell>
                <TableCell align="right">Brier</TableCell>
                <TableCell align="right">Log loss</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {perf.map((r) => (
                <TableRow key={r.modelName}>
                  <TableCell>{r.modelName}</TableCell>
                  <TableCell align="right">{r.count}</TableCell>
                  <TableCell align="right">{(r.topPickAccuracy * 100).toFixed(0)}%</TableCell>
                  <TableCell align="right">{r.meanRps.toFixed(3)}</TableCell>
                  <TableCell align="right">{r.meanBrier.toFixed(3)}</TableCell>
                  <TableCell align="right">{r.meanLogLoss.toFixed(3)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      )}

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>{evalTable("Mejores aciertos", best)}</Grid>
        <Grid size={{ xs: 12, md: 6 }}>{evalTable("Errores con exceso de confianza", worst)}</Grid>
      </Grid>
    </Stack>
  );
}
