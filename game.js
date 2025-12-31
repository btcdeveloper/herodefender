const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Настройки экрана 9:16
const GAME_WIDTH = 360;
const GAME_HEIGHT = 640;

// Игровые параметры
const SPAWN_RATE = 1500; // мс
const KNIGHT_ATTACK_RADIUS = 60;
const KNIGHT_ATTACK_SPEED = 600; // мс

let lastTime = 0;
let spawnTimer = 0;
let attackTimer = 0;

// Игровые объекты
let monsters = [];
const knight = {
    x: GAME_WIDTH / 2,
    y: GAME_HEIGHT - 80,
    size: 30,
    color: '#ecf0f1',
    isAttacking: false
};

// Функция изменения размера Canvas
function resize() {
    const windowRatio = window.innerWidth / window.innerHeight;
    const gameRatio = GAME_WIDTH / GAME_HEIGHT;

    if (windowRatio < gameRatio) {
        canvas.style.width = window.innerWidth + 'px';
        canvas.style.height = (window.innerWidth / gameRatio) + 'px';
    } else {
        canvas.style.width = (window.innerHeight * gameRatio) + 'px';
        canvas.style.height = window.innerHeight + 'px';
    }
    
    canvas.width = GAME_WIDTH;
    canvas.height = GAME_HEIGHT;
}

// Математика дороги (S-образная кривая)
function getRoadX(y) {
    const amplitude = 80;
    const frequency = 0.005;
    return GAME_WIDTH / 2 + Math.sin(y * frequency) * amplitude;
}

class Monster {
    constructor() {
        this.y = -20;
        this.x = getRoadX(this.y);
        this.speed = 1.5 + Math.random() * 1;
        this.color = this.getRandomColor();
        this.hp = 1;
        this.radius = 15;
    }

    getRandomColor() {
        const colors = ['#2ecc71', '#e74c3c', '#9b59b6', '#3498db'];
        return colors[Math.floor(Math.random() * colors.length)];
    }

    update() {
        this.y += this.speed;
        this.x = getRoadX(this.y);
    }

    draw() {
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        
        // "Глазки" для жизни
        ctx.fillStyle = 'white';
        ctx.fillRect(this.x - 5, this.y - 5, 4, 4);
        ctx.fillRect(this.x + 1, this.y - 5, 4, 4);
    }
}

function update(deltaTime) {
    // Спавн монстров
    spawnTimer += deltaTime;
    if (spawnTimer > SPAWN_RATE) {
        monsters.push(new Monster());
        spawnTimer = 0;
    }

    // Авто-атака рыцаря
    attackTimer += deltaTime;
    knight.isAttacking = false;

    if (attackTimer > KNIGHT_ATTACK_SPEED) {
        // Проверяем монстров в радиусе
        let hitAny = false;
        monsters = monsters.filter(m => {
            const dist = Math.hypot(m.x - knight.x, m.y - knight.y);
            if (dist < KNIGHT_ATTACK_RADIUS) {
                hitAny = true;
                return false; // Удаляем монстра (убит)
            }
            return true;
        });

        if (hitAny) {
            knight.isAttacking = true;
            attackTimer = 0;
        }
    }

    // Обновление монстров
    monsters.forEach(m => m.update());

    // Проверка проигрыша (если монстр дошел до низа)
    monsters = monsters.filter(m => m.y < GAME_HEIGHT);
}

function draw() {
    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Рисуем дорогу
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 40;
    ctx.beginPath();
    for (let y = 0; y < GAME_HEIGHT; y += 10) {
        ctx.lineTo(getRoadX(y), y);
    }
    ctx.stroke();

    // Замок (простая плашка)
    ctx.fillStyle = '#7f8c8d';
    ctx.fillRect(0, GAME_HEIGHT - 60, GAME_WIDTH, 60);

    // Рыцарь
    ctx.fillStyle = knight.color;
    if (knight.isAttacking) {
        ctx.fillStyle = '#f1c40f'; // Вспышка при атаке
        ctx.beginPath();
        ctx.arc(knight.x, knight.y, KNIGHT_ATTACK_RADIUS, 0, Math.PI * 2);
        ctx.strokeStyle = 'white';
        ctx.stroke();
    }
    ctx.fillRect(knight.x - knight.size / 2, knight.y - knight.size / 2, knight.size, knight.size);

    // Монстры
    monsters.forEach(m => m.draw());
}

function gameLoop(currentTime) {
    if (!lastTime) lastTime = currentTime;
    const deltaTime = currentTime - lastTime;
    lastTime = currentTime;

    update(deltaTime);
    draw();

    requestAnimationFrame(gameLoop);
}

window.addEventListener('resize', resize);
resize();
requestAnimationFrame(gameLoop);

