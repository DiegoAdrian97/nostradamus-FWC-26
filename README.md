# Nostradamus

Predictor del Mundial 2026. Combina una escalera de modelos estadísticos con una
simulación Monte Carlo para estimar resultados de partidos y la probabilidad de cada
selección de avanzar en el torneo.

## Características

- **Predicción por partido**: escalera de modelos (Elo, ranking FIFA, forma reciente y
  un modelo de goles Poisson + Dixon-Coles) que produce probabilidades 1/X/2 y el
  marcador más probable.
- **Carga de resultados reales**: los marcadores se ingresan a mano y se guardan en la
  base; se respetan en predicciones y simulaciones.
- **Tablas de grupos**: posiciones del escenario más probable, combinando resultados
  reales y predicciones.
- **Simulación del torneo**: Monte Carlo (grupos → mejores terceros → cuadro de
  eliminatorias) con probabilidades de llegar a cada ronda y de ser campeón.

## Stack

- **Backend**: Express (JavaScript) + SQLite (`node:sqlite`).
- **Frontend**: React + Vite + MUI.

## Requisitos

- Node.js >= 22

## Puesta en marcha

**Backend**

```bash
cd nostradamus
cp .env.example .env
npm install
npm run import     # importa los CSV semilla a SQLite (solo la primera vez)
npm run dev        # API en http://localhost:5235
```

**Frontend** (en otra terminal)

```bash
cd nostradamus/frontend
npm install
npm run dev        # app en http://localhost:5173
```

En desarrollo el frontend hace proxy de `/api` y `/flags` al backend.

## Variables de entorno

Definidas en `.env` (ver `.env.example`):

| Variable | Descripción |
|---|---|
| `DB_PATH` | Ruta del archivo SQLite (por defecto `./nostradamus.db`). |
| `PORT` | Puerto del backend (por defecto `5235`). |

## Estructura

```
nostradamus/
├── src/              backend Express
│   ├── predictors/   modelos de predicción
│   ├── probability/  núcleo matemático (Poisson, Elo, métricas)
│   ├── services/     importación, predicción, simulación, snapshots
│   └── data/         acceso a SQLite
├── data/             CSV semilla (equipos, ratings, resultados históricos)
├── public/flags/     banderas SVG
└── frontend/         app React (Vite + MUI)
```

## Páginas

- **Partidos**: predicción de cada partido y carga de resultados reales.
- **Fixture**: tablas de posiciones de los grupos.
- **Torneo / Eliminatorias**: probabilidades del torneo y cuadro proyectado.
- **Rendimiento**: métricas de calibración de las predicciones evaluadas.
- **Datos**: administración e importación de datos.
