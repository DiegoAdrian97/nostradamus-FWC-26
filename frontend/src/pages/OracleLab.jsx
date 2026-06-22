import { useState } from "react";
import { Stack, Paper, Typography, Autocomplete, TextField, Alert } from "@mui/material";
import Grid from "@mui/material/Grid2";
import { api } from "../api.js";
import { useTeams } from "../TeamsContext.jsx";
import BusyButton from "../components/BusyButton.jsx";
import ProbabilityBar from "../components/ProbabilityBar.jsx";
import PredictionCard from "../components/PredictionCard.jsx";

export default function OracleLab() {
  const { teams } = useTeams();
  const [home, setHome] = useState(null);
  const [away, setAway] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const predict = async () => {
    if (!home || !away || home.id === away.id) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await api.predictPair(home.id, away.id));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const best = result?.bestPrediction;

  return (
    <Stack spacing={3}>
      <Typography variant="h4" sx={{ fontWeight: 700 }}>
        Laboratorio del oráculo
      </Typography>

      <Paper sx={{ p: 2.5 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid size={{ xs: 12, md: 5 }}>
            <Autocomplete
              options={teams}
              getOptionLabel={(t) => t.name}
              value={home}
              onChange={(_, v) => setHome(v)}
              renderInput={(params) => <TextField {...params} label="Equipo local" />}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 5 }}>
            <Autocomplete
              options={teams}
              getOptionLabel={(t) => t.name}
              value={away}
              onChange={(_, v) => setAway(v)}
              renderInput={(params) => <TextField {...params} label="Equipo visitante" />}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 2 }}>
            <BusyButton
              isBusy={busy}
              busyText="Prediciendo…"
              disabled={!home || !away || home?.id === away?.id}
              onClick={predict}
              fullWidth
            >
              Predecir
            </BusyButton>
          </Grid>
        </Grid>
      </Paper>

      {error && <Alert severity="error">{error}</Alert>}

      {best && (
        <Paper sx={{ p: 2.5 }}>
          <Typography variant="h6" sx={{ mb: 1 }}>
            {result.homeTeamName} vs {result.awayTeamName} — {best.predictorName}
          </Typography>
          <ProbabilityBar
            outcome={best.outcome}
            homeTeamId={best.homeTeamId}
            awayTeamId={best.awayTeamId}
            homeLabel={result.homeTeamName}
            awayLabel={result.awayTeamName}
          />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            {best.explanation}
          </Typography>
        </Paper>
      )}

      {result && (
        <Grid container spacing={2}>
          {result.predictions.map((p, i) => (
            <Grid size={{ xs: 12, md: 6 }} key={i}>
              <PredictionCard prediction={p} homeLabel={result.homeTeamName} awayLabel={result.awayTeamName} />
            </Grid>
          ))}
        </Grid>
      )}
    </Stack>
  );
}
