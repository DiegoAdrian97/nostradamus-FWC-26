import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Stack, Paper, Typography, Button, Alert, Box, Chip, LinearProgress } from "@mui/material";
import { api } from "../api.js";
import BusyButton from "../components/BusyButton.jsx";
import TeamLabel from "../components/TeamLabel.jsx";

const STAGE_NAMES = ["16avos", "Octavos", "Cuartos", "Semifinales", "Final"];
const STAGE_ORDER = [0, 1, 2, 3, 4];

export default function Knockout() {
  const [config, setConfig] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [bracket, setBracket] = useState(null);

  useEffect(() => {
    api.config().then(setConfig).catch(() => {});
    api
      .tournamentSnapshots(1)
      .then((list) => {
        if (list.length > 0 && list[0].isValid) {
          return api.loadTournamentSnapshot(list[0].id).then((r) => {
            if (r.isValid && r.projection?.bracket) setBracket(r.projection.bracket);
          });
        }
      })
      .catch(() => {});
  }, []);

  const project = async () => {
    setBusy(true);
    setError(null);
    try {
      const proj = await api.simulate({ simulations: config?.simulationCount });
      setBracket(proj.bracket);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const tiesByStage = (stage) => bracket?.ties.filter((t) => t.stage === stage) ?? [];
  const champion = bracket?.ties.find((t) => t.tieId === 104);

  return (
    <Stack spacing={3}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={2}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          Eliminatorias proyectadas
        </Typography>
        <Stack direction="row" spacing={1}>
          <BusyButton isBusy={busy} busyText="Proyectando…" onClick={project}>
            Proyectar eliminatorias
          </BusyButton>
          <Button variant="outlined" component={RouterLink} to="/tournament">
            Ver probabilidades
          </Button>
        </Stack>
      </Stack>

      {busy && <LinearProgress />}
      {error && <Alert severity="error">{error}</Alert>}

      {champion && (
        <Alert severity="success" icon={false}>
          Campeón proyectado: <b>{champion.winnerTeamName}</b>
        </Alert>
      )}

      {bracket && (
        <Typography variant="caption" color="text.secondary">
          El % junto a cada equipo es su probabilidad de avanzar (pasar la llave); ambos suman 100%.
        </Typography>
      )}

      {bracket && (
        <Box sx={{ display: "flex", gap: 2, overflowX: "auto", pb: 2 }}>
          {STAGE_ORDER.map((stage) => (
            <Box key={stage} sx={{ minWidth: 260, flexShrink: 0 }}>
              <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>
                {STAGE_NAMES[stage]}
              </Typography>
              <Stack spacing={1.5}>
                {tiesByStage(stage).map((tie) => (
                  <TieCard key={tie.tieId} tie={tie} />
                ))}
              </Stack>
            </Box>
          ))}
        </Box>
      )}
    </Stack>
  );
}

function TieCard({ tie }) {
  const homeWins = tie.winnerTeamId === tie.homeTeamId;
  const decisive = tie.outcome.homeWin + tie.outcome.awayWin;
  const homeAdvance = decisive > 0 ? tie.outcome.homeWin / decisive : 0.5;
  const awayAdvance = decisive > 0 ? tie.outcome.awayWin / decisive : 0.5;

  return (
    <Paper variant="outlined" sx={{ p: 1.5 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.5 }}>
        <Chip
          size="small"
          label={tie.isPlayed ? "Resultado" : "Proyección"}
          color={tie.isPlayed ? "secondary" : "default"}
          variant="outlined"
        />
        {tie.mostLikelyScore && (
          <Typography variant="caption">
            {tie.mostLikelyScore.home}-{tie.mostLikelyScore.away}
          </Typography>
        )}
      </Stack>
      <Row teamId={tie.homeTeamId} name={tie.homeTeamName} label={tie.homeSlotLabel} pct={homeAdvance} winner={homeWins} />
      <Row teamId={tie.awayTeamId} name={tie.awayTeamName} label={tie.awaySlotLabel} pct={awayAdvance} winner={!homeWins} />
    </Paper>
  );
}

function Row({ teamId, name, label, pct, winner }) {
  return (
    <Stack
      direction="row"
      justifyContent="space-between"
      alignItems="center"
      sx={{ py: 0.25, fontWeight: winner ? 700 : 400, opacity: teamId ? 1 : 0.5 }}
    >
      {teamId ? <TeamLabel teamId={teamId} name={name} /> : <Typography variant="body2">{label}</Typography>}
      <Typography variant="caption" color="text.secondary" title="Probabilidad de avanzar (pasar la llave)">
        {(pct * 100).toFixed(0)}%
      </Typography>
    </Stack>
  );
}
