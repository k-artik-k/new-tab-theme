(function () {
  const root = window.TabOS = window.TabOS || {};

  // Procedural Web Audio (zero external assets)
  let audioCtx = null;
  let noiseSource = null;
  let rainGain = null;

  function ensure() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return false;
    if (audioCtx) {
      audioCtx.resume().catch(() => {});
      return true;
    }
    try { audioCtx = new AudioContext(); } catch { return false; }

    const buffer = audioCtx.createBuffer(1, audioCtx.sampleRate * 3, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      last = (last + (Math.random() * 2 - 1) * 0.18) * 0.985;
      data[i] = last;
    }

    const low = audioCtx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 1600;
    const high = audioCtx.createBiquadFilter();
    high.type = 'highpass';
    high.frequency.value = 260;
    rainGain = audioCtx.createGain();
    rainGain.gain.value = 0;
    noiseSource = audioCtx.createBufferSource();
    noiseSource.buffer = buffer;
    noiseSource.loop = true;
    noiseSource.connect(high);
    high.connect(low);
    low.connect(rainGain);
    rainGain.connect(audioCtx.destination);
    audioCtx.resume().then(() => noiseSource.start()).catch(() => {});
    return true;
  }

  function update(settings) {
    if (!rainGain || !audioCtx) return;
    const active = settings.enabled && settings.sound && !document.hidden;
    const target = active ? 0.016 + settings.intensity / 1650 : 0;
    rainGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.14);
  }

  function playThunder(settings, strength) {
    if (!settings.sound || document.hidden || !ensure()) return;
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(76, t);
    osc.frequency.exponentialRampToValueAtTime(24, t + 1.25);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(400, t);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.075 * strength, t + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.65);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 1.7);
  }

  root.rainAudio = { ensure, update, playThunder };
})();
