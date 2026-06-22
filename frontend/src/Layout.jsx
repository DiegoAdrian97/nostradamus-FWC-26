import { useState } from "react";
import { Link as RouterLink, useLocation } from "react-router-dom";
import {
  AppBar,
  Box,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
  Chip,
  Avatar,
  Container,
  useMediaQuery,
} from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import DashboardIcon from "@mui/icons-material/Dashboard";
import ScienceIcon from "@mui/icons-material/Science";
import SportsSoccerIcon from "@mui/icons-material/SportsSoccer";
import ViewModuleIcon from "@mui/icons-material/ViewModule";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import HistoryIcon from "@mui/icons-material/History";
import QueryStatsIcon from "@mui/icons-material/QueryStats";
import StorageIcon from "@mui/icons-material/Storage";
import { APPBAR_BACKGROUND } from "./theme.js";

const DRAWER_WIDTH = 240;

const NAV = [
  { to: "/", label: "Inicio", icon: <DashboardIcon /> },
  { to: "/lab", label: "Laboratorio", icon: <ScienceIcon /> },
  { to: "/matches", label: "Partidos", icon: <SportsSoccerIcon /> },
  { to: "/fixture", label: "Fixture", icon: <ViewModuleIcon /> },
  { to: "/tournament", label: "Torneo", icon: <EmojiEventsIcon /> },
  { to: "/knockout", label: "Eliminatorias", icon: <AccountTreeIcon /> },
  { to: "/tournament/snapshots", label: "Snapshots", icon: <HistoryIcon /> },
  { to: "/performance", label: "Rendimiento", icon: <QueryStatsIcon /> },
  { to: "/data", label: "Datos", icon: <StorageIcon /> },
];

export default function Layout({ children }) {
  const isDesktop = useMediaQuery("(min-width:900px)");
  const [open, setOpen] = useState(true);
  const location = useLocation();
  const drawerOpen = isDesktop ? open : open && !isDesktop ? open : false;

  const drawerContent = (
    <Box sx={{ width: DRAWER_WIDTH }} role="navigation">
      <Box sx={{ p: 2, display: "flex", alignItems: "center", gap: 1.5 }}>
        <Avatar sx={{ bgcolor: "primary.main" }}>N</Avatar>
        <Box>
          <Typography sx={{ fontWeight: 700, lineHeight: 1 }}>Nostradamus</Typography>
          <Typography variant="caption" color="text.secondary">
            Oráculo mundialista
          </Typography>
        </Box>
      </Box>
      <List>
        {NAV.map((item) => {
          const selected =
            item.to === "/" ? location.pathname === "/" : location.pathname === item.to;
          return (
            <ListItemButton
              key={item.to}
              component={RouterLink}
              to={item.to}
              selected={selected}
              onClick={() => !isDesktop && setOpen(false)}
            >
              <ListItemIcon sx={{ minWidth: 40 }}>{item.icon}</ListItemIcon>
              <ListItemText primary={item.label} />
            </ListItemButton>
          );
        })}
      </List>
    </Box>
  );

  return (
    <Box sx={{ display: "flex", minHeight: "100vh" }}>
      <AppBar position="fixed" sx={{ zIndex: (t) => t.zIndex.drawer + 1, bgcolor: APPBAR_BACKGROUND }}>
        <Toolbar>
          <IconButton color="inherit" edge="start" onClick={() => setOpen((o) => !o)} sx={{ mr: 2 }}>
            <MenuIcon />
          </IconButton>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            Nostradamus
          </Typography>
          <Chip
            label="Oráculo mundialista"
            size="small"
            sx={{ ml: 2, bgcolor: "rgba(255,255,255,0.12)", color: "#fff" }}
          />
          <Box sx={{ flexGrow: 1 }} />
        </Toolbar>
      </AppBar>

      <Drawer
        variant={isDesktop ? "persistent" : "temporary"}
        open={drawerOpen}
        onClose={() => setOpen(false)}
        sx={{
          width: drawerOpen ? DRAWER_WIDTH : 0,
          flexShrink: 0,
          "& .MuiDrawer-paper": { width: DRAWER_WIDTH, boxSizing: "border-box" },
        }}
      >
        <Toolbar />
        {drawerContent}
      </Drawer>

      <Box component="main" sx={{ flexGrow: 1, width: "100%" }}>
        <Toolbar />
        <Container maxWidth="xl" sx={{ py: 3 }}>
          {children}
        </Container>
      </Box>
    </Box>
  );
}
