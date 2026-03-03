import * as THREE from 'https://unpkg.com/three@0.166.1/build/three.module.js';

const waveValue = document.getElementById('waveValue');
const livesValue = document.getElementById('livesValue');
const scoreValue = document.getElementById('scoreValue');
const targetValue = document.getElementById('targetValue');
const weaponSelect = document.getElementById('weaponSelect');
const coverBtn = document.getElementById('coverBtn');
const coverState = document.getElementById('coverState');
const messageEl = document.getElementById('message');
const nextWaveBtn = document.getElementById('nextWaveBtn');
const canvas = document.getElementById('gameCanvas');

const weaponStats = {
  peaBlaster: { name: 'Pea Blaster', points: 10, penalty: 6 },
  foamCannon: { name: 'Foam Cannon', points: 14, penalty: 4 },
  starLauncher: { name: 'Star Launcher', points: 20, penalty: 2 },
};

const faces = ['👾', '🧟', '🦖', '🤖', '👹', '👻'];

const game = {
  wave: 1,
  lives: 3,
  score: 0,
  target: null,
  inCover: true,
  active: true,
  monsters: [],
};

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0f172a');
scene.fog = new THREE.Fog('#0f172a', 8, 26);

const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
camera.position.set(0, 4.8, 10.5);
camera.lookAt(0, 1, -2);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const ambient = new THREE.AmbientLight('#ffffff', 0.65);
const sun = new THREE.DirectionalLight('#a5f3fc', 0.9);
sun.position.set(5, 10, 2);
scene.add(ambient, sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(24, 36),
  new THREE.MeshStandardMaterial({ color: '#14532d' }),
);
ground.rotation.x = -Math.PI / 2;
ground.position.z = -7;
scene.add(ground);

const bunker = new THREE.Mesh(
  new THREE.BoxGeometry(5, 1.5, 0.5),
  new THREE.MeshStandardMaterial({ color: '#475569' }),
);
bunker.position.set(0, 0.75, 3.3);
scene.add(bunker);

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function createProblem(isCorrect) {
  if (isCorrect) {
    const a = rand(1, game.target - 1);
    const b = game.target - a;
    return { text: `${a} + ${b}`, answer: game.target };
  }

  const ops = ['+', '-'];
  let answer;
  let text;

  do {
    const op = ops[rand(0, ops.length - 1)];
    const left = rand(1, 12 + game.wave);
    const right = rand(1, 10);
    answer = op === '+' ? left + right : left - right;
    text = `${left} ${op} ${right}`;
  } while (answer === game.target || answer < 0);

  return { text, answer };
}

function createLabel(text, emoji) {
  const label = document.createElement('canvas');
  label.width = 256;
  label.height = 128;
  const ctx = label.getContext('2d');
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fillRect(0, 0, label.width, label.height);
  ctx.strokeStyle = '#c4b5fd';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, label.width - 4, label.height - 4);

  ctx.fillStyle = '#f3f4f6';
  ctx.textAlign = 'center';
  ctx.font = '44px sans-serif';
  ctx.fillText(emoji, label.width / 2, 45);
  ctx.font = '700 34px Trebuchet MS, sans-serif';
  ctx.fillText(text, label.width / 2, 98);

  const texture = new THREE.CanvasTexture(label);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, transparent: true }),
  );
  sprite.scale.set(2.6, 1.3, 1);
  sprite.position.y = 1.8;
  return sprite;
}

function renderHud() {
  waveValue.textContent = String(game.wave);
  livesValue.textContent = String(game.lives);
  scoreValue.textContent = String(game.score);
  targetValue.textContent = `Answer ${game.target}`;
}

function setCover(inCover) {
  game.inCover = inCover;
  coverState.textContent = inCover ? 'Behind Cover' : 'Exposed - fire now!';
  coverState.classList.toggle('exposed', !inCover);
  coverBtn.textContent = inCover ? 'Pop Out of Cover' : 'Duck Behind Cover';

  bunker.material.color.set(inCover ? '#475569' : '#fbbf24');
}

function showMessage(text) {
  messageEl.textContent = text;
}

function removeMonster(monster) {
  scene.remove(monster.group);
  monster.group.traverse((obj) => {
    if (obj.material?.map) {
      obj.material.map.dispose();
    }
    if (obj.material) {
      obj.material.dispose();
    }
    if (obj.geometry) {
      obj.geometry.dispose();
    }
  });
}

function clearMonsters() {
  game.monsters.forEach(removeMonster);
  game.monsters = [];
}

function checkWaveState() {
  if (game.lives <= 0) {
    game.active = false;
    showMessage('Game over! Refresh to play again.');
    nextWaveBtn.hidden = true;
    return;
  }

  const remaining = game.monsters.filter((monster) => !monster.shot && !monster.reached);
  if (remaining.length === 0) {
    game.wave += 1;
    nextWaveBtn.hidden = false;
    showMessage('Wave cleared! Ready for the next wave?');
  }
}

function shootMonster(monster) {
  if (!game.active || monster.shot || monster.reached) {
    return;
  }

  if (game.inCover) {
    showMessage('You must pop out of cover before shooting!');
    return;
  }

  const weapon = weaponStats[weaponSelect.value];
  monster.shot = true;
  monster.body.material.color.set('#334155');
  monster.group.position.y -= 0.5;

  if (monster.answer === game.target) {
    game.score += weapon.points + game.wave;
    showMessage(`Nice shot! ${weapon.name} hit the correct answer.`);
  } else {
    game.score -= weapon.penalty;
    game.lives -= 1;
    showMessage('Oops! Wrong monster. You lose 1 life.');
  }

  renderHud();
  checkWaveState();
}

function spawnWave() {
  nextWaveBtn.hidden = true;
  clearMonsters();

  game.target = rand(4, 9 + Math.min(game.wave, 4));
  setCover(true);
  renderHud();

  const monsterCount = Math.min(3 + game.wave, 8);
  const correctIndex = rand(0, monsterCount - 1);

  for (let i = 0; i < monsterCount; i += 1) {
    const problem = createProblem(i === correctIndex);

    const group = new THREE.Group();
    const hue = Math.floor((i / monsterCount) * 300) + 30;

    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.65, 24, 16),
      new THREE.MeshStandardMaterial({ color: `hsl(${hue} 85% 57%)` }),
    );

    const label = createLabel(problem.text, faces[rand(0, faces.length - 1)]);
    group.add(body, label);

    const laneX = -5 + i * (10 / Math.max(monsterCount - 1, 1));
    group.position.set(laneX, 0.9, -15 - rand(0, 6));

    scene.add(group);
    game.monsters.push({
      group,
      body,
      answer: problem.answer,
      speed: 0.006 + game.wave * 0.001 + rand(0, 3) * 0.0006,
      shot: false,
      reached: false,
    });
  }

  showMessage('New wave! Click the monster with the target answer.');
}

function updateMonsters(deltaMs) {
  if (!game.active) {
    return;
  }

  const delta = Math.min(deltaMs, 32);

  game.monsters.forEach((monster) => {
    if (monster.shot || monster.reached) {
      return;
    }

    monster.group.position.z += monster.speed * delta;
    monster.group.rotation.y += 0.01;

    if (monster.group.position.z > 2.6) {
      monster.reached = true;
      monster.body.material.color.set('#ef4444');
      game.lives -= 1;
      renderHud();
      showMessage('A monster slipped through your defense!');
      checkWaveState();
    }
  });
}

function onCanvasClick(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const activeBodies = game.monsters
    .filter((monster) => !monster.shot && !monster.reached)
    .map((monster) => monster.body);

  const hit = raycaster.intersectObjects(activeBodies, false)[0];
  if (!hit) {
    return;
  }

  const target = game.monsters.find((monster) => monster.body === hit.object);
  if (target) {
    shootMonster(target);
  }
}

function resize() {
  const arena = canvas.parentElement;
  const width = arena.clientWidth;
  const height = arena.clientHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}

let prev = performance.now();
function animate(now) {
  const delta = now - prev;
  prev = now;

  updateMonsters(delta);
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

canvas.addEventListener('click', onCanvasClick);
window.addEventListener('resize', resize);
coverBtn.addEventListener('click', () => setCover(!game.inCover));
nextWaveBtn.addEventListener('click', () => {
  if (game.active) {
    spawnWave();
  }
});

resize();
spawnWave();
requestAnimationFrame(animate);
