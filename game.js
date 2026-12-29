/* ==========================================================================
   Shadow Disguise — Phase 20: Stealth Scoring & Undetected Bonus System
   Pure HTML5 Canvas 2D stealth game with Main Menu, Playing, Paused,
   Level Completed, Game Over, and Victory states, plus functional
   Resume, Restart, Next Level, and Main Menu controls.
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
    BORDER: 24,
  };

  const GAME_STATE = {
    MAIN_MENU: "main_menu",
    PLAYING: "playing",
    PAUSED: "paused",
    LEVEL_COMPLETE: "level_complete",
    GAME_OVER: "game_over",
    VICTORY: "victory",
  };

  const TOTAL_LEVELS = 4;

  const PLAYER_CONFIG = {
    RADIUS: 14,
    SPEED_NORMAL: 190,
    SPEED_SNEAK: 102,
    SPEED_DISGUISED: 124,
    ACCEL: 1450,
    DECEL: 1750,
    COLLISION_SUBSTEPS: 2,
    COLLISION_PASSES: 3,
    HIDE_TRANSITION_SPEED: 7.5,
    REVEAL_TRANSITION_SPEED: 12.5,
    LIGHT_TRANSITION_SPEED: 10.5,
    HIDDEN_MIN_ALPHA: 0.24,
    DISGUISE_DRAIN_PER_SEC: 26,
    DISGUISE_RECHARGE_PER_SEC: 22,
    DISGUISE_RECHARGE_SHADOW_BONUS: 18,
  };

  const DETECTION_CONFIG = {
    FILL_RATE_EXPOSED: 86,
    FILL_RATE_LIT: 126,
    FILL_RATE_SHADOW: 26,
    FILL_RATE_DISGUISED: 12,
    DECAY_RATE: 38,
    ALERT_THRESHOLD: 30,
    CAUGHT_THRESHOLD: 100,
  };

  const LIGHTING_CONFIG = {
    AMBIENT_DARKNESS: "rgba(4, 7, 18, 0.58)",
    SHADOW_EXTRA_DARKNESS: "rgba(2, 4, 12, 0.62)",
    LAMP_RAY_SAMPLES: 72,
    SPOTLIGHT_RAY_SAMPLES: 32,
  };

  const COLORS = {
    floorBase: "#131926",
    floorTileAlt: "#161d2c",
    floorSeam: "rgba(5, 8, 15, 0.55)",
    floorHighlight: "rgba(148, 163, 184, 0.04)",
    wallFacade: "#131a27",
    wallTop: "#28344b",
    wallTopInner: "#32405c",
    wallRim: "#4d6185",
    wallSeam: "rgba(8, 12, 22, 0.48)",
    wallShadow: "rgba(2, 5, 12, 0.56)",
    shadowCore: "rgba(4, 7, 16, 0.78)",
    shadowEdge: "rgba(10, 15, 32, 0.45)",
    shadowBorder: "rgba(99, 102, 241, 0.28)",
    shadowActiveBorder: "rgba(129, 140, 248, 0.78)",
    goalCore: "#10b981",
    playerVisor: "#38bdf8",
    playerCoat: "#0f172a",
    guardBody: "#d97706",
    guardAlert: "#ef4444",
    guardGear: "#1e293b",
  };

  // Deterministic PRNG for procedural floor grain & wear (no flicker on resize)
  function createRng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // ------------------------------------------------------------------------
  // 2. Level Layout (Walls, Obstacles, Shadow Zones, Lighting, Guards)
  // ------------------------------------------------------------------------
  function createLevel(levelNumber = 1) {
    if (levelNumber === 4) {
      return {
        number: 4,
        sector: "OMEGA-CORE",
        timeLimit: 75,
        spawn: { x: 80, y: 512 },
        extraction: { x: 880, y: 88, radius: 24 },
        intelNodes: [
          { id: "I-1", x: 145, y: 120, collected: false, pulse: 0.2 },
          { id: "I-2", x: 480, y: 300, collected: false, pulse: 1.9 },
          { id: "I-3", x: 830, y: 490, collected: false, pulse: 3.7 },
        ],
        walls: [
          { x: 0, y: 0, w: 960, h: 24 },
          { x: 0, y: 576, w: 960, h: 24 },
          { x: 0, y: 0, w: 24, h: 600 },
          { x: 936, y: 0, w: 24, h: 600 },
          // Shifting security walls
          { x: 220, y: 120, w: 34, h: 165, baseX: 220, baseY: 120, moveX: 0, moveY: 95, moveSpeed: 0.9, phase: 0.0 },
          { x: 430, y: 370, w: 150, h: 32, baseX: 430, baseY: 370, moveX: 95, moveY: 0, moveSpeed: 0.95, phase: 1.2 },
          { x: 660, y: 130, w: 34, h: 170, baseX: 660, baseY: 130, moveX: 0, moveY: 105, moveSpeed: 0.85, phase: 2.5 },
        ],
        obstacles: [
          // Shifting cover obstacles
          { x: 130, y: 340, w: 46, h: 38, type: "crate", baseX: 130, baseY: 340, moveX: 60, moveY: 0, moveSpeed: 1.0, phase: 0.4 },
          { x: 455, y: 160, w: 56, h: 30, type: "console", baseX: 455, baseY: 160, moveX: 0, moveY: 75, moveSpeed: 0.95, phase: 1.8 },
          { x: 745, y: 350, w: 44, h: 44, type: "pillar", baseX: 745, baseY: 350, moveX: 55, moveY: 0, moveSpeed: 0.9, phase: 3.0 },
        ],
        shadowZones: [
          // Narrow tactical shadow zones
          { x: 44, y: 450, w: 74, h: 92 },
          { x: 145, y: 205, w: 56, h: 72, baseX: 145, baseY: 205, moveX: 0, moveY: 65, moveSpeed: 0.75, phase: 0.5 },
          { x: 330, y: 465, w: 76, h: 52, baseX: 330, baseY: 465, moveX: 70, moveY: 0, moveSpeed: 0.8, phase: 1.6 },
          { x: 340, y: 65, w: 74, h: 52, baseX: 340, baseY: 65, moveX: 75, moveY: 0, moveSpeed: 0.78, phase: 2.8 },
          { x: 555, y: 245, w: 56, h: 72, baseX: 555, baseY: 245, moveX: 0, moveY: 80, moveSpeed: 0.82, phase: 1.0 },
          { x: 760, y: 205, w: 58, h: 70, baseX: 760, baseY: 205, moveX: 45, moveY: 0, moveSpeed: 0.85, phase: 3.4 },
        ],
        lamps: [
          { x: 195, y: 86, radius: 135, tint: "251, 191, 36", intensity: 0.23, flicker: 0.1, phase: 0.2 },
          {
            x: 420, y: 275, baseX: 420, baseY: 275, moveX: 105, moveY: 0, moveSpeed: 1.0,
            radius: 140, tint: "186, 230, 253", intensity: 0.23, flicker: 0.06, phase: 1.3,
          },
          {
            x: 785, y: 440, baseX: 785, baseY: 440, moveX: 0, moveY: 95, moveSpeed: 0.95,
            radius: 135, tint: "245, 158, 11", intensity: 0.23, flicker: 0.1, phase: 2.7,
          },
        ],
        spotlights: [
          {
            x: 320, y: 30, baseAngle: Math.PI * 0.5, sweepArc: Math.PI * 0.32,
            sweepSpeed: 1.0, range: 235, fov: Math.PI / 5, tint: "253, 230, 138",
            phase: 0.5, angle: Math.PI * 0.5, polygon: [],
          },
          {
            x: 720, y: 36, baseAngle: Math.PI * 0.35, sweepArc: Math.PI * 0.3,
            sweepSpeed: 1.05, range: 250, fov: Math.PI / 5.2, tint: "186, 230, 253",
            phase: 2.1, angle: Math.PI * 0.35, polygon: [],
          },
        ],
        moonBeams: [
          { points: [{ x: 110, y: 24 }, { x: 230, y: 24 }, { x: 310, y: 180 }, { x: 170, y: 180 }], alpha: 0.05 },
          { points: [{ x: 640, y: 24 }, { x: 760, y: 24 }, { x: 850, y: 200 }, { x: 710, y: 200 }], alpha: 0.05 },
        ],
        floorLabels: [
          { text: "OMEGA-CORE", x: 480, y: 48, size: 11 },
          { text: "FINAL ESCAPE", x: 480, y: 556, size: 10 },
        ],
        guards: [
          {
            id: "G-1",
            waypoints: [{ x: 88, y: 88 }, { x: 88, y: 390 }, { x: 88, y: 88 }],
            speed: 96, visionRange: 210, visionAngle: Math.PI / 3.0, waitTime: 0.5,
          },
          {
            id: "G-2",
            waypoints: [{ x: 315, y: 522 }, { x: 625, y: 522 }, { x: 315, y: 522 }],
            speed: 104, visionRange: 220, visionAngle: Math.PI / 2.9, waitTime: 0.45,
          },
          {
            id: "G-3",
            waypoints: [{ x: 878, y: 175 }, { x: 878, y: 515 }, { x: 878, y: 175 }],
            speed: 102, visionRange: 215, visionAngle: Math.PI / 3.0, waitTime: 0.5,
          },
          {
            id: "G-4",
            waypoints: [{ x: 520, y: 88 }, { x: 790, y: 88 }, { x: 520, y: 88 }],
            speed: 100, visionRange: 205, visionAngle: Math.PI / 3.0, waitTime: 0.5,
          },
          {
            id: "G-5",
            waypoints: [{ x: 320, y: 255 }, { x: 590, y: 255 }, { x: 320, y: 255 }],
            speed: 94, visionRange: 195, visionAngle: Math.PI / 3.1, waitTime: 0.55,
          },
        ],
      };
    }

    if (levelNumber === 3) {
      return {
        number: 3,
        sector: "NEXUS-12",
        timeLimit: 90,
        spawn: { x: 84, y: 506 },
        extraction: { x: 876, y: 92, radius: 26 },
        intelNodes: [
          { id: "I-1", x: 160, y: 120, collected: false, pulse: 0.3 },
          { id: "I-2", x: 480, y: 300, collected: false, pulse: 2.2 },
          { id: "I-3", x: 820, y: 470, collected: false, pulse: 4.1 },
        ],
        walls: [
          { x: 0, y: 0, w: 960, h: 24 },
          { x: 0, y: 576, w: 960, h: 24 },
          { x: 0, y: 0, w: 24, h: 600 },
          { x: 936, y: 0, w: 24, h: 600 },
          // Shifting security walls
          { x: 250, y: 140, w: 36, h: 150, baseX: 250, baseY: 140, moveX: 0, moveY: 95, moveSpeed: 0.75, phase: 0.0 },
          { x: 460, y: 360, w: 140, h: 34, baseX: 460, baseY: 360, moveX: 90, moveY: 0, moveSpeed: 0.85, phase: 1.4 },
          { x: 670, y: 150, w: 36, h: 160, baseX: 670, baseY: 150, moveX: 0, moveY: 100, moveSpeed: 0.7, phase: 2.6 },
        ],
        obstacles: [
          // Moving tactical cover platforms
          { x: 140, y: 350, w: 54, h: 40, type: "crate", baseX: 140, baseY: 350, moveX: 55, moveY: 0, moveSpeed: 0.9, phase: 0.5 },
          { x: 450, y: 170, w: 60, h: 34, type: "console", baseX: 450, baseY: 170, moveX: 0, moveY: 65, moveSpeed: 0.8, phase: 1.9 },
          { x: 750, y: 360, w: 48, h: 48, type: "pillar", baseX: 750, baseY: 360, moveX: 50, moveY: 0, moveSpeed: 0.85, phase: 3.1 },
        ],
        shadowZones: [
          // Fixed entry & exit-adjacent anchor shadows + changing/drifting shadow zones
          { x: 42, y: 440, w: 96, h: 106 },
          { x: 145, y: 210, w: 86, h: 80, baseX: 145, baseY: 210, moveX: 0, moveY: 70, moveSpeed: 0.65, phase: 0.4 },
          { x: 340, y: 440, w: 92, h: 80, baseX: 340, baseY: 440, moveX: 65, moveY: 0, moveSpeed: 0.7, phase: 1.7 },
          { x: 350, y: 75, w: 90, h: 78, baseX: 350, baseY: 75, moveX: 70, moveY: 0, moveSpeed: 0.68, phase: 2.9 },
          { x: 560, y: 245, w: 88, h: 82, baseX: 560, baseY: 245, moveX: 0, moveY: 75, moveSpeed: 0.72, phase: 1.1 },
          { x: 755, y: 210, w: 86, h: 82, baseX: 755, baseY: 210, moveX: 45, moveY: 0, moveSpeed: 0.75, phase: 3.6 },
        ],
        lamps: [
          { x: 200, y: 90, radius: 130, tint: "251, 191, 36", intensity: 0.22, flicker: 0.1, phase: 0.2 },
          {
            x: 420, y: 280, baseX: 420, baseY: 280, moveX: 95, moveY: 0, moveSpeed: 0.9,
            radius: 135, tint: "186, 230, 253", intensity: 0.22, flicker: 0.06, phase: 1.3,
          },
          {
            x: 780, y: 440, baseX: 780, baseY: 440, moveX: 0, moveY: 90, moveSpeed: 0.85,
            radius: 130, tint: "245, 158, 11", intensity: 0.22, flicker: 0.1, phase: 2.7,
          },
        ],
        spotlights: [
          {
            x: 330, y: 30, baseAngle: Math.PI * 0.5, sweepArc: Math.PI * 0.3,
            sweepSpeed: 0.9, range: 230, fov: Math.PI / 5, tint: "253, 230, 138",
            phase: 0.5, angle: Math.PI * 0.5, polygon: [],
          },
          {
            x: 720, y: 40, baseAngle: Math.PI * 0.35, sweepArc: Math.PI * 0.28,
            sweepSpeed: 0.95, range: 245, fov: Math.PI / 5.2, tint: "186, 230, 253",
            phase: 2.1, angle: Math.PI * 0.35, polygon: [],
          },
        ],
        moonBeams: [
          { points: [{ x: 120, y: 24 }, { x: 240, y: 24 }, { x: 320, y: 180 }, { x: 180, y: 180 }], alpha: 0.05 },
          { points: [{ x: 640, y: 24 }, { x: 760, y: 24 }, { x: 850, y: 200 }, { x: 710, y: 200 }], alpha: 0.05 },
        ],
        floorLabels: [
          { text: "NEXUS-12", x: 480, y: 48, size: 11 },
          { text: "SHIFTING ZONE", x: 480, y: 556, size: 10 },
        ],
        guards: [
          {
            id: "G-1",
            waypoints: [{ x: 90, y: 90 }, { x: 90, y: 390 }, { x: 90, y: 90 }],
            speed: 88, visionRange: 205, visionAngle: Math.PI / 3.1, waitTime: 0.6,
          },
          {
            id: "G-2",
            waypoints: [{ x: 330, y: 520 }, { x: 620, y: 520 }, { x: 330, y: 520 }],
            speed: 96, visionRange: 215, visionAngle: Math.PI / 3.0, waitTime: 0.55,
          },
          {
            id: "G-3",
            waypoints: [{ x: 875, y: 180 }, { x: 875, y: 510 }, { x: 875, y: 180 }],
            speed: 94, visionRange: 210, visionAngle: Math.PI / 3.0, waitTime: 0.6,
          },
          {
            id: "G-4",
            waypoints: [{ x: 540, y: 90 }, { x: 790, y: 90 }, { x: 540, y: 90 }],
            speed: 92, visionRange: 200, visionAngle: Math.PI / 3.1, waitTime: 0.65,
          },
        ],
      };
    }

    if (levelNumber === 2) {
      return {
        number: 2,
        sector: "VAULT-09",
        timeLimit: 110,
        spawn: { x: 84, y: 92 },
        extraction: { x: 876, y: 506, radius: 26 },
        intelNodes: [
          { id: "I-1", x: 112, y: 496, collected: false, pulse: 0.4 },
          { id: "I-2", x: 484, y: 312, collected: false, pulse: 2.3 },
          { id: "I-3", x: 856, y: 110, collected: false, pulse: 4.1 },
        ],
        walls: [
          { x: 0, y: 0, w: 960, h: 24 },
          { x: 0, y: 576, w: 960, h: 24 },
          { x: 0, y: 0, w: 24, h: 600 },
          { x: 936, y: 0, w: 24, h: 600 },
          { x: 170, y: 150, w: 40, h: 170 },
          { x: 170, y: 420, w: 180, h: 36 },
          { x: 370, y: 130, w: 210, h: 38 },
          { x: 410, y: 270, w: 140, h: 90 },
          { x: 640, y: 140, w: 38, h: 180 },
          { x: 640, y: 410, w: 165, h: 36 },
        ],
        obstacles: [
          { x: 68, y: 240, w: 44, h: 40, type: "crate" },
          { x: 260, y: 220, w: 34, h: 34, type: "pillar" },
          { x: 440, y: 460, w: 68, h: 26, type: "console" },
          { x: 740, y: 220, w: 42, h: 42, type: "crate" },
          { x: 780, y: 330, w: 34, h: 34, type: "pillar" },
        ],
        shadowZones: [
          // Smaller, tighter tactical shadow pockets
          { x: 42, y: 46, w: 84, h: 78 },
          { x: 52, y: 332, w: 76, h: 72 },
          { x: 244, y: 304, w: 84, h: 74 },
          { x: 446, y: 48, w: 82, h: 66 },
          { x: 446, y: 502, w: 84, h: 62 },
          { x: 708, y: 48, w: 78, h: 72 },
          { x: 708, y: 468, w: 82, h: 74 },
        ],
        lamps: [
          { x: 280, y: 92, radius: 130, tint: "251, 191, 36", intensity: 0.22, flicker: 0.1, phase: 0.2 },
          { x: 290, y: 500, radius: 130, tint: "186, 230, 253", intensity: 0.2, flicker: 0.08, phase: 1.5 },
          // Moving rail-mounted overhead security light
          {
            x: 590,
            y: 230,
            baseX: 590,
            baseY: 230,
            moveX: 0,
            moveY: 110,
            moveSpeed: 0.85,
            radius: 135,
            tint: "251, 191, 36",
            intensity: 0.23,
            flicker: 0.08,
            phase: 2.8,
          },
          { x: 865, y: 240, radius: 125, tint: "245, 158, 11", intensity: 0.21, flicker: 0.1, phase: 4.1 },
        ],
        spotlights: [
          {
            x: 685,
            y: 380,
            baseAngle: -Math.PI * 0.2,
            sweepArc: Math.PI * 0.28,
            sweepSpeed: 0.85,
            range: 240,
            fov: Math.PI / 5,
            tint: "253, 230, 138",
            phase: 0.8,
            angle: -Math.PI * 0.2,
            polygon: [],
          },
          {
            x: 345,
            y: 245,
            baseAngle: Math.PI * 0.55,
            sweepArc: Math.PI * 0.3,
            sweepSpeed: 0.72,
            range: 210,
            fov: Math.PI / 5.2,
            tint: "186, 230, 253",
            phase: 2.1,
            angle: Math.PI * 0.55,
            polygon: [],
          },
        ],
        moonBeams: [
          { points: [{ x: 200, y: 24 }, { x: 340, y: 24 }, { x: 430, y: 190 }, { x: 270, y: 190 }], alpha: 0.05 },
          { points: [{ x: 560, y: 24 }, { x: 670, y: 24 }, { x: 760, y: 200 }, { x: 630, y: 200 }], alpha: 0.045 },
        ],
        floorLabels: [
          { text: "INFIL", x: 84, y: 168, size: 10 },
          { text: "VAULT-09", x: 480, y: 246, size: 10 },
          { text: "EXFIL", x: 876, y: 556, size: 10 },
        ],
        guards: [
          {
            id: "G-1",
            waypoints: [
              { x: 240, y: 86 },
              { x: 600, y: 86 },
              { x: 600, y: 230 },
              { x: 240, y: 230 },
            ],
            speed: 92,
            visionRange: 220,
            visionAngle: Math.PI / 3.0,
            waitTime: 0.6,
          },
          {
            id: "G-2",
            waypoints: [
              { x: 210, y: 495 },
              { x: 605, y: 495 },
              { x: 605, y: 390 },
              { x: 210, y: 390 },
            ],
            speed: 96,
            visionRange: 215,
            visionAngle: Math.PI / 3.0,
            waitTime: 0.55,
          },
          {
            id: "G-3",
            waypoints: [
              { x: 875, y: 150 },
              { x: 875, y: 430 },
              { x: 720, y: 430 },
              { x: 720, y: 150 },
            ],
            speed: 88,
            visionRange: 210,
            visionAngle: Math.PI / 3.1,
            waitTime: 0.65,
          },
          {
            id: "G-4",
            waypoints: [
              { x: 112, y: 200 },
              { x: 112, y: 470 },
              { x: 112, y: 200 },
            ],
            speed: 80,
            visionRange: 195,
            visionAngle: Math.PI / 3.2,
            waitTime: 0.7,
          },
        ],
      };
    }

    return {
      number: 1,
      sector: "TRAINING-01",
      spawn: { x: 88, y: 500 },
      extraction: { x: 868, y: 112, radius: 30 },
      intelNodes: [
        { id: "I-1", x: 245, y: 465, collected: false, pulse: 0 },
        { id: "I-2", x: 480, y: 295, collected: false, pulse: 2.1 },
        { id: "I-3", x: 720, y: 145, collected: false, pulse: 4.2 },
      ],
      walls: [
        // Outer perimeter
        { x: 0, y: 0, w: 960, h: 24 },
        { x: 0, y: 576, w: 960, h: 24 },
        { x: 0, y: 0, w: 24, h: 600 },
        { x: 936, y: 0, w: 24, h: 600 },

        // Simple training dividers
        { x: 340, y: 360, w: 40, h: 216 },
        { x: 580, y: 24, w: 40, h: 210 },
      ],
      obstacles: [
        // Simple cover crates & pillars
        { x: 150, y: 320, w: 46, h: 42, type: "crate" },
        { x: 460, y: 420, w: 40, h: 40, type: "pillar" },
        { x: 460, y: 160, w: 40, h: 40, type: "pillar" },
        { x: 730, y: 340, w: 48, h: 44, type: "crate" },
      ],
      shadowZones: [
        // Large, forgiving shadow areas for practicing entering & leaving
        { x: 44, y: 400, w: 190, h: 150 },
        { x: 170, y: 120, w: 150, h: 140 },
        { x: 400, y: 230, w: 160, h: 140 },
        { x: 640, y: 400, w: 180, h: 140 },
      ],
      lamps: [
        { x: 280, y: 470, radius: 115, tint: "251, 191, 36", intensity: 0.22, flicker: 0.06, phase: 0.0 },
        { x: 480, y: 80, radius: 120, tint: "186, 230, 253", intensity: 0.19, flicker: 0.04, phase: 1.4 },
        { x: 760, y: 220, radius: 130, tint: "251, 191, 36", intensity: 0.21, flicker: 0.06, phase: 2.8 },
      ],
      spotlights: [],
      moonBeams: [
        { points: [{ x: 110, y: 24 }, { x: 240, y: 24 }, { x: 330, y: 190 }, { x: 180, y: 190 }], alpha: 0.05 },
        { points: [{ x: 680, y: 24 }, { x: 820, y: 24 }, { x: 910, y: 200 }, { x: 750, y: 200 }], alpha: 0.06 },
      ],
      floorLabels: [
        { text: "1. ENTER SHADOW TO HIDE", x: 139, y: 390, size: 10 },
        { text: "2. LEAVE SHADOW = VISIBLE", x: 295, y: 345, size: 10 },
        { text: "3. SLIP PAST GUARD TO EXIT", x: 480, y: 218, size: 10 },
        { text: "EXIT ->", x: 790, y: 116, size: 11 },
      ],
      guards: [
        // Single slow, predictable training guard
        {
          id: "G-1",
          waypoints: [
            { x: 670, y: 320 },
            { x: 670, y: 160 },
            { x: 840, y: 160 },
            { x: 840, y: 320 },
          ],
          speed: 64,
          visionRange: 175,
          visionAngle: Math.PI / 3.4,
          waitTime: 1.0,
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

  function formatTime(seconds) {
    const total = Math.max(0, seconds);
    const mins = Math.floor(total / 60);
    const secs = Math.floor(total % 60);
    const tenths = Math.floor((total - Math.floor(total)) * 10);
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpRgb(c1, c2, t, alpha = 1) {
    const r = Math.round(lerp(c1[0], c2[0], t));
    const g = Math.round(lerp(c1[1], c2[1], t));
    const b = Math.round(lerp(c1[2], c2[2], t));
    return alpha >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function pointInRect(px, py, r) {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  // Returns true ONLY when the entire circular body sits inside rect r.
  function circleCompletelyInsideRect(cx, cy, radius, r) {
    return (
      cx - radius >= r.x &&
      cx + radius <= r.x + r.w &&
      cy - radius >= r.y &&
      cy + radius <= r.y + r.h
    );
  }

  // Returns true when any portion of the circular body overlaps rect r.
  function circleOverlapsRect(cx, cy, radius, r) {
    const closestX = clamp(cx, r.x, r.x + r.w);
    const closestY = clamp(cy, r.y, r.y + r.h);
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < radius * radius;
  }

  // Center + 8 perimeter sample points around the player's body radius
  // for accurate partial light exposure checks against lamps & spotlights.
  function getBodySamplePoints(entity) {
    const pts = [{ x: entity.x, y: entity.y }];
    const sampleR = entity.radius * 0.94;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      pts.push({
        x: entity.x + Math.cos(a) * sampleR,
        y: entity.y + Math.sin(a) * sampleR,
      });
    }
    return pts;
  }

  // Multi-pass circle-vs-AABB resolution with velocity projection so the
  // player slides cleanly along walls and obstacles without snagging corners.
  function resolveCircleRectCollisions(entity, rects) {
    let collided = false;
    const r = entity.radius;
    const rSq = r * r;

    for (let pass = 0; pass < PLAYER_CONFIG.COLLISION_PASSES; pass++) {
      let hitThisPass = false;

      for (let i = 0; i < rects.length; i++) {
        const w = rects[i];
        const closestX = clamp(entity.x, w.x, w.x + w.w);
        const closestY = clamp(entity.y, w.y, w.y + w.h);
        const dx = entity.x - closestX;
        const dy = entity.y - closestY;
        const distSq = dx * dx + dy * dy;

        if (distSq < rSq) {
          collided = true;
          hitThisPass = true;
          let nx = 0;
          let ny = 0;
          let overlap = 0;

          if (distSq > 0.0001) {
            const dist = Math.sqrt(distSq);
            nx = dx / dist;
            ny = dy / dist;
            overlap = r - dist;
          } else {
            const leftPen = entity.x - w.x;
            const rightPen = w.x + w.w - entity.x;
            const topPen = entity.y - w.y;
            const bottomPen = w.y + w.h - entity.y;
            const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
            if (minPen === leftPen) { nx = -1; overlap = leftPen + r; }
            else if (minPen === rightPen) { nx = 1; overlap = rightPen + r; }
            else if (minPen === topPen) { ny = -1; overlap = topPen + r; }
            else { ny = 1; overlap = bottomPen + r; }
          }

          entity.x += nx * overlap;
          entity.y += ny * overlap;

          // Remove only the velocity component pointing into the surface
          // so the player glides smoothly along the tangent edge.
          if (typeof entity.vx === "number" && typeof entity.vy === "number") {
            const intoNormal = entity.vx * nx + entity.vy * ny;
            if (intoNormal < 0) {
              entity.vx -= intoNormal * nx;
              entity.vy -= intoNormal * ny;
            }
          }
        }
      }

      if (!hitThisPass) break;
    }

    return collided;
  }

  // Solid circle-vs-circle separation keeping entity A outside entity B.
  // Projects entity A's velocity along the tangent so movement slides cleanly.
  function resolveCircleCircleCollision(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const minDist = a.radius + b.radius;
    const distSq = dx * dx + dy * dy;

    if (distSq >= minDist * minDist) return false;

    const dist = Math.sqrt(distSq);
    let nx = 1;
    let ny = 0;
    let overlap = minDist;

    if (dist > 0.0001) {
      nx = dx / dist;
      ny = dy / dist;
      overlap = minDist - dist;
    }

    a.x += nx * overlap;
    a.y += ny * overlap;

    if (typeof a.vx === "number" && typeof a.vy === "number") {
      const intoNormal = a.vx * nx + a.vy * ny;
      if (intoNormal < 0) {
        a.vx -= intoNormal * nx;
        a.vy -= intoNormal * ny;
      }
    }

    return true;
  }

  function clampEntityToBounds(entity) {
    const minX = entity.radius + WORLD.BORDER;
    const maxX = WORLD.WIDTH - entity.radius - WORLD.BORDER;
    const minY = entity.radius + WORLD.BORDER;
    const maxY = WORLD.HEIGHT - entity.radius - WORLD.BORDER;
    let clamped = false;

    if (entity.x < minX) { entity.x = minX; if (entity.vx < 0) entity.vx = 0; clamped = true; }
    if (entity.x > maxX) { entity.x = maxX; if (entity.vx > 0) entity.vx = 0; clamped = true; }
    if (entity.y < minY) { entity.y = minY; if (entity.vy < 0) entity.vy = 0; clamped = true; }
    if (entity.y > maxY) { entity.y = maxY; if (entity.vy > 0) entity.vy = 0; clamped = true; }

    return clamped;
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

  function castRay(ox, oy, angle, maxDist, occluders) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let closest = maxDist;

    for (let i = 0; i < occluders.length; i++) {
      const hit = castRayAgainstRect(ox, oy, dx, dy, closest, occluders[i]);
      if (hit < closest) closest = hit;
    }

    return closest;
  }

  function hasLineOfSight(ax, ay, bx, by, occluders) {
    const dx = bx - ax;
    const dy = by - ay;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return true;

    const angle = Math.atan2(dy, dx);
    const hitDist = castRay(ax, ay, angle, dist, occluders);
    return hitDist >= dist - 2;
  }

  // Compute a crisp 360-degree raycasted light polygon around a point light
  // using both uniform radial samples and exact nearby obstacle corners.
  function computeLightPolygon(ox, oy, maxRadius, occluders) {
    const angles = [];
    const samples = LIGHTING_CONFIG.LAMP_RAY_SAMPLES;
    for (let i = 0; i < samples; i++) {
      angles.push(-Math.PI + (i / samples) * Math.PI * 2);
    }

    const padRadius = maxRadius + 8;
    const padSq = padRadius * padRadius;
    const eps = 0.0008;

    for (let i = 0; i < occluders.length; i++) {
      const r = occluders[i];
      const corners = [
        [r.x, r.y],
        [r.x + r.w, r.y],
        [r.x + r.w, r.y + r.h],
        [r.x, r.y + r.h],
      ];
      for (let c = 0; c < 4; c++) {
        const dx = corners[c][0] - ox;
        const dy = corners[c][1] - oy;
        if (dx * dx + dy * dy <= padSq) {
          const a = Math.atan2(dy, dx);
          angles.push(a - eps, a, a + eps);
        }
      }
    }

    angles.sort((a, b) => a - b);

    const pts = [];
    for (let i = 0; i < angles.length; i++) {
      const a = angles[i];
      const d = castRay(ox, oy, a, maxRadius, occluders);
      pts.push({ x: ox + Math.cos(a) * d, y: oy + Math.sin(a) * d });
    }
    return pts;
  }

  // Compute a real-time raycasted cone polygon for directional spotlights / cones.
  function computeConePolygon(ox, oy, centerAngle, fov, range, rayCount, occluders) {
    const halfFov = fov * 0.5;
    const startAngle = centerAngle - halfFov;
    const pts = [{ x: ox, y: oy }];

    for (let r = 0; r <= rayCount; r++) {
      const angle = startAngle + (r / rayCount) * fov;
      const dist = castRay(ox, oy, angle, range, occluders);
      pts.push({ x: ox + Math.cos(angle) * dist, y: oy + Math.sin(angle) * dist });
    }
    return pts;
  }

  function tracePolygon(ctx, pts) {
    if (pts.length < 3) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.closePath();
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
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) this.keys.clear();
      });
    }

    normalizeKey(event) {
      if (event.code) return event.code;
      const key = (event.key || "").toLowerCase();
      if (key === "w") return "KeyW";
      if (key === "a") return "KeyA";
      if (key === "s") return "KeyS";
      if (key === "d") return "KeyD";
      if (key === "arrowup") return "ArrowUp";
      if (key === "arrowdown") return "ArrowDown";
      if (key === "arrowleft") return "ArrowLeft";
      if (key === "arrowright") return "ArrowRight";
      return key;
    }

    handleKeyDown(event) {
      const code = this.normalizeKey(event);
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
      this.keys.delete(this.normalizeKey(event));
    }

    getMoveVector() {
      const left = this.keys.has("KeyA") || this.keys.has("ArrowLeft") ? 1 : 0;
      const right = this.keys.has("KeyD") || this.keys.has("ArrowRight") ? 1 : 0;
      const up = this.keys.has("KeyW") || this.keys.has("ArrowUp") ? 1 : 0;
      const down = this.keys.has("KeyS") || this.keys.has("ArrowDown") ? 1 : 0;

      let x = right - left;
      let y = down - up;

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
  // 4b. Web Audio API Synthesizer (Background Music + Stealth SFX)
  // ------------------------------------------------------------------------
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.musicEnabled = true;
      this.sfxEnabled = true;
      this.volume = 0.7;
      this.musicInterval = null;
      this.musicStep = 0;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.volume;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume();
      }
      if (this.musicEnabled && !this.musicInterval) {
        this.startMusic();
      }
    }

    setVolume(val) {
      this.volume = clamp(val, 0, 1);
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
      }
    }

    setMusic(enabled) {
      this.musicEnabled = enabled;
      if (!enabled) this.stopMusic();
      else if (this.ctx) this.startMusic();
    }

    setSfx(enabled) {
      this.sfxEnabled = enabled;
    }

    startMusic() {
      if (this.musicInterval || !this.ctx || !this.musicEnabled) return;
      const bassNotes = [55, 55, 65.41, 49, 55, 55, 73.42, 65.41]; // A1 noir pulse
      this.musicInterval = setInterval(() => {
        if (!this.ctx || this.ctx.state !== "running" || !this.musicEnabled) return;
        const now = this.ctx.currentTime;
        const freq = bassNotes[this.musicStep % bassNotes.length];
        this.musicStep++;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.09, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.45);
      }, 480);
    }

    stopMusic() {
      if (this.musicInterval) {
        clearInterval(this.musicInterval);
        this.musicInterval = null;
      }
    }

    playTone(freq, duration, type = "sine", peak = 0.14, endFreq = null) {
      if (!this.sfxEnabled || !this.ctx || this.ctx.state !== "running") return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playClick() { this.playTone(520, 0.06, "sine", 0.08, 680); }
    playStep() { this.playTone(110, 0.05, "triangle", 0.04, 70); }
    playHide() { this.playTone(320, 0.16, "sine", 0.09, 180); }
    playReveal() { this.playTone(220, 0.14, "sine", 0.08, 360); }
    playIntel() {
      this.playTone(660, 0.1, "sine", 0.12, 880);
      setTimeout(() => this.playTone(990, 0.16, "sine", 0.11, 1320), 70);
    }
    playAlert() { this.playTone(440, 0.14, "sawtooth", 0.08, 520); }
    playBump() { this.playTone(95, 0.12, "square", 0.09, 55); }
    playVictory() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        setTimeout(() => this.playTone(f, 0.25, "triangle", 0.12), idx * 90);
      });
    }
    playGameOver() {
      this.playTone(220, 0.35, "sawtooth", 0.12, 82);
    }
  }

  // ------------------------------------------------------------------------
  // 5. Entities & Ambient Particles
  // ------------------------------------------------------------------------
  function createPlayer(spawn) {
    return {
      x: spawn.x,
      y: spawn.y,
      vx: 0,
      vy: 0,
      speed: 0,
      radius: PLAYER_CONFIG.RADIUS,
      angle: -Math.PI / 4,
      sneaking: false,
      inShadow: true,         // true ONLY when completely inside a shadow zone
      partialShadow: false,   // true when body overlaps a shadow boundary
      inLight: false,         // true when ANY part of body is touched by light
      hidden: true,           // true ONLY when completely in shadow & unlit
      lightLevel: 0,          // discrete: 0 = hidden, 0.5 = normal, 1 = lit
      concealment: 1,         // smooth visual transition: 0 = visible, 1 = hidden
      lightExposure: 0,       // smooth warm rim light blend: 0 = none, 1 = full
      disguised: false,
      disguiseEnergy: 100,
      moving: false,
      colliding: false,
      touchingEnemy: false,
      bumpCooldown: 0,
      stridePhase: 0,
      idlePhase: 0,
      pulse: 0,
      stepTimer: 0,
    };
  }

  function createGuards(defs) {
    return defs.map((def, idx) => {
      const start = def.waypoints[0];
      const next = def.waypoints[1] || start;
      const startAngle = Math.atan2(next.y - start.y, next.x - start.x);
      return {
        id: def.id,
        waypoints: def.waypoints.map((p) => ({ x: p.x, y: p.y })),
        waypointIndex: 1 % def.waypoints.length,
        x: start.x,
        y: start.y,
        radius: 15,
        angle: startAngle,
        lookBaseAngle: startAngle,
        speed: def.speed,
        visionRange: def.visionRange,
        visionAngle: def.visionAngle,
        waitTime: def.waitTime,
        waitTimer: 0,
        alertState: "patrol",      // "patrol" | "suspicious" | "alert"
        seesPlayer: false,
        inDangerCore: false,
        sweepingHiddenPlayer: false,
        lastSeen: null,
        investigateTimer: 0,
        suspicion: 0,
        stridePhase: idx * 2.1,
        sweepPhase: idx * 1.9,
        outerCone: [],
        innerCone: [],
      };
    });
  }

  function createDustMotes(count) {
    const rng = createRng(90421);
    const motes = [];
    for (let i = 0; i < count; i++) {
      motes.push({
        x: WORLD.BORDER + rng() * (WORLD.WIDTH - WORLD.BORDER * 2),
        y: WORLD.BORDER + rng() * (WORLD.HEIGHT - WORLD.BORDER * 2),
        vx: 4 + rng() * 8,
        vy: 1.5 + rng() * 5,
        size: 0.9 + rng() * 1.4,
        alpha: 0.14 + rng() * 0.24,
        phase: rng() * Math.PI * 2,
      });
    }
    return motes;
  }

  // ------------------------------------------------------------------------
  // 6. Procedural Floor Cache (Pre-rendered Offscreen Canvas)
  // ------------------------------------------------------------------------
  function buildFloorCanvas(level) {
    const off = document.createElement("canvas");
    off.width = WORLD.WIDTH;
    off.height = WORLD.HEIGHT;
    const ctx = off.getContext("2d");
    const rng = createRng(133742);

    // Base dark slate concrete fill
    ctx.fillStyle = COLORS.floorBase;
    ctx.fillRect(0, 0, WORLD.WIDTH, WORLD.HEIGHT);

    // Individual concrete slabs with subtle tonal variation & bevels
    const size = WORLD.TILE;
    for (let y = 0; y < WORLD.HEIGHT; y += size) {
      for (let x = 0; x < WORLD.WIDTH; x += size) {
        const checker = ((x / size) + (y / size)) % 2 === 0;
        const tone = (rng() - 0.5) * 6;
        const r = Math.round((checker ? 19 : 22) + tone);
        const g = Math.round((checker ? 25 : 29) + tone);
        const b = Math.round((checker ? 38 : 44) + tone * 1.2);
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(x, y, size, size);

        // Subtle north-west inner rim highlight on each slab
        ctx.fillStyle = "rgba(255, 255, 255, 0.018)";
        ctx.fillRect(x + 1, y + 1, size - 2, 1);
        ctx.fillRect(x + 1, y + 1, 1, size - 2);

        // Recessed mortar seam
        ctx.strokeStyle = COLORS.floorSeam;
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);

        // Occasional subtle surface scuff / hairline crack
        if (rng() < 0.16) {
          const sx = x + 6 + rng() * (size - 12);
          const sy = y + 6 + rng() * (size - 12);
          ctx.strokeStyle = "rgba(5, 8, 15, 0.35)";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + (rng() - 0.5) * 18, sy + (rng() - 0.5) * 16);
          ctx.stroke();
        }
      }
    }

    // Fine concrete speckle noise for tactile stealth-game grain
    for (let i = 0; i < 1600; i++) {
      const px = rng() * WORLD.WIDTH;
      const py = rng() * WORLD.HEIGHT;
      const bright = rng() > 0.55;
      ctx.fillStyle = bright
        ? `rgba(203, 213, 225, ${0.018 + rng() * 0.025})`
        : `rgba(2, 6, 14, ${0.06 + rng() * 0.08})`;
      ctx.fillRect(px, py, 1.5, 1.5);
    }

    // Subtle floor drainage grates for grounded facility realism
    const grates = [
      { x: 344, y: 492, w: 28, h: 48 },
      { x: 582, y: 120, w: 24, h: 42 },
      { x: 892, y: 316, w: 22, h: 52 },
    ];
    for (const gr of grates) {
      ctx.fillStyle = "#090d16";
      ctx.fillRect(gr.x, gr.y, gr.w, gr.h);
      ctx.strokeStyle = "#263248";
      ctx.lineWidth = 1;
      ctx.strokeRect(gr.x + 0.5, gr.y + 0.5, gr.w - 1, gr.h - 1);
      ctx.fillStyle = "#1b2435";
      for (let sy = gr.y + 4; sy < gr.y + gr.h - 3; sy += 6) {
        ctx.fillRect(gr.x + 3, sy, gr.w - 6, 2);
      }
    }

    // Painted floor cables / conduit line running near central server core
    ctx.save();
    ctx.strokeStyle = "rgba(56, 189, 248, 0.14)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(481, 404);
    ctx.lineTo(481, 434);
    ctx.moveTo(678, 326);
    ctx.lineTo(684, 326);
    ctx.moveTo(220, 188);
    ctx.lineTo(226, 188);
    ctx.stroke();

    // Subtle dashed tactical guide line hinting flow toward extraction
    ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 10]);
    ctx.beginPath();
    ctx.moveTo(148, 496);
    ctx.lineTo(368, 496);
    ctx.lineTo(368, 242);
    ctx.lineTo(598, 242);
    ctx.lineTo(598, 92);
    ctx.lineTo(836, 92);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Hazard stripe markings near high-traffic security bulkheads
    drawHazardStrip(ctx, 180, 428, 148, 6);
    drawHazardStrip(ctx, 642, 422, 160, 6);

    // Subtle painted stencil floor labels
    ctx.save();
    ctx.font = "700 10px 'Cascadia Code', Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(148, 163, 184, 0.2)";
    for (const lbl of level.floorLabels) {
      ctx.font = `700 ${lbl.size}px 'Cascadia Code', Consolas, monospace`;
      ctx.fillText(lbl.text, lbl.x, lbl.y);
    }
    ctx.restore();

    // Cool radial ambient skylight wash over center-top courtyard
    const sky = ctx.createRadialGradient(480, 210, 40, 480, 260, 560);
    sky.addColorStop(0, "rgba(56, 189, 248, 0.065)");
    sky.addColorStop(0.55, "rgba(30, 41, 59, 0.03)");
    sky.addColorStop(1, "rgba(3, 6, 14, 0.28)");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WORLD.WIDTH, WORLD.HEIGHT);

    return off;
  }

  function drawHazardStrip(ctx, x, y, w, h) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = "rgba(245, 158, 11, 0.14)";
    for (let sx = x - h; sx < x + w + h; sx += 12) {
      ctx.beginPath();
      ctx.moveTo(sx, y + h);
      ctx.lineTo(sx + 6, y + h);
      ctx.lineTo(sx + 6 + h, y);
      ctx.lineTo(sx + h, y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------------
  // 7. Main Game Controller
  // ------------------------------------------------------------------------
  class ShadowDisguiseGame {
    constructor() {
      this.canvas = document.getElementById("gameCanvas");
      this.ctx = this.canvas.getContext("2d");

      this.ui = {
        levelBadge: document.getElementById("levelBadge"),
        sectorName: document.getElementById("sectorName"),
        scoreValue: document.getElementById("scoreValue"),
        timerValue: document.getElementById("timerValue"),
        intelValue: document.getElementById("intelValue"),
        intelPips: document.getElementById("intelPips"),
        visIcon: document.getElementById("visIcon"),
        statusBadge: document.getElementById("statusBadge"),
        detectionText: document.getElementById("detectionText"),
        alertPercent: document.getElementById("alertPercent"),
        disguiseBar: document.getElementById("disguiseBar"),
        disguisePercent: document.getElementById("disguisePercent"),
        alertBar: document.getElementById("alertBar"),
        titleOverlay: document.getElementById("titleOverlay"),
        pauseOverlay: document.getElementById("pauseOverlay"),
        pauseStats: document.getElementById("pauseStats"),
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
        nextLevelBtn: document.getElementById("nextLevelBtn"),
        pauseMenuBtn: document.getElementById("pauseMenuBtn"),
        endMenuBtn: document.getElementById("endMenuBtn"),
        tutorialBanner: document.getElementById("tutorialBanner"),
        tutorialStepTag: document.getElementById("tutorialStepTag"),
        tutorialText: document.getElementById("tutorialText"),
        menuHomeView: document.getElementById("menuHomeView"),
        menuLevelsView: document.getElementById("menuLevelsView"),
        menuInstructionsView: document.getElementById("menuInstructionsView"),
        menuSettingsView: document.getElementById("menuSettingsView"),
        levelSelectBtn: document.getElementById("levelSelectBtn"),
        instructionsBtn: document.getElementById("instructionsBtn"),
        settingsBtn: document.getElementById("settingsBtn"),
        levelsBackBtn: document.getElementById("levelsBackBtn"),
        instructionsBackBtn: document.getElementById("instructionsBackBtn"),
        settingsBackBtn: document.getElementById("settingsBackBtn"),
        musicToggle: document.getElementById("musicToggle"),
        sfxToggle: document.getElementById("sfxToggle"),
        volumeSlider: document.getElementById("volumeSlider"),
        bestLvl1: document.getElementById("bestLvl1"),
        bestLvl2: document.getElementById("bestLvl2"),
        bestLvl3: document.getElementById("bestLvl3"),
        bestLvl4: document.getElementById("bestLvl4"),
      };

      this.sound = new SoundEngine();
      this.saveData = this.loadSaveData();
      this.sound.setMusic(this.saveData.music);
      this.sound.setSfx(this.saveData.sfx);
      this.sound.setVolume(this.saveData.volume / 100);
      this.ui.musicToggle.checked = this.saveData.music;
      this.ui.sfxToggle.checked = this.saveData.sfx;
      this.ui.volumeSlider.value = this.saveData.volume;
      this.menuTab = "home";

      this.input = new InputManager(this.canvas);
      this.currentLevel = 1;
      this.state = GAME_STATE.MAIN_MENU;
      this.level = createLevel(this.currentLevel);
      this.solids = this.level.walls.concat(this.level.obstacles);
      this.floorCache = buildFloorCanvas(this.level);

      // Offscreen dynamic lightmap buffer
      this.lightmapCanvas = document.createElement("canvas");
      this.lightmapCanvas.width = WORLD.WIDTH;
      this.lightmapCanvas.height = WORLD.HEIGHT;
      this.lightmapCtx = this.lightmapCanvas.getContext("2d");

      this.precomputeLighting();
      this.player = createPlayer(this.level.spawn);
      this.guards = createGuards(this.level.guards);
      this.updateGuardCones();
      this.updateSpotlights();
      this.updatePlayerLighting(0, true);
      this.dustMotes = createDustMotes(28);
      this.ripples = [];
      this.floatingTexts = [];
      this.score = 0;
      this.scoreFlash = 0;
      this.intelCollected = 0;
      this.alertLevel = 0;
      this.peakAlert = 0;
      this.detectionRate = 0;
      this.detectionCountdown = null;
      this.timeExpired = false;
      this.elapsedTime = 0;
      this.lastBonusBreakdown = "";
      this.tutorialStep = 0;
      this.tutorialMovedDist = 0;
      this.globalTime = 0;
      this.shakeTime = 0;
      this.shakeStrength = 0;
      this.lastFrameTime = 0;
      this.rafId = null;

      this.bindEvents();
      this.setupCanvasResolution();
      this.syncUI();
      this.render();
      this.startLoop();
    }

    bindEvents() {
      window.addEventListener("resize", () => this.setupCanvasResolution());

      this.ui.startBtn.addEventListener("click", () => { this.sound.unlock(); this.sound.playClick(); this.startMission(1); });
      this.ui.resumeBtn.addEventListener("click", () => { this.sound.playClick(); this.togglePause(); });
      this.ui.pauseBtn.addEventListener("click", () => { this.sound.playClick(); this.togglePause(); });
      this.ui.restartBtn.addEventListener("click", () => { this.sound.playClick(); this.restartMission(); });
      this.ui.pauseRestartBtn.addEventListener("click", () => { this.sound.playClick(); this.restartMission(); });
      this.ui.pauseMenuBtn.addEventListener("click", () => { this.sound.playClick(); this.goToMainMenu(); });
      this.ui.retryBtn.addEventListener("click", () => { this.sound.playClick(); this.restartMission(); });
      this.ui.nextLevelBtn.addEventListener("click", () => { this.sound.playClick(); this.advanceToNextLevel(); });
      this.ui.endMenuBtn.addEventListener("click", () => { this.sound.playClick(); this.goToMainMenu(); });

      this.ui.levelSelectBtn.addEventListener("click", () => { this.sound.unlock(); this.sound.playClick(); this.setMenuTab("levels"); });
      this.ui.instructionsBtn.addEventListener("click", () => { this.sound.unlock(); this.sound.playClick(); this.setMenuTab("instructions"); });
      this.ui.settingsBtn.addEventListener("click", () => { this.sound.unlock(); this.sound.playClick(); this.setMenuTab("settings"); });
      this.ui.levelsBackBtn.addEventListener("click", () => { this.sound.playClick(); this.setMenuTab("home"); });
      this.ui.instructionsBackBtn.addEventListener("click", () => { this.sound.playClick(); this.setMenuTab("home"); });
      this.ui.settingsBackBtn.addEventListener("click", () => { this.sound.playClick(); this.setMenuTab("home"); });

      document.querySelectorAll(".level-card").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.sound.unlock();
          this.sound.playClick();
          const lvl = Number(btn.getAttribute("data-level")) || 1;
          this.startMission(lvl);
        });
      });

      this.ui.musicToggle.addEventListener("change", () => {
        this.sound.unlock();
        this.saveData.music = this.ui.musicToggle.checked;
        this.sound.setMusic(this.saveData.music);
        this.persistSaveData();
      });

      this.ui.sfxToggle.addEventListener("change", () => {
        this.sound.unlock();
        this.saveData.sfx = this.ui.sfxToggle.checked;
        this.sound.setSfx(this.saveData.sfx);
        this.persistSaveData();
      });

      this.ui.volumeSlider.addEventListener("input", () => {
        this.sound.unlock();
        this.saveData.volume = Number(this.ui.volumeSlider.value);
        this.sound.setVolume(this.saveData.volume / 100);
        this.persistSaveData();
      });

      this.input.onDisguiseToggle = () => {
        if (this.state === GAME_STATE.PLAYING) {
          this.toggleDisguise();
        } else if (this.state === GAME_STATE.MAIN_MENU) {
          this.startMission();
        }
      };

      this.input.onPauseToggle = () => {
        if (this.state === GAME_STATE.PLAYING || this.state === GAME_STATE.PAUSED) {
          this.togglePause();
        }
      };

      this.input.onRestart = () => {
        if (this.state !== GAME_STATE.MAIN_MENU) {
          this.restartMission();
        }
      };

      this.input.onConfirm = () => {
        if (this.state === GAME_STATE.MAIN_MENU) this.startMission();
        else if (this.state === GAME_STATE.LEVEL_COMPLETE) this.advanceToNextLevel();
        else if (this.state === GAME_STATE.GAME_OVER || this.state === GAME_STATE.VICTORY) {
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

    resetWorld(levelNum = this.currentLevel) {
      this.currentLevel = levelNum;
      this.level = createLevel(levelNum);
      this.solids = this.level.walls.concat(this.level.obstacles);
      this.floorCache = buildFloorCanvas(this.level);
      this.precomputeLighting();
      this.player = createPlayer(this.level.spawn);
      this.guards = createGuards(this.level.guards);
      this.updateGuardCones();
      this.updateSpotlights();
      this.updatePlayerLighting(0, true);
      this.ripples = [];
      this.floatingTexts = [];
      this.score = 0;
      this.scoreFlash = 0;
      this.intelCollected = 0;
      this.alertLevel = 0;
      this.peakAlert = 0;
      this.detectionRate = 0;
      this.detectionCountdown = null;
      this.timeExpired = false;
      this.elapsedTime = 0;
      this.lastBonusBreakdown = "";
      this.tutorialStep = 0;
      this.tutorialMovedDist = 0;
      this.shakeTime = 0;
      this.shakeStrength = 0;
    }

    updateGuardCones() {
      for (let i = 0; i < this.guards.length; i++) {
        const g = this.guards[i];
        g.outerCone = computeConePolygon(
          g.x,
          g.y,
          g.angle,
          g.visionAngle,
          g.visionRange,
          38,
          this.solids
        );
        g.innerCone = computeConePolygon(
          g.x,
          g.y,
          g.angle,
          g.visionAngle * 0.62,
          g.visionRange * 0.62,
          24,
          this.solids
        );
      }
    }

    precomputeLighting() {
      for (let i = 0; i < this.level.lamps.length; i++) {
        const lamp = this.level.lamps[i];
        lamp.polygon = computeLightPolygon(lamp.x, lamp.y, lamp.radius, this.solids);
      }
    }

    updateSpotlights() {
      // Update any moving rail-mounted lamps or recompute cast-shadow polygons
      // whenever stage geometry (shifting walls / moving platforms) moves.
      for (let i = 0; i < this.level.lamps.length; i++) {
        const l = this.level.lamps[i];
        if (l.moveSpeed) {
          l.x = l.baseX + Math.sin(this.globalTime * l.moveSpeed + l.phase) * (l.moveX || 0);
          l.y = l.baseY + Math.sin(this.globalTime * l.moveSpeed + l.phase) * (l.moveY || 0);
        }
        if (l.moveSpeed || this.geometryMoved) {
          l.polygon = computeLightPolygon(l.x, l.y, l.radius, this.solids);
        }
      }

      for (let i = 0; i < this.level.spotlights.length; i++) {
        const s = this.level.spotlights[i];
        s.angle =
          s.baseAngle +
          Math.sin(this.globalTime * s.sweepSpeed + s.phase) * s.sweepArc;
        s.polygon = computeConePolygon(
          s.x,
          s.y,
          s.angle,
          s.fov,
          s.range,
          LIGHTING_CONFIG.SPOTLIGHT_RAY_SAMPLES,
          this.solids
        );
      }
    }

    isPointLit(px, py) {
      // Static overhead lamps (raycast occluded by walls and obstacles)
      for (let i = 0; i < this.level.lamps.length; i++) {
        const l = this.level.lamps[i];
        const dist = Math.hypot(px - l.x, py - l.y);
        if (dist <= l.radius * 0.86 && hasLineOfSight(l.x, l.y, px, py, this.solids)) {
          return true;
        }
      }

      // Dynamic sweeping security spotlights
      for (let i = 0; i < this.level.spotlights.length; i++) {
        const s = this.level.spotlights[i];
        const dx = px - s.x;
        const dy = py - s.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= s.range * 0.94) {
          const ang = Math.atan2(dy, dx);
          if (
            Math.abs(angleDiff(s.angle, ang)) <= s.fov * 0.5 &&
            hasLineOfSight(s.x, s.y, px, py, this.solids)
          ) {
            return true;
          }
        }
      }

      return false;
    }

    updatePlayerLighting(dt, snap = false) {
      const p = this.player;
      const wasHidden = p.hidden;

      // Strict full-body containment check: EVERY pixel of player radius
      // must lie inside a single active shadow zone to qualify for hiding.
      let fullyInside = false;
      let overlappingAny = false;
      for (let i = 0; i < this.level.shadowZones.length; i++) {
        const z = this.level.shadowZones[i];
        if (z.active === false) continue;
        if (circleCompletelyInsideRect(p.x, p.y, p.radius, z)) {
          fullyInside = true;
          overlappingAny = true;
          break;
        }
        if (circleOverlapsRect(p.x, p.y, p.radius, z)) {
          overlappingAny = true;
        }
      }

      p.inShadow = fullyInside;
      p.partialShadow = !fullyInside && overlappingAny;

      // Check partial environmental light exposure (lamps + sweeping spotlights)
      // across center + 8 body-perimeter points. Guard flashlights are checked
      // separately so sweeping a flashlight past a fully hidden player in dark
      // shadow NEVER reveals them.
      const samples = getBodySamplePoints(p);
      let exposedToLight = false;

      for (let i = 0; i < samples.length; i++) {
        const pt = samples[i];
        if (this.isPointLit(pt.x, pt.y)) {
          exposedToLight = true;
          break;
        }
      }

      p.inLight = exposedToLight;

      // Core shadow disguise rule:
      // Player is visually hidden ONLY when completely inside a shadow zone
      // AND not even partially exposed to any environmental light source.
      p.hidden = p.inShadow && !p.inLight;

      // Discrete gameplay lighting tier
      if (p.hidden) {
        p.lightLevel = 0;
      } else if (p.inLight) {
        p.lightLevel = 1;
      } else {
        p.lightLevel = 0.5;
      }

      // Compute smooth target concealment & light exposure values
      const targetConcealment = p.hidden
        ? 1
        : p.disguised && !exposedToLight
        ? 0.72
        : 0;
      const targetLight = p.inLight ? 1 : 0;

      if (snap) {
        p.concealment = targetConcealment;
        p.lightExposure = targetLight;
      } else {
        const cSpeed =
          targetConcealment > p.concealment
            ? PLAYER_CONFIG.HIDE_TRANSITION_SPEED
            : PLAYER_CONFIG.REVEAL_TRANSITION_SPEED;
        const cAlpha = 1 - Math.exp(-cSpeed * dt);
        const lAlpha = 1 - Math.exp(-PLAYER_CONFIG.LIGHT_TRANSITION_SPEED * dt);

        p.concealment = lerp(p.concealment, targetConcealment, cAlpha);
        p.lightExposure = lerp(p.lightExposure, targetLight, lAlpha);

        if (Math.abs(p.concealment - targetConcealment) < 0.004) {
          p.concealment = targetConcealment;
        }
        if (Math.abs(p.lightExposure - targetLight) < 0.004) {
          p.lightExposure = targetLight;
        }

        // Emit subtle visual transition pulse + SFX when crossing Hidden <-> Visible
        if (wasHidden !== p.hidden && this.state === GAME_STATE.PLAYING) {
          if (p.hidden) this.sound.playHide();
          else this.sound.playReveal();
          this.ripples.push({
            x: p.x,
            y: p.y,
            age: 0,
            maxAge: 0.42,
            maxRadius: p.hidden ? 26 : 30,
            color: p.hidden
              ? "129, 140, 248"
              : p.inLight
              ? "253, 224, 71"
              : "148, 163, 184",
          });
        }
      }
    }

    loadSaveData() {
      const defaults = { bestScores: { 1: 0, 2: 0, 3: 0, 4: 0 }, music: true, sfx: true, volume: 70 };
      try {
        const raw = localStorage.getItem("shadowDisguise_save_v1");
        if (!raw) return defaults;
        const parsed = JSON.parse(raw);
        return {
          bestScores: Object.assign({}, defaults.bestScores, parsed.bestScores || {}),
          music: parsed.music !== undefined ? parsed.music : true,
          sfx: parsed.sfx !== undefined ? parsed.sfx : true,
          volume: typeof parsed.volume === "number" ? parsed.volume : 70,
        };
      } catch (_) {
        return defaults;
      }
    }

    persistSaveData() {
      try {
        localStorage.setItem("shadowDisguise_save_v1", JSON.stringify(this.saveData));
      } catch (_) {}
    }

    setMenuTab(tab) {
      this.menuTab = tab;
      this.ui.menuHomeView.classList.toggle("hidden", tab !== "home");
      this.ui.menuLevelsView.classList.toggle("hidden", tab !== "levels");
      this.ui.menuInstructionsView.classList.toggle("hidden", tab !== "instructions");
      this.ui.menuSettingsView.classList.toggle("hidden", tab !== "settings");
    }

    startMission(levelNum = 1) {
      this.sound.unlock();
      this.resetWorld(levelNum);
      this.state = GAME_STATE.PLAYING;
      this.canvas.focus();
      this.syncUI();
    }

    restartMission() {
      const targetLevel = this.state === GAME_STATE.VICTORY ? 1 : this.currentLevel;
      this.resetWorld(targetLevel);
      this.state = GAME_STATE.PLAYING;
      this.canvas.focus();
      this.syncUI();
    }

    advanceToNextLevel() {
      const next = Math.min(TOTAL_LEVELS, this.currentLevel + 1);
      const carryScore = this.score;
      this.resetWorld(next);
      this.score = carryScore;
      this.state = GAME_STATE.PLAYING;
      this.canvas.focus();
      this.syncUI();
    }

    goToMainMenu() {
      this.resetWorld(1);
      this.setMenuTab("home");
      this.state = GAME_STATE.MAIN_MENU;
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
        const dt = Math.min(rawDt, 0.05);

        this.globalTime += dt;
        this.updateAtmosphere(dt);
        this.updateSpotlights();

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
    updateAtmosphere(dt) {
      for (let i = 0; i < this.dustMotes.length; i++) {
        const m = this.dustMotes[i];
        m.x += m.vx * dt;
        m.y += m.vy * dt + Math.sin(this.globalTime * 1.1 + m.phase) * 2 * dt;

        if (m.x > WORLD.WIDTH - WORLD.BORDER) m.x = WORLD.BORDER;
        if (m.y > WORLD.HEIGHT - WORLD.BORDER) m.y = WORLD.BORDER;
      }

      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const rp = this.ripples[i];
        rp.age += dt;
        if (rp.age >= rp.maxAge) {
          this.ripples.splice(i, 1);
        }
      }

      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.age += dt;
        ft.y += ft.vy * dt;
        if (ft.age >= ft.maxAge) {
          this.floatingTexts.splice(i, 1);
        }
      }

      if (this.scoreFlash > 0) {
        this.scoreFlash = Math.max(0, this.scoreFlash - dt);
      }
    }

    updateDynamicLevel() {
      const t = this.globalTime;
      let geometryMoved = false;

      for (let i = 0; i < this.level.walls.length; i++) {
        const w = this.level.walls[i];
        if (w.moveSpeed) {
          w.x = w.baseX + Math.sin(t * w.moveSpeed + (w.phase || 0)) * (w.moveX || 0);
          w.y = w.baseY + Math.sin(t * w.moveSpeed + (w.phase || 0)) * (w.moveY || 0);
          geometryMoved = true;
        }
      }
      for (let i = 0; i < this.level.obstacles.length; i++) {
        const o = this.level.obstacles[i];
        if (o.moveSpeed) {
          o.x = o.baseX + Math.sin(t * o.moveSpeed + (o.phase || 0)) * (o.moveX || 0);
          o.y = o.baseY + Math.sin(t * o.moveSpeed + (o.phase || 0)) * (o.moveY || 0);
          geometryMoved = true;
        }
      }
      for (let i = 0; i < this.level.shadowZones.length; i++) {
        const z = this.level.shadowZones[i];
        if (z.moveSpeed) {
          z.x = z.baseX + Math.sin(t * z.moveSpeed + (z.phase || 0)) * (z.moveX || 0);
          z.y = z.baseY + Math.sin(t * z.moveSpeed + (z.phase || 0)) * (z.moveY || 0);
        }
        // Deactivate any shadow zone temporarily eclipsed by moving solid geometry
        z.active = !this.solids.some(
          (s) => z.x < s.x + s.w && z.x + z.w > s.x && z.y < s.y + s.h && z.y + z.h > s.y
        );
      }

      this.geometryMoved = geometryMoved;
    }

    triggerShake(strength, duration) {
      this.shakeStrength = Math.max(this.shakeStrength, strength);
      this.shakeTime = Math.max(this.shakeTime, duration);
    }

    update(dt) {
      this.elapsedTime += dt;
      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
        if (this.shakeTime === 0) this.shakeStrength = 0;
      }

      // 0. Update shifting walls, moving platforms, and changing shadow zones
      this.updateDynamicLevel();

      // 1. Move player and resolve walls, obstacles, enemies & bounds
      this.updatePlayer(dt);

      // 2. Move patrolling guards and keep them clear of walls/obstacles
      this.updateGuardMovement(dt);

      // 3. Authoritative post-movement solid collision pass (prevents any guard
      //    or corner from shoving the player through walls, crates, or enemies)
      const bumpedGuards = this.resolveAllPlayerCollisions();

      // 4. Re-evaluate shadow zone & light exposure at the EXACT final position
      this.updatePlayerLighting(dt);

      // 5. Handle physical bump interactions using post-collision stealth state
      this.handleEnemyBumpInteractions(bumpedGuards);

      // 6. Update disguise energy using final post-collision stealth state
      this.updateDisguiseEnergy(dt);

      // 7. Run guard vision & detection against final coordinates and visibility
      this.updateGuardVision(dt);
      this.updateDetection(dt);
      this.updateTutorial(dt);
      this.checkIntelPickups();
      this.checkExtraction();

      if (
        this.state === GAME_STATE.PLAYING &&
        this.level.timeLimit &&
        this.elapsedTime >= this.level.timeLimit
      ) {
        this.timeExpired = true;
        this.state = GAME_STATE.GAME_OVER;
      }
    }

    updateTutorial(dt) {
      if (this.currentLevel !== 1) return;
      const p = this.player;

      if (this.tutorialStep === 0) {
        this.tutorialMovedDist += p.speed * dt;
        if (this.tutorialMovedDist >= 45) {
          this.tutorialStep = 1;
        }
      } else if (this.tutorialStep === 1) {
        if (p.hidden) {
          this.tutorialStep = 2;
        }
      } else if (this.tutorialStep === 2) {
        if (!p.hidden) {
          this.tutorialStep = 3;
        }
      }
    }

    addScore(points, x, y, label = null) {
      this.score += points;
      this.scoreFlash = 0.45;
      if (typeof x === "number" && typeof y === "number") {
        this.floatingTexts.push({
          x,
          y,
          vy: -26,
          text: label || `+${points}`,
          color: "#67e8f9",
          age: 0,
          maxAge: 0.95,
        });
      }
    }

    checkIntelPickups() {
      const p = this.player;
      for (let i = 0; i < this.level.intelNodes.length; i++) {
        const node = this.level.intelNodes[i];
        if (node.collected) continue;

        const dist = Math.hypot(p.x - node.x, p.y - node.y);
        if (dist <= p.radius + 14) {
          node.collected = true;
          this.intelCollected += 1;
          this.sound.playIntel();
          const stealthBonus = p.hidden ? 50 : 0;
          const pts = 250 + stealthBonus;
          this.addScore(
            pts,
            node.x,
            node.y - 10,
            stealthBonus > 0 ? "+300 STEALTH INTEL" : "+250 INTEL"
          );
          this.ripples.push({
            x: node.x,
            y: node.y,
            age: 0,
            maxAge: 0.5,
            maxRadius: 36,
            color: "56, 189, 248",
          });
        }
      }
    }

    resolveAllPlayerCollisions() {
      const p = this.player;
      const bumped = [];
      let hitSolid = false;

      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < this.guards.length; i++) {
          const g = this.guards[i];
          if (resolveCircleCircleCollision(p, g)) {
            hitSolid = true;
            if (!bumped.includes(g)) bumped.push(g);
          }
        }
        if (resolveCircleRectCollisions(p, this.solids)) hitSolid = true;
        if (clampEntityToBounds(p)) hitSolid = true;
      }

      p.colliding = p.colliding || hitSolid;
      p.touchingEnemy = bumped.length > 0;
      return bumped;
    }

    handleEnemyBumpInteractions(bumpedGuards) {
      const p = this.player;
      if (bumpedGuards.length === 0 || p.bumpCooldown > 0) return;

      p.bumpCooldown = 0.28;

      if (!p.hidden) {
        // Bumping into a guard while visible immediately jolts them toward the player
        for (let i = 0; i < bumpedGuards.length; i++) {
          const g = bumpedGuards[i];
          const ang = Math.atan2(p.y - g.y, p.x - g.x);
          g.lastSeen = { x: p.x, y: p.y };
          g.investigateTimer = 1.8;
          g.suspicion = Math.min(1, g.suspicion + 0.38);
          g.angle = lerpAngle(g.angle, ang, 0.8);
          g.alertState = g.suspicion >= 0.85 ? "alert" : "suspicious";
        }
        this.alertLevel = Math.min(100, this.alertLevel + 16);
        this.triggerShake(3.2, 0.14);
        this.ripples.push({
          x: p.x,
          y: p.y,
          age: 0,
          maxAge: 0.36,
          maxRadius: 28,
          color: "249, 115, 22",
        });
      } else {
        // Still physically blocked inside shadow, with subtle stealth contact cue
        this.ripples.push({
          x: p.x,
          y: p.y,
          age: 0,
          maxAge: 0.32,
          maxRadius: 22,
          color: "129, 140, 248",
        });
      }
    }

    updateDisguiseEnergy(dt) {
      const p = this.player;
      if (p.disguised) {
        const drainRate = p.hidden
          ? PLAYER_CONFIG.DISGUISE_DRAIN_PER_SEC * 0.4
          : p.inLight
          ? PLAYER_CONFIG.DISGUISE_DRAIN_PER_SEC * 1.25
          : PLAYER_CONFIG.DISGUISE_DRAIN_PER_SEC;
        p.disguiseEnergy = Math.max(0, p.disguiseEnergy - drainRate * dt);
        if (p.disguiseEnergy <= 0) {
          p.disguised = false;
        }
      } else {
        const recharge =
          PLAYER_CONFIG.DISGUISE_RECHARGE_PER_SEC +
          (p.hidden ? PLAYER_CONFIG.DISGUISE_RECHARGE_SHADOW_BONUS : p.inLight ? -8 : 0);
        p.disguiseEnergy = Math.min(100, p.disguiseEnergy + recharge * dt);
      }

      p.pulse += dt * 3.5;
    }

    updatePlayer(dt) {
      const p = this.player;
      const move = this.input.getMoveVector();
      const hasInput = move.x !== 0 || move.y !== 0;
      p.sneaking = this.input.isSneaking();
      if (p.bumpCooldown > 0) p.bumpCooldown = Math.max(0, p.bumpCooldown - dt);

      // Target velocity based on movement stance
      let maxSpeed = PLAYER_CONFIG.SPEED_NORMAL;
      if (p.disguised) maxSpeed = PLAYER_CONFIG.SPEED_DISGUISED;
      else if (p.sneaking) maxSpeed = PLAYER_CONFIG.SPEED_SNEAK;

      const targetVx = move.x * maxSpeed;
      const targetVy = move.y * maxSpeed;

      // Smooth acceleration / deceleration without sluggish drift
      const rate = hasInput ? PLAYER_CONFIG.ACCEL : PLAYER_CONFIG.DECEL;
      const maxDelta = rate * dt;
      const dvx = targetVx - p.vx;
      const dvy = targetVy - p.vy;
      const dvLen = Math.hypot(dvx, dvy);

      if (dvLen <= maxDelta || dvLen < 0.001) {
        p.vx = targetVx;
        p.vy = targetVy;
      } else {
        p.vx += (dvx / dvLen) * maxDelta;
        p.vy += (dvy / dvLen) * maxDelta;
      }

      // Snap tiny residual velocity cleanly to zero
      if (!hasInput && Math.hypot(p.vx, p.vy) < 2) {
        p.vx = 0;
        p.vy = 0;
      }

      // Sub-stepped movement & multi-pass sliding collision vs walls, obstacles & guards
      const substeps = PLAYER_CONFIG.COLLISION_SUBSTEPS;
      const subDt = dt / substeps;
      let collided = false;

      for (let s = 0; s < substeps; s++) {
        p.x += p.vx * subDt;
        p.y += p.vy * subDt;

        for (let i = 0; i < this.guards.length; i++) {
          if (resolveCircleCircleCollision(p, this.guards[i])) {
            collided = true;
          }
        }
        if (resolveCircleRectCollisions(p, this.solids)) {
          collided = true;
        }
        if (clampEntityToBounds(p)) {
          collided = true;
        }
      }

      p.colliding = collided;
      p.speed = Math.hypot(p.vx, p.vy);
      p.moving = p.speed > 6;

      // Smooth facing angle toward active input (or velocity when coasting)
      if (hasInput) {
        const targetAngle = Math.atan2(move.y, move.x);
        p.angle = lerpAngle(p.angle, targetAngle, 15 * dt);
      } else if (p.moving) {
        const targetAngle = Math.atan2(p.vy, p.vx);
        p.angle = lerpAngle(p.angle, targetAngle, 10 * dt);
      }

      if (p.moving) {
        const speedRatio = clamp(p.speed / PLAYER_CONFIG.SPEED_NORMAL, 0.25, 1);
        p.stridePhase += dt * (p.sneaking ? 7 : 12.5) * (0.55 + speedRatio * 0.55);

        // Emit subtle footstep ripple rings when walking upright
        if (!p.sneaking && !p.disguised && p.speed > 70) {
          p.stepTimer += dt;
          if (p.stepTimer >= 0.34) {
            p.stepTimer = 0;
            this.ripples.push({
              x: p.x,
              y: p.y,
              age: 0,
              maxAge: 0.55,
              maxRadius: 34,
            });
          }
        }
      } else {
        p.stepTimer = 0.22;
        p.idlePhase += dt * 2.4;
      }
    }

    updateGuardMovement(dt) {
      const p = this.player;

      for (let i = 0; i < this.guards.length; i++) {
        const g = this.guards[i];
        g.sweepPhase += dt;

        if (g.alertState === "chase" || g.alertState === "alert") {
          // Active pursuit toward visible player (or last seen position)
          const targetX = g.seesPlayer ? p.x : g.lastSeen ? g.lastSeen.x : g.x;
          const targetY = g.seesPlayer ? p.y : g.lastSeen ? g.lastSeen.y : g.y;
          const dx = targetX - g.x;
          const dy = targetY - g.y;
          const dist = Math.hypot(dx, dy);

          if (dist > 6) {
            const chaseSpeed = g.speed * 1.42;
            const targetAngle = Math.atan2(dy, dx);
            g.angle = lerpAngle(g.angle, targetAngle, 7.5 * dt);
            g.x += (dx / dist) * chaseSpeed * dt;
            g.y += (dy / dist) * chaseSpeed * dt;
            g.stridePhase += dt * 10.5;
          }
        } else if (g.alertState === "patrol") {
          if (g.waitTimer > 0) {
            g.waitTimer -= dt;
            const scan = Math.sin((g.waitTime - g.waitTimer) * 3.4) * 0.76; // ±43° corner scan
            g.angle = lerpAngle(g.angle, g.lookBaseAngle + scan, 3.4 * dt);
          } else {
            const target = g.waypoints[g.waypointIndex];
            const dx = target.x - g.x;
            const dy = target.y - g.y;
            const dist = Math.hypot(dx, dy);

            if (dist < 6) {
              g.waypointIndex = (g.waypointIndex + 1) % g.waypoints.length;
              const nextTarget = g.waypoints[g.waypointIndex];
              g.lookBaseAngle = Math.atan2(nextTarget.y - g.y, nextTarget.x - g.x);
              g.waitTimer = g.waitTime;
            } else {
              const targetAngle = Math.atan2(dy, dx);
              g.lookBaseAngle = targetAngle;
              const walkSweep = Math.sin(g.sweepPhase * 1.85) * 0.23; // ±13° patrol glance
              g.angle = lerpAngle(g.angle, targetAngle + walkSweep, 4.6 * dt);
              g.x += (dx / dist) * g.speed * dt;
              g.y += (dy / dist) * g.speed * dt;
              g.stridePhase += dt * 6.8;
            }
          }
        }

        // Defensively keep guards out of all solid walls & obstacles
        resolveCircleRectCollisions(g, this.solids);
        clampEntityToBounds(g);
      }
    }

    updateGuardVision(dt) {
      const p = this.player;

      for (let i = 0; i < this.guards.length; i++) {
        const g = this.guards[i];
        const toPlayerX = p.x - g.x;
        const toPlayerY = p.y - g.y;
        const playerDist = Math.hypot(toPlayerX, toPlayerY);
        const angleToPlayer = Math.atan2(toPlayerY, toPlayerX);

        // Effective detection range reacts to light exposure & manual disguise
        let effectiveRange = g.visionRange;
        if (p.inLight) effectiveRange *= 1.18;
        if (p.disguised && !p.inLight) effectiveRange *= 0.65;

        const dangerRange = effectiveRange * 0.62;
        const dangerHalfFov = g.visionAngle * 0.31;
        const angDelta = Math.abs(angleDiff(g.angle, angleToPlayer));
        const withinCone = angDelta <= g.visionAngle * 0.5;
        const withinRange = playerDist <= effectiveRange;
        const hasLOS =
          withinCone &&
          withinRange &&
          hasLineOfSight(g.x, g.y, p.x, p.y, this.solids);

        // Hidden players completely inside dark shadow zones MUST NOT be detected.
        const playerVisible = !p.hidden;
        g.seesPlayer = playerVisible && hasLOS;
        g.inDangerCore =
          g.seesPlayer && playerDist <= dangerRange && angDelta <= dangerHalfFov;
        g.sweepingHiddenPlayer = p.hidden && hasLOS;

        if (g.seesPlayer) {
          g.lastSeen = { x: p.x, y: p.y };
          g.investigateTimer = 2.1;
          const rangeBoost = g.inDangerCore ? 1.45 : 0.85;
          const lightBoost = p.inLight ? 1.3 : 1;
          g.suspicion = Math.min(1, g.suspicion + dt * 2.0 * rangeBoost * lightBoost);
          g.angle = lerpAngle(g.angle, angleToPlayer, 4.8 * dt);
          g.alertState =
            g.suspicion >= 0.85
              ? "alert"
              : g.suspicion >= 0.42
              ? "chase"
              : "suspicious";
        } else {
          g.suspicion = Math.max(0, g.suspicion - dt * 1.15);

          if (g.investigateTimer > 0 && g.lastSeen) {
            // Brief suspicious pause sweeping across player's last known spot
            g.investigateTimer -= dt;
            const lastAng = Math.atan2(g.lastSeen.y - g.y, g.lastSeen.x - g.x);
            const scanOffset = Math.sin(this.globalTime * 3.6 + i) * 0.52;
            g.angle = lerpAngle(g.angle, lastAng + scanOffset, 3.2 * dt);
            g.alertState = "suspicious";
            if (g.investigateTimer <= 0) {
              g.lastSeen = null;
              g.alertState = "patrol";
            }
          } else {
            g.alertState = "patrol";
          }
        }

        // Cache raycasted outer caution cone & inner danger cone for crisp layered rendering
        g.outerCone = computeConePolygon(
          g.x,
          g.y,
          g.angle,
          g.visionAngle,
          g.visionRange,
          38,
          this.solids
        );
        g.innerCone = computeConePolygon(
          g.x,
          g.y,
          g.angle,
          g.visionAngle * 0.62,
          g.visionRange * 0.62,
          24,
          this.solids
        );
      }
    }

    updateDetection(dt) {
      const p = this.player;
      const anySeeing = this.guards.some((g) => g.seesPlayer);
      const anyDangerCore = this.guards.some((g) => g.inDangerCore);

      if (anySeeing) {
        let rate = DETECTION_CONFIG.FILL_RATE_EXPOSED;
        if (p.disguised) {
          rate = p.lightLevel === 1
            ? DETECTION_CONFIG.FILL_RATE_DISGUISED * 1.8
            : DETECTION_CONFIG.FILL_RATE_DISGUISED * 0.6;
        } else if (p.lightLevel === 1) {
          rate = DETECTION_CONFIG.FILL_RATE_LIT;
        }

        if (anyDangerCore) rate *= 1.32;
        else rate *= 0.85;

        if (p.moving && !p.sneaking && !p.disguised) {
          rate *= 1.2;
        }

        this.detectionRate = rate;
        this.alertLevel = Math.min(100, this.alertLevel + rate * dt);
        this.detectionCountdown = Math.max(0, (100 - this.alertLevel) / rate);
      } else {
        this.detectionRate = 0;
        this.detectionCountdown = null;
        this.alertLevel = Math.max(
          0,
          this.alertLevel - DETECTION_CONFIG.DECAY_RATE * dt
        );
      }

      if (this.alertLevel > this.peakAlert) {
        this.peakAlert = this.alertLevel;
      }

      if (this.alertLevel >= DETECTION_CONFIG.CAUGHT_THRESHOLD) {
        this.sound.playGameOver();
        this.state = GAME_STATE.GAME_OVER;
      }
    }

    checkExtraction() {
      const goal = this.level.extraction;
      const dist = Math.hypot(this.player.x - goal.x, this.player.y - goal.y);
      if (dist <= goal.radius + this.player.radius * 0.5) {
        const extractBonus = 500;
        const timeBonus = this.level.timeLimit
          ? Math.max(0, Math.round((this.level.timeLimit - this.elapsedTime) * 6))
          : Math.max(0, Math.round((90 - this.elapsedTime) * 4));
        const undetectedBonus =
          this.peakAlert === 0 ? 500 : this.peakAlert < 30 ? 200 : 0;
        const totalBonus = extractBonus + timeBonus + undetectedBonus;
        this.addScore(
          totalBonus,
          goal.x,
          goal.y - 16,
          this.peakAlert === 0 ? `+${totalBonus} GHOST!` : `+${totalBonus} EXTRACTED`
        );
        const rating =
          this.peakAlert === 0
            ? "Undetected Ghost (+500)"
            : this.peakAlert < 30
            ? "Low Alert (+200)"
            : "Detected (+0)";
        this.lastBonusBreakdown = `Time +${timeBonus}  |  ${rating}`;
        this.sound.playVictory();
        const bestPrev = this.saveData.bestScores[this.currentLevel] || 0;
        if (this.score > bestPrev) {
          this.saveData.bestScores[this.currentLevel] = this.score;
          this.persistSaveData();
        }
        this.state =
          this.currentLevel < TOTAL_LEVELS
            ? GAME_STATE.LEVEL_COMPLETE
            : GAME_STATE.VICTORY;
      }
    }

    // ----------------------------------------------------------------------
    // HUD / Overlay Synchronization
    // ----------------------------------------------------------------------
    syncUI() {
      const lvlStr = `LVL ${String(this.level.number).padStart(2, "0")}`;
      this.ui.levelBadge.textContent = lvlStr;
      this.ui.sectorName.textContent = this.level.sector;

      if (this.ui.bestLvl1) {
        this.ui.bestLvl1.textContent = `Best: ${String(this.saveData.bestScores[1] || 0).padStart(4, "0")}`;
        this.ui.bestLvl2.textContent = `Best: ${String(this.saveData.bestScores[2] || 0).padStart(4, "0")}`;
        this.ui.bestLvl3.textContent = `Best: ${String(this.saveData.bestScores[3] || 0).padStart(4, "0")}`;
        this.ui.bestLvl4.textContent = `Best: ${String(this.saveData.bestScores[4] || 0).padStart(4, "0")}`;
      }

      this.ui.scoreValue.textContent = String(this.score).padStart(4, "0");
      this.ui.scoreValue.classList.toggle("score-pop", this.scoreFlash > 0);
      const remaining = this.level.timeLimit
        ? Math.max(0, this.level.timeLimit - this.elapsedTime)
        : null;
      this.ui.timerValue.textContent =
        this.currentLevel === 1
          ? "PRACTICE"
          : remaining !== null
          ? formatTime(remaining)
          : formatTime(this.elapsedTime);
      this.ui.timerValue.classList.toggle(
        "timer-low",
        remaining !== null && remaining <= 15 && this.state === GAME_STATE.PLAYING
      );

      // Interactive Level 1 Tutorial Banner
      const showTutorial =
        this.currentLevel === 1 && this.state === GAME_STATE.PLAYING;
      this.ui.tutorialBanner.classList.toggle("hidden", !showTutorial);
      if (showTutorial) {
        const steps = [
          {
            tag: "STEP 1/4 · MOVEMENT",
            text: "Use WASD or Arrow keys to move around. Hold Shift to sneak quietly.",
          },
          {
            tag: "STEP 2/4 · SHADOW DISGUISE",
            text: "Step completely inside a dark SHADOW zone to hide from guards.",
          },
          {
            tag: "STEP 3/4 · VISIBILITY",
            text: "Leave the shadow zone (or step into light) — notice you become VISIBLE!",
          },
          {
            tag: "STEP 4/4 · EXTRACTION",
            text: "Use shadows to slip past the guard and reach the glowing EXFIL exit.",
          },
        ];
        const active = steps[Math.min(this.tutorialStep, steps.length - 1)];
        this.ui.tutorialStepTag.textContent = active.tag;
        this.ui.tutorialText.textContent = active.text;
      }

      const totalIntel = this.level.intelNodes.length;
      this.ui.intelValue.textContent = `${this.intelCollected}/${totalIntel}`;
      const pipEls = this.ui.intelPips.children;
      for (let i = 0; i < pipEls.length; i++) {
        pipEls[i].classList.toggle("collected", i < this.intelCollected);
      }

      const disguisePct = Math.round(this.player.disguiseEnergy);
      this.ui.disguiseBar.style.width = `${disguisePct}%`;
      this.ui.disguisePercent.textContent = `${disguisePct}%`;

      const alertPct = Math.round(this.alertLevel);
      this.ui.alertBar.style.width = `${alertPct}%`;
      this.ui.alertPercent.textContent = `${alertPct}%`;

      // Detection status tier
      const detText = this.ui.detectionText;
      const detBar = this.ui.alertBar;
      detText.className = "detect-state";
      detBar.className = "meter-fill meter-alert";
      if (this.state === GAME_STATE.GAME_OVER || alertPct >= 100) {
        detText.textContent = "Spotted";
        detText.classList.add("detect-spotted");
        detBar.classList.add("lvl-spotted");
      } else if (this.detectionCountdown !== null && this.state === GAME_STATE.PLAYING) {
        detText.textContent = `${this.detectionCountdown.toFixed(1)}s`;
        detText.classList.add(alertPct >= 60 ? "detect-alert" : "detect-caution");
        detBar.classList.add(alertPct >= 60 ? "lvl-alert" : "lvl-caution");
      } else if (alertPct >= 10) {
        detText.textContent = this.player.hidden ? "Escaping" : "Caution";
        detText.classList.add("detect-caution");
        detBar.classList.add("lvl-caution");
      } else {
        detText.textContent = "Clear";
        detText.classList.add("detect-clear");
      }

      // Visibility badge & SVG eye icon
      const badge = this.ui.statusBadge;
      const icon = this.ui.visIcon;
      badge.className = "status-badge";
      icon.className = "vis-icon";

      if (this.state === GAME_STATE.MAIN_MENU) {
        badge.textContent = "Standby";
        badge.classList.add("status-hidden");
        icon.classList.add("vis-hidden");
      } else if (this.state === GAME_STATE.GAME_OVER) {
        badge.textContent = "Detected";
        badge.classList.add("status-detected");
        icon.classList.add("vis-alert");
      } else if (this.state === GAME_STATE.LEVEL_COMPLETE || this.state === GAME_STATE.VICTORY) {
        badge.textContent = "Extracted";
        badge.classList.add("status-disguised");
        icon.classList.add("vis-disguised");
      } else if (this.alertLevel >= DETECTION_CONFIG.ALERT_THRESHOLD) {
        badge.textContent = "Alert!";
        badge.classList.add("status-alert");
        icon.classList.add("vis-alert");
      } else if (this.player.inLight) {
        badge.textContent = "In Light";
        badge.classList.add("status-lit");
        icon.classList.add("vis-lit");
      } else if (this.player.disguised) {
        badge.textContent = "Disguised";
        badge.classList.add("status-disguised");
        icon.classList.add("vis-disguised");
      } else if (this.player.hidden) {
        badge.textContent = "Hidden";
        badge.classList.add("status-hidden");
        icon.classList.add("vis-hidden");
      } else if (this.player.partialShadow) {
        badge.textContent = "Partial";
        badge.classList.add("status-partial");
        icon.classList.add("vis-partial");
      } else {
        badge.textContent = "Visible";
        badge.classList.add("status-exposed");
        icon.classList.add("vis-exposed");
      }

      this.setOverlayVisibility(this.ui.titleOverlay, this.state === GAME_STATE.MAIN_MENU);
      this.setOverlayVisibility(this.ui.pauseOverlay, this.state === GAME_STATE.PAUSED);

      if (this.state === GAME_STATE.PAUSED) {
        this.ui.pauseStats.textContent =
          `${lvlStr} (${this.level.sector})  |  Score: ${this.score}\n` +
          `Time: ${formatTime(this.elapsedTime)}  |  Intel: ${this.intelCollected}/${totalIntel}`;
      }

      const isEnd =
        this.state === GAME_STATE.LEVEL_COMPLETE ||
        this.state === GAME_STATE.GAME_OVER ||
        this.state === GAME_STATE.VICTORY;
      this.setOverlayVisibility(this.ui.endOverlay, isEnd);

      this.ui.nextLevelBtn.classList.toggle("hidden", this.state !== GAME_STATE.LEVEL_COMPLETE);
      this.ui.retryBtn.className =
        this.state === GAME_STATE.LEVEL_COMPLETE ? "btn-secondary" : "btn-primary";
      this.ui.retryBtn.textContent =
        this.state === GAME_STATE.VICTORY ? "Play Again" : "Restart";

      if (this.state === GAME_STATE.GAME_OVER) {
        this.ui.endEyebrow.textContent = `${lvlStr} · Game Over`;
        this.ui.endTitle.textContent = this.timeExpired ? "Time Expired" : "Game Over";
        this.ui.endCopy.textContent = this.timeExpired
          ? "The extraction window closed before you could escape."
          : "A guard locked onto your silhouette before you could slip away.";
        this.ui.endStats.textContent =
          `Score: ${this.score}  |  Intel: ${this.intelCollected}/${totalIntel}\n` +
          `Time survived: ${formatTime(this.elapsedTime)}  |  Peak alert: ${Math.round(this.peakAlert)}%`;
      } else if (this.state === GAME_STATE.LEVEL_COMPLETE) {
        this.ui.endEyebrow.textContent = `${lvlStr} · Level Completed`;
        this.ui.endTitle.textContent = "Sector Cleared";
        this.ui.endCopy.textContent =
          "Extraction confirmed. Proceed to the next security sector.";
        this.ui.endStats.textContent =
          `Score: ${this.score}  |  Intel: ${this.intelCollected}/${totalIntel}\n` +
          `Clear Time: ${formatTime(this.elapsedTime)}  |  Peak Alert: ${Math.round(this.peakAlert)}%\n` +
          `${this.lastBonusBreakdown}`;
      } else if (this.state === GAME_STATE.VICTORY) {
        this.ui.endEyebrow.textContent = "All Sectors Cleared";
        this.ui.endTitle.textContent = "Victory";
        this.ui.endCopy.textContent =
          "Clean entry, clean exit. You ghosted the entire facility.";
        this.ui.endStats.textContent =
          `Final Score: ${this.score}  |  Intel: ${this.intelCollected}/${totalIntel}\n` +
          `Clear Time: ${formatTime(this.elapsedTime)}  |  Peak Alert: ${Math.round(this.peakAlert)}%\n` +
          `${this.lastBonusBreakdown}`;
      }

      this.ui.pauseBtn.disabled =
        this.state !== GAME_STATE.PLAYING && this.state !== GAME_STATE.PAUSED;
      this.ui.pauseBtn.textContent =
        this.state === GAME_STATE.PAUSED ? "Resume" : "Pause";
      this.ui.restartBtn.disabled = this.state === GAME_STATE.MAIN_MENU;
    }

    setOverlayVisibility(el, visible) {
      el.classList.toggle("hidden", !visible);
      el.setAttribute("aria-hidden", String(!visible));
    }

    // ----------------------------------------------------------------------
    // Canvas Rendering Pipeline
    // ----------------------------------------------------------------------
    render() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, WORLD.WIDTH, WORLD.HEIGHT);

      ctx.save();
      if (this.shakeTime > 0 && this.shakeStrength > 0) {
        const sx = (Math.random() - 0.5) * 2 * this.shakeStrength;
        const sy = (Math.random() - 0.5) * 2 * this.shakeStrength;
        ctx.translate(sx, sy);
      }

      // 1. Pre-rendered procedural concrete floor
      ctx.drawImage(this.floorCache, 0, 0);

      // 2. High-contrast shadow cover zones (under lightmap)
      this.drawShadowZones(ctx);

      // 3. Extraction helipad/hatch
      this.drawExtraction(ctx);

      // 3b. Subtle patrol route hints beneath guards
      this.drawPatrolPaths(ctx);

      // 4. Footstep ripples
      this.drawRipples(ctx);

      // 5. Raycasted illuminated zone floor tints (lamps & sweeping spotlight)
      this.drawIlluminatedZones(ctx);

      // 6. Guard raycasted flashlight vision cones (occluded by walls & obstacles)
      this.drawGuardVisionCones(ctx);

      // 7. Ground contact shadows for walls & obstacles
      this.drawArchitectureShadows(ctx);

      // 8. Obstacles (crates, pillars, consoles)
      this.drawObstacles(ctx);

      // 9. Structural 2.5D walls
      this.drawWalls(ctx);

      // 10. Dynamic composited darkness & cast-shadow lightmap overlay
      this.renderLightmap();
      ctx.drawImage(this.lightmapCanvas, 0, 0);

      // 11. Subtle glowing zone borders, lamp fixtures, intel pickups & vision cone outlines
      this.drawShadowZoneMarkers(ctx);
      this.drawIntelNodes(ctx);
      this.drawVisionConeOverlays(ctx);
      this.drawLightFixtures(ctx);

      // 12. Characters (read cleanly in both deep shadow and bright light)
      this.drawGuards(ctx);
      this.drawPlayer(ctx);

      // 13. Diagonal moonlight beams, floating popups & drifting dust motes
      this.drawMoonBeams(ctx);
      this.drawFloatingTexts(ctx);
      this.drawDustMotes(ctx);

      // 14. Moody stealth vignette & alert edge pulse
      this.drawVignette(ctx);
      ctx.restore();
    }

    renderLightmap() {
      const lctx = this.lightmapCtx;
      lctx.clearRect(0, 0, WORLD.WIDTH, WORLD.HEIGHT);

      // Base ambient night-blue darkness across normal floor
      lctx.globalCompositeOperation = "source-over";
      lctx.fillStyle = LIGHTING_CONFIG.AMBIENT_DARKNESS;
      lctx.fillRect(0, 0, WORLD.WIDTH, WORLD.HEIGHT);

      // Deepen defined Shadow Zones so they stand out unmistakably from normal floor
      for (let i = 0; i < this.level.shadowZones.length; i++) {
        const z = this.level.shadowZones[i];
        const grad = lctx.createRadialGradient(
          z.x + z.w * 0.5,
          z.y + z.h * 0.5,
          Math.min(z.w, z.h) * 0.14,
          z.x + z.w * 0.5,
          z.y + z.h * 0.5,
          Math.max(z.w, z.h) * 0.72
        );
        grad.addColorStop(0, LIGHTING_CONFIG.SHADOW_EXTRA_DARKNESS);
        grad.addColorStop(1, "rgba(3, 6, 16, 0.28)");
        lctx.fillStyle = grad;
        lctx.beginPath();
        lctx.roundRect(z.x, z.y, z.w, z.h, 8);
        lctx.fill();
      }

      // Carve out illuminated areas using destination-out
      lctx.globalCompositeOperation = "destination-out";

      // 1. Static raycasted overhead lamps (walls & obstacles block light!)
      for (let i = 0; i < this.level.lamps.length; i++) {
        const l = this.level.lamps[i];
        const flicker =
          1 - l.flicker * 0.4 + Math.sin(this.globalTime * 4.2 + l.phase) * l.flicker * 0.4;
        const r = l.radius * flicker;

        lctx.save();
        tracePolygon(lctx, l.polygon);
        lctx.clip();
        const grad = lctx.createRadialGradient(l.x, l.y, 8, l.x, l.y, r);
        grad.addColorStop(0, "rgba(0, 0, 0, 0.98)");
        grad.addColorStop(0.55, "rgba(0, 0, 0, 0.76)");
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        lctx.fillStyle = grad;
        lctx.beginPath();
        lctx.arc(l.x, l.y, r, 0, Math.PI * 2);
        lctx.fill();
        lctx.restore();
      }

      // 2. Dynamic sweeping overhead spotlights
      for (let i = 0; i < this.level.spotlights.length; i++) {
        const s = this.level.spotlights[i];
        lctx.save();
        tracePolygon(lctx, s.polygon);
        lctx.clip();
        const grad = lctx.createRadialGradient(s.x, s.y, 10, s.x, s.y, s.range);
        grad.addColorStop(0, "rgba(0, 0, 0, 0.96)");
        grad.addColorStop(0.7, "rgba(0, 0, 0, 0.72)");
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        lctx.fillStyle = grad;
        lctx.beginPath();
        lctx.arc(s.x, s.y, s.range, 0, Math.PI * 2);
        lctx.fill();
        lctx.restore();
      }

      // 3. Guard flashlight cones punch right through darkness
      for (let i = 0; i < this.guards.length; i++) {
        const g = this.guards[i];
        const cone =
          g.outerCone && g.outerCone.length >= 3
            ? g.outerCone
            : computeConePolygon(
                g.x,
                g.y,
                g.angle,
                g.visionAngle,
                g.visionRange,
                28,
                this.solids
              );
        lctx.save();
        tracePolygon(lctx, cone);
        lctx.clip();
        const grad = lctx.createRadialGradient(g.x, g.y, 8, g.x, g.y, g.visionRange);
        grad.addColorStop(0, "rgba(0, 0, 0, 0.95)");
        grad.addColorStop(0.65, "rgba(0, 0, 0, 0.62)");
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        lctx.fillStyle = grad;
        lctx.beginPath();
        lctx.arc(g.x, g.y, g.visionRange, 0, Math.PI * 2);
        lctx.fill();
        lctx.restore();
      }

      // 4. Soft skylight wash over extraction hatch
      const goal = this.level.extraction;
      const gGrad = lctx.createRadialGradient(goal.x, goal.y, 8, goal.x, goal.y, 88);
      gGrad.addColorStop(0, "rgba(0, 0, 0, 0.92)");
      gGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      lctx.fillStyle = gGrad;
      lctx.beginPath();
      lctx.arc(goal.x, goal.y, 88, 0, Math.PI * 2);
      lctx.fill();

      // 5. Subtle personal halo around player so silhouette stays readable even in deep shadow
      const p = this.player;
      const haloR = p.inShadow ? 34 : 52;
      const haloAlpha = p.inShadow ? 0.34 : 0.48;
      const pGrad = lctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, haloR);
      pGrad.addColorStop(0, `rgba(0, 0, 0, ${haloAlpha})`);
      pGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      lctx.fillStyle = pGrad;
      lctx.beginPath();
      lctx.arc(p.x, p.y, haloR, 0, Math.PI * 2);
      lctx.fill();

      lctx.globalCompositeOperation = "source-over";
    }

    drawShadowZones(ctx) {
      for (let i = 0; i < this.level.shadowZones.length; i++) {
        const z = this.level.shadowZones[i];

        // Soft feathered outer penumbra transitioning from normal floor
        ctx.save();
        ctx.fillStyle = "rgba(3, 6, 15, 0.42)";
        ctx.beginPath();
        ctx.roundRect(z.x - 6, z.y - 6, z.w + 12, z.h + 12, 13);
        ctx.fill();

        // Deep velvety obsidian-indigo shadow core
        const grad = ctx.createRadialGradient(
          z.x + z.w * 0.5,
          z.y + z.h * 0.5,
          Math.min(z.w, z.h) * 0.1,
          z.x + z.w * 0.5,
          z.y + z.h * 0.5,
          Math.max(z.w, z.h) * 0.72
        );
        grad.addColorStop(0, "rgba(2, 4, 12, 0.92)");
        grad.addColorStop(1, "rgba(6, 10, 24, 0.76)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(z.x, z.y, z.w, z.h, 8);
        ctx.fill();

        // Crisp diagonal stealth hatching inside shadow pool
        ctx.clip();
        ctx.strokeStyle = "rgba(99, 102, 241, 0.11)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let offset = -z.h; offset < z.w + z.h; offset += 12) {
          ctx.moveTo(z.x + offset, z.y);
          ctx.lineTo(z.x + offset - z.h * 0.5, z.y + z.h);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    drawShadowZoneMarkers(ctx) {
      const p = this.player;
      for (let i = 0; i < this.level.shadowZones.length; i++) {
        const z = this.level.shadowZones[i];
        const fullyInside =
          circleCompletelyInsideRect(p.x, p.y, p.radius, z) &&
          this.state === GAME_STATE.PLAYING;
        const partial =
          !fullyInside &&
          circleOverlapsRect(p.x, p.y, p.radius, z) &&
          this.state === GAME_STATE.PLAYING;
        const hiddenInZone = fullyInside && !p.inLight;
        const litInZone = fullyInside && p.inLight;

        // Dashed perimeter border reflects exact containment state
        ctx.save();
        ctx.strokeStyle = hiddenInZone
          ? "rgba(129, 140, 248, 0.72)"
          : litInZone
          ? "rgba(253, 224, 71, 0.55)"
          : partial
          ? "rgba(192, 132, 252, 0.45)"
          : "rgba(99, 102, 241, 0.22)";
        ctx.lineWidth = hiddenInZone ? 1.5 : 1;
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        ctx.roundRect(z.x + 0.5, z.y + 0.5, z.w - 1, z.h - 1, 8);
        ctx.stroke();
        ctx.setLineDash([]);

        // Tactical corner brackets
        const cLen = 12;
        ctx.strokeStyle = hiddenInZone
          ? COLORS.shadowActiveBorder
          : litInZone
          ? "rgba(253, 224, 71, 0.78)"
          : partial
          ? "rgba(192, 132, 252, 0.72)"
          : "rgba(129, 140, 248, 0.48)";
        ctx.lineWidth = hiddenInZone || litInZone ? 2.1 : 1.25;
        ctx.beginPath();
        ctx.moveTo(z.x, z.y + cLen);
        ctx.lineTo(z.x, z.y);
        ctx.lineTo(z.x + cLen, z.y);
        ctx.moveTo(z.x + z.w - cLen, z.y);
        ctx.lineTo(z.x + z.w, z.y);
        ctx.lineTo(z.x + z.w, z.y + cLen);
        ctx.moveTo(z.x + z.w, z.y + z.h - cLen);
        ctx.lineTo(z.x + z.w, z.y + z.h);
        ctx.lineTo(z.x + z.w - cLen, z.y + z.h);
        ctx.moveTo(z.x + cLen, z.y + z.h);
        ctx.lineTo(z.x, z.y + z.h);
        ctx.lineTo(z.x, z.y + z.h - cLen);
        ctx.stroke();

        // Contextual floor watermark clearly explaining current stealth status
        ctx.font = "700 8px 'Cascadia Code', Consolas, monospace";
        ctx.textAlign = "center";
        let label = "SHADOW";
        let labelColor = "rgba(129, 140, 248, 0.24)";
        if (hiddenInZone) {
          label = "HIDDEN";
          labelColor = "rgba(165, 180, 252, 0.78)";
        } else if (litInZone) {
          label = "EXPOSED";
          labelColor = "rgba(253, 230, 138, 0.85)";
        } else if (partial) {
          label = "PARTIAL";
          labelColor = "rgba(216, 180, 254, 0.75)";
        }
        ctx.fillStyle = labelColor;
        ctx.fillText(label, z.x + z.w * 0.5, z.y + z.h - 8);
        ctx.restore();
      }
    }

    drawExtraction(ctx) {
      const goal = this.level.extraction;
      const pulse = 0.5 + 0.5 * Math.sin(this.globalTime * 3.2);

      // Recessed steel hatch pad
      ctx.save();
      ctx.fillStyle = "#0b131e";
      ctx.strokeStyle = "#1f3430";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(goal.x - 36, goal.y - 36, 72, 72, 10);
      ctx.fill();
      ctx.stroke();

      // Inner hatch seams
      ctx.strokeStyle = "rgba(16, 185, 129, 0.16)";
      ctx.lineWidth = 1;
      ctx.strokeRect(goal.x - 28, goal.y - 28, 56, 56);

      // Ambient pulse glow
      const outerRadius = goal.radius + 10 + pulse * 10;
      const grad = ctx.createRadialGradient(
        goal.x,
        goal.y,
        3,
        goal.x,
        goal.y,
        outerRadius
      );
      grad.addColorStop(0, "rgba(16, 185, 129, 0.45)");
      grad.addColorStop(1, "rgba(16, 185, 129, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(goal.x, goal.y, outerRadius, 0, Math.PI * 2);
      ctx.fill();

      // Rotating segmented beacon ring
      ctx.translate(goal.x, goal.y);
      ctx.rotate(this.globalTime * 0.65);
      ctx.strokeStyle = COLORS.goalCore;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([9, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, goal.radius - 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Center diamond emblem
      ctx.save();
      ctx.translate(goal.x, goal.y);
      ctx.fillStyle = "#34d399";
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, 8);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.font = "700 9px 'Cascadia Code', Consolas, monospace";
      ctx.fillStyle = "rgba(110, 231, 183, 0.9)";
      ctx.textAlign = "center";
      ctx.fillText("EXFIL", goal.x, goal.y + 49);
    }

    drawRipples(ctx) {
      for (let i = 0; i < this.ripples.length; i++) {
        const rp = this.ripples[i];
        const t = rp.age / rp.maxAge;
        const radius = 8 + rp.maxRadius * t;
        const alpha = (1 - t) * (rp.color ? 0.5 : 0.24);
        const rgb = rp.color || "148, 163, 184";
        ctx.strokeStyle = `rgba(${rgb}, ${alpha})`;
        ctx.lineWidth = rp.color ? 1.8 : 1.25;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    drawIlluminatedZones(ctx) {
      // Static raycasted overhead lamps
      for (let i = 0; i < this.level.lamps.length; i++) {
        const l = this.level.lamps[i];
        const flicker =
          1 - l.flicker * 0.4 + Math.sin(this.globalTime * 4.2 + l.phase) * l.flicker * 0.4;
        const r = l.radius * (0.96 + flicker * 0.04);

        ctx.save();
        tracePolygon(ctx, l.polygon);
        ctx.clip();

        const grad = ctx.createRadialGradient(l.x, l.y, 6, l.x, l.y, r);
        grad.addColorStop(0, `rgba(${l.tint}, ${l.intensity * flicker})`);
        grad.addColorStop(0.55, `rgba(${l.tint}, ${l.intensity * 0.42 * flicker})`);
        grad.addColorStop(1, `rgba(${l.tint}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(l.x, l.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Dynamic sweeping overhead security spotlights
      for (let i = 0; i < this.level.spotlights.length; i++) {
        const s = this.level.spotlights[i];
        ctx.save();
        tracePolygon(ctx, s.polygon);
        ctx.clip();

        const grad = ctx.createRadialGradient(s.x, s.y, 8, s.x, s.y, s.range);
        grad.addColorStop(0, `rgba(${s.tint}, 0.34)`);
        grad.addColorStop(0.55, `rgba(${s.tint}, 0.14)`);
        grad.addColorStop(1, `rgba(${s.tint}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.range, 0, Math.PI * 2);
        ctx.fill();

        // Crisp subtle cone edge line
        ctx.strokeStyle = `rgba(${s.tint}, 0.2)`;
        ctx.lineWidth = 1;
        tracePolygon(ctx, s.polygon);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawLightFixtures(ctx) {
      // Subtle overhead bulb housings marking static illuminated zone centers
      for (let i = 0; i < this.level.lamps.length; i++) {
        const l = this.level.lamps[i];
        ctx.save();
        ctx.strokeStyle = `rgba(${l.tint}, 0.35)`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(l.x, l.y, 8, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `rgba(${l.tint}, 0.72)`;
        ctx.beginPath();
        ctx.arc(l.x, l.y, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Rotating security spotlight emitters
      for (let i = 0; i < this.level.spotlights.length; i++) {
        const s = this.level.spotlights[i];
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        ctx.fillStyle = "#1e293b";
        ctx.strokeStyle = "#64748b";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = `rgba(${s.tint}, 0.95)`;
        ctx.fillRect(5, -3, 5, 6);
        ctx.restore();
      }
    }

    drawPatrolPaths(ctx) {
      ctx.save();
      ctx.strokeStyle = "rgba(245, 158, 11, 0.085)";
      ctx.fillStyle = "rgba(245, 158, 11, 0.16)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 10]);

      for (let i = 0; i < this.guards.length; i++) {
        const pts = this.guards[i].waypoints;
        if (pts.length < 2) continue;

        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let k = 1; k < pts.length; k++) {
          ctx.lineTo(pts[k].x, pts[k].y);
        }
        ctx.closePath();
        ctx.stroke();

        // Tiny waypoint markers
        ctx.setLineDash([]);
        for (let k = 0; k < pts.length; k++) {
          ctx.beginPath();
          ctx.arc(pts[k].x, pts[k].y, 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.setLineDash([4, 10]);
      }

      ctx.restore();
    }

    drawGuardVisionCones(ctx) {
      for (let i = 0; i < this.guards.length; i++) {
        const g = this.guards[i];
        const outer =
          g.outerCone && g.outerCone.length >= 3
            ? g.outerCone
            : computeConePolygon(
                g.x,
                g.y,
                g.angle,
                g.visionAngle,
                g.visionRange,
                38,
                this.solids
              );
        const inner =
          g.innerCone && g.innerCone.length >= 3
            ? g.innerCone
            : computeConePolygon(
                g.x,
                g.y,
                g.angle,
                g.visionAngle * 0.62,
                g.visionRange * 0.62,
                24,
                this.solids
              );

        const isAlert = g.alertState === "alert" || g.alertState === "chase" || this.alertLevel >= 80;
        const isSuspicious = g.seesPlayer || g.alertState === "suspicious";

        // Outer peripheral caution zone
        ctx.save();
        tracePolygon(ctx, outer);
        const outerGrad = ctx.createRadialGradient(g.x, g.y, 8, g.x, g.y, g.visionRange);
        if (isAlert) {
          outerGrad.addColorStop(0, "rgba(239, 68, 68, 0.42)");
          outerGrad.addColorStop(0.65, "rgba(239, 68, 68, 0.18)");
          outerGrad.addColorStop(1, "rgba(239, 68, 68, 0.04)");
        } else if (isSuspicious) {
          outerGrad.addColorStop(0, "rgba(249, 115, 22, 0.34)");
          outerGrad.addColorStop(0.65, "rgba(245, 158, 11, 0.14)");
          outerGrad.addColorStop(1, "rgba(245, 158, 11, 0.03)");
        } else {
          outerGrad.addColorStop(0, "rgba(251, 191, 36, 0.24)");
          outerGrad.addColorStop(0.65, "rgba(245, 158, 11, 0.11)");
          outerGrad.addColorStop(1, "rgba(16, 185, 129, 0.025)");
        }
        ctx.fillStyle = outerGrad;
        ctx.fill();
        ctx.restore();

        // Inner high-danger core wedge
        ctx.save();
        tracePolygon(ctx, inner);
        const innerGrad = ctx.createRadialGradient(g.x, g.y, 6, g.x, g.y, g.visionRange * 0.62);
        if (isAlert) {
          innerGrad.addColorStop(0, "rgba(220, 38, 38, 0.56)");
          innerGrad.addColorStop(1, "rgba(239, 68, 68, 0.12)");
        } else if (isSuspicious) {
          innerGrad.addColorStop(0, "rgba(239, 68, 68, 0.4)");
          innerGrad.addColorStop(1, "rgba(249, 115, 22, 0.08)");
        } else {
          innerGrad.addColorStop(0, "rgba(249, 115, 22, 0.28)");
          innerGrad.addColorStop(1, "rgba(245, 158, 11, 0.05)");
        }
        ctx.fillStyle = innerGrad;
        ctx.fill();
        ctx.restore();
      }
    }

    // Crisp rim lines, safe/danger zone separators, and lock-on sightline above darkness pass
    drawVisionConeOverlays(ctx) {
      const p = this.player;

      for (let i = 0; i < this.guards.length; i++) {
        const g = this.guards[i];
        if (!g.outerCone || g.outerCone.length < 3) continue;

        const isAlert = g.alertState === "alert" || g.alertState === "chase" || this.alertLevel >= 80;
        const isSuspicious = g.seesPlayer || g.alertState === "suspicious";

        // Outer boundary rim
        ctx.save();
        tracePolygon(ctx, g.outerCone);
        ctx.strokeStyle = isAlert
          ? "rgba(248, 113, 113, 0.62)"
          : isSuspicious
          ? "rgba(251, 146, 60, 0.48)"
          : g.sweepingHiddenPlayer
          ? "rgba(129, 140, 248, 0.35)"
          : "rgba(251, 191, 36, 0.22)";
        ctx.lineWidth = isAlert ? 1.5 : 1;
        ctx.stroke();

        // Inner danger core dashed outline
        if (g.innerCone && g.innerCone.length >= 3) {
          tracePolygon(ctx, g.innerCone);
          ctx.strokeStyle = isAlert
            ? "rgba(239, 68, 68, 0.55)"
            : isSuspicious
            ? "rgba(239, 68, 68, 0.38)"
            : "rgba(249, 115, 22, 0.2)";
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 5]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Faint centerline direction indicator showing exact facing rotation
        const midDist = castRay(g.x, g.y, g.angle, g.visionRange * 0.85, this.solids);
        ctx.strokeStyle = isAlert
          ? "rgba(248, 113, 113, 0.4)"
          : isSuspicious
          ? "rgba(251, 146, 60, 0.3)"
          : "rgba(253, 224, 71, 0.14)";
        ctx.lineWidth = 1;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.moveTo(g.x, g.y);
        ctx.lineTo(g.x + Math.cos(g.angle) * midDist, g.y + Math.sin(g.angle) * midDist);
        ctx.stroke();
        ctx.setLineDash([]);

        // Active lock-on sightline laser ray when spotting a visible player
        if (g.seesPlayer && this.state === GAME_STATE.PLAYING) {
          ctx.strokeStyle = isAlert
            ? "rgba(239, 68, 68, 0.85)"
            : "rgba(251, 146, 60, 0.72)";
          ctx.lineWidth = isAlert ? 2 : 1.5;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(g.x, g.y);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.restore();
      }
    }

    drawArchitectureShadows(ctx) {
      ctx.fillStyle = COLORS.wallShadow;

      for (let i = 0; i < this.level.walls.length; i++) {
        const w = this.level.walls[i];
        ctx.fillRect(w.x + 7, w.y + 9, w.w, w.h);
      }

      for (let i = 0; i < this.level.obstacles.length; i++) {
        const o = this.level.obstacles[i];
        ctx.fillRect(o.x + 5, o.y + 7, o.w, o.h);
      }
    }

    drawObstacles(ctx) {
      for (let i = 0; i < this.level.obstacles.length; i++) {
        const o = this.level.obstacles[i];
        if (o.type === "crate") this.drawCrate(ctx, o);
        else if (o.type === "pillar") this.drawPillar(ctx, o);
        else if (o.type === "console") this.drawConsole(ctx, o);
      }
    }

    drawCrate(ctx, o) {
      // Base reinforced wood/polymer body
      ctx.fillStyle = "#2b2520";
      ctx.fillRect(o.x, o.y, o.w, o.h);

      // Top lit face
      const topH = Math.max(8, o.h - 6);
      ctx.fillStyle = "#463a30";
      ctx.fillRect(o.x + 1, o.y + 1, o.w - 2, topH);

      // Plank/ribbed cross bracing
      ctx.strokeStyle = "#261f1a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(o.x + 5, o.y + 5);
      ctx.lineTo(o.x + o.w - 5, o.y + topH - 4);
      ctx.moveTo(o.x + o.w - 5, o.y + 5);
      ctx.lineTo(o.x + 5, o.y + topH - 4);
      ctx.stroke();

      // Metal corner brackets
      ctx.fillStyle = "#64748b";
      const bs = 4;
      ctx.fillRect(o.x, o.y, bs, bs);
      ctx.fillRect(o.x + o.w - bs, o.y, bs, bs);
      ctx.fillRect(o.x, o.y + o.h - bs, bs, bs);
      ctx.fillRect(o.x + o.w - bs, o.y + o.h - bs, bs, bs);

      // Outer border & top rim highlight
      ctx.strokeStyle = "#6e5c4d";
      ctx.lineWidth = 1;
      ctx.strokeRect(o.x + 0.5, o.y + 0.5, o.w - 1, o.h - 1);
      ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
      ctx.fillRect(o.x + 2, o.y + 1, o.w - 4, 1);
    }

    drawPillar(ctx, o) {
      // Lower south facade
      ctx.fillStyle = "#182130";
      ctx.fillRect(o.x, o.y, o.w, o.h);

      // Top chamfered concrete cap
      const topH = o.h - 7;
      ctx.fillStyle = "#334155";
      ctx.fillRect(o.x + 1, o.y + 1, o.w - 2, topH);

      // Inner structural plate
      ctx.fillStyle = "#3f4f66";
      ctx.fillRect(o.x + 5, o.y + 5, o.w - 10, Math.max(4, topH - 8));

      // Corner rivets
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(o.x + 3, o.y + 3, 2, 2);
      ctx.fillRect(o.x + o.w - 5, o.y + 3, 2, 2);
      ctx.fillRect(o.x + 3, o.y + topH - 4, 2, 2);
      ctx.fillRect(o.x + o.w - 5, o.y + topH - 4, 2, 2);

      // Crisp border
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 1;
      ctx.strokeRect(o.x + 0.5, o.y + 0.5, o.w - 1, o.h - 1);
    }

    drawConsole(ctx, o) {
      // Brushed metal server cabinet
      ctx.fillStyle = "#0e1522";
      ctx.fillRect(o.x, o.y, o.w, o.h);

      const topH = Math.max(6, o.h - 5);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(o.x + 1, o.y + 1, o.w - 2, topH);

      // Cooling vent slats
      ctx.fillStyle = "#0b111c";
      if (o.w >= o.h) {
        for (let sx = o.x + 6; sx < o.x + o.w - 14; sx += 7) {
          ctx.fillRect(sx, o.y + 5, 4, Math.max(4, topH - 9));
        }
      } else {
        for (let sy = o.y + 6; sy < o.y + topH - 10; sy += 7) {
          ctx.fillRect(o.x + 5, sy, o.w - 10, 4);
        }
      }

      // Subtle blinking status LEDs
      const blink = Math.sin(this.globalTime * 5 + o.x * 0.1 + o.y * 0.05) > 0;
      ctx.fillStyle = blink ? "#38bdf8" : "#0ea5e9";
      ctx.fillRect(o.x + o.w - 8, o.y + 4, 3, 3);
      ctx.fillStyle = blink ? "#10b981" : "#f59e0b";
      ctx.fillRect(o.x + o.w - 8, o.y + 9, 3, 3);

      // Rim border
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 1;
      ctx.strokeRect(o.x + 0.5, o.y + 0.5, o.w - 1, o.h - 1);
    }

    drawWalls(ctx) {
      for (let i = 0; i < this.level.walls.length; i++) {
        const w = this.level.walls[i];
        const isPerimeter = w.x === 0 || w.y === 0 || w.x + w.w === WORLD.WIDTH || w.y + w.h === WORLD.HEIGHT;
        const facadeH = isPerimeter ? 4 : 8;
        const topH = Math.max(4, w.h - facadeH);

        // Darker south-facing architectural facade
        ctx.fillStyle = COLORS.wallFacade;
        ctx.fillRect(w.x, w.y, w.w, w.h);

        // Raised slate top cap
        ctx.fillStyle = COLORS.wallTop;
        ctx.fillRect(w.x + 1, w.y + 1, w.w - 2, topH);

        // Inner bevel plane for subtle 3D read
        if (w.w > 10 && topH > 10) {
          ctx.fillStyle = COLORS.wallTopInner;
          ctx.fillRect(w.x + 4, w.y + 4, w.w - 8, topH - 7);
        }

        // Architectural panel seam lines along long walls
        ctx.strokeStyle = COLORS.wallSeam;
        ctx.lineWidth = 1;
        if (w.w > w.h && w.w > 80) {
          for (let sx = w.x + 48; sx < w.x + w.w - 18; sx += 48) {
            ctx.beginPath();
            ctx.moveTo(sx + 0.5, w.y + 2);
            ctx.lineTo(sx + 0.5, w.y + w.h - 2);
            ctx.stroke();
          }
        } else if (w.h > w.w && w.h > 80) {
          for (let sy = w.y + 48; sy < w.y + w.h - 18; sy += 48) {
            ctx.beginPath();
            ctx.moveTo(w.x + 2, sy + 0.5);
            ctx.lineTo(w.x + w.w - 2, sy + 0.5);
            ctx.stroke();
          }
        }

        // Crisp cool moonlight rim along top edge & subtle outer stroke
        ctx.fillStyle = "rgba(186, 230, 253, 0.14)";
        ctx.fillRect(w.x + 1, w.y + 1, w.w - 2, 1);
        ctx.strokeStyle = COLORS.wallRim;
        ctx.lineWidth = 1;
        ctx.strokeRect(w.x + 0.5, w.y + 0.5, w.w - 1, w.h - 1);
      }
    }

    drawGuards(ctx) {
      for (let i = 0; i < this.guards.length; i++) {
        const g = this.guards[i];
        const bob = Math.sin(g.stridePhase) * 1.6;

        ctx.save();
        ctx.translate(g.x, g.y);

        // Ground contact shadow
        ctx.fillStyle = "rgba(0, 0, 0, 0.48)";
        ctx.beginPath();
        ctx.ellipse(3, 5, g.radius + 1, g.radius * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(g.angle);

        // Subtle animated arm/shoulder sway
        ctx.fillStyle = COLORS.guardGear;
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(-9, -15, 16, 30, 7);
        ctx.fill();
        ctx.stroke();

        // Extended flashlight hand & barrel
        ctx.fillStyle = "#334155";
        ctx.fillRect(5, 6 + bob * 0.35, 10, 5);
        ctx.fillStyle = "#fef08a";
        ctx.fillRect(13, 6.5 + bob * 0.35, 3, 4);

        // Tactical helmet & visor brim
        ctx.fillStyle = g.seesPlayer ? COLORS.guardAlert : COLORS.guardBody;
        ctx.beginPath();
        ctx.arc(0, bob * 0.18, 9.5, 0, Math.PI * 2);
        ctx.fill();

        // Helmet cap brim
        ctx.fillStyle = g.seesPlayer ? "#7f1d1d" : "#78350f";
        ctx.beginPath();
        ctx.arc(3, bob * 0.18, 6.5, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.fill();

        // Specular helmet highlight
        ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
        ctx.beginPath();
        ctx.arc(-2, -3 + bob * 0.18, 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // Diegetic suspicion arc & icon above guard
        if (g.suspicion > 0.08) {
          const arcColor = g.seesPlayer ? "#f87171" : "#fbbf24";
          ctx.strokeStyle = arcColor;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(
            g.x,
            g.y,
            g.radius + 7,
            -Math.PI / 2,
            -Math.PI / 2 + Math.PI * 2 * g.suspicion
          );
          ctx.stroke();

          ctx.font = "800 13px 'Segoe UI', sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = arcColor;
          ctx.fillText(g.seesPlayer ? "!" : "?", g.x, g.y - 25);
        }
      }
    }

    drawPlayer(ctx) {
      const p = this.player;
      const c = p.concealment;      // 0 = fully visible, 1 = fully hidden in shadow
      const l = p.lightExposure;    // 0 = unlit, 1 = exposed to light
      const moveFactor = clamp(p.speed / PLAYER_CONFIG.SPEED_NORMAL, 0, 1);
      const sway = p.moving ? Math.sin(p.stridePhase) * (1.2 + moveFactor * 1.4) : 0;
      const stride = p.moving ? Math.sin(p.stridePhase) * (3.5 * moveFactor) : 0;
      const breathe = p.moving ? 0 : Math.sin(p.idlePhase) * 0.35;

      // Subtle crouch/tuck scale when melting smoothly into shadow cover
      const scale = lerp(1, 0.92, c);

      ctx.save();
      ctx.translate(p.x, p.y);

      // Smooth concealment ring / light exposure ring / disguise holo shimmer
      if (c > 0.08) {
        const ringR = p.radius + 4 + (1 - c) * 3 + Math.sin(p.pulse) * 1.4 * c;
        ctx.strokeStyle = p.disguised && !p.hidden
          ? `rgba(56, 189, 248, ${0.65 * c})`
          : `rgba(129, 140, 248, ${0.62 * c})`;
        ctx.lineWidth = 1.5;
        ctx.setLineDash(p.hidden ? [4, 4] : [5, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, ringR, this.globalTime * 0.9, this.globalTime * 0.9 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (l > 0.06) {
        ctx.strokeStyle = `rgba(253, 224, 71, ${0.68 * l})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius + 5.5, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.partialShadow && !p.hidden) {
        ctx.strokeStyle = "rgba(192, 132, 252, 0.45)";
        ctx.lineWidth = 1.25;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(0, 0, p.radius + 4.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Ground contact shadow fades smoothly as player merges into darkness
      ctx.fillStyle = `rgba(0, 0, 0, ${lerp(0.56, 0.18, c)})`;
      ctx.beginPath();
      ctx.ellipse(2, 5, (p.radius + 1) * scale, p.radius * 0.82 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Smooth opacity transition: visible (1.0) <-> shadow silhouette (0.24)
      ctx.globalAlpha = lerp(1, PLAYER_CONFIG.HIDDEN_MIN_ALPHA, c);
      ctx.scale(scale, scale);
      ctx.rotate(p.angle);

      // Animated stepping boots peeking beneath the coat while moving
      if (p.moving) {
        ctx.fillStyle = lerpRgb([11, 17, 28], [4, 6, 14], c);
        ctx.beginPath();
        ctx.ellipse(2 + stride, -7, 4.2, 2.6, 0, 0, Math.PI * 2);
        ctx.ellipse(2 - stride, 7, 4.2, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Trailing trench-coat hem reacting to actual velocity
      const hemBack = 15 + moveFactor * 4.5;
      ctx.fillStyle = lerpRgb([11, 18, 32], [5, 8, 18], c);
      ctx.beginPath();
      ctx.moveTo(-4, -10);
      ctx.quadraticCurveTo(-hemBack - 2, -6 + sway, -hemBack, sway * 0.7);
      ctx.quadraticCurveTo(-hemBack - 2, 6 + sway, -4, 10);
      ctx.closePath();
      ctx.fill();

      // Layered shoulders / coat mantle smoothly darkening into shadow indigo
      const coatRgb = p.disguised && !p.inLight ? [38, 50, 72] : [15, 23, 42];
      ctx.fillStyle = lerpRgb(coatRgb, [6, 10, 22], c);
      const borderColor =
        l > 0.3
          ? lerpRgb([71, 85, 105], [253, 224, 71], l)
          : lerpRgb([71, 85, 105], [129, 140, 248], c);
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-9 + moveFactor * 0.8, -13.5 - breathe, 17, 27 + breathe * 2, 8);
      ctx.fill();
      ctx.stroke();

      // Compact tactical stealth pack on back
      ctx.fillStyle = lerpRgb([30, 41, 59], [8, 12, 24], c);
      ctx.fillRect(-10, -5.5, 5, 11);

      // Hood / head silhouette
      ctx.fillStyle = lerpRgb([24, 34, 53], [7, 11, 23], c);
      ctx.beginPath();
      ctx.arc(1.5 + moveFactor * 0.9, 0, 9, 0, Math.PI * 2);
      ctx.fill();

      // Rim highlight smoothly reacts to light exposure & concealment
      const rimRgb = l > 0.25 ? [253, 230, 138] : [148, 163, 184];
      const rimColor = lerpRgb(rimRgb, [129, 140, 248], c, lerp(0.45 + l * 0.4, 0.38, c));
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(1.5 + moveFactor * 0.9, 0, 8.8, -Math.PI * 0.8, Math.PI * 0.8);
      ctx.stroke();

      // Dual tactical visor eyes smoothly dim from bright cyan to faint indigo
      const visRgb = p.disguised && !p.inLight ? [186, 230, 253] : [56, 189, 248];
      ctx.fillStyle = lerpRgb(visRgb, [129, 140, 248], c);
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = lerp(9 + l * 3, 2, c);
      ctx.fillRect(6.5 + moveFactor * 0.9, -4.3, 3.2, 2.7);
      ctx.fillRect(6.5 + moveFactor * 0.9, 1.6, 3.2, 2.7);
      ctx.shadowBlur = 0;

      ctx.restore();

      // When fully hidden, draw a faint crisp stealth contour so player never loses track of themselves.
      // If a guard beam sweeps directly across the player while hidden, show a subtle "UNSEEN" cue.
      if (c > 0.45) {
        const sweptWhileHidden =
          p.hidden && this.guards.some((g) => g.sweepingHiddenPlayer);
        ctx.save();
        ctx.globalAlpha = (c - 0.45) * 0.95;
        ctx.strokeStyle = sweptWhileHidden
          ? "rgba(129, 140, 248, 0.88)"
          : "rgba(165, 180, 252, 0.52)";
        ctx.lineWidth = sweptWhileHidden ? 1.6 : 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * scale, 0, Math.PI * 2);
        ctx.stroke();

        if (sweptWhileHidden && this.state === GAME_STATE.PLAYING) {
          ctx.font = "700 8px 'Cascadia Code', Consolas, monospace";
          ctx.textAlign = "center";
          ctx.fillStyle = "rgba(199, 210, 254, 0.9)";
          ctx.fillText("UNSEEN", p.x, p.y - p.radius - 9);
        }
        ctx.restore();
      }
    }

    drawMoonBeams(ctx) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (let i = 0; i < this.level.moonBeams.length; i++) {
        const beam = this.level.moonBeams[i];
        const pts = beam.points;
        const grad = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[2].x, pts[2].y);
        grad.addColorStop(0, `rgba(147, 197, 253, ${beam.alpha})`);
        grad.addColorStop(1, "rgba(147, 197, 253, 0)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let k = 1; k < pts.length; k++) {
          ctx.lineTo(pts[k].x, pts[k].y);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    drawIntelNodes(ctx) {
      for (let i = 0; i < this.level.intelNodes.length; i++) {
        const node = this.level.intelNodes[i];
        if (node.collected) continue;

        const bob = Math.sin(this.globalTime * 3.6 + node.pulse) * 2.5;
        const glowR = 18 + Math.sin(this.globalTime * 3 + node.pulse) * 4;

        ctx.save();
        ctx.translate(node.x, node.y + bob);

        // Soft cyan aura
        const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, glowR);
        grad.addColorStop(0, "rgba(56, 189, 248, 0.45)");
        grad.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, glowR, 0, Math.PI * 2);
        ctx.fill();

        // Rotating outer diamond ring
        ctx.strokeStyle = "rgba(125, 211, 252, 0.72)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(10, 0);
        ctx.lineTo(0, 10);
        ctx.lineTo(-10, 0);
        ctx.closePath();
        ctx.stroke();

        // Glowing core chip
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath();
        ctx.moveTo(0, -5.5);
        ctx.lineTo(5.5, 0);
        ctx.lineTo(0, 5.5);
        ctx.lineTo(-5.5, 0);
        ctx.closePath();
        ctx.fill();

        ctx.font = "700 8px 'Cascadia Code', Consolas, monospace";
        ctx.fillStyle = "rgba(186, 230, 253, 0.85)";
        ctx.textAlign = "center";
        ctx.fillText("INTEL", 0, 21);

        ctx.restore();
      }
    }

    drawFloatingTexts(ctx) {
      ctx.save();
      ctx.font = "700 11px 'Cascadia Code', Consolas, monospace";
      ctx.textAlign = "center";
      for (let i = 0; i < this.floatingTexts.length; i++) {
        const ft = this.floatingTexts[i];
        const alpha = 1 - ft.age / ft.maxAge;
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.fillStyle = "#060a14";
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.restore();
    }

    drawDustMotes(ctx) {
      for (let i = 0; i < this.dustMotes.length; i++) {
        const m = this.dustMotes[i];
        const twinkle = 0.65 + 0.35 * Math.sin(this.globalTime * 2 + m.phase);
        ctx.fillStyle = `rgba(186, 230, 253, ${m.alpha * twinkle})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawVignette(ctx) {
      const grad = ctx.createRadialGradient(
        WORLD.WIDTH * 0.5,
        WORLD.HEIGHT * 0.5,
        WORLD.HEIGHT * 0.32,
        WORLD.WIDTH * 0.5,
        WORLD.HEIGHT * 0.5,
        WORLD.WIDTH * 0.64
      );
      grad.addColorStop(0, "rgba(0, 0, 0, 0)");
      grad.addColorStop(1, "rgba(2, 4, 10, 0.58)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, WORLD.WIDTH, WORLD.HEIGHT);

      // Subtle crimson border pulse when player alert level climbs high
      if (this.alertLevel > 25 && this.state === GAME_STATE.PLAYING) {
        const strength = ((this.alertLevel - 25) / 75) * (0.22 + 0.08 * Math.sin(this.globalTime * 10));
        ctx.strokeStyle = `rgba(239, 68, 68, ${strength})`;
        ctx.lineWidth = 10;
        ctx.strokeRect(5, 5, WORLD.WIDTH - 10, WORLD.HEIGHT - 10);
      }
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    window.shadowDisguise = new ShadowDisguiseGame();
  });
})();
