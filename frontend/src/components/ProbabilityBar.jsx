import { Box, Typography } from "@mui/material";
import TeamLabel from "./TeamLabel.jsx";

export default function ProbabilityBar({ outcome, homeTeamId, awayTeamId, homeLabel, awayLabel }) {
  const segs = [
    { key: "home", value: outcome.homeWin, color: "#126a5a", label: "1" },
    { key: "draw", value: outcome.draw, color: "#8a8f99", label: "X" },
    { key: "away", value: outcome.awayWin, color: "#315a9f", label: "2" },
  ];

  return (
    <Box>
      <Box
        sx={{
          display: "flex",
          height: 28,
          borderRadius: 1,
          overflow: "hidden",
          border: "1px solid rgba(0,0,0,0.08)",
        }}
      >
        {segs.map((s) => (
          <Box
            key={s.key}
            sx={{
              width: `${s.value * 100}%`,
              backgroundColor: s.color,
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 12,
              fontWeight: 600,
              transition: "width .3s ease",
            }}
          >
            {s.value >= 0.08 ? `${(s.value * 100).toFixed(0)}%` : ""}
          </Box>
        ))}
      </Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", mt: 0.5 }}>
        <Typography variant="caption" sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          {homeTeamId ? <TeamLabel teamId={homeTeamId} name={homeLabel} /> : homeLabel} ·{" "}
          {(outcome.homeWin * 100).toFixed(1)}%
        </Typography>
        <Typography variant="caption">Empate {(outcome.draw * 100).toFixed(1)}%</Typography>
        <Typography variant="caption" sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          {awayTeamId ? <TeamLabel teamId={awayTeamId} name={awayLabel} /> : awayLabel} ·{" "}
          {(outcome.awayWin * 100).toFixed(1)}%
        </Typography>
      </Box>
    </Box>
  );
}
