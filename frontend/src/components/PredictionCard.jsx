import { Paper, Stack, Chip, Typography, Box, Grid } from "@mui/material";
import ProbabilityBar from "./ProbabilityBar.jsx";

export default function PredictionCard({ prediction, homeLabel, awayLabel, showDetails = true }) {
  const p = prediction;
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }} flexWrap="wrap">
        <Chip size="small" label={`L${p.predictorPriority}`} color="primary" variant="outlined" />
        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
          {p.predictorName}
        </Typography>
        {p.degraded && <Chip size="small" label="degradado" color="warning" variant="outlined" />}
      </Stack>

      <ProbabilityBar
        outcome={p.outcome}
        homeTeamId={p.homeTeamId}
        awayTeamId={p.awayTeamId}
        homeLabel={homeLabel}
        awayLabel={awayLabel}
      />

      {(p.expectedHomeGoals != null || p.mostLikelyScore) && (
        <Box sx={{ mt: 1.5 }}>
          {p.expectedHomeGoals != null && (
            <Typography variant="body2">
              Goles esperados: <b>{p.expectedHomeGoals}</b> – <b>{p.expectedAwayGoals}</b>
            </Typography>
          )}
          {p.mostLikelyScore && (
            <Typography variant="body2" color="text.secondary">
              Marcador más probable: {p.mostLikelyScore.home}-{p.mostLikelyScore.away}
            </Typography>
          )}
        </Box>
      )}

      {showDetails && (
        <>
          {p.explanation && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
              {p.explanation}
            </Typography>
          )}
          {p.drivers?.length > 0 && (
            <Box sx={{ mt: 1 }}>
              {p.drivers.map((d, i) => (
                <Typography key={i} variant="caption" display="block" color="text.secondary">
                  • {d}
                </Typography>
              ))}
            </Box>
          )}
          <Grid container spacing={0.5} sx={{ mt: 1 }}>
            {p.featuresUsed?.map((f, i) => (
              <Grid key={`u${i}`}>
                <Chip size="small" label={f} color="success" variant="outlined" />
              </Grid>
            ))}
            {p.featuresMissing?.map((f, i) => (
              <Grid key={`m${i}`}>
                <Chip size="small" label={f} color="error" variant="outlined" />
              </Grid>
            ))}
          </Grid>
        </>
      )}
    </Paper>
  );
}
