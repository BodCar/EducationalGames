const waveValue = document.getElementById('waveValue');
const livesValue = document.getElementById('livesValue');
const scoreValue = document.getElementById('scoreValue');
const targetValue = document.getElementById('targetValue');
const weaponSelect = document.getElementById('weaponSelect');
const coverBtn = document.getElementById('coverBtn');
const coverState = document.getElementById('coverState');
const monstersEl = document.getElementById('monsters');
const messageEl = document.getElementById('message');
const nextWaveBtn = document.getElementById('nextWaveBtn');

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
};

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
}

function showMessage(text) {
  messageEl.textContent = text;
}

function shootMonster(monster, button) {
  if (!game.active) {
    return;
  }

  if (game.inCover) {
    showMessage('You must pop out of cover before shooting!');
    return;
  }

  const weapon = weaponStats[weaponSelect.value];
  button.disabled = true;
  monster.el.classList.add('shot');

  if (monster.answer === game.target) {
    game.score += weapon.points + game.wave;
    showMessage(`Nice shot! ${weapon.name} hit the correct answer.`);
  } else {
    game.score -= weapon.penalty;
    game.lives -= 1;
    showMessage(`Oops! Wrong monster. You lose 1 life.`);
  }

  renderHud();
  checkWaveState();
}

function checkWaveState() {
  if (game.lives <= 0) {
    game.active = false;
    showMessage('Game over! Refresh to play again.');
    nextWaveBtn.hidden = true;
    return;
  }

  const remaining = [...document.querySelectorAll('.monster button')].filter(
    (button) => !button.disabled,
  );

  if (remaining.length === 0) {
    game.wave += 1;
    nextWaveBtn.hidden = false;
    showMessage('Wave cleared! Ready for the next wave?');
  }
}

function spawnWave() {
  nextWaveBtn.hidden = true;
  monstersEl.innerHTML = '';

  game.target = rand(4, 9 + Math.min(game.wave, 4));
  setCover(true);
  renderHud();

  const monsterCount = Math.min(3 + game.wave, 7);
  const correctIndex = rand(0, monsterCount - 1);

  for (let i = 0; i < monsterCount; i += 1) {
    const problem = createProblem(i === correctIndex);

    const monster = document.createElement('article');
    monster.className = 'monster';
    monster.innerHTML = `
      <div class="face">${faces[rand(0, faces.length - 1)]}</div>
      <div class="problem">${problem.text}</div>
    `;

    const shootBtn = document.createElement('button');
    shootBtn.type = 'button';
    shootBtn.textContent = 'Shoot';
    shootBtn.addEventListener('click', () =>
      shootMonster(
        {
          answer: problem.answer,
          el: monster,
        },
        shootBtn,
      ),
    );

    monster.appendChild(shootBtn);
    monstersEl.appendChild(monster);
  }

  showMessage('New wave! Find the monster with the target answer.');
}

coverBtn.addEventListener('click', () => {
  setCover(!game.inCover);
});

nextWaveBtn.addEventListener('click', () => {
  if (game.active) {
    spawnWave();
  }
});

spawnWave();
