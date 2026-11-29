// The track is loaded only after the visitor chooses to play it.
export function setupMusic(announce) {
  const button = document.querySelector('#sound');
  const audio = document.createElement('audio');
  audio.id = 'background-music';
  audio.src = new URL('./audio/carefree-kevin-macleod.mp3', import.meta.url).href;
  audio.preload = 'none';
  audio.loop = true;
  let volume = 0.18;
  try {
    const saved = localStorage.getItem('small-works-volume');
    if (saved !== null && Number.isFinite(Number(saved))) volume = Math.max(0, Math.min(1, Number(saved)));
  } catch { /* Private browsing may restrict storage. */ }
  audio.volume = volume;
  document.body.append(audio);
  const control = document.createElement('label');
  control.className = 'music-volume';
  control.hidden = true;
  control.innerHTML = `<span>Volume</span><input id="music-volume" aria-label="Music volume" type="range" min="0" max="100" value="${Math.round(volume * 100)}"><output for="music-volume">${Math.round(volume * 100)}%</output>`;
  button.after(control);
  button.textContent = 'Music off';
  button.title = 'Play Carefree by Kevin MacLeod';
  const dock = document.createElement('aside');
  dock.className = 'music-dock';
  dock.setAttribute('aria-label', 'Background music player');
  dock.hidden = true;
  dock.innerHTML = '<div><span>Carefree</span><small>Kevin MacLeod</small></div><button type="button">Pause music</button>';
  document.body.append(dock);
  let requested = false;
  let starting = false;
  let attempt = 0;
  function update() {
    button.textContent = starting ? 'Loading music…' : requested ? 'Music on' : 'Music off';
    button.setAttribute('aria-pressed', String(requested));
    button.setAttribute('aria-busy', String(starting));
    control.hidden = !requested;
    dock.hidden = !requested;
  }
  async function play() {
    const thisAttempt = ++attempt;
    starting = true; update();
    try {
      await audio.play();
      if (!requested || document.hidden) audio.pause();
    } catch {
      if (thisAttempt === attempt && requested) {
        requested = false;
        announce('Music could not play. You can try the Music button again.');
      }
    } finally { if (thisAttempt === attempt) { starting = false; update(); } }
  }
  function pause() {
    requested = false; starting = false; attempt++; audio.pause(); update(); announce('Background music paused.');
  }
  button.addEventListener('click', async () => {
    if (requested) { pause(); return; }
    requested = true;
    if (requested) {
      await play();
      if (requested) announce('Playing Carefree by Kevin MacLeod. Volume controls are available.');
    }
  });
  dock.querySelector('button').addEventListener('click', () => {
    pause(); button.focus({ preventScroll: true });
  });
  control.querySelector('input').addEventListener('input', event => {
    audio.volume = Number(event.target.value) / 100;
    control.querySelector('output').textContent = `${event.target.value}%`;
    try { localStorage.setItem('small-works-volume', String(audio.volume)); } catch {}
  });
  audio.addEventListener('error', () => {
    requested = false; starting = false; update();
    announce('Music is unavailable. The rest of the workshop is ready to explore.');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) audio.pause();
    else if (requested) void play();
  });
  window.addEventListener('pagehide', () => audio.pause());
}
