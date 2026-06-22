import { createContext, useContext, useEffect, useState } from "react";
import { api } from "./api.js";

const TeamsContext = createContext({ teamsById: new Map(), loading: true });

export function TeamsProvider({ children }) {
  const [teamsById, setTeamsById] = useState(new Map());
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .teams()
      .then((list) => {
        setTeams(list);
        setTeamsById(new Map(list.map((t) => [t.id, t])));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return <TeamsContext.Provider value={{ teamsById, teams, loading }}>{children}</TeamsContext.Provider>;
}

export function useTeams() {
  return useContext(TeamsContext);
}
