(function () {
  const root = window.TabOS = window.TabOS || {};

  // Single pure white snow color + natural minimal snowman accents
  root.snowConfig = {
    palette: {
      snow: '#ffffff',   // single whitest snow color everywhere
      coal: '#3d3d3a',   // pebble eyes & twig arms
      carrot: '#d97757', // carrot nose & simple scarf
    },
    // Old blizzard speed/density is now calm; new blizzard is a true whiteout!
    weather: {
      calm: { label: 'calm', density: 2.5, fallSpeed: 2.05, baseWind: 0.65, gustAmp: 0.4, gustFreq: 0.42, turbulence: 0.42, roofAccum: 0.55, groundAccum: 0.45 },
      breeze: { label: 'breeze', density: 3.6, fallSpeed: 2.45, baseWind: 1.55, gustAmp: 0.72, gustFreq: 0.62, turbulence: 0.68, roofAccum: 0.75, groundAccum: 0.62 },
      strong: { label: 'strong', density: 5.0, fallSpeed: 2.95, baseWind: 2.55, gustAmp: 1.15, gustFreq: 0.85, turbulence: 1.05, roofAccum: 1.0, groundAccum: 0.82 },
      blizzard: { label: 'blizzard', density: 7.0, fallSpeed: 3.7, baseWind: 4.1, gustAmp: 1.75, gustFreq: 1.2, turbulence: 1.55, roofAccum: 1.4, groundAccum: 1.15 },
    },
    terrain: {
      cellWidth: 3,
      groundMaxCap: 72,
      roofMaxCap: 56,
      roofFillAvg: 14,
      roofFillCoverage: 0.9,
      roofFillMinCol: 4,
      roofFrostRate: 0.14,   // multiplied by density -> ~50s calm, ~18s blizzard
      groundFrostRate: 0.11,
      maxSlope: 1.15,
      relaxRate: 0.07,
    },
    physics: {
      hoverClearDelayMs: 1000, // wait 1s hovering over snow before clearing so user can grab/roll balls easily
      gravity: 2450,
      splatHeight: 130,
      splatSpeed: 790,
      maxSnowballs: 16,
      minBallRadius: 5,      // starts tiny & rolls up smoothly (no pop!)
      maxBallRadius: 62,     // grows huge (~124px diameter) the longer you roll it
      rollGrowPerSec: 7.5,   // continuous radius growth (px/s) while rolling
      restitution: 0.0,
      groundFriction: 0.86,
      rollingResistance: 0.96,
      airDrag: 0.994,
      collapseImpulse: 220,
      maxThrowSpeed: 980,
    },
    perf: {
      ambientFps: 30,
      activeFps: 60,
      activeHoldMs: 1400,
      maxPuffs: 100,
      maxFlakes: 760,
      minFlakes: 120,
    },
  };
})();
