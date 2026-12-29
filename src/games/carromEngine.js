// =========================================================
// Telugu Connect - Carrom Board Engine (2D Canvas Physics)
// =========================================================

import { escapeHtml, triggerHaptic } from "../utils/helpers.js";

const SIZE = 400;
const WALL = 24;
const COIN_R = 9.5;
const STRIKER_R = 12.5;
const POCKET_R = 16.5;
const FRICTION = 0.983;
const RESTITUTION = 0.84;

const POCKETS = [
  { x: 40, y: 40 },
  { x: 360, y: 40 },
  { x: 40, y: 360 },
  { x: 360, y: 360 }
];

function createInitialCoins() {
  const coins = [{ id: "Q", t: "Q", x: 200, y: 200 }];
  // Inner ring (6 alternating W/B)
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    coins.push({
      id: `I${i}`,
      t: i % 2 === 0 ? "W" : "B",
      x: +(200 + Math.cos(a) * 20.5).toFixed(2),
      y: +(200 + Math.sin(a) * 20.5).toFixed(2)
    });
  }
  // Outer ring (12 coins: 6 W + 6 B => 9 W + 9 B + 1 Q total)
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6 + 0.15;
    coins.push({
      id: `O${i}`,
      t: i % 2 === 0 ? "W" : "B",
      x: +(200 + Math.cos(a) * 40.5).toFixed(2),
      y: +(200 + Math.sin(a) * 40.5).toFixed(2)
    });
  }
  return coins;
}

export function initState() {
  return {
    coins: createInitialCoins(),
    scores: [0, 0],
    turnIndex: 0,
    queenCoveredBy: null,
    queenPendingBy: null, // Player who pocketed Q and needs a cover shot
    strikerX: 200,
    shotSeq: 0,
    lastShot: null, // { coinsBefore, strikerX, strikerY, vx, vy, playerIndex }
    log: "Drag back from striker to aim & shoot!",
    winnerIndex: null
  };
}

export function syncPlayersState(state) {
  return state || initState();
}

function getBaselineY(playerIdx) {
  return playerIdx === 0 ? 328 : 72;
}

function resolveClearStrikerX(coins, desiredX, playerIdx) {
  const sy = getBaselineY(playerIdx);
  const clamped = Math.max(82, Math.min(318, desiredX));
  const overlaps = (cx) => coins.some((c) => Math.hypot(c.x - cx, c.y - sy) < (COIN_R + STRIKER_R + 1.5));
  if (!overlaps(clamped)) return clamped;
  for (let offset = 6; offset <= 240; offset += 6) {
    if (clamped + offset <= 318 && !overlaps(clamped + offset)) return clamped + offset;
    if (clamped - offset >= 82 && !overlaps(clamped - offset)) return clamped - offset;
  }
  return clamped;
}

/**
 * Deterministic 2D rigid-body physics step for Carrom.
 * Returns { finalCoins, pocketedTypes } and optional step trace frames.
 */
function simulateCarromShot(coinsBefore, strikerX, strikerY, vx, vy, recordFrames = false) {
  const bodies = coinsBefore.map((c) => ({
    id: c.id,
    t: c.t,
    r: COIN_R,
    mass: 1,
    x: c.x,
    y: c.y,
    vx: 0,
    vy: 0,
    pocketed: false
  }));

  bodies.push({
    id: "S",
    t: "S",
    r: STRIKER_R,
    mass: 1.5,
    x: strikerX,
    y: strikerY,
    vx,
    vy,
    pocketed: false
  });

  const pocketedTypes = [];
  const frames = [];

  for (let tick = 0; tick < 340; tick++) {
    let moving = false;

    for (const b of bodies) {
      if (b.pocketed) continue;
      b.x += b.vx;
      b.y += b.vy;
      b.vx *= FRICTION;
      b.vy *= FRICTION;

      if (Math.hypot(b.vx, b.vy) < 0.085) {
        b.vx = 0;
        b.vy = 0;
      } else {
        moving = true;
      }

      // Check pockets
      for (const pk of POCKETS) {
        if (Math.hypot(b.x - pk.x, b.y - pk.y) <= POCKET_R - 1.5) {
          b.pocketed = true;
          b.vx = 0;
          b.vy = 0;
          pocketedTypes.push(b.t);
          break;
        }
      }
      if (b.pocketed) continue;

      // Wall collisions
      if (b.x - b.r < WALL) {
        b.x = WALL + b.r;
        b.vx = Math.abs(b.vx) * RESTITUTION;
      } else if (b.x + b.r > SIZE - WALL) {
        b.x = SIZE - WALL - b.r;
        b.vx = -Math.abs(b.vx) * RESTITUTION;
      }
      if (b.y - b.r < WALL) {
        b.y = WALL + b.r;
        b.vy = Math.abs(b.vy) * RESTITUTION;
      } else if (b.y + b.r > SIZE - WALL) {
        b.y = SIZE - WALL - b.r;
        b.vy = -Math.abs(b.vy) * RESTITUTION;
      }
    }

    // Pairwise circle collisions
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      if (a.pocketed) continue;
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        if (b.pocketed) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.r + b.r;

        if (dist > 0 && dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;
          const totalM = a.mass + b.mass;
          a.x -= nx * overlap * (b.mass / totalM);
          a.y -= ny * overlap * (b.mass / totalM);
          b.x += nx * overlap * (a.mass / totalM);
          b.y += ny * overlap * (a.mass / totalM);

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velAlongNormal = rvx * nx + rvy * ny;
          if (velAlongNormal < 0) {
            const jImpulse = (-(1 + RESTITUTION) * velAlongNormal) / (1 / a.mass + 1 / b.mass);
            a.vx -= (jImpulse / a.mass) * nx;
            a.vy -= (jImpulse / a.mass) * ny;
            b.vx += (jImpulse / b.mass) * nx;
            b.vy += (jImpulse / b.mass) * ny;
            moving = true;
          }
        }
      }
    }

    if (recordFrames && (tick % 1 === 0)) {
      frames.push(bodies.filter((b) => !b.pocketed).map((b) => ({ id: b.id, t: b.t, x: b.x, y: b.y, r: b.r })));
    }
    if (!moving) break;
  }

  const finalCoins = bodies
    .filter((b) => !b.pocketed && b.t !== "S")
    .map((b) => ({ id: b.id, t: b.t, x: +b.x.toFixed(2), y: +b.y.toFixed(2) }));

  return { finalCoins, pocketedTypes, frames };
}

function applyShotResult(state, playerIndex, strikerX, vx, vy, playerName) {
  const sy = getBaselineY(playerIndex);
  const { finalCoins, pocketedTypes } = simulateCarromShot(state.coins, strikerX, sy, vx, vy, false);

  const scores = [...(state.scores || [0, 0])];
  let queenCoveredBy = state.queenCoveredBy;
  let queenPendingBy = state.queenPendingBy;

  const strikerFouled = pocketedTypes.includes("S");
  const coinPocketed = pocketedTypes.filter((t) => t === "W" || t === "B");
  const queenPocketedNow = pocketedTypes.includes("Q");

  let gained = 0;
  coinPocketed.forEach((t) => { gained += (t === "W" ? 20 : 10); });

  let nextCoins = [...finalCoins];
  let log = `${playerName} took a shot`;

  if (strikerFouled) {
    scores[playerIndex] = Math.max(0, (scores[playerIndex] || 0) - 10);
    // Return Queen if pocketed/pending on foul
    if (queenPocketedNow || queenPendingBy === playerIndex) {
      queenPendingBy = null;
      if (!nextCoins.some((c) => c.t === "Q")) {
        nextCoins.push({ id: "Q", t: "Q", x: 200, y: 200 });
      }
    }
    log = `⚠️ ${playerName} pocketed the striker (-10 pts)!`;
  } else {
    scores[playerIndex] = (scores[playerIndex] || 0) + gained;

    if (queenPocketedNow) {
      if (coinPocketed.length > 0) {
        scores[playerIndex] += 50;
        queenCoveredBy = playerIndex;
        queenPendingBy = null;
        log = `👑 ${playerName} pocketed & covered the Queen (+50 + ${gained})!`;
      } else {
        queenPendingBy = playerIndex;
        log = `👑 ${playerName} pocketed the Queen! Cover it next shot!`;
      }
    } else if (queenPendingBy === playerIndex) {
      if (coinPocketed.length > 0) {
        scores[playerIndex] += 50;
        queenCoveredBy = playerIndex;
        queenPendingBy = null;
        log = `👑 ${playerName} covered the Queen (+50 + ${gained})!`;
      } else {
        queenPendingBy = null;
        if (!nextCoins.some((c) => c.t === "Q")) {
          nextCoins.push({ id: "Q", t: "Q", x: 200, y: 200 });
        }
        log = `${playerName} missed the Queen cover — Queen returned to center.`;
      }
    } else if (coinPocketed.length > 0) {
      log = `🎯 ${playerName} scored +${gained} pts (${coinPocketed.length} coin${coinPocketed.length > 1 ? "s" : ""})!`;
    } else {
      log = `${playerName} missed — next player's turn.`;
    }
  }

  const keepTurn = !strikerFouled && (coinPocketed.length > 0 || queenPocketedNow);
  const onlyCoinsRemaining = nextCoins.filter((c) => c.t === "W" || c.t === "B").length;
  const finished = onlyCoinsRemaining === 0 || scores[0] >= 160 || scores[1] >= 160;

  let winnerIndex = null;
  if (finished) {
    winnerIndex = scores[0] === scores[1] ? "draw" : (scores[0] > scores[1] ? 0 : 1);
    if (winnerIndex === "draw") log = "Match Draw! Close Carrom battle 🤝";
  }

  const nextTurn = finished ? playerIndex : (keepTurn ? playerIndex : (playerIndex === 0 ? 1 : 0));

  return {
    nextState: {
      coins: nextCoins,
      scores,
      turnIndex: nextTurn,
      queenCoveredBy,
      queenPendingBy,
      strikerX: resolveClearStrikerX(nextCoins, 200, nextTurn),
      shotSeq: (state.shotSeq || 0) + 1,
      lastShot: {
        coinsBefore: state.coins,
        strikerX,
        strikerY: sy,
        vx: +vx.toFixed(2),
        vy: +vy.toFixed(2),
        playerIndex
      },
      log,
      winnerIndex
    },
    finished,
    winnerIndex
  };
}

function chooseBotShot(state, botIdx) {
  const sy = getBaselineY(botIdx);
  const coins = state.coins || [];
  if (coins.length === 0) return { strikerX: 200, vx: 0, vy: 8 };

  // Prefer targeting a coin near a corner pocket or highest point coin
  let bestTarget = coins[0];
  let minDistToPocket = 9999;
  for (const c of coins) {
    for (const pk of POCKETS) {
      const d = Math.hypot(c.x - pk.x, c.y - pk.y);
      if (d < minDistToPocket) {
        minDistToPocket = d;
        bestTarget = c;
      }
    }
  }

  const sx = resolveClearStrikerX(coins, Math.max(100, Math.min(300, bestTarget.x + (Math.random() * 24 - 12))), botIdx);
  const dx = bestTarget.x - sx;
  const dy = bestTarget.y - sy;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = 13.5;
  return {
    strikerX: sx,
    vx: (dx / dist) * speed,
    vy: (dy / dist) * speed
  };
}

export function maybeRunBotTurn(session, { onCommitState }) {
  if (!session || session.status !== "active") return;
  const st = syncPlayersState(session.state);
  if (st.winnerIndex !== null) return;
  const p = session.players?.[st.turnIndex];
  if (!p?.isBot) return;

  const shot = chooseBotShot(st, st.turnIndex);
  const res = applyShotResult(st, st.turnIndex, shot.strikerX, shot.vx, shot.vy, p.name);
  const winnerUid = res.winnerIndex === 0 || res.winnerIndex === 1
    ? session.players[res.winnerIndex]?.uid
    : (res.winnerIndex === "draw" ? "draw" : null);

  onCommitState({
    state: res.nextState,
    status: res.finished ? "finished" : "active",
    winnerUid
  });
}

// Local animation & drag-aim state
let animState = { gameId: null, lastSeq: -1, frames: [], frameIdx: 0, rafId: null };
let localStrikerX = 200;
let aimDrag = null;

function drawCarromBoard(ctx, bodies, flipped, aimLine, strikerSpot, isMyTurn) {
  ctx.clearRect(0, 0, SIZE, SIZE);

  const tx = (x) => (flipped ? SIZE - x : x);
  const ty = (y) => (flipped ? SIZE - y : y);

  // Outer Rosewood frame
  ctx.fillStyle = "#5c2e14";
  ctx.fillRect(0, 0, SIZE, SIZE);

  // Inner smooth birch playing surface
  ctx.fillStyle = "#f4dcb8";
  ctx.fillRect(WALL, WALL, SIZE - WALL * 2, SIZE - WALL * 2);

  // Baselines (top & bottom)
  [72, 328].forEach((by) => {
    const ry = ty(by);
    ctx.strokeStyle = "#8c3b20";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(82, ry - 9);
    ctx.lineTo(318, ry - 9);
    ctx.moveTo(82, ry + 9);
    ctx.lineTo(318, ry + 9);
    ctx.stroke();

    [82, 318].forEach((ex) => {
      ctx.beginPath();
      ctx.arc(ex, ry, 9, 0, Math.PI * 2);
      ctx.fillStyle = "#dc2626";
      ctx.fill();
      ctx.stroke();
    });
  });

  // Center Decorative Circle
  ctx.strokeStyle = "#b91c1c";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(200, 200, 48, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(200, 200, 12, 0, Math.PI * 2);
  ctx.strokeStyle = "#d97706";
  ctx.stroke();

  // 4 Corner Pockets
  POCKETS.forEach((pk) => {
    ctx.beginPath();
    ctx.arc(tx(pk.x), ty(pk.y), POCKET_R, 0, Math.PI * 2);
    ctx.fillStyle = "#111827";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#92400e";
    ctx.stroke();
  });

  // Coins & Moving Striker
  bodies.forEach((b) => {
    const bx = tx(b.x);
    const by = ty(b.y);
    const r = b.r || (b.t === "S" ? STRIKER_R : COIN_R);

    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    if (b.t === "W") {
      ctx.fillStyle = "#fffbeb";
      ctx.strokeStyle = "#d6b88d";
    } else if (b.t === "B") {
      ctx.fillStyle = "#1f2937";
      ctx.strokeStyle = "#4b5563";
    } else if (b.t === "Q") {
      ctx.fillStyle = "#e11d48";
      ctx.strokeStyle = "#fda4af";
    } else {
      ctx.fillStyle = "#38bdf8";
      ctx.strokeStyle = "#0284c7";
    }
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();

    // Inner ring detail
    ctx.beginPath();
    ctx.arc(bx, by, r * 0.45, 0, Math.PI * 2);
    ctx.strokeStyle = b.t === "S" ? "#ffffff" : "rgba(255,255,255,0.45)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  });

  // Idle Ready Striker + Aim Guide
  if (strikerSpot && isMyTurn) {
    const sx = tx(strikerSpot.x);
    const sy = ty(strikerSpot.y);

    if (aimLine) {
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = "rgba(236,72,153,0.9)";
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + aimLine.vx * 8, sy + aimLine.vy * 8);
      ctx.stroke();
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(sx, sy, STRIKER_R, 0, Math.PI * 2);
    ctx.fillStyle = "#0ea5e9";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
  }
}

export function renderGame(containerEl, session, currentUser, { onCommitState }) {
  const gId = session.gameId || session.id;
  const st = syncPlayersState(session.state);
  const myIndex = session.players.findIndex((p) => p.uid === currentUser.uid);
  const flipped = myIndex === 1;
  const isActive = session.status === "active";
  const isMyTurn = isActive && myIndex === st.turnIndex && st.winnerIndex === null;

  if (animState.gameId !== gId) {
    if (animState.rafId) cancelAnimationFrame(animState.rafId);
    animState = { gameId: gId, lastSeq: st.shotSeq || 0, frames: [], frameIdx: 0, rafId: null };
  }

  localStrikerX = resolveClearStrikerX(st.coins || [], st.strikerX || 200, Math.max(0, myIndex));

  const wLeft = (st.coins || []).filter((c) => c.t === "W").length;
  const bLeft = (st.coins || []).filter((c) => c.t === "B").length;
  const qLeft = (st.coins || []).some((c) => c.t === "Q");

  containerEl.innerHTML = `
    <div class="w-full max-w-sm mx-auto flex flex-col items-center gap-2.5">
      <!-- Scoreboard -->
      <div class="w-full bg-white dark:bg-gray-800 rounded-2xl p-2.5 shadow-sm border border-gray-100 dark:border-gray-700 flex items-center justify-between text-xs font-bold">
        <span class="${st.turnIndex === 0 ? 'text-pink-500' : 'text-gray-600 dark:text-gray-300'} truncate max-w-[120px]">
          ${escapeHtml(session.players[0]?.name || "P1")}: <strong>${st.scores[0]}</strong>
        </span>
        <span class="text-[10px] text-gray-400">⚪${wLeft} · ⚫${bLeft}${qLeft ? " · 🔴1" : ""}</span>
        <span class="${st.turnIndex === 1 ? 'text-sky-500' : 'text-gray-600 dark:text-gray-300'} truncate max-w-[120px]">
          <strong>${st.scores[1]}</strong> :${escapeHtml(session.players[1]?.name || "Opponent")}
        </span>
      </div>

      <!-- Canvas Board -->
      <div class="w-full max-w-[356px] aspect-square rounded-2xl overflow-hidden shadow-2xl border-2 border-amber-900 bg-[#5c2e14] touch-none">
        <canvas id="carrom-canvas" width="${SIZE}" height="${SIZE}" class="w-full h-full block"></canvas>
      </div>

      <!-- Striker Position Slider -->
      <div class="w-full bg-white dark:bg-gray-800 rounded-2xl p-3 shadow-sm border border-gray-100 dark:border-gray-700 space-y-2">
        <div class="flex items-center justify-between text-xs font-bold">
          <span class="text-gray-700 dark:text-gray-200 truncate flex-1">${escapeHtml(st.log || "")}</span>
          ${isMyTurn ? '<span class="text-pink-500 shrink-0 ml-2">Your Shot</span>' : ''}
        </div>

        ${isMyTurn ? `
          <div class="flex items-center gap-3">
            <span class="text-[11px] font-bold text-gray-400 shrink-0">Striker:</span>
            <input type="range" id="carrom-striker-slider" min="82" max="318" value="${Math.round(localStrikerX)}"
              class="w-full accent-pink-500 cursor-pointer">
          </div>
          <p class="text-[11px] text-center text-gray-400">Slide to place striker, then <strong>drag back on striker &amp; release</strong> to shoot!</p>
        ` : st.winnerIndex !== null ? `
          <p class="text-center text-xs font-black text-emerald-500">
            ${st.winnerIndex === "draw" ? "Match Draw!" : `🏆 ${escapeHtml(session.players[st.winnerIndex]?.name)} Wins Carrom!`}
          </p>
        ` : `
          <p class="text-center text-xs text-gray-400">
            ${isActive ? `Waiting for ${escapeHtml(session.players[st.turnIndex]?.name)} to shoot...` : "Waiting for opponent to join..."}
          </p>
        `}
      </div>
    </div>
  `;

  const canvas = containerEl.querySelector("#carrom-canvas");
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) return;

  const sy = getBaselineY(Math.max(0, myIndex));
  const staticRender = (aimVector = null) => {
    const coins = (st.coins || []).map((c) => ({ ...c, r: COIN_R }));
    drawCarromBoard(
      ctx,
      coins,
      flipped,
      aimVector,
      isMyTurn ? { x: localStrikerX, y: sy } : null,
      isMyTurn
    );
  };

  // Trigger shot replay animation whenever shotSeq increments
  if ((st.shotSeq || 0) > animState.lastSeq && st.lastShot) {
    animState.lastSeq = st.shotSeq;
    const shot = st.lastShot;
    const sim = simulateCarromShot(shot.coinsBefore || [], shot.strikerX, shot.strikerY, shot.vx, shot.vy, true);
    animState.frames = sim.frames;
    animState.frameIdx = 0;

    if (animState.rafId) cancelAnimationFrame(animState.rafId);
    const step = () => {
      if (animState.frameIdx < animState.frames.length) {
        drawCarromBoard(ctx, animState.frames[animState.frameIdx], flipped, null, null, false);
        animState.frameIdx += 2;
        animState.rafId = requestAnimationFrame(step);
      } else {
        animState.rafId = null;
        staticRender(null);
      }
    };
    step();
  } else {
    staticRender(null);
  }

  const slider = containerEl.querySelector("#carrom-striker-slider");
  if (slider) {
    slider.oninput = (e) => {
      const raw = Number(e.target.value);
      const mapped = flipped ? (SIZE - raw) : raw;
      localStrikerX = resolveClearStrikerX(st.coins || [], mapped, myIndex);
      staticRender(null);
    };
  }

  const pointerToBoard = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    const sx = ((clientX - rect.left) / rect.width) * SIZE;
    const syScreen = ((clientY - rect.top) / rect.height) * SIZE;
    return {
      screenX: sx,
      screenY: syScreen,
      lx: flipped ? SIZE - sx : sx,
      ly: flipped ? SIZE - syScreen : syScreen
    };
  };

  const onDown = (clientX, clientY) => {
    if (!isMyTurn || animState.rafId) return;
    const p = pointerToBoard(clientX, clientY);
    const strikerScreenX = flipped ? SIZE - localStrikerX : localStrikerX;
    const strikerScreenY = flipped ? SIZE - sy : sy;
    if (Math.hypot(p.screenX - strikerScreenX, p.screenY - strikerScreenY) <= 42) {
      aimDrag = { sx: strikerScreenX, sy: strikerScreenY, curX: p.screenX, curY: p.screenY };
    }
  };

  const onMove = (clientX, clientY) => {
    if (!aimDrag) return;
    const p = pointerToBoard(clientX, clientY);
    aimDrag.curX = p.screenX;
    aimDrag.curY = p.screenY;

    const pullX = aimDrag.sx - aimDrag.curX;
    const pullY = aimDrag.sy - aimDrag.curY;
    const mag = Math.min(18, Math.hypot(pullX, pullY) * 0.24);
    const ang = Math.atan2(pullY, pullX);
    staticRender({ vx: Math.cos(ang) * mag, vy: Math.sin(ang) * mag });
  };

  const onUp = () => {
    if (!aimDrag) return;
    const pullScreenX = aimDrag.sx - aimDrag.curX;
    const pullScreenY = aimDrag.sy - aimDrag.curY;
    aimDrag = null;

    const pullDist = Math.hypot(pullScreenX, pullScreenY);
    if (pullDist < 12) {
      staticRender(null);
      return;
    }

    const power = Math.min(17.5, pullDist * 0.24);
    const angScreen = Math.atan2(pullScreenY, pullScreenX);
    const vxScreen = Math.cos(angScreen) * power;
    const vyScreen = Math.sin(angScreen) * power;

    const vx = flipped ? -vxScreen : vxScreen;
    const vy = flipped ? -vyScreen : vyScreen;

    triggerHaptic([18]);
    const res = applyShotResult(st, myIndex, localStrikerX, vx, vy, currentUser.name);
    const winnerUid = res.winnerIndex === 0 || res.winnerIndex === 1
      ? session.players[res.winnerIndex]?.uid
      : (res.winnerIndex === "draw" ? "draw" : null);

    onCommitState({
      state: res.nextState,
      status: res.finished ? "finished" : "active",
      winnerUid
    });
  };

  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    onDown(e.clientX, e.clientY);
  });
  canvas.addEventListener("pointermove", (e) => onMove(e.clientX, e.clientY));
  canvas.addEventListener("pointerup", () => onUp());
  canvas.addEventListener("pointercancel", () => {
    aimDrag = null;
    staticRender(null);
  });
}
