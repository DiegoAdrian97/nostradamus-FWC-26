import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { ThemeProvider, CssBaseline } from "@mui/material";
import { theme } from "./theme.js";
import { TeamsProvider } from "./TeamsContext.jsx";
import App from "./App.jsx";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <TeamsProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </TeamsProvider>
    </ThemeProvider>
  </React.StrictMode>
);
