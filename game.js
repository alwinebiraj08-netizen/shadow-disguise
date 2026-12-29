/* ==========================================================================
   Shadow Disguise — Phase 1: Core Engine & Project Foundation
   Pure HTML5 Canvas 2D stealth prototype with zero external dependencies.
   Runs directly in Google Chrome via file:// or any local static HTTP server.
   ========================================================================== */

(() => {
  "use strict";

  // ------------------------------------------------------------------------
  // 1. Constants & Configuration
  // ------------------------------------------------------------------------
  const WORLD = {
    WIDTH: 960,
    HEIGHT: 600,
    TILE: 48,
  };

  const GAME_STATE = {
    TITLE: "title",
    PLAYING: "playing",
    PAUSED: "paused",
    CAUGHT: "caught",
    VICTORY: "victory",
  };

  const PLAYER_CONFIG = {
    RADIUS: 14,
    SPEED_NORMAL: 185,
    SPEED_SNEAK: 100,
    SPEED_DISGUISED: 120,
    DISGUISE_DRAIN_PER_SEC: 26,
    DISGUISE_RECHARGE_PER_SEC: 22,
    DISGUISE_RECHARGE_SHADOW_BONUS: 18,
  };

  const DETECTION_CONFIG = {
    FILL_RATE_EXPOSED: 95,
    FILL_RATE_SHADOW: 28,
    FILL_RATE_DISGUISED: 12,
    DECAY_RATE: 38,
    ALERT_THRESHOLD: 30,
    CAUGHT_THRESHOLD: 100,
  };

  const COLORS = {
    floorBase: "#141b28",
    floorGrid: "rgba(148, 163, 184, 0.055)",
    wallBody: "#1e2738",
    wallTop: "#2c3850",
    wallBorder: "#3a4a68",
    wallShadow: "rgba(3, 6, 14, 0.55)",
    shadowFill: "rgba(5, 8, 18, 0.72)",
    shadowBorder: "rgba(99, 102, 241, 0.28)",
    shadowActiveBorder: "rgba(129, 140, 248, 0.65)",
    goalCore: "#10b981",
    goalGlow: "rgba(16, 185, 129, 0.25)",
    playerNormal: "#38bdf8",
    playerCoat: "#0f172a",
    playerDisguised: "#475569",
    guardBody: "#d97706",
    guardAlert: "#ef4444",
    guardGear: "#1f2937",
  };

  // ------------------------------------------------------------------------
  // 2. Level Layout (Walls, Shadow Zones, Guards, Start & Extraction)
  // ------------------------------------------------------------------------
  function createLevel() {
    return {
      spawn: { x: 88, y: 506 },
      extraction: { x: 874, y: 98, radius: 26 },
      walls: [
        // Outer perimeter
        { x: 0, y: 0, w: 960, h: 24 },
        { x: 0, y: 576, w: 960, h: 24 },
        { x: 0, y: 0, w: 24, h: 600 },
        { x: 936, y: 0, w: 24, h: 600 },

        // Interior architectural cover blocks
        { x: 180, y: 390, w: 150, h: 36 },
        { x: 180, y: 150, w: 42, h: 145 },
        { x: 350, y: 150, w: 185, h: 38 },
        { x: 420, y: 295, w: 120, h: 110 },
        { x: 640, y: 110, w: 38, h: 170 },
        { x: 640, y: 385, w: 165, h: 38 },
        { x: 760, y: 215, w: 92, h: 38 },
      ],
      shadowZones: [
        { x: 44, y: 430, w: 116, h: 124 },
        { x: 240, y: 206, w: 130, h: 98 },
        { x: 212, y: 446, w: 146, h: 100 },
        { x: 430, y: 428, w: 140, h: 114 },
        { x: 560, y: 46, w: 66, h: 140 },
        { x: 696, y: 440, w: 150, h: 110 },
        { x: 696, y: 274, w: 122, h: 92 },
      ],
      guards: [
        {
          id: "G-1",
          waypoints: [
            { x: 95, y: 92 },
            { x: 585, y: 92 },
            { x: 585, y: 242 },
            { x: 285, y: 242 },
            { x: 285, y: 92 },
          ],
          speed: 82,
          visionRange: 215,
          visionAngle: Math.PI / 3.1,
          waitTime: 0.7,
        },
        {
          id: "G-2",
          waypoints: [
            { x: 385, y: 505 },
            { x: 600, y: 505 },
            { x: 600, y: 240 },
            { x: 385, y: 240 },
          ],
          speed: 88,
          visionRange: 205,
          visionAngle: Math.PI / 3.2,
          waitTime: 0.65,
        },
        {
          id: "G-3",
          waypoints: [
            { x: 882, y: 505 },
            { x: 882, y: 178 },
            { x: 720, y: 178 },
            { x: 720, y: 76 },
            { x: 810, y: 76 },
            { x: 720, y: 76 },
            { x: 720, y: 178 },
            { x: 882, y: 178 },
          ],
          speed: 78,
          visionRange: 200,
          visionAngle: Math.PI / 3.2,
          waitTime: 0.75,
        },
      ],
    };
  }

  // ------------------------------------------------------------------------
  // 3. Geometry & Collision Helpers
  // ------------------------------------------------------------------------
  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function pointInRect(px, py, r) {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  function resolveCircleWallCollisions(entity, walls) {
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      const closestX = clamp(entity.x, w.x, w.x + w.w);
      const closestY = clamp(entity.y, w.y, w.y + w.h);
      const dx = entity.x - closestX;
      const dy = entity.y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < entity.radius * entity.radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const overlap = entity.radius - dist;
          entity.x += (dx / dist) * overlap;
          entity.y += (dy / dist) * overlap;
        } else {
          // Fallback push out if center is inside rect
          const leftPen = entity.x - w.x;
          const rightPen = w.x + w.w - entity.x;
          const topPen = entity.y - w.y;
          const bottomPen = w.y + w.h - entity.y;
          const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
          if (minPen === leftPen) entity.x = w.x - entity.radius;
          else if (minPen === rightPen) entity.x = w.x + w.w + entity.radius;
          else if (minPen === topPen) entity.y = w.y - entity.radius;
          else entity.y = w.y + w.h + entity.radius;
        }
      }
    }
  }

  function normalizeAngle(angle) {
    while (angle > Math.PI) angle -= Math.PI * 2;
    while (angle < -Math.PI) angle += Math.PI * 2;
    return angle;
  }

  function angleDiff(a, b) {
    return normalizeAngle(b - a);
  }

  function lerpAngle(current, target, maxStep) {
    const diff = angleDiff(current, target);
    if (Math.abs(diff) <= maxStep) return target;
    return current + Math.sign(diff) * maxStep;
  }

  // Ray-AABB intersection returning distance t in [0, maxDist]
  function castRayAgainstRect(ox, oy, dx, dy, maxDist, r) {
    const invDx = dx !== 0 ? 1 / dx : Infinity;
    const invDy = dy !== 0 ? 1 / dy : Infinity;

    const t1 = (r.x - ox) * invDx;
    const t2 = (r.x + r.w - ox) * invDx;
    const t3 = (r.y - oy) * invDy;
    const t4 = (r.y + r.h - oy) * invDy;

    const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4));
    const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4));

    if (tmax < 0 || tmin > tmax || tmin > maxDist) return maxDist;
    return tmin >= 0 ? tmin : maxDist;
  }

  function castRay(ox, oy, angle, maxDist, walls) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let closest = maxDist;

    for (let i = 0; i < walls.length; i++) {
      const hit = castRayAgainstRect(ox, oy, dx, dy, closest, walls[i]);
      if (hit < closest) closest = hit;
    }

    return closest;
  }

  function hasLineOfSight(ax, ay, bx, by, walls) {
    const dx = bx - ax;
    const dy = by - ay;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return true;

    const angle = Math.atan2(dy, dx);
    const hitDist = castRay(ax, ay, angle, dist, walls);
    return hitDist >= dist - 2;
  }

  // ------------------------------------------------------------------------
  // 4. Input Manager
  // ------------------------------------------------------------------------
  class InputManager {
    constructor(canvas) {
      this.keys = new Set();
      this.canvas = canvas;
      this.onDisguiseToggle = null;
      this.onPauseToggle = null;
      this.onRestart = null;
      this.onConfirm = null;

      window.addEventListener("keydown", (e) => this.handleKeyDown(e));
      window.addEventListener("keyup", (e) => this.handleKeyUp(e));
      window.addEventListener("blur", () => this.keys.clear());
    }

    handleKeyDown(event) {
      const code = event.code;
      const isGameKey = [
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "Space",
      ].includes(code);

      if (isGameKey) {
        event.preventDefault();
      }

      const wasDown = this.keys.has(code);
      this.keys.add(code);

      if (wasDown) return;

      if (code === "Space" || code === "KeyE") {
        if (this.onDisguiseToggle) this.onDisguiseToggle();
      } else if (code === "KeyP" || code === "Escape") {
        if (this.onPauseToggle) this.onPauseToggle();
      } else if (code === "KeyR") {
        if (this.onRestart) this.onRestart();
      } else if (code === "Enter") {
        if (this.onConfirm) this.onConfirm();
      }
    }

    handleKeyUp(event) {
      this.keys.delete(event.code);
    }

    getMoveVector() {
      let x = 0;
      let y = 0;

      if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) y -= 1;
      if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) y += 1;
      if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) x -= 1;
      if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) x += 1;

      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.SQRT2;
        x *= inv;
        y *= inv;
      }

      return { x, y };
    }

    isSneaking() {
      return this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");
    }
  }

  // ------------------------------------------------------------------------
  // 5. Entities & Simulation Helpers
  // ------------------------------------------------------------------------
  function createPlayer(spawn) {
    return {
      x: spawn.x,
      y: spawn.y,
      radius: PLAYER_CONFIG.RADIUS,
      angle: -Math.PI / 4,
      sneaking: false,
      inShadow: true,
      disguised: false,
      disguiseEnergy: 100,
      moving: false,
      pulse: 0,
    };
  }

  function createGuards(defs) {
    return defs.map((def) => {
      const start = def.waypoints[0];
      const next = def.waypoints[1] || start;
      return {
        id: def.id,
        waypoints: def.waypoints.map((p) => ({ x: p.x, y: p.y })),
        waypointIndex: 1 % def.waypoints.length,
        x: start.x,
        y: start.y,
        radius: 15,
        angle: Math.atan2(next.y - start.y, next.x - start.x),
        speed: def.speed,
        visionRange: def.visionRange,
        visionAngle: def.visionAngle,
        waitTime: def.waitTime,
        waitTimer: 0,
        seesPlayer: false,
        suspicion: 0,
      };
    });
  }

  // ------------------------------------------------------------------------
  // 6. Main Game Controller
  // ------------------------------------------------------------------------
  class ShadowDisguiseGame {
    constructor() {
      this.canvas = document.getElementById("gameCanvas");
      this.ctx = this.canvas.getContext("2d");

      // DOM elements
      this.ui = {
        statusBadge: document.getElementById("statusBadge"),
        disguiseBar: document.getElementById("disguiseBar"),
        alertBar: document.getElementById("alertBar"),
        titleOverlay: document.getElementById("titleOverlay"),
        pauseOverlay: document.getElementById("pauseOverlay"),
        endOverlay: document.getElementById("endOverlay"),
        endEyebrow: document.getElementById("endEyebrow"),
        endTitle: document.getElementById("endTitle"),
        endCopy: document.getElementById("endCopy"),
        endStats: document.getElementById("endStats"),
        startBtn: document.getElementById("startBtn"),
        resumeBtn: document.getElementById("resumeBtn"),
        pauseBtn: document.getElementById("pauseBtn"),
        restartBtn: document.getElementById("restartBtn"),
        pauseRestartBtn: document.getElementById("pauseRestartBtn"),
        retryBtn: document.getElementById("retryBtn"),
      };

      this.input = new InputManager(this.canvas);
      this.state = GAME_STATE.TITLE;
      this.level = createLevel();
      this.player = createPlayer(this.level.spawn);
      this.guards = createGuards(this.level.guards);
      this.alertLevel = 0;
      this.elapsedTime = 0;
      this.globalTime = 0;
      this.lastFrameTime = 0;
      this.rafId = null;

      // Offscreen subtle noise/grain canvas optional, keep simple & crisp
      this.bindEvents();
      this.setupCanvasResolution();
      this.syncUI();
      this.render();
      this.startLoop();
    }

    bindEvents() {
      window.addEventListener("resize", () => this.setupCanvasResolution());

      this.ui.startBtn.addEventListener("click", () => this.startMission());
      this.ui.resumeBtn.addEventListener("click", () => this.togglePause());
      this.ui.pauseBtn.addEventListener("click", () => this.togglePause());
      this.ui.restartBtn.addEventListener("click", () => this.restartMission());
      this.ui.pauseRestartBtn.addEventListener("click", () => this.restartMission());
      this.ui.retryBtn.addEventListener("click", () => this.restartMission());

      this.input.onDisguiseToggle = () => {
        if (this.state === GAME_STATE.PLAYING) {
          this.toggleDisguise();
        } else if (this.state === GAME_STATE.TITLE) {
          this.startMission();
        }
      };

      this.input.onPauseToggle = () => {
        if (this.state === GAME_STATE.PLAYING || this.state === GAME_STATE.PAUSED) {
          this.togglePause();
        }
      };

      this.input.onRestart = () => {
        if (this.state !== GAME_STATE.TITLE) {
          this.restartMission();
        }
      };

      this.input.onConfirm = () => {
        if (this.state === GAME_STATE.TITLE) this.startMission();
        else if (this.state === GAME_STATE.CAUGHT || this.state === GAME_STATE.VICTORY) {
          this.restartMission();
        } else if (this.state === GAME_STATE.PAUSED) {
          this.togglePause();
        }
      };
    }

    setupCanvasResolution() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = WORLD.WIDTH * dpr;
      this.canvas.height = WORLD.HEIGHT * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resetWorld() {
      this.level = createLevel();
      this.player = createPlayer(this.level.spawn);
      this.guards = createGuards(this.level.guards);
      this.alertLevel = 0;
      this.elapsedTime = 0;
    }

    startMission() {
      this.resetWorld();
      this.state = GAME_STATE.PLAYING;
      this.canvas.focus();
      this.syncUI();
    }

    restartMission() {
      this.resetWorld();
      this.state = GAME_STATE.PLAYING;
      this.canvas.focus();
      this.syncUI();
    }

    togglePause() {
      if (this.state === GAME_STATE.PLAYING) {
        this.state = GAME_STATE.PAUSED;
      } else if (this.state === GAME_STATE.PAUSED) {
        this.state = GAME_STATE.PLAYING;
        this.canvas.focus();
      }
      this.syncUI();
    }

    toggleDisguise() {
      if (this.player.disguised) {
        this.player.disguised = false;
      } else if (this.player.disguiseEnergy >= 18) {
        this.player.disguised = true;
      }
    }

    startLoop() {
      this.lastFrameTime = performance.now();
      const tick = (now) => {
        const rawDt = (now - this.lastFrameTime) / 1000;
        this.lastFrameTime = now;
        const dt = Math.min(rawDt, 0.05); // clamp dt for tab switches

        this.globalTime += dt;

        if (this.state === GAME_STATE.PLAYING) {
          this.update(dt);
        }

        this.render();
        this.syncUI();
        this.rafId = requestAnimationFrame(tick);
      };

      this.rafId = requestAnimationFrame(tick);
    }

    // ----------------------------------------------------------------------
    // Simulation Update
    // ----------------------------------------------------------------------
    update(dt) {
      this.elapsedTime += dt;
      this.updatePlayer(dt);
      this.updateGuards(dt);
      this.updateDetection(dt);
      this.checkExtraction();
    }

    updatePlayer(dt) {
      const p = this.player;
      const move = this.input.getMoveVector();
      p.sneaking = this.input.isSneaking();
      p.moving = move.x !== 0 || move.y !== 0;

      // Determine movement speed
      let speed = PLAYER_CONFIG.SPEED_NORMAL;
      if (p.disguised) speed = PLAYER_CONFIG.SPEED_DISGUISED;
      else if (p.sneaking) speed = PLAYER_CONFIG.SPEED_SNEAK;

      if (p.moving) {
        p.x += move.x * speed * dt;
        p.y += move.y * speed * dt;
        const targetAngle = Math.atan2(move.y, move.x);
        p.angle = lerpAngle(p.angle, targetAngle, 14 * dt);
      }

      resolveCircleWallCollisions(p, this.level.walls);

      // Keep inside bounds defensively
      p.x = clamp(p.x, p.radius + 24, WORLD.WIDTH - p.radius - 24);
      p.y = clamp(p.y, p.radius + 24, WORLD.HEIGHT - p.radius - 24);

      // Check shadow zone concealment
      p.inShadow = this.level.shadowZones.some((zone) => pointInRect(p.x, p.y, zone));

      // Update disguise energy
      if (p.disguised) {
        const drainRate = p.inShadow
          ? PLAYER_CONFIG.DISGUISE_DRAIN_PER_SEC * 0.45
          : PLAYER_CONFIG.DISGUISE_DRAIN_PER_SEC;
        p.disguiseEnergy = Math.max(0, p.disguiseEnergy - drainRate * dt);
        if (p.disguiseEnergy <= 0) {
          p.disguised = false;
        }
      } else {
        const recharge =
          PLAYER_CONFIG.DISGUISE_RECHARGE_PER_SEC +
          (p.inShadow ? PLAYER_CONFIG.DISGUISE_RECHARGE_SHADOW_BONUS : 0);
        p.disguiseEnergy = Math.min(100, p.disguiseEnergy + recharge * dt);
      }

      p.pulse += dt * 3.5;
    }

    updateGuards(dt) {
      const p = this.player;

      for (let i = 0; i < this.guards.length; i++) {
        const g = this.guards[i];

        if (g.waitTimer > 0) {
          g.waitTimer -= dt;
        } else {
          const target = g.waypoints[g.waypointIndex];
          const dx = target.x - g.x;
          const dy = target.y - g.y;
          const dist = Math.hypot(dx, dy);

          if (dist < 6) {
            g.waypointIndex = (g.waypointIndex + 1) % g.waypoints.length;
            g.waitTimer = g.waitTime;
          } else {
            const targetAngle = Math.atan2(dy, dx);
            g.angle = lerpAngle(g.angle, targetAngle, 5.2 * dt);
            g.x += (dx / dist) * g.speed * dt;
            g.y += (dy / dist) * g.speed * dt;
          }
        }

        // Vision check against player
        const toPlayerX = p.x - g.x;
        const toPlayerY = p.y - g.y;
        const playerDist = Math.hypot(toPlayerX, toPlayerY);

        // Shadows slightly shorten effective detection range
        let effectiveRange = g.visionRange;
        if (p.inShadow) effectiveRange *= 0.72;
        if (p.disguised) effectiveRange *= 0.65;

        const angleToPlayer = Math.atan2(toPlayerY, toPlayerX);
        const withinCone =
          Math.abs(angleDiff(g.angle, angleToPlayer)) <= g.visionAngle * 0.5;
        const withinRange = playerDist <= effectiveRange;

        g.seesPlayer =
          withinCone &&
          withinRange &&
          hasLineOfSight(g.x, g.y, p.x, p.y, this.level.walls);

        // Direct collision touch with guard always alerts rapidly
        if (playerDist < g.radius + p.radius + 4) {
          g.seesPlayer = true;
        }

        if (g.seesPlayer) {
          g.suspicion = Math.min(1, g.suspicion + dt * 2.5);
          // Turn gently toward player when suspicious
          g.angle = lerpAngle(g.angle, angleToPlayer, 2.2 * dt);
        } else {
          g.suspicion = Math.max(0, g.suspicion - dt * 1.4);
        }
      }
    }

    updateDetection(dt) {
      const p = this.player;
      const anySeeing = this.guards.some((g) => g.seesPlayer);

      if (anySeeing) {
        let rate = DETECTION_CONFIG.FILL_RATE_EXPOSED;
        if (p.disguised) rate = DETECTION_CONFIG.FILL_RATE_DISGUISED;
        else if (p.inShadow) rate = DETECTION_CONFIG.FILL_RATE_SHADOW;

        // Moving quickly increases exposure
        if (p.moving && !p.sneaking && !p.disguised) {
          rate *= 1.25;
        }

        this.alertLevel = Math.min(100, this.alertLevel + rate * dt);
      } else {
        this.alertLevel = Math.max(
          0,
          this.alertLevel - DETECTION_CONFIG.DECAY_RATE * dt
        );
      }

      if (this.alertLevel >= DETECTION_CONFIG.CAUGHT_THRESHOLD) {
        this.state = GAME_STATE.CAUGHT;
      }
    }

    checkExtraction() {
      const goal = this.level.extraction;
      const dist = Math.hypot(this.player.x - goal.x, this.player.y - goal.y);
      if (dist <= goal.radius + this.player.radius * 0.5) {
        this.state = GAME_STATE.VICTORY;
      }
    }

    // ----------------------------------------------------------------------
    // HUD / Overlay Synchronization
    // ----------------------------------------------------------------------
    syncUI() {
      this.ui.disguiseBar.style.width = `${Math.round(this.player.disguiseEnergy)}%`;
      this.ui.alertBar.style.width = `${Math.round(this.alertLevel)}%`;

      const badge = this.ui.statusBadge;
      badge.className = "status-badge";

      if (this.state === GAME_STATE.TITLE) {
        badge.textContent = "Standby";
        badge.classList.add("status-hidden");
      } else if (this.state === GAME_STATE.CAUGHT) {
        badge.textContent = "Detected";
        badge.classList.add("status-detected");
      } else if (this.state === GAME_STATE.VICTORY) {
        badge.textContent = "Extracted";
        badge.classList.add("status-disguised");
      } else if (this.alertLevel >= DETECTION_CONFIG.ALERT_THRESHOLD) {
        badge.textContent = "Alert!";
        badge.classList.add("status-alert");
      } else if (this.player.disguised) {
        badge.textContent = "Disguised";
        badge.classList.add("status-disguised");
      } else if (this.player.inShadow) {
        badge.textContent = "In Shadow";
        badge.classList.add("status-hidden");
      } else {
        badge.textContent = "Exposed";
        badge.classList.add("status-exposed");
      }

      this.setOverlayVisibility(this.ui.titleOverlay, this.state === GAME_STATE.TITLE);
      this.setOverlayVisibility(this.ui.pauseOverlay, this.state === GAME_STATE.PAUSED);

      const isEnd = this.state === GAME_STATE.CAUGHT || this.state === GAME_STATE.VICTORY;
      this.setOverlayVisibility(this.ui.endOverlay, isEnd);

      if (this.state === GAME_STATE.CAUGHT) {
        this.ui.endEyebrow.textContent = "Compromised";
        this.ui.endTitle.textContent = "Spotted";
        this.ui.endCopy.textContent =
          "A guard locked onto your silhouette before you could slip away.";
        this.ui.endStats.textContent = `Time survived: ${this.elapsedTime.toFixed(1)}s`;
      } else if (this.state === GAME_STATE.VICTORY) {
        this.ui.endEyebrow.textContent = "Mission Complete";
        this.ui.endTitle.textContent = "Extracted";
        this.ui.endCopy.textContent =
          "Clean entry, clean exit. The compound never knew you were there.";
        this.ui.endStats.textContent = `Clear time: ${this.elapsedTime.toFixed(1)}s  |  Peak alert: ${Math.round(this.alertLevel)}%`;
      }

      this.ui.pauseBtn.disabled =
        this.state !== GAME_STATE.PLAYING && this.state !== GAME_STATE.PAUSED;
      this.ui.pauseBtn.textContent =
        this.state === GAME_STATE.PAUSED ? "Resume" : "Pause";
    }

    setOverlayVisibility(el, visible) {
      el.classList.toggle("hidden", !visible);
      el.setAttribute("aria-hidden", String(!visible));
    }

    // ----------------------------------------------------------------------
    // Canvas Rendering
    // ----------------------------------------------------------------------
    render() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, WORLD.WIDTH, WORLD.HEIGHT);

      this.drawFloor(ctx);
      this.drawShadowZones(ctx);
      this.drawExtraction(ctx);
      this.drawGuardVisionCones(ctx);
      this.drawWalls(ctx);
      this.drawGuards(ctx);
      this.drawPlayer(ctx);
      this.drawVignette(ctx);
    }

    drawFloor(ctx) {
      ctx.fillStyle = COLORS.floorBase;
      ctx.fillRect(0, 0, WORLD.WIDTH, WORLD.HEIGHT);

      // Architectural moonlight radial wash near extraction corridor
      const light = ctx.createRadialGradient(
        WORLD.WIDTH * 0.56,
        WORLD.HEIGHT * 0.34,
        40,
        WORLD.WIDTH * 0.56,
        WORLD.HEIGHT * 0.34,
        520
      );
      light.addColorStop(0, "rgba(56, 189, 248, 0.08)");
      light.addColorStop(0.6, "rgba(30, 41, 59, 0.04)");
      light.addColorStop(1, "rgba(6, 9, 18, 0.25)");
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, WORLD.WIDTH, WORLD.HEIGHT);

      // Subtle floor tile grid
      ctx.strokeStyle = COLORS.floorGrid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = WORLD.TILE; x < WORLD.WIDTH; x += WORLD.TILE) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, WORLD.HEIGHT);
      }
      for (let y = WORLD.TILE; y < WORLD.HEIGHT; y += WORLD.TILE) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(WORLD.WIDTH, y + 0.5);
      }
      ctx.stroke();
    }

    drawShadowZones(ctx) {
      const p = this.player;
      for (let i = 0; i < this.level.shadowZones.length; i++) {
        const z = this.level.shadowZones[i];
        const playerInside = pointInRect(p.x, p.y, z) && this.state === GAME_STATE.PLAYING;

        ctx.save();
        ctx.fillStyle = COLORS.shadowFill;
        ctx.beginPath();
        ctx.roundRect(z.x, z.y, z.w, z.h, 8);
        ctx.fill();

        // Diagonal stealth hatch lines inside shadow pool
        ctx.clip();
        ctx.strokeStyle = "rgba(99, 102, 241, 0.065)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let offset = -z.h; offset < z.w + z.h; offset += 16) {
          ctx.moveTo(z.x + offset, z.y);
          ctx.lineTo(z.x + offset - z.h * 0.55, z.y + z.h);
        }
        ctx.stroke();
        ctx.restore();

        // Soft border highlighting active concealment
        ctx.strokeStyle = playerInside ? COLORS.shadowActiveBorder : COLORS.shadowBorder;
        ctx.lineWidth = playerInside ? 1.75 : 1;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.roundRect(z.x, z.y, z.w, z.h, 8);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    drawExtraction(ctx) {
      const goal = this.level.extraction;
      const pulse = 0.5 + 0.5 * Math.sin(this.globalTime * 3.4);

      // Ambient pulse halo
      const outerRadius = goal.radius + 10 + pulse * 8;
      const grad = ctx.createRadialGradient(
        goal.x,
        goal.y,
        4,
        goal.x,
        goal.y,
        outerRadius
      );
      grad.addColorStop(0, "rgba(16, 185, 129, 0.42)");
      grad.addColorStop(1, "rgba(16, 185, 129, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(goal.x, goal.y, outerRadius, 0, Math.PI * 2);
      ctx.fill();

      // Rotating dashed beacon ring
      ctx.save();
      ctx.translate(goal.x, goal.y);
      ctx.rotate(this.globalTime * 0.6);
      ctx.strokeStyle = COLORS.goalCore;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, goal.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Inner emblem
      ctx.fillStyle = COLORS.goalCore;
      ctx.beginPath();
      ctx.arc(goal.x, goal.y, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = "600 10px 'Cascadia Code', Consolas, monospace";
      ctx.fillStyle = "#6ee7b7";
      ctx.textAlign = "center";
      ctx.fillText("EXIT", goal.x, goal.y + goal.radius + 16);
    }

    drawGuardVisionCones(ctx) {
      const rayCount = 34;

      for (let i = 0; i < this.guards.length; i++) {
        const g = this.guards[i];
        const halfFov = g.visionAngle * 0.5;
        const startAngle = g.angle - halfFov;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(g.x, g.y);

        for (let r = 0; r <= rayCount; r++) {
          const t = r / rayCount;
          const angle = startAngle + t * g.visionAngle;
          const dist = castRay(g.x, g.y, angle, g.visionRange, this.level.walls);
          ctx.lineTo(g.x + Math.cos(angle) * dist, g.y + Math.sin(angle) * dist);
        }
        ctx.closePath();

        const grad = ctx.createRadialGradient(g.x, g.y, 10, g.x, g.y, g.visionRange);
        if (g.seesPlayer || this.alertLevel >= DETECTION_CONFIG.ALERT_THRESHOLD) {
          grad.addColorStop(0, "rgba(239, 68, 68, 0.34)");
          grad.addColorStop(0.75, "rgba(245, 158, 11, 0.14)");
          grad.addColorStop(1, "rgba(239, 68, 68, 0)");
        } else {
          grad.addColorStop(0, "rgba(245, 158, 11, 0.25)");
          grad.addColorStop(0.75, "rgba(245, 158, 11, 0.09)");
          grad.addColorStop(1, "rgba(245, 158, 11, 0)");
        }

        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();
      }
    }

    drawWalls(ctx) {
      // Soft drop shadow beneath walls first
      ctx.fillStyle = COLORS.wallShadow;
      for (let i = 0; i < this.level.walls.length; i++) {
        const w = this.level.walls[i];
        ctx.fillRect(w.x + 5, w.y + 6, w.w, w.h);
      }

      // Main architectural walls with crisp top bevel
      for (let i = 0; i < this.level.walls.length; i++) {
        const w = this.level.walls[i];
        ctx.fillStyle = COLORS.wallBody;
        ctx.fillRect(w.x, w.y, w.w, w.h);

        ctx.fillStyle = COLORS.wallTop;
        ctx.fillRect(w.x + 2, w.y + 2, w.w - 4, Math.max(2, w.h - 7));

        ctx.strokeStyle = COLORS.wallBorder;
        ctx.lineWidth = 1;
        ctx.strokeRect(w.x + 0.5, w.y + 0.5, w.w - 1, w.h - 1);
      }
    }

    drawGuards(ctx) {
      for (let i = 0; i < this.guards.length; i++) {
        const g = this.guards[i];
        ctx.save();
        ctx.translate(g.x, g.y);

        // Ground shadow
        ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
        ctx.beginPath();
        ctx.arc(2, 4, g.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(g.angle);

        // Shoulders
        ctx.fillStyle = COLORS.guardGear;
        ctx.beginPath();
        ctx.roundRect(-9, -15, 16, 30, 7);
        ctx.fill();

        // Helmet / torso core
        ctx.fillStyle = g.seesPlayer ? COLORS.guardAlert : COLORS.guardBody;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();

        // Flashlight barrel
        ctx.fillStyle = "#fde68a";
        ctx.fillRect(8, -2.5, 9, 5);

        ctx.restore();

        // Suspicion marker above guard
        if (g.suspicion > 0.1) {
          ctx.font = "700 13px 'Segoe UI', sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = g.seesPlayer ? "#f87171" : "#fbbf24";
          ctx.fillText(g.seesPlayer ? "!" : "?", g.x, g.y - 22);
        }
      }
    }

    drawPlayer(ctx) {
      const p = this.player;
      ctx.save();
      ctx.translate(p.x, p.y);

      // Disguise shimmer ring
      if (p.disguised) {
        const ringR = p.radius + 7 + Math.sin(p.pulse) * 2;
        ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (p.inShadow) {
        ctx.strokeStyle = "rgba(129, 140, 248, 0.42)";
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius + 5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Reduce visual alpha slightly when blended into shadows or disguised
      ctx.globalAlpha = p.disguised ? 0.58 : p.inShadow ? 0.8 : 1;

      // Ground shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
      ctx.beginPath();
      ctx.arc(2, 4, p.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(p.angle);

      // Trench-coat shoulders silhouette
      ctx.fillStyle = p.disguised ? "#1e293b" : COLORS.playerCoat;
      ctx.strokeStyle = p.disguised ? "#64748b" : "#334155";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-10, -14, 18, 28, 8);
      ctx.fill();
      ctx.stroke();

      // Hood / head
      ctx.fillStyle = p.disguised ? "#334155" : "#1e293b";
      ctx.beginPath();
      ctx.arc(1, 0, 9.5, 0, Math.PI * 2);
      ctx.fill();

      // Signature visor eyes
      ctx.fillStyle = p.disguised ? "#94a3b8" : COLORS.playerNormal;
      ctx.fillRect(6.5, -4.5, 3, 3);
      ctx.fillRect(6.5, 1.5, 3, 3);

      ctx.restore();
    }

    drawVignette(ctx) {
      const grad = ctx.createRadialGradient(
        WORLD.WIDTH * 0.5,
        WORLD.HEIGHT * 0.5,
        WORLD.HEIGHT * 0.36,
        WORLD.WIDTH * 0.5,
        WORLD.HEIGHT * 0.5,
        WORLD.WIDTH * 0.64
      );
      grad.addColorStop(0, "rgba(0, 0, 0, 0)");
      grad.addColorStop(1, "rgba(2, 4, 10, 0.5)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, WORLD.WIDTH, WORLD.HEIGHT);
    }
  }

  // Boot once DOM is ready
  window.addEventListener("DOMContentLoaded", () => {
    window.shadowDisguise = new ShadowDisguiseGame();
  });
})();
