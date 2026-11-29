import { setupMusic } from './music.js';
import { TRACK, TRACK_LENGTH, STATIONS, sampleTrack } from './track-layout.js';

let THREE;
try { THREE = await import('./vendor/three.module.js'); } catch { /* HTML content remains available if the renderer cannot load. */ }

const $ = (selector) => document.querySelector(selector);
const canvas = $('#world');
const wrap = $('#scene-wrap');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let motion = !reducedMotion.matches;
try { if (localStorage.getItem('small-works-motion') === 'off') motion = false; } catch {}
let running = false, exploded = false, time = 0, progress = 0, explosion = 0;
let cameraAngle = 0.72, targetAngle = 0.72, elevation = 0.78, targetElevation = 0.78;
let resetScene = () => {};
let selectStation = () => {};
let currentProject = null;
const visited = new Set();
const status = (message) => { $('#status').textContent = message; };
setupMusic(status);

const projects = {
  torqen: { title: 'Keeping industry moving.', category: 'TORQEN / MOTOR MAINTENANCE', description: 'A browser-based maintenance platform for factories. Torqen tracks motor runtime, service limits, alerts, and AI maintenance recommendations—without additional sensors or hardware.', tags: ['Product development', 'Maintenance planning', 'Claude AI'], url: 'https://torqen.app', cta: 'Explore Torqen' },
  tennis: { title: 'Good games start with a connection.', category: 'TENNISCY / PLAYER DISCOVERY', description: 'An iOS-focused platform built around a practical problem in Cyprus: finding the right tennis partner and a court. Match by level, discover courts, and track rankings.', tags: ['iOS app', 'Player matching', 'Court discovery'], url: 'https://tenniscy.app', cta: 'Explore TennisCY' },
  invista: { title: 'From a plan to a working system.', category: 'INVISTA / ENGINEERING DELIVERY', description: 'At INVISTA, I managed a £100k+ international capital project across Europe and the US, coordinating cross-functional teams to deliver on time and on budget. I also constructed a laboratory machine to automate yarn tensile pre-test conditions.', tags: ['Project delivery', 'Manufacturing', 'Budget & risk'], url: 'assets/Mikhail_Lyskov_CV.pdf', cta: 'Read my CV' },
  systems: { title: 'A clearer picture. Across three sites.', category: 'DIGITAL SYSTEMS / CONNECTED OPERATIONS', description: 'I deployed three Power Apps for asset management and technician support, and developed Power BI dashboards for three sites across two regions. These tools streamlined reporting and supported financial modelling and investment decisions.', tags: ['Power BI', 'Power Apps', 'Data workflows'], url: '#work', cta: 'View engineering work' },
  reliability: { title: 'Small fixes. Lasting improvements.', category: 'RELIABILITY / ON THE PLANT FLOOR', description: 'I designed and commissioned a Siemens motor-drive system at INVISTA, reducing operating temperature from above 100°C to below 60°C. The change extended estimated motor life by approximately one year and saved £30k+ annually. My BEng research explored induction-motor performance and fault diagnosis.', tags: ['Asset reliability', 'LoRaWAN', 'Preventive maintenance'], url: 'assets/ML_Recommendation_Letter.pdf', cta: 'Read my recommendation' },
};

const projectBanners = {
  torqen: { title: 'Torqen', subtitle: 'MOTOR MAINTENANCE', image: 'torqen', tone: '#dfe8e1' },
  tennis: { title: 'TennisCY', subtitle: 'FIND YOUR NEXT MATCH', image: 'tennis', tone: '#e6eadb' },
  invista: { title: 'Ideas into action.', subtitle: 'ENGINEERING DELIVERY', image: 'invista', tone: '#eee4d8' },
  systems: { title: 'Connected operations.', subtitle: 'DATA & AUTOMATION', image: 'systems', tone: '#dce7e2' },
  reliability: { title: 'Built to last.', subtitle: 'RELIABILITY ENGINEERING', image: 'reliability', tone: '#e8e4d8' },
};
const dialog = $('#project-dialog');
let lastFocus;
function openProject(id) {
  const p = projects[id];
  motorSpeed = 1;
  currentProject = id; visited.add(id); selectStation(id);
  document.querySelectorAll('[data-project]').forEach(el => el.classList.toggle('is-visited', visited.has(el.dataset.project)));
  if (!dialog.open) lastFocus = document.activeElement;
  $('#project-title').textContent = p.title;
  $('#project-category').textContent = p.category;
  $('#project-description').textContent = p.description;
  const banner = projectBanners[id];
  const visual = $('#dialog-visual');
  visual.style.setProperty('--banner-tone', banner.tone);
  visual.dataset.banner = id;
  const art = document.createElement('img');
  art.className = 'banner-art'; art.src = `assets/banners/${banner.image}.svg`; art.alt = ''; art.width = 720; art.height = 260;
  const copy = document.createElement('div'); copy.className = 'banner-copy';
  const subtitle = document.createElement('span'); subtitle.className = 'banner-subtitle'; subtitle.textContent = banner.subtitle;
  const title = document.createElement('span'); title.className = 'banner-title'; title.textContent = banner.title;
  copy.append(subtitle, title); visual.replaceChildren(art, copy);
  $('#project-tags').replaceChildren(...p.tags.map(tag => { const el = document.createElement('span'); el.textContent = tag; return el; }));
  const link = $('#project-cta'); link.href = p.url; link.textContent = p.cta; link.target = p.url.startsWith('#') ? '_self' : '_blank'; link.rel = 'noopener';
  $('#project-detail').replaceChildren();
  if (id === 'torqen') {
    $('#project-detail').innerHTML = '<div class="demo-panel"><span class="demo-label">ILLUSTRATIVE DEMO · NOT LIVE MOTOR DATA</span><label for="motor-speed">Try the motor: <output id="rpm">900</output> rpm</label><input id="motor-speed" type="range" min="0" max="1800" value="900" step="50"><p id="motor-health" role="status">Steady running. Everything looks good.</p></div>';
    $('#motor-speed').addEventListener('input', event => { const rpm = Number(event.target.value); $('#rpm').value = rpm; $('#motor-health').textContent = rpm > 1400 ? 'Demo alert: high load. Schedule a maintenance check.' : rpm === 0 ? 'Motor stopped. Ready for inspection.' : 'Steady running. Everything looks good.'; motorSpeed = rpm / 900; });
  }
  $('#project-position').textContent = `${Object.keys(projects).indexOf(id) + 1} / 5`;
  if (!dialog.open) dialog.showModal();
  else $('.close-dialog').focus();
  dialog.scrollTop = 0;
}
document.querySelectorAll('[data-project]').forEach(button => button.addEventListener('click', () => openProject(button.dataset.project)));
$('.close-dialog').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) { const r = dialog.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close(); } });
dialog.addEventListener('close', () => { lastFocus?.focus(); motorSpeed = 1; currentProject = null; selectStation(null); });
$('#project-cta').addEventListener('click', () => { if ($('#project-cta').getAttribute('href').startsWith('#')) dialog.close(); });

const pager = document.createElement('div'); pager.className = 'project-pager'; pager.innerHTML = '<button type="button" id="previous-project">Previous project</button><span id="project-position"></span><button type="button" id="next-project">Next project</button>'; $('.dialog-body').append(pager);
for (const [id, offset] of [['previous-project', -1], ['next-project', 1]]) {
  $(`#${id}`).addEventListener('click', () => { const ids = Object.keys(projects); openProject(ids[(ids.indexOf(currentProject) + offset + ids.length) % ids.length]); });
}
function updateMotion() { $('#motion').textContent = motion ? 'Motion on' : 'Motion off'; $('#motion').setAttribute('aria-pressed', String(!motion)); }
updateMotion();
$('#motion').addEventListener('click', () => { motion = !motion; try { localStorage.setItem('small-works-motion', motion ? 'on' : 'off'); } catch {} updateMotion(); status(motion ? 'Motion enabled. Let’s tinker.' : 'Motion paused. All projects are still available.'); });
reducedMotion.addEventListener('change', event => { motion = !event.matches; updateMotion(); });
$('#run').addEventListener('click', () => {
  running = !running; $('#run-label').textContent = running ? 'Pause the workshop' : 'Start something'; $('#run').setAttribute('aria-pressed', String(running));
  $('#run-hint').textContent = running ? 'A closed loop. Every station has its place.' : 'A little workshop. Built to work together.';
  status(running ? motion ? 'Systems on. Follow the yellow ball.' : 'Systems on. Enable motion to see the machine run.' : 'Taking a breather. Explore a project.');
});
$('#explode').addEventListener('click', () => { exploded = !exploded; $('#explode').setAttribute('aria-pressed', String(exploded)); status(exploded ? 'Under the surface: every part has a purpose.' : 'Back together. Better as a system.'); });
$('#reset').addEventListener('click', () => { targetAngle = 0.72; targetElevation = 0.78; exploded = false; $('#explode').setAttribute('aria-pressed', 'false'); progress = 0; resetScene(); status('Back to the best seat in the workshop.'); });

let renderer;
try { if (!THREE) throw new Error('Renderer unavailable'); renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
catch {
  $('#loading').innerHTML = 'The workshop view is unavailable on this browser. <a href="#work">Explore all projects below</a>.'; $('#loading').classList.add('scene-fallback');
  for (const id of ['run', 'explode', 'reset', 'motion']) $(`#${id}`).disabled = true;
}
let motorSpeed = 1;
if (renderer) initializeWorkshop();

function initializeWorkshop() {
  const mobileDevice = matchMedia('(max-width: 700px)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobileDevice ? 1.5 : 1.75));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.35;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-10, 10, 7, -7, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xf7f9ed, 0x768374, 2.6));
  const sunlight = new THREE.DirectionalLight(0xfff2db, 4.2); sunlight.position.set(-5, 12, 7); sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(mobileDevice ? 1024 : 2048, mobileDevice ? 1024 : 2048); Object.assign(sunlight.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 35 }); sunlight.shadow.normalBias = 0.035; sunlight.shadow.bias = -0.0001; sunlight.shadow.radius = 4; scene.add(sunlight);
  const fill = new THREE.DirectionalLight(0xc5e1e7, 1.2); fill.position.set(8, 6, -8); scene.add(fill);
  const materials = new Map();
  const material = (color, roughness = 0.65, metalness = 0) => { const key = `${color}:${roughness}:${metalness}`; if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness, metalness })); return materials.get(key); };
  const m = { cream: material('#e8e5d7'), edge: material('#c5cbbd'), blue: material('#345f6b'), dark: material('#233e45'), orange: material('#dc6037'), mint: material('#8eae9b'), green: material('#658777'), steel: material('#9caeaa', .38, .55), yellow: material('#d9e960'), white: material('#f5f0dc'), rubber: material('#394a47'), glass: material('#162f32'), terracotta: material('#be7959') };
  function box(parent, w, h, d, mat, x = 0, y = 0, z = 0) { const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh; }
  function cylinder(parent, radius, length, mat, x = 0, y = 0, z = 0, sides = 32) { const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, sides), mat); mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh; }
  function sphere(parent, radius, mat, x, y, z) { const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 16), mat); mesh.position.set(x, y, z); mesh.castShadow = true; parent.add(mesh); return mesh; }
  function pipe(parent, points, radius, mat) { const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))); const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 50, radius, 8, false), mat); mesh.castShadow = true; parent.add(mesh); return mesh; }
  function textPlate(parent, text, w, h, x, y, z, bg = '#e9e8dc', fg = '#304a4d') {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const ctx = c.getContext('2d'); ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 128); ctx.fillStyle = fg; ctx.font = 'bold 45px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 256, 68);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex })); mesh.position.set(x, y, z); parent.add(mesh); return mesh;
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: .13 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -.6; ground.receiveShadow = true; scene.add(ground);
  const island = new THREE.Group(); scene.add(island);
  function roundedOutline(hx, hz, radius) {
    const shape = new THREE.Shape();
    shape.moveTo(-hx + radius, -hz); shape.lineTo(hx - radius, -hz);
    shape.absarc(hx - radius, -hz + radius, radius, -Math.PI / 2, 0, false);
    shape.lineTo(hx, hz - radius); shape.absarc(hx - radius, hz - radius, radius, 0, Math.PI / 2, false);
    shape.lineTo(-hx + radius, hz); shape.absarc(-hx + radius, hz - radius, radius, Math.PI / 2, Math.PI, false);
    shape.lineTo(-hx, -hz + radius); shape.absarc(-hx + radius, -hz + radius, radius, Math.PI, Math.PI * 1.5, false);
    return shape;
  }
  function slab(shape, depth, mat, y, bevel = false) {
    const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel, bevelSize: .06, bevelThickness: .04, bevelSegments: 2, steps: 1, curveSegments: 16 });
    geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, mat); mesh.position.y = y; mesh.castShadow = true; mesh.receiveShadow = true; island.add(mesh); return mesh;
  }
  slab(roundedOutline(7.2, 5.1, .65), .4, m.edge, -.46, true);
  slab(roundedOutline(7.15, 5.05, .62), .16, m.cream, -.06);
  for (let x = -5.5; x < 6; x += .75) box(island, .012, .006, 6.9, material('#d8dbce'), x, .106, 0);
  for (let z = -3.25; z < 3.5; z += .75) box(island, 11.4, .006, .012, material('#d8dbce'), 0, .106, z);
  for (const x of [-5.7, 5.7]) for (const z of [-3.7, 3.7]) cylinder(island, .3, .22, m.rubber, x, -.57, z);
  textPlate(island, 'SMALL WORKS / ML', 2.7, .29, 3.5, -.24, 5.112, '#c5cbbd');
  const groups = [], anchors = [];
  function station(id) {
    const { x, z, labelHeight: height, lift } = STATIONS[id];
    const shift = [0, lift, 0];
    const g = new THREE.Group(); g.position.set(x, .13, z); g.userData.project = id; island.add(g); groups.push({ group: g, base: g.position.clone(), shift: new THREE.Vector3(...shift) });
    const button = document.createElement('button'); button.className = 'hotspot'; button.dataset.project = id; button.innerHTML = `${{ torqen: 'Torqen', tennis: 'TennisCY', invista: 'Engineering', systems: 'Digital systems', reliability: 'Meet the fixer' }[id]}<span class="plus">+</span>`; button.setAttribute('aria-label', `Explore ${projects[id].category.split(' / ')[0]}`); button.addEventListener('click', () => openProject(id)); $('#hotspots').append(button); anchors.push({ id, group: g, position: new THREE.Vector3(0, height, 0), button }); return g;
  }
  // Motor and belt: simple, tangible geometry with individually suspended parts.
  const motor = station('torqen');
  box(motor, 2.25, .25, 1.8, m.blue, 0, .14, 0);
  const motorBody = new THREE.Group(); motorBody.position.y = .35; motor.add(motorBody);
  box(motorBody, 1.5, .12, 1.45, m.dark, 0, .07, 0);
  const barrel = cylinder(motorBody, .57, 1.5, m.blue, 0, .7, 0); barrel.rotation.z = Math.PI / 2;
  for (let x = -.6; x <= .65; x += .16) { const fin = cylinder(motorBody, .63, .045, m.blue, x, .7, 0); fin.rotation.z = Math.PI / 2; }
  const cap = cylinder(motorBody, .54, .12, m.orange, -.85, .7, 0); cap.rotation.z = Math.PI / 2;
  const hub = cylinder(motorBody, .22, .35, m.steel, .9, .7, 0); hub.rotation.z = Math.PI / 2;
  box(motorBody, .55, .27, .55, m.dark, 0, 1.33, 0);
  const rotor = new THREE.Group(); rotor.position.set(1.14, .7, 0); motorBody.add(rotor);
  for (let i = 0; i < 6; i++) { const fin = box(rotor, .06, .68, .12, m.orange); fin.rotation.x = i * Math.PI / 3; }
  textPlate(motor, 'TORQEN', 1.3, .28, 0, .37, .91);
  const motorLamp = sphere(motorBody, .07, new THREE.MeshStandardMaterial({ color: '#d3e4a2', emissive: '#a1c56b', emissiveIntensity: .5 }), .43, 1.5, .1);

  // A miniature court, with a separate, unobstructed ball circuit outside its footprint.
  const court = station('tennis');
  box(court, 3.8, .2, 2.8, m.green, 0, .1, 0); box(court, 3.45, .015, 2.4, m.mint, 0, .211, 0);
  for (const z of [-1.04, 1.04]) box(court, 3.1, .02, .025, m.white, 0, .23, z);
  for (const x of [-1.55, 1.55, -.7, .7]) box(court, .025, .02, 2.08, m.white, x, .23, 0);
  for (const z of [-.75, .75]) box(court, 3.1, .02, .025, m.white, 0, .23, z);
  box(court, 1.4, .02, .025, m.white, 0, .23, 0);
  for (const z of [-1.18, 1.18]) cylinder(court, .035, .65, m.dark, 0, .54, z);
  for (let z = -1.16; z < 1.2; z += .1) box(court, .012, .48, .012, m.white, 0, .55, z);
  for (let y = .3; y < .8; y += .1) box(court, .012, .012, 2.32, m.white, 0, y, 0);
  box(court, .025, .035, 2.4, m.white, 0, .81, 0);
  const tennisBall = sphere(court, .12, m.yellow, 1.05, .4, .4);
  const racket = new THREE.Mesh(new THREE.TorusGeometry(.23, .027, 8, 24), m.orange); racket.rotation.x = -Math.PI / 2; racket.position.set(-1.1, .27, -.3); court.add(racket); box(court, .07, .06, .35, m.dark, -1.1, .27, .05);
  textPlate(court, 'TENNIS CY', 1.4, .25, .3, .1, 1.411, '#658777', '#f5f0dc');

  // Gantry crane lifting a stack of real-world work.
  const crane = station('invista');
  box(crane, 2.6, .16, 1.5, m.edge, 0, .08, 0);
  for (const x of [-1, 1]) { box(crane, .14, 2.8, .17, m.orange, x, 1.55, 0); box(crane, .6, .18, .75, m.dark, x, .22, 0); for (const z of [-.3, .3]) { const wheel = cylinder(crane, .12, .16, m.rubber, x, .16, z); wheel.rotation.x = Math.PI / 2; } }
  box(crane, 2.5, .27, .4, m.orange, 0, 3, 0); box(crane, 2.4, .06, .55, m.orange, 0, 3.16, 0);
  const hoist = new THREE.Group(); crane.add(hoist); box(hoist, .5, .33, .5, m.dark, 0, 2.8, 0); cylinder(hoist, .02, 1.15, m.dark, 0, 2.1, 0);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(.12, .035, 8, 20, Math.PI * 1.6), m.orange); hook.position.set(0, 1.5, 0); hoist.add(hook);
  box(hoist, .7, .55, .65, m.blue, 0, 1.05, 0); box(hoist, .035, .58, .69, m.cream, 0, 1.05, 0);
  for (let i = 0; i < 3; i++) box(crane, .55, .35, .55, i % 2 ? m.orange : m.cream, -.65 + i * .6, .35, .65);
  textPlate(crane, 'IDEAS INTO ACTION', 1.9, .19, 0, 3.01, .211, '#dc6037', '#fff6df');

  // Three connected reporting stations.
  const systems = station('systems');
  box(systems, 2.45, .16, 1.5, m.green, 0, .09, 0);
  const bars = [];
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * .77, h = [1.05, 1.55, 1.25][i];
    box(systems, .65, h, .65, m.cream, x, h / 2 + .2, 0); box(systems, .53, .57, .02, m.dark, x, h + .2 - .4, .336);
    for (let j = 0; j < 3; j++) { const b = box(systems, .07, .15 + j * .08, .012, m.mint, x + (j - 1) * .13, h - .37 + (.15 + j * .08) / 2, .353); bars.push(b); }
    for (let j = 0; j < 3; j++) box(systems, .35, .025, .025, m.edge, x, .35 + j * .1, .34);
    sphere(systems, .03, m.orange, x + .18, h + .11, .35);
  }
  pipe(systems, [[-.8, .19, .6], [-.8, .19, 1], [.8, .19, 1], [.8, .19, .6]], .035, m.orange);

  // A friendly repair robot, with a single curious antenna.
  const robot = station('reliability');
  box(robot, 2.1, .12, 1.2, m.edge, 0, .06, 0);
  const robotBody = new THREE.Group(); robotBody.position.y = .12; robot.add(robotBody);
  box(robotBody, .65, .56, .5, m.orange, 0, .57, 0); box(robotBody, .76, .42, .55, m.cream, 0, 1.08, 0); box(robotBody, .57, .22, .025, m.dark, 0, 1.09, .289);
  for (const x of [-.16, .16]) sphere(robotBody, .045, m.mint, x, 1.1, .32);
  cylinder(robotBody, .02, .23, m.dark, .18, 1.4, 0); sphere(robotBody, .06, m.orange, .18, 1.54, 0);
  for (const x of [-.43, .43]) { const wheel = cylinder(robotBody, .23, .16, m.rubber, x, .24, 0); wheel.rotation.z = Math.PI / 2; const axle = cylinder(robotBody, .1, .18, m.steel, x, .24, 0); axle.rotation.z = Math.PI / 2; }
  box(robotBody, .16, .4, .18, m.dark, -.47, .67, 0).rotation.z = -.4;
  const arm = box(robotBody, .15, .48, .15, m.dark, .48, .78, 0); arm.rotation.z = -.65;
  textPlate(robotBody, 'ML', .27, .17, 0, .63, .26, '#dc6037', '#fff6df');

  // A proper conveyor loop: continuous bed, constant radius corners, and side rails.
  // Every part uses the same analytic path, so the ball cannot cut a spline corner.
  class ConveyorCurve extends THREE.Curve {
    constructor(offset = 0, height = TRACK.top) { super(); this.offset = offset; this.height = height; }
    getPoint(t, target = new THREE.Vector3()) {
      const p = sampleTrack(t * TRACK_LENGTH);
      return target.set(p.x - p.tz * this.offset, this.height, p.z + p.tx * this.offset);
    }
    getPointAt(t, target) { return this.getPoint(t, target); }
    getTangent(t, target = new THREE.Vector3()) { const p = sampleTrack(t * TRACK_LENGTH); return target.set(p.tx, 0, p.tz); }
    getTangentAt(t, target) { return this.getTangent(t, target); }
  }
  const beltShape = roundedOutline(TRACK.halfX + TRACK.halfWidth, TRACK.halfZ + TRACK.halfWidth, TRACK.radius + TRACK.halfWidth);
  const inner = roundedOutline(TRACK.halfX - TRACK.halfWidth, TRACK.halfZ - TRACK.halfWidth, TRACK.radius - TRACK.halfWidth);
  beltShape.holes.push(new THREE.Path(inner.getPoints(24).reverse()));
  slab(beltShape, .14, m.dark, TRACK.top - .14);
  for (const offset of [-TRACK.railOffset, TRACK.railOffset]) {
    const rail = new THREE.Mesh(new THREE.TubeGeometry(new ConveyorCurve(offset, .65), 256, TRACK.railRadius, 8, true), m.orange);
    rail.castShadow = true; island.add(rail);
  }
  // Evenly spaced pedestals keep the belt at one clear, readable height.
  for (let i = 0; i < 26; i++) {
    const p = sampleTrack(i / 26 * TRACK_LENGTH);
    const support = box(island, .52, .31, .1, m.steel, p.x, .255, p.z);
    support.rotation.y = Math.atan2(p.tx, p.tz);
    box(island, .28, .045, .28, m.edge, p.x, .13, p.z);
  }
  const slatCount = 88;
  const slats = new THREE.InstancedMesh(new THREE.BoxGeometry(.42, .008, .045), m.steel, slatCount);
  slats.receiveShadow = true; island.add(slats);
  const slatTransform = new THREE.Object3D();
  function updateBelt(distance) {
    for (let i = 0; i < slatCount; i++) {
      const p = sampleTrack(distance + i / slatCount * TRACK_LENGTH);
      slatTransform.position.set(p.x, TRACK.top + .004, p.z);
      slatTransform.rotation.y = Math.atan2(p.tx, p.tz); slatTransform.updateMatrix(); slats.setMatrixAt(i, slatTransform.matrix);
    }
    slats.instanceMatrix.needsUpdate = true;
  }
  updateBelt(0);
  const ball = sphere(island, TRACK.ballRadius, m.yellow, 0, 0, 0);
  const seam = new THREE.Mesh(new THREE.TorusGeometry(TRACK.ballRadius + .001, .007, 6, 40), m.white);
  ball.add(seam); seam.rotation.x = .6;
  const rollingAxis = new THREE.Vector3(), rollingQuaternion = new THREE.Quaternion();
  function positionBall(distance, travelled = 0) {
    const p = sampleTrack(distance);
    ball.position.set(p.x, TRACK.top + .008 + TRACK.ballRadius, p.z);
    rollingAxis.set(p.tz, 0, -p.tx);
    rollingQuaternion.setFromAxisAngle(rollingAxis, travelled / TRACK.ballRadius);
    ball.quaternion.premultiply(rollingQuaternion);
  }
  positionBall(0);
  // A guarded drive drum under the front straight gives the loop a visible mechanism.
  const drive = new THREE.Group(); drive.position.set(-.7, 0, TRACK.halfZ); island.add(drive);
  box(drive, 1.1, .27, .92, m.blue, 0, .255, 0);
  const drum = cylinder(drive, .17, .78, m.steel, 0, .35, 0); drum.rotation.x = Math.PI / 2;
  const driveWheel = new THREE.Group(); driveWheel.position.set(0, .35, .5); drive.add(driveWheel);
  const wheelHub = cylinder(driveWheel, .16, .08, m.orange); wheelHub.rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) box(driveWheel, .025, .29, .035, m.white).rotation.z = i * Math.PI / 3;
  textPlate(drive, 'BELT DRIVE', 1.04, .17, 0, .18, .475, '#345f6b', '#f5f0dc');

  // Checkpoints are physical sensors above the conveyor, never obstacles on its bed.
  const gates = [];
  const checkpointSpecs = [
    { id: 'tennis', x: 3.1, z: TRACK.halfZ, message: 'TennisCY · the ball returns for another lap.' },
    { id: 'systems', x: TRACK.halfX, z: -1.9, message: 'Digital systems · the next checkpoint is logged.' },
    { id: 'invista', x: -.5, z: -TRACK.halfZ, message: 'Engineering · a smooth hand-off along the line.' },
    { id: 'torqen', x: -TRACK.halfX, z: -.5, message: 'Torqen · keeping the line moving.' },
  ];
  for (const checkpoint of checkpointSpecs) {
    let distance = 0, closest = Infinity;
    for (let i = 0; i < 2048; i++) { const d = i / 2048 * TRACK_LENGTH, p = sampleTrack(d), gap = Math.hypot(p.x - checkpoint.x, p.z - checkpoint.z); if (gap < closest) {closest = gap; distance = d;} }
    const p = sampleTrack(distance), gate = new THREE.Group(); gate.position.set(p.x, 0, p.z); gate.rotation.y = Math.atan2(p.tx, p.tz); island.add(gate);
    for (const x of [-.44, .44]) {box(gate, .055, .9, .09, m.cream, x, .6, 0); box(gate, .16, .05, .2, m.edge, x, .13, 0);}
    box(gate, .94, .08, .12, m.blue, 0, TRACK.sensorUnderside + .04, 0);
    const lensMaterial = new THREE.MeshStandardMaterial({color:'#b3d9af',emissive:'#9fe18a',emissiveIntensity:0});
    sphere(gate, .055, lensMaterial, 0, 1.13, 0);
    gates.push({...checkpoint, distance, lensMaterial});
  }
  // Deliberately clear service bays; small details live inside, away from the belt.
  function floorLabel(text, x, z, w = 1.8) { const plate = textPlate(island, text, w, .25, x, .117, z, '#e8e5d7', '#718177'); plate.rotation.x = -Math.PI / 2; }
  floorLabel('MOTOR LAB', -3.8, -2.1);
  floorLabel('ASSEMBLY', -.5, -.55);
  floorLabel('CONTROL', 3.5, -.55);
  floorLabel('SERVICE', -2.8, 3.15);
  for (const x of [-1.8, 1.1]) box(island, .025, .008, 5.7, m.edge, x, .112, -.2);
  box(island, 10.7, .008, .025, m.edge, 0, .112, -.1);
  function plant(x, z) { cylinder(island, .24, .4, m.terracotta, x, .32, z); for (let i = 0; i < 5; i++) { const leaf = sphere(island, .22, m.green, x + Math.cos(i * 2.4) * .13, .65 + i * .06, z + Math.sin(i * 2.4) * .13); leaf.scale.set(.65, 1.65, .65); leaf.rotation.z = Math.cos(i) * .6; } }
  plant(-4.8, -2.9); plant(4.7, -3);
  // Workbench next to the robot, all within its service-bay envelope.
  box(robot, .55, .06, .5, m.blue, .72, .6, -.05);
  for (const z of [-.22, .12]) box(robot, .05, .48, .05, m.steel, .72, .33, z);
  box(robot, .08, .035, .28, m.orange, .72, .65, -.05).rotation.y = .35;
  textPlate(island, 'CLOSED LOOP / OPEN IDEAS', 3.4, .24, -.85, -.23, 5.112, '#c5cbbd');

  function resize() {
    const { width, height } = wrap.getBoundingClientRect(); renderer.setSize(width, height, false);
    const mobile = width <= 900, aspect = width / height;
    const half = mobile ? 9.9 / aspect : Math.max(7.7, 12.1 / aspect);
    camera.left = -half * aspect; camera.right = half * aspect; camera.top = half; camera.bottom = -half;
    camera.setViewOffset(width, height, mobile ? 0 : -width * .105, mobile ? 0 : -height * .055, width, height); camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(wrap); resize();
  const raycaster = new THREE.Raycaster(), cursor = new THREE.Vector2();
  function hitProject(event) {
    const r = canvas.getBoundingClientRect();
    cursor.set((event.clientX - r.left) / r.width * 2 - 1, -(event.clientY - r.top) / r.height * 2 + 1);
    raycaster.setFromCamera(cursor, camera);
    const hits = raycaster.intersectObjects(groups.map(item => item.group), true);
    if (!hits.length) return null;
    let object = hits[0].object;
    while (object && !object.userData.project) object = object.parent;
    return object?.userData.project || null;
  }
  const selection = new THREE.Mesh(new THREE.RingGeometry(.65, .69, 48), new THREE.MeshBasicMaterial({ color: '#dc6037', side: THREE.DoubleSide, transparent: true, opacity: .7 }));
  selection.rotation.x = -Math.PI / 2; selection.visible = false; island.add(selection);
  selectStation = id => {
    const selected = groups.find(({group}) => group.userData.project === id);
    selection.visible = Boolean(selected);
    if (selected) selection.position.set(selected.group.position.x, .14, selected.group.position.z);
    anchors.forEach(a => a.button.classList.toggle('is-selected', a.id === id));
  };
  let pointer;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', '3D workshop. Use arrow keys to rotate, Home to reset, or Tab to explore project buttons.');
  canvas.addEventListener('keydown', event => {
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home']; if (!keys.includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'ArrowLeft') targetAngle += .15;
    if (event.key === 'ArrowRight') targetAngle -= .15;
    if (event.key === 'ArrowUp') targetElevation = Math.min(1.25, targetElevation + .1);
    if (event.key === 'ArrowDown') targetElevation = Math.max(.4, targetElevation - .1);
    if (event.key === 'Home') { targetAngle = .72; targetElevation = .78; }
  });
  canvas.addEventListener('pointerdown', event => { if (!event.isPrimary || event.button !== 0) return; pointer = { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, moved: false }; canvas.setPointerCapture(event.pointerId); });
  canvas.addEventListener('pointermove', event => {
    if (!pointer) { const id = hitProject(event); canvas.style.cursor = id ? 'pointer' : 'grab'; if (!currentProject) selectStation(id); return; }
    pointer.moved ||= Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > 6;
    targetAngle -= (event.clientX - pointer.x) * .006;
    // Keep vertical touch gestures available for page scrolling.
    if (event.pointerType !== 'touch') targetElevation = THREE.MathUtils.clamp(targetElevation + (event.clientY - pointer.y) * .003, .4, 1.25);
    pointer.x = event.clientX; pointer.y = event.clientY;
  });
  canvas.addEventListener('pointerup', event => { if (pointer && !pointer.moved) { const id = hitProject(event); if (id) openProject(id); } pointer = null; });
  canvas.addEventListener('pointercancel', () => { pointer = null; });
  canvas.addEventListener('pointerleave', () => { if (!currentProject) selectStation(null); });
  resetScene = () => {
    positionBall(0); ball.quaternion.identity(); updateBelt(0); driveWheel.rotation.z = 0;
    gates.forEach(gate => {gate.lensMaterial.emissiveIntensity = 0;}); lastStage = null;
    hoist.position.set(0,0,0); tennisBall.position.y = .4; bars.forEach(bar => {bar.scale.y = 1;});
  };
  let inView = true, contextLost = false;
  if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; }, {rootMargin:'100px'}).observe(wrap);
  const temp = new THREE.Vector3();
  let last = performance.now(), lastStage = null;
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden || !inView || contextLost) { last = now; return; }
    if (now - last < 1000 / (mobileDevice ? 30 : 60)) return;
    const dt = Math.min((now - last) / 1000, .05); last = now;
    const ease = motion ? 1 - Math.exp(-dt * 5) : 1;
    cameraAngle += (targetAngle - cameraAngle) * ease; elevation += (targetElevation - elevation) * ease;
    camera.position.set(Math.sin(cameraAngle) * 20 * Math.cos(elevation), Math.sin(elevation) * 20, Math.cos(cameraAngle) * 20 * Math.cos(elevation)); camera.lookAt(0, .55, 0);
    explosion += ((exploded ? 1 : 0) - explosion) * ease;
    groups.forEach(({ group, base, shift }) => group.position.copy(base).addScaledVector(shift, explosion));
    motorBody.position.y = .35 + explosion * 1.35;
    if (motion) {
      time += dt;
      if (running) {
        const travelled = dt * TRACK.speed;
        progress = (progress + travelled) % TRACK_LENGTH; rotor.rotation.x -= dt * 9 * motorSpeed;
        updateBelt(progress); positionBall(progress, travelled); driveWheel.rotation.z -= travelled / .17;
        hoist.position.x = Math.sin(time * .7) * .5; hoist.position.y = Math.sin(time * 1.2) * .1;
        tennisBall.position.y = .4 + Math.abs(Math.sin(time * 2.5)) * .8;
        bars.forEach((bar, i) => { bar.scale.y = .8 + Math.sin(time * 2 + i) * .35; });
        for (const gate of gates) {
          const gap = Math.abs(progress - gate.distance), near = Math.min(gap, TRACK_LENGTH - gap) < .55;
          gate.lensMaterial.emissiveIntensity = near ? 2 : .08;
          if (near && lastStage !== gate.id) { lastStage = gate.id; $('#run-hint').textContent = gate.message; }
        }
      }
      robotBody.rotation.y = Math.sin(time * .65) * .18; robotBody.position.y = .12 + Math.sin(time * 2) * .025;
      arm.rotation.z = -.65 + Math.sin(time * 2) * .13;
    }
    motorLamp.material.emissiveIntensity = running ? 1.5 : .2;
    scene.updateMatrixWorld(); camera.updateMatrixWorld();
    const { width, height } = wrap.getBoundingClientRect();
    // Find the nearest free label position; use horizontal space before stacking
    // every label at the top edge of a narrow viewport.
    const labels = anchors.map(({ id, group, position, button }) => {
      temp.copy(position); if (id === 'torqen') temp.y += explosion * 1.35;
      group.localToWorld(temp); temp.project(camera);
      const w = button.offsetWidth, h = button.offsetHeight;
      return { button, w, h, anchorX: (temp.x * .5 + .5) * width, anchorY: (-temp.y * .5 + .5) * height };
    }).sort((a, b) => a.anchorY - b.anchorY);
    const placed = [];
    for (const label of labels) {
      const clampX = x => THREE.MathUtils.clamp(x, label.w / 2 + 8, width - label.w / 2 - 8);
      const clampY = y => THREE.MathUtils.clamp(y, label.h + 8, height - 8);
      const xs = [clampX(label.anchorX)], ys = [clampY(label.anchorY)];
      for (const other of placed) {
        xs.push(clampX(other.x - (other.w + label.w) / 2 - 8), clampX(other.x + (other.w + label.w) / 2 + 8));
        ys.push(clampY(other.y - other.h - 8), clampY(other.y + label.h + 8));
      }
      let best = null;
      for (const x of xs) for (const y of ys) {
        if (placed.some(other => Math.abs(x - other.x) < (label.w + other.w) / 2 + 6 && y > other.y - other.h - 6 && y - label.h < other.y + 6)) continue;
        const score = (x - label.anchorX) ** 2 + 1.15 * (y - label.anchorY) ** 2;
        if (!best || score < best.score) best = {x, y, score};
      }
      label.x = best?.x ?? xs[0]; label.y = best?.y ?? ys[0];
      label.button.style.left = `${label.x}px`; label.button.style.top = `${label.y}px`;
      const dx = label.anchorX - label.x, dy = label.anchorY + 22 - label.y;
      label.button.style.setProperty('--stem', `${dy > 0 ? Math.hypot(dx, dy) : 0}px`);
      label.button.style.setProperty('--stem-angle', `${-Math.atan2(dx, dy)}rad`);
      placed.push(label);
    }
    renderer.render(scene, camera);
  }
  $('#loading').hidden = true;
  requestAnimationFrame(frame);
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); contextLost = true; status('3D view interrupted. All project buttons still work.'); });
  canvas.addEventListener('webglcontextrestored', () => { contextLost = false; status('Workshop view restored.'); });
}
