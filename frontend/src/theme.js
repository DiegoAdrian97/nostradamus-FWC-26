import { createTheme } from "@mui/material/styles";

export const theme = createTheme({
  palette: {
    primary: { main: "#126a5a" },
    secondary: { main: "#315a9f" },
    success: { main: "#21724d" },
    error: { main: "#a83f45" },
    warning: { main: "#c98926" },
    background: { default: "#f5f7fb", paper: "#ffffff" },
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  },
});

export const APPBAR_BACKGROUND = "#172033";
