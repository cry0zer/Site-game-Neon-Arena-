const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const startScreen = document.getElementById('startScreen');
const gameOverScreen = document.getElementById('gameOverScreen');
const scoreBoard = document.getElementById('scoreBoard');
const upgradeBoard = document.getElementById('upgradeBoard');
const finalScoreText = document.getElementById('finalScore');
const startBtn = document.getElementById('startBtn');
const restartBtn = document.getElementById('restartBtn');

// Элементы меню
const mapAsylumCard = document.getElementById('mapAsylum');
const mapColosseumCard = document.getElementById('mapColosseum');
const mapSpaceshipCard = document.getElementById('mapSpaceship');

const btnEasy = document.getElementById('diffEasy');
const btnNormal = document.getElementById('diffNormal');
const btnHard = document.getElementById('diffHard');

// Настройки управления
const keys = { left: false, right: false };

// Конфиг старта
let selectedMap = 'asylum'; 
let selectedDifficulty = 'normal'; 

let gameActive = false;
let score = 0;
let lanternLevel = 1;
let enemies = [];
let items = []; 
let particles = [];
let animationFrameId;

let spawnTimer = 0;
let spawnInterval = 90; 
let itemTimer = 0;
let itemInterval = 230; 
let gameSpeed = 2.2; // Сделали чуть попроще базовую скорость
let wallScrollOffset = 0;

let slowMotionTimer = 0;
const slowMotionDuration = 180; 

const wallWidth = 52; 
const clickableArea = {
    left: wallWidth + 15,
    right: canvas.width - wallWidth - 15
};

// Конфигурация игрока
const player = {
    x: canvas.width / 2,
    y: canvas.height - 100,
    width: 32,  
    height: 24,
    speed: 6.8,
    targetX: canvas.width / 2,
    lightRadius: 180,
    swingSeed: 0
};

// --- Переключатели карт ---
mapAsylumCard.addEventListener('click', () => { selectedMap = 'asylum'; mapAsylumCard.className = 'map-card active'; mapColosseumCard.className = 'map-card'; mapSpaceshipCard.className = 'map-card'; });
mapColosseumCard.addEventListener('click', () => { selectedMap = 'colosseum'; mapColosseumCard.className = 'map-card active'; mapAsylumCard.className = 'map-card'; mapSpaceshipCard.className = 'map-card'; });
mapSpaceshipCard.addEventListener('click', () => { selectedMap = 'spaceship'; mapSpaceshipCard.className = 'map-card active'; mapAsylumCard.className = 'map-card'; mapColosseumCard.className = 'map-card'; });

// --- Переключатели сложности (Пофикшены) ---
function resetDiffClass() { btnEasy.className = 'diff-btn'; btnNormal.className = 'diff-btn'; btnHard.className = 'diff-btn'; }
btnEasy.addEventListener('click', () => { resetDiffClass(); btnEasy.classList.add('active'); selectedDifficulty = 'easy'; });
btnNormal.addEventListener('click', () => { resetDiffClass(); btnNormal.classList.add('active'); selectedDifficulty = 'normal'; });
btnHard.addEventListener('click', () => { resetDiffClass(); btnHard.classList.add('active'); selectedDifficulty = 'hard'; });

// --- Управление ---
window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' || e.key === 'ф' || e.key === 'Ф') keys.left = true;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D' || e.key === 'в' || e.key === 'В') keys.right = true;
});
window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' || e.key === 'ф' || e.key === 'Ф') keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D' || e.key === 'в' || e.key === 'В') keys.right = false;
});

canvas.addEventListener('mousemove', (e) => {
    if (!gameActive) return;
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    if (mouseX >= clickableArea.left && mouseX <= clickableArea.right) player.targetX = mouseX;
});

canvas.addEventListener('touchmove', (e) => {
    if (!gameActive || e.touches.length === 0) return;
    const rect = canvas.getBoundingClientRect();
    const touchX = e.touches[0].clientX - rect.left;
    if (touchX >= clickableArea.left && touchX <= clickableArea.right) player.targetX = touchX;
}, { passive: true });

startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', () => {
    gameOverScreen.classList.add('hidden');
    startScreen.classList.remove('hidden');
});

function createExplosion(x, y, color = '#ff0033') {
    for (let i = 0; i < 35; i++) {
        particles.push({
            x: x, y: y,
            vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6,
            size: Math.random() * 4 + 1.5, color: color, alpha: 1
        });
    }
}

// --- Старт игры ---
function startGame() {
    if (animationFrameId) cancelAnimationFrame(animationFrameId);

    score = 0;
    lanternLevel = 1;
    enemies = []; items = []; particles = [];
    spawnTimer = 0; itemTimer = 0; slowMotionTimer = 0; wallScrollOffset = 0;
    
    // Сбалансированный радиус света под запросы игрока (сделано проще)
    if (selectedDifficulty === 'easy') {
        player.lightRadius = 240; 
        gameSpeed = 2.0;
        spawnInterval = 100;
    } else if (selectedDifficulty === 'normal') {
        player.lightRadius = 180; 
        gameSpeed = 2.5;
        spawnInterval = 85;
    } else {
        player.lightRadius = 130; // Хардкор
        gameSpeed = 3.1;
        spawnInterval = 70;
    }

    player.x = canvas.width / 2;
    player.targetX = canvas.width / 2;
    
    scoreBoard.innerText = `SCORE: ${score}`;
    upgradeBoard.innerText = `LIGHT LVL: ${lanternLevel}`;

    if (selectedMap === 'spaceship') scoreBoard.style.color = '#38bdf8';
    else if (selectedMap === 'colosseum') scoreBoard.style.color = '#f59e0b';
    else scoreBoard.style.color = '#00ffcc';

    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    
    gameActive = true;
    animate();
}

function gameOver() {
    gameActive = false;
    let c = selectedMap === 'spaceship' ? '#38bdf8' : (selectedMap === 'colosseum' ? '#eab308' : '#ef4444');
    createExplosion(player.x, player.y - 15, c);
    setTimeout(() => {
        cancelAnimationFrame(animationFrameId);
        finalScoreText.innerText = score;
        gameOverScreen.classList.remove('hidden');
    }, 850);
}

function spawnEnemy() {
    const w = 34; const h = 26;
    const x = Math.random() * ((canvas.width - wallWidth - w - 15) - (wallWidth + 15)) + (wallWidth + 15);
    enemies.push({
        x: x, y: -h - 30, width: w, height: h,
        speed: gameSpeed + (Math.random() * 0.5),
        swingSeed: Math.random() * 100,
        type: Math.random() > 0.5 ? 'heavy' : 'light'
    });
}

function spawnItem() {
    const s = 18;
    const x = Math.random() * ((canvas.width - wallWidth - s - 20) - (wallWidth + 20)) + (wallWidth + 20);
    items.push({ x: x, y: -s - 20, width: s, height: s, speed: gameSpeed * 0.8, pulse: 0 });
}

// --- Обновление логики ---
function update() {
    let speedMod = slowMotionTimer > 0 ? 0.32 : 1.0;
    wallScrollOffset += gameSpeed * speedMod;

    if (keys.left) { player.x -= player.speed; player.targetX = player.x; }
    if (keys.right) { player.x += player.speed; player.targetX = player.x; }
    if (!keys.left && !keys.right) player.x += (player.targetX - player.x) * 0.18;

    if (player.x < clickableArea.left) player.x = clickableArea.left;
    if (player.x > clickableArea.right) player.x = clickableArea.right;
    
    // Анимация бега крутится ВСЕГДА, пока игра активна
    player.swingSeed += 0.22;

    if (slowMotionTimer > 0) slowMotionTimer--;

    // Атмосферные пылинки
    if (gameActive && Math.random() < 0.06) {
        particles.push({
            x: Math.random() * (canvas.width - wallWidth * 2) + wallWidth, y: 0,
            vx: (Math.random() - 0.5) * 0.2, vy: gameSpeed * speedMod * 0.6,
            size: Math.random() * 1.5 + 0.5, color: selectedMap === 'spaceship' ? '#38bdf8' : '#ffffff', alpha: 0.25, isDust: true
        });
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        let p = particles[i];
        p.x += p.vx; p.y += p.vy;
        p.alpha -= p.isDust ? 0.005 : 0.02;
        if (p.alpha <= 0 || p.y > canvas.height) particles.splice(i, 1);
    }

    spawnTimer++;
    if (spawnTimer >= spawnInterval) {
        spawnEnemy(); spawnTimer = 0;
        let speedInc = selectedDifficulty === 'easy' ? 0.015 : 0.03; // Медленный разгон на легком уровне
        if (gameSpeed < 6.5) gameSpeed += speedInc;
    }
    itemTimer++;
    if (itemTimer >= itemInterval) { spawnItem(); itemTimer = 0; }

    for (let i = items.length - 1; i >= 0; i--) {
        let it = items[i]; it.y += it.speed * speedMod; it.pulse += 0.08;
        if (Math.abs(it.x + it.width/2 - player.x) < 22 && Math.abs(it.y + it.height/2 - player.y) < 22) {
            lanternLevel++;
            player.lightRadius += 25;
            slowMotionTimer = slowMotionDuration;
            items.splice(i, 1); upgradeBoard.innerText = `LIGHT LVL: ${lanternLevel}`;
            continue;
        }
        if (it.y > canvas.height + 40) items.splice(i, 1);
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
        let e = enemies[i]; e.y += e.speed * speedMod; e.swingSeed += speedMod * 0.14;
        if (Math.abs(e.x + e.width/2 - player.x) < 24 && Math.abs(e.y + e.height/2 - player.y) < 24) { gameOver(); return; }
        if (e.y > canvas.height + 50) { enemies.splice(i, 1); score++; scoreBoard.innerText = `SCORE: ${score}`; }
    }
}

// --- Рендеринг ---
function draw() {
    // Выбор тона полов под биом
    if (selectedMap === 'spaceship') ctx.fillStyle = '#070b12'; 
    else if (selectedMap === 'colosseum') ctx.fillStyle = '#0e0b09'; 
    else ctx.fillStyle = '#040406';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    let scrollY = (wallScrollOffset % 60);

    // УНИКАЛЬНЫЕ ОРНАМЕНТЫ/УЗОРЫ ПОЛОВ
    ctx.lineWidth = 1.5;
    if (selectedMap === 'spaceship') {
        // Космолет: Высокотехнологичные сетки
        ctx.strokeStyle = '#0f172a';
        for (let y = scrollY - 60; y < canvas.height + 60; y += 30) {
            ctx.beginPath(); ctx.moveTo(wallWidth, y); ctx.lineTo(canvas.width - wallWidth, y); ctx.stroke();
        }
        for (let x = wallWidth; x < canvas.width - wallWidth; x += 40) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
        }
    } else if (selectedMap === 'colosseum') {
        // Колизей: Песок и древняя плитка
        ctx.strokeStyle = '#1a1310';
        for (let y = scrollY - 60; y < canvas.height + 60; y += 60) {
            ctx.strokeRect(wallWidth, y, canvas.width - wallWidth * 2, 60);
        }
    } else {
        // Бункер: Глухие бетонные стыки плит
        ctx.strokeStyle = '#0a0a0f';
        for (let y = scrollY - 60; y < canvas.height + 60; y += 60) {
            ctx.beginPath(); ctx.moveTo(wallWidth, y); ctx.lineTo(canvas.width - wallWidth, y); ctx.stroke();
        }
    }

    // РИСУЕМ БОНУСЫ
    items.forEach(it => {
        const dx = (it.x + it.width/2) - player.x; const dy = (it.y + it.height/2) - player.y;
        ctx.save();
        ctx.globalAlpha = Math.sqrt(dx*dx + dy*dy) < player.lightRadius ? 1 : 0.08;
        ctx.translate(it.x + it.width/2, it.y + it.height/2);
        ctx.rotate(Math.sin(it.pulse) * 0.2);
        ctx.shadowBlur = 10;

        if (selectedMap === 'spaceship') {
            // Канистра плазмы
            ctx.shadowColor = '#38bdf8'; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
            ctx.fillStyle = '#0369a1'; ctx.fillRect(-it.width/3, -it.height/2, it.width * 0.66, it.height);
            ctx.fillStyle = '#38bdf8'; ctx.fillRect(-it.width/6, -it.height/2 - 3, it.width/3, 3); // Крышка канистры
        } else if (selectedMap === 'colosseum') {
            ctx.shadowColor = '#eab308'; ctx.strokeStyle = '#eab308'; ctx.fillStyle = '#a16207'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(-3, -it.height/2); ctx.lineTo(3, -it.height/2);
            ctx.lineTo(5, -it.height/4); ctx.ellipse(0, it.height/8, 7, 9, 0, 0, Math.PI*2); ctx.stroke(); ctx.fill();
        } else {
            ctx.shadowColor = '#ffff00'; ctx.strokeStyle = '#ffff00'; ctx.strokeRect(-it.width/2, -it.height/2, it.width, it.height);
            ctx.fillStyle = '#ca8a04'; ctx.fillRect(-it.width/4, -it.height/3, it.width/2, it.height * 0.65);
        }
        ctx.restore();
    });

    // РИСУЕМ ПРОТИВНИКОВ
    enemies.forEach(e => {
        const ex = e.x + e.width / 2; const ey = e.y + e.height / 2;
        const dist = Math.sqrt((ex - player.x)**2 + (ey - player.y)**2);

        ctx.save();
        if (dist < player.lightRadius) {
            ctx.globalAlpha = 0.03 + ((1 - (dist / player.lightRadius)) * 0.97);
        } else {
            ctx.globalAlpha = 0.025; 
        }

        let isSlow = slowMotionTimer > 0;
        let c = isSlow ? '#38bdf8' : (selectedMap === 'spaceship' ? '#06b6d4' : (selectedMap === 'colosseum' ? '#f59e0b' : '#f43f5e'));
        ctx.translate(ex, ey);
        const wCycle = Math.sin(e.swingSeed);
        ctx.strokeStyle = c; ctx.lineWidth = 2.5;

        if (selectedMap === 'spaceship') {
            // --- АНДРОИДЫ КИБОРГИ ---
            ctx.fillStyle = isSlow ? '#0c253a' : '#081e26';
            ctx.beginPath(); ctx.ellipse(0, 0, e.width/2, e.height/2, wCycle * 0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            // Хромированная голова со светящимся визором
            ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.arc(0, -2, e.width * 0.18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = c; ctx.fillRect(-4, -4, 8, 2); // Световой визор робота
            // Руки с плазменным резаком
            ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(e.width*0.25, 2); ctx.lineTo(e.width*0.15, -e.height*0.7 + wCycle*2); ctx.stroke();
            ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(e.width*0.15, -e.height*0.7 + wCycle*2); ctx.lineTo(e.width*0.15, -e.height*1.1); ctx.stroke();
        } else if (selectedMap === 'colosseum') {
            ctx.fillStyle = isSlow ? '#0c253a' : '#1f1307';
            ctx.beginPath(); ctx.arc(-e.width * 0.35, wCycle * 2, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); 
            ctx.beginPath(); ctx.ellipse(0, 0, e.width/2, e.height/2, wCycle * 0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); 
            ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(0, -1, e.width * 0.18, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); 
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(e.width * 0.3, 4); ctx.lineTo(e.width * 0.36, -e.height * 1.1 + wCycle * 3); ctx.stroke(); 
        } else {
            ctx.fillStyle = isSlow ? '#0f172a' : '#1a050a';
            ctx.beginPath(); ctx.ellipse(0, 0, e.width/2, e.height/2, wCycle * 0.12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#020203'; ctx.beginPath(); ctx.arc(0, -2, e.width * 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); 
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-e.width*0.25, 2); ctx.lineTo(-e.width*0.1, -e.height*0.5); ctx.moveTo(e.width*0.28, 2); let hY = -e.height*0.65 - (wCycle*2); ctx.lineTo(e.width*0.18, hY); ctx.stroke();
            ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(e.width*0.18, hY); if (e.type === 'heavy') { ctx.lineTo(e.width*0.32, hY-9); } else { ctx.lineTo(e.width*0.1, hY-12); } ctx.stroke();
        }
        ctx.restore();
    });

    // НАПРАВЛЕННЫЙ СВЕТОВОЙ КОНУС (ФОНАРЬ)
    ctx.save();
    // Из-за бега игрока смещаем центр света по синусоиде
    const lightBobbingX = Math.sin(player.swingSeed * 0.7) * 12;
    let lightGrad = ctx.createRadialGradient(player.x + lightBobbingX, player.y - 20, 2, player.x + lightBobbingX, player.y - 45, player.lightRadius);
    
    if (slowMotionTimer > 0) {
        lightGrad.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
    } else if (selectedMap === 'spaceship') {
        lightGrad.addColorStop(0, 'rgba(56, 189, 248, 0.15)'); // Футуристичный белый холодный свет
        lightGrad.addColorStop(0.5, 'rgba(4, 10, 18, 0.3)');
    } else if (selectedMap === 'colosseum') {
        lightGrad.addColorStop(0, 'rgba(245, 158, 11, 0.28)'); 
        lightGrad.addColorStop(0.5, 'rgba(12, 8, 4, 0.4)');
    } else {
        lightGrad.addColorStop(0, 'rgba(254, 254, 235, 0.16)'); 
        lightGrad.addColorStop(0.4, 'rgba(4, 4, 6, 0.3)');
    }
    lightGrad.addColorStop(0.92, 'rgba(1, 1, 2, 0.95)');
    lightGrad.addColorStop(1, 'rgba(1, 1, 2, 0.99)'); 
    
    ctx.fillStyle = lightGrad;
    ctx.fillRect(wallWidth, 0, canvas.width - wallWidth * 2, canvas.height);
    ctx.restore();

    // Отрисовка частиц
    particles.forEach(p => {
        ctx.save(); ctx.globalAlpha = p.alpha; ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
    });

    // БОКОВЫЕ СТЕНЫ И ДЕКОР КАРТ
    ctx.save();
    let scrollOffset = (wallScrollOffset % 160);
    
    if (selectedMap === 'spaceship') {
        // --- СТЕНЫ КОСМОКОРАБЛЯ С КОЛБАМИ ПРИШЕЛЬЦЕВ ---
        ctx.fillStyle = '#0b0f17'; ctx.fillRect(0, 0, wallWidth, canvas.height); ctx.fillRect(canvas.width - wallWidth, 0, wallWidth, canvas.height);
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2;
        
        for (let y = scrollOffset - 160; y < canvas.height + 160; y += 160) {
            ctx.strokeRect(0, y, wallWidth, 160);
            ctx.strokeRect(canvas.width - wallWidth, y, wallWidth, 160);

            // РИСУЕМ КАПСУЛЫ С ПРИШЕЛЬЦАМИ (Светящиеся колбы с зеленоватой жидкостью)
            ctx.save();
            ctx.shadowBlur = 8; ctx.shadowColor = '#10b981';
            ctx.fillStyle = 'rgba(16, 185, 129, 0.2)'; // Жидкость
            ctx.strokeStyle = '#10b981'; // Колба кантовка
            
            // Левая колба
            ctx.fillRect(wallWidth - 14, y + 40, 10, 60); ctx.strokeRect(wallWidth - 14, y + 40, 10, 60);
            // Мерзкий темный эмбрион пришельца внутри
            ctx.fillStyle = '#064e3b'; ctx.beginPath(); ctx.arc(wallWidth - 9, y + 70, 3, 0, Math.PI*2); ctx.fill();
            
            // Правая колба
            ctx.fillStyle = 'rgba(16, 185, 129, 0.2)';
            ctx.fillRect(canvas.width - wallWidth + 4, y + 100, 10, 60); ctx.strokeRect(canvas.width - wallWidth + 4, y + 100, 10, 60);
            ctx.fillStyle = '#064e3b'; ctx.beginPath(); ctx.arc(canvas.width - wallWidth + 9, y + 130, 3, 0, Math.PI*2); ctx.fill();
            ctx.restore();
        }
    } else if (selectedMap === 'colosseum') {
        ctx.fillStyle = '#120e0c'; ctx.fillRect(0, 0, wallWidth, canvas.height); ctx.fillRect(canvas.width - wallWidth, 0, wallWidth, canvas.height);
        ctx.fillStyle = '#271f1a'; ctx.strokeStyle = '#1a1411'; ctx.lineWidth = 1.5;
        for (let y = scrollOffset - 160; y < canvas.height + 160; y += 160) {
            ctx.shadowBlur = 6; ctx.shadowColor = '#000000';
            ctx.beginPath(); ctx.arc(wallWidth - 16, y, 13, 0, Math.PI*2); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.arc(canvas.width - wallWidth + 16, y + 80, 13, 0, Math.PI*2); ctx.fill(); ctx.stroke();
            ctx.strokeRect(0, y, wallWidth - 25, 60); ctx.strokeRect(canvas.width - wallWidth + 25, y + 80, wallWidth - 25, 60);
        }
    } else {
        ctx.fillStyle = '#0f0f14'; ctx.fillRect(0, 0, wallWidth, canvas.height); ctx.fillRect(canvas.width - wallWidth, 0, wallWidth, canvas.height);
        ctx.fillStyle = '#08080a'; ctx.strokeStyle = '#1e1e24'; ctx.lineWidth = 1.5;
        for (let y = scrollOffset - 160; y < canvas.height + 160; y += 120) {
            ctx.fillRect(wallWidth - 10, y, 10, 40); ctx.strokeRect(0, y, wallWidth, 120);
            ctx.fillRect(canvas.width - wallWidth, y + 60, 10, 40); ctx.strokeRect(canvas.width - wallWidth, y, wallWidth, 120);
        }
    }

    // Мягкое затенение Ambient Occlusion по бокам
    let sLeft = ctx.createLinearGradient(wallWidth, 0, wallWidth + 35, 0);
    sLeft.addColorStop(0, 'rgba(1,1,2,0.96)'); sLeft.addColorStop(1, 'rgba(1,1,2,0)');
    ctx.fillStyle = sLeft; ctx.fillRect(wallWidth, 0, 35, canvas.height);

    let sRight = ctx.createLinearGradient(canvas.width - wallWidth - 35, 0, canvas.width - wallWidth, 0);
    sRight.addColorStop(0, 'rgba(1,1,2,0)'); sRight.addColorStop(1, 'rgba(1,1,2,0.96)');
    ctx.fillStyle = sRight; ctx.fillRect(canvas.width - wallWidth - 35, 0, 35, canvas.height);
    ctx.restore();

    // --- ОТРИСОВКА ИГРОКА (ДИНАМИЧЕСКИЙ БЕГ) ---
    if (gameActive) {
        ctx.save();
        ctx.translate(player.x, player.y);
        
        // Математика спринта (увеличенная амплитуда движений рук и плеч)
        const runCycle = Math.sin(player.swingSeed);
        const bobbingY = Math.abs(Math.sin(player.swingSeed * 1.4)) * 3; // Прыжки вверх-вниз при беге
        
        ctx.rotate(runCycle * 0.05); // Покачивание корпуса

        // Плечи / Куртка персонажа
        ctx.fillStyle = selectedMap === 'spaceship' ? '#0f172a' : (selectedMap === 'colosseum' ? '#2e2520' : '#11161f');
        ctx.strokeStyle = selectedMap === 'spaceship' ? '#38bdf8' : (selectedMap === 'colosseum' ? '#b45309' : '#334155');
        ctx.lineWidth = 2.5;
        ctx.beginPath(); 
        // Левое и правое плечо попеременно уходят вперед при шаге
        ctx.ellipse(0, -bobbingY, player.width/2, player.height/2, runCycle * 0.1, 0, Math.PI * 2); 
        ctx.fill(); ctx.stroke();

        // Голова
        ctx.fillStyle = '#b48361'; ctx.beginPath(); ctx.arc(0, -2 - bobbingY, player.width * 0.18, 0, Math.PI * 2); ctx.fill();

        // РУКИ КИНЕМАТОГРАФИЧНО ДВИГАЮТСЯ ВПЕРЕД-НАЗАД
        ctx.strokeStyle = selectedMap === 'spaceship' ? '#38bdf8' : (selectedMap === 'colosseum' ? '#b45309' : '#334155'); 
        ctx.lineWidth = 3.5;
        
        // Разлет локтей при беге
        const leftArmY = -player.height * 0.65 + (runCycle * 5);
        const rightArmY = -player.height * 0.65 - (runCycle * 5);

        ctx.beginPath();
        // Левая рука качается
        ctx.moveTo(-player.width * 0.28, -bobbingY); 
        ctx.lineTo(-player.width * 0.08, leftArmY - bobbingY);
        // Правая рука качается в противофазе
        ctx.moveTo(player.width * 0.28, -bobbingY); 
        ctx.lineTo(player.width * 0.08, rightArmY - bobbingY);
        ctx.stroke();

        // Линза фонаря в кулаках (реалистично скачет вместе с бегом рук)
        const lampX = runCycle * 2;
        const lampY = -player.height * 0.72 - bobbingY;
        
        ctx.fillStyle = '#ffffff'; ctx.shadowBlur = 15;
        ctx.shadowColor = selectedMap === 'spaceship' ? '#38bdf8' : (selectedMap === 'colosseum' ? '#f59e0b' : '#fef08a');
        ctx.beginPath(); ctx.arc(lampX, lampY, 3.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
    }
}

function animate() {
    if (!gameActive && particles.length === 0) return;
    if (gameActive) update();
    draw();
    animationFrameId = requestAnimationFrame(animate);
}