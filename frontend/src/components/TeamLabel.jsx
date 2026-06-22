import { Box } from "@mui/material";
import { useTeams } from "../TeamsContext.jsx";
import { flagUrl } from "../api.js";

export default function TeamLabel({ teamId, name, compact = false }) {
  const { teamsById } = useTeams();
  const team = teamsById.get(teamId);
  const displayName = name ?? team?.name ?? teamId;
  const code = team?.flagCode;
  const src = flagUrl(code);

  return (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
      {src && (
        <img
          src={src}
          alt=""
          loading="lazy"
          style={{ width: 20, height: 15, borderRadius: 2, objectFit: "cover", flexShrink: 0 }}
        />
      )}
      {!compact && <span>{displayName}</span>}
    </Box>
  );
}
