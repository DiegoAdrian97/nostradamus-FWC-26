import { useEffect, useState } from "react";
import {
  Stack,
  Paper,
  Typography,
  Alert,
  LinearProgress,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Box,
} from "@mui/material";
import Grid from "@mui/material/Grid2";
import { api } from "../api.js";
import { useTeams } from "../TeamsContext.jsx";
import BusyButton from "../components/BusyButton.jsx";
import TeamLabel from "../components/TeamLabel.jsx";

export default function FullFixture() {
  const { teamsById } = useTeams();
  const [config, setConfig] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);

  useEffect(() => {
    api.config().then(setConfig).catch(() => {});
  }, []);

  const compute = async () => {
    setBusy(true);
    setError(null);
    try {
      setData(await api.groupStandings({ simulations: config?.simulationCount }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const fmt = (x) => (Number.isInteger(x) ? x : x.toFixed(2));
  const fmtDiff = (x) => (x > 0 ? `+${fmt(x)}` : fmt(x));

  return (
    <Stack spacing={3}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={2}>
        <div>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>
            Tablas de grupos
          </Typography>
          <Typography color="text.secondary" variant="body2">
            Posiciones del escenario más probable: resultados reales cargados a mano + el marcador más probable
            de cada partido restante.
          </Typography>
        </div>
        <BusyButton isBusy={busy} busyText="Calculando…" onClick={compute}>
          Calcular tablas
        </BusyButton>
      </Stack>

      {busy && <LinearProgress />}
      {error && <Alert severity="error" onClose={() => setError(null)}>{error}</Alert>}
      {!data && !busy && (
        <Alert severity="info">
          Pulsá "Calcular tablas" para ver las posiciones de cada grupo en el escenario más probable. Los
          partidos ya cargados con resultado real se respetan; el resto usa su marcador más probable.
        </Alert>
      )}

      {data && (
        <>
          <Typography variant="body2" color="text.secondary">
            Escenario más probable · puntos reales (3 por victoria, 1 por empate)
          </Typography>
          <Grid container spacing={2}>
            {data.groups.map((g) => (
              <Grid size={{ xs: 12, md: 6, lg: 4 }} key={g.group}>
                <Paper sx={{ p: 2 }}>
                  <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                      Grupo {g.group}
                    </Typography>
                    <Box sx={{ flexGrow: 1 }} />
                    <Chip
                      size="small"
                      color="secondary"
                      variant="outlined"
                      label={`${g.playedMatches} jugados`}
                    />
                    <Chip size="small" variant="outlined" label={`${g.predictedMatches} predichos`} />
                  </Stack>
                  <Table size="small" sx={{ "& td, & th": { px: 0.75 } }}>
                    <TableHead>
                      <TableRow>
                        <TableCell>#</TableCell>
                        <TableCell>Equipo</TableCell>
                        <TableCell align="right">PJ</TableCell>
                        <TableCell align="right">G</TableCell>
                        <TableCell align="right">E</TableCell>
                        <TableCell align="right">P</TableCell>
                        <TableCell align="right">GF</TableCell>
                        <TableCell align="right">GC</TableCell>
                        <TableCell align="right">DG</TableCell>
                        <TableCell align="right">Pts</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {g.standings.map((r) => {
                        const qualifies = r.position <= 2;
                        const isThird = r.position === 3;
                        return (
                          <TableRow
                            key={r.teamId}
                            sx={{
                              backgroundColor: qualifies
                                ? "rgba(18,106,90,0.08)"
                                : isThird
                                  ? "rgba(201,137,38,0.08)"
                                  : "transparent",
                            }}
                          >
                            <TableCell>{r.position}</TableCell>
                            <TableCell>
                              <Stack direction="row" spacing={0.5} alignItems="center">
                                <TeamLabel teamId={r.teamId} compact />
                                <span>{r.teamName}</span>
                              </Stack>
                            </TableCell>
                            <TableCell align="right">{r.played}</TableCell>
                            <TableCell align="right">{fmt(r.won)}</TableCell>
                            <TableCell align="right">{fmt(r.drawn)}</TableCell>
                            <TableCell align="right">{fmt(r.lost)}</TableCell>
                            <TableCell align="right">{fmt(r.goalsFor)}</TableCell>
                            <TableCell align="right">{fmt(r.goalsAgainst)}</TableCell>
                            <TableCell align="right">{fmtDiff(r.goalDiff)}</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 700 }}>
                              {fmt(r.points)}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                  <Stack direction="row" spacing={2} sx={{ mt: 1 }}>
                    <Typography variant="caption" sx={{ color: "#126a5a" }}>
                      ● Clasifican (1º y 2º)
                    </Typography>
                    <Typography variant="caption" sx={{ color: "#c98926" }}>
                      ● 3º (posible mejor tercero)
                    </Typography>
                  </Stack>
                </Paper>
              </Grid>
            ))}
          </Grid>
        </>
      )}
    </Stack>
  );
}
