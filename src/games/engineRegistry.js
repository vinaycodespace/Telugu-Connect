// =========================================================
// Telugu Connect - Unified Game Engine Registry
// =========================================================

import * as ludo from "./ludoEngine.js";
import * as snake from "./snakeLadderEngine.js";
import * as carrom from "./carromEngine.js";
import * as chess from "./chessEngine.js";
import * as quiz from "./quizEngine.js";
import * as connect4 from "./connect4Engine.js";
import * as dots from "./dotsEngine.js";
import * as tictactoe from "./tictactoeEngine.js";
import * as truthdare from "./truthDareEngine.js";

const ENGINES = {
  ludo,
  snake,
  carrom,
  chess,
  quiz,
  connect4,
  dots,
  tictactoe,
  truthdare
};

export function getGameEngine(gameType) {
  return ENGINES[gameType] || tictactoe;
}

export function buildInitialGameState(gameType, players = []) {
  const engine = getGameEngine(gameType);
  return engine.initState(players);
}

export function rebuildGameStateOnJoin(prevState, players, gameType) {
  const engine = getGameEngine(gameType);
  if (typeof engine.syncPlayersState === "function") {
    return engine.syncPlayersState(prevState, players);
  }
  return prevState;
}
