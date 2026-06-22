import { Routes, Route } from "react-router-dom";
import Layout from "./Layout.jsx";
import Home from "./pages/Home.jsx";
import OracleLab from "./pages/OracleLab.jsx";
import Matches from "./pages/Matches.jsx";
import FullFixture from "./pages/FullFixture.jsx";
import Tournament from "./pages/Tournament.jsx";
import Knockout from "./pages/Knockout.jsx";
import TournamentSnapshots from "./pages/TournamentSnapshots.jsx";
import Performance from "./pages/Performance.jsx";
import DataAdmin from "./pages/DataAdmin.jsx";

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/lab" element={<OracleLab />} />
        <Route path="/matches" element={<Matches />} />
        <Route path="/fixture" element={<FullFixture />} />
        <Route path="/tournament" element={<Tournament />} />
        <Route path="/knockout" element={<Knockout />} />
        <Route path="/tournament/snapshots" element={<TournamentSnapshots />} />
        <Route path="/performance" element={<Performance />} />
        <Route path="/data" element={<DataAdmin />} />
      </Routes>
    </Layout>
  );
}
