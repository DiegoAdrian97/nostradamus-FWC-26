import { useEffect, useState } from "react";
import {
  Stack,
  Paper,
  Typography,
  Button,
  List,
  ListItemButton,
  Alert,
  TextField,
  Chip,
} from "@mui/material";
import Grid from "@mui/material/Grid2";
import { api } from "../api.js";
import { useTeams } from "../TeamsContext.jsx";
import BusyButton from "../components/BusyButton.jsx";
import PredictionCard from "../components/PredictionCard.jsx";
import ProbabilityBar from "../components/ProbabilityBar.jsx";
import TeamLabel from "../components/TeamLabel.jsx";

export default function Matches() {
  const { teamsById } = useTeams();
  const [fixtures, setFixtures] = useState([]);
  const [selected, setSelected] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [note, setNote] = useState(null);
  const [homeGoals, setHomeGoals] = useState(0);
  const [awayGoals, setAwayGoals] = useState(0);

  useEffect(() => {
    api.fixtures().then(setFixtures).catch((e) => setError(e.message));
  }, []);

  const name = (id) => teamsById.get(id)?.name ?? id;

  const select = async (fx) => {
    setSelected(fx);
    setResult(null);
    setNote(null);
    setHomeGoals(fx.homeGoals ?? 0);
    setAwayGoals(fx.awayGoals ?? 0);
    setBusy(true);
    try {
      setResult(await api.predictFixture(fx.id));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const reloadFixtures = async () => {
    const list = await api.fixtures();
    setFixtures(list);
    return list;
  };

  const saveSnapshot = async () => {
    if (!result) return;
    try {
      const { id } = await api.saveMatch(result.bestPrediction);
      setNote(`Snapshot guardado (#${id}).`);
    } catch (e) {
      setError(e.message);
    }
  };

  const saveResult = async () => {
    if (!selected) return;
    try {
      const r = await api.recordResult(selected.id, Number(homeGoals), Number(awayGoals));
      const list = await reloadFixtures();
      setSelected(list.find((f) => f.id === selected.id) ?? selected);
      setNote(
        r.evaluated
          ? "Resultado guardado y predicción evaluada."
          : "Resultado guardado. (No había predicción previa que evaluar.)"
      );
    } catch (e) {
      setError(e.message);
    }
  };

  const deleteResult = async () => {
    if (!selected) return;
    try {
      await api.clearResult(selected.id);
      const list = await reloadFixtures();
      setSelected(list.find((f) => f.id === selected.id) ?? selected);
      setHomeGoals(0);
      setAwayGoals(0);
      setNote("Resultado eliminado.");
    } catch (e) {
      setError(e.message);
    }
  };

  const groups = [...new Set(fixtures.map((f) => f.group))].sort();
  const best = result?.bestPrediction;
  const selectedPlayed = selected?.isPlayed && selected?.homeGoals != null;

  return (
    <Stack spacing={3}>
      <Typography variant="h4" sx={{ fontWeight: 700 }}>
        Partidos
      </Typography>
      {error && <Alert severity="error" onClose={() => setError(null)}>{error}</Alert>}
      {note && <Alert severity="success" onClose={() => setNote(null)}>{note}</Alert>}

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Paper sx={{ p: 1.5, maxHeight: "70vh", overflow: "auto" }}>
            {groups.map((g) => (
              <div key={g}>
                <Typography variant="overline" color="text.secondary" sx={{ pl: 1 }}>
                  Grupo {g}
                </Typography>
                <List dense>
                  {fixtures
                    .filter((f) => f.group === g)
                    .map((f) => (
                      <ListItemButton key={f.id} selected={selected?.id === f.id} onClick={() => select(f)}>
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ width: "100%" }}>
                          <TeamLabel teamId={f.homeTeamId} compact />
                          <Typography variant="body2">{name(f.homeTeamId)}</Typography>
                          {f.isPlayed && f.homeGoals != null ? (
                            <Chip
                              size="small"
                              color="secondary"
                              label={`${f.homeGoals}-${f.awayGoals}`}
                              sx={{ mx: 0.5 }}
                            />
                          ) : (
                            <Typography variant="caption" color="text.secondary">vs</Typography>
                          )}
                          <Typography variant="body2">{name(f.awayTeamId)}</Typography>
                          <TeamLabel teamId={f.awayTeamId} compact />
                        </Stack>
                      </ListItemButton>
                    ))}
                </List>
              </div>
            ))}
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, md: 8 }}>
          {!selected && <Alert severity="info">Seleccioná un partido para ver su predicción.</Alert>}
          {selected && (
            <Stack spacing={2}>
              {best && (
                <Paper sx={{ p: 2.5 }}>
                  <Typography variant="h6" sx={{ mb: 1 }}>
                    {result.homeTeamName} vs {result.awayTeamName}
                  </Typography>
                  <ProbabilityBar
                    outcome={best.outcome}
                    homeTeamId={best.homeTeamId}
                    awayTeamId={best.awayTeamId}
                    homeLabel={result.homeTeamName}
                    awayLabel={result.awayTeamName}
                  />
                  <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
                    <Button variant="contained" onClick={saveSnapshot}>
                      Guardar predicción
                    </Button>
                  </Stack>
                </Paper>
              )}
              {busy && <Alert severity="info">Calculando predicción…</Alert>}
              {best && <PredictionCard prediction={best} homeLabel={result.homeTeamName} awayLabel={result.awayTeamName} />}

              <Paper sx={{ p: 2.5 }}>
                <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
                  <Typography variant="subtitle1">Resultado real</Typography>
                  {selectedPlayed && (
                    <Chip
                      size="small"
                      color="secondary"
                      label={`Cargado: ${selected.homeGoals}-${selected.awayGoals}`}
                    />
                  )}
                </Stack>
                <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap" gap={1}>
                  <TextField
                    label={`${result?.homeTeamName ?? "Local"}`}
                    type="number"
                    size="small"
                    value={homeGoals}
                    onChange={(e) => setHomeGoals(e.target.value)}
                    sx={{ width: 130 }}
                    inputProps={{ min: 0 }}
                  />
                  <TextField
                    label={`${result?.awayTeamName ?? "Visitante"}`}
                    type="number"
                    size="small"
                    value={awayGoals}
                    onChange={(e) => setAwayGoals(e.target.value)}
                    sx={{ width: 130 }}
                    inputProps={{ min: 0 }}
                  />
                  <Button variant="contained" onClick={saveResult}>
                    {selectedPlayed ? "Actualizar resultado" : "Guardar resultado"}
                  </Button>
                  {selectedPlayed && (
                    <Button variant="outlined" color="error" onClick={deleteResult}>
                      Borrar
                    </Button>
                  )}
                </Stack>
                <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
                  El resultado se guarda en la base y se usa en las próximas predicciones y simulaciones.
                </Typography>
              </Paper>
            </Stack>
          )}
        </Grid>
      </Grid>
    </Stack>
  );
}
