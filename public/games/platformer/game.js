const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const levelText = document.getElementById("level");

const gravity = 0.6;
const speed = 5;
const jumpPower = 12;

const PROGRESS_KEY = "orangePlatformerCurrentLevel";
const savedLevel = Number.parseInt(localStorage.getItem(PROGRESS_KEY), 10);
let currentLevel = Number.isInteger(savedLevel) && savedLevel >= 0 && savedLevel < 5 ? savedLevel : 0;
const keys = {};

const player = {
    x: 50,
    y: 350,
    width: 36,
    height: 36,
    vx: 0,
    vy: 0,
    grounded: false,
    rotation: 0
};

const levels = [
    {
        platforms: [
            [0, 460, 900, 40],
            [180, 380, 120, 20],
            [370, 310, 120, 20],
            [570, 240, 120, 20]
        ],
        spikes: [[320, 440, 50, 20], [500, 440, 50, 20]],
        goal: [820, 400, 40, 60]
    },
    {
        platforms: [
            [0, 460, 900, 40],
            [120, 390, 100, 20],
            [280, 320, 100, 20],
            [450, 250, 100, 20],
            [650, 180, 100, 20]
        ],
        spikes: [[230, 440, 60, 20], [400, 440, 70, 20], [570, 440, 70, 20]],
        goal: [820, 120, 40, 60]
    },
    {
        platforms: [
            [0, 460, 900, 40],
            [100, 370, 100, 20],
            [280, 290, 100, 20],
            [460, 370, 100, 20],
            [620, 280, 100, 20],
            [760, 200, 100, 20]
        ],
        spikes: [[200, 440, 60, 20], [400, 440, 60, 20], [600, 440, 60, 20]],
        goal: [820, 140, 40, 60]
    },
    {
        platforms: [
            [0, 460, 900, 40],
            [150, 380, 100, 20],
            [300, 300, 100, 20],
            [450, 220, 100, 20],
            [600, 300, 100, 20],
            [750, 200, 100, 20]
        ],
        spikes: [
            [250, 440, 70, 20], [420, 440, 70, 20],
            [600, 440, 70, 20], [740, 440, 70, 20]
        ],
        goal: [820, 140, 40, 60]
    },
    {
        platforms: [
            [0, 460, 900, 40],
            [100, 380, 100, 20],
            [250, 300, 100, 20],
            [400, 220, 100, 20],
            [550, 300, 100, 20],
            [700, 220, 100, 20],
            [820, 150, 80, 20]
        ],
        spikes: [
            [180, 440, 70, 20], [350, 440, 70, 20],
            [520, 440, 70, 20], [690, 440, 70, 20]
        ],
        goal: [850, 90, 35, 60]
    }
];

function saveProgress() {
    try {
        localStorage.setItem(PROGRESS_KEY, String(currentLevel));
    } catch (error) {
        console.warn("Could not save platformer progress:", error);
    }
}

function loadLevel() {
    saveProgress();
    player.x = 50;
    player.y = 350;
    player.vx = 0;
    player.vy = 0;
    player.grounded = false;
    player.rotation = 0;
    levelText.textContent = `Level ${currentLevel + 1} / 5`;
}

function restart() {
    loadLevel();
}

document.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();
    keys[key] = true;

    if ([" ", "arrowup", "arrowleft", "arrowright"].includes(key)) {
        event.preventDefault();
    }

    if (key === "r") restart();
});

document.addEventListener("keyup", event => {
    keys[event.key.toLowerCase()] = false;
});

function touching(a, b) {
    return (
        a.x < b[0] + b[2] &&
        a.x + a.width > b[0] &&
        a.y < b[1] + b[3] &&
        a.y + a.height > b[1]
    );
}

function update() {
    const level = levels[currentLevel];

    player.vx = 0;
    if (keys["a"] || keys["arrowleft"]) player.vx = -speed;
    if (keys["d"] || keys["arrowright"]) player.vx = speed;

    if ((keys["w"] || keys["arrowup"] || keys[" "]) && player.grounded) {
        player.vy = -jumpPower;
        player.grounded = false;
    }

    player.x += player.vx;
    player.x = Math.max(0, Math.min(canvas.width - player.width, player.x));

    if (player.vx !== 0) {
        player.rotation += player.vx * 0.045;
    }

    player.vy += gravity;
    const previousY = player.y;
    player.y += player.vy;
    player.grounded = false;

    // Land on platforms when falling onto their top surfaces.
    for (const p of level.platforms) {
        const overlapsX = player.x < p[0] + p[2] && player.x + player.width > p[0];
        const wasAbove = previousY + player.height <= p[1];
        const isCrossingTop = player.y + player.height >= p[1];

        if (player.vy >= 0 && overlapsX && wasAbove && isCrossingTop) {
            player.y = p[1] - player.height;
            player.vy = 0;
            player.grounded = true;
        }
    }

    for (const spike of level.spikes) {
        if (touching(player, spike)) {
            restart();
            return;
        }
    }

    if (player.y > canvas.height) {
        restart();
        return;
    }

    if (touching(player, level.goal)) {
        if (currentLevel < levels.length - 1) {
            currentLevel++;
            loadLevel();
        } else {
            alert("You beat all 5 levels!");
            currentLevel = 0;
            loadLevel();
        }
    }
}

function draw() {
    const level = levels[currentLevel];
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#24150d";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#a85b1c";
    for (const p of level.platforms) {
        ctx.fillRect(...p);
    }

    ctx.fillStyle = "#ff3333";
    for (const s of level.spikes) {
        ctx.beginPath();
        ctx.moveTo(s[0], s[1] + s[3]);
        ctx.lineTo(s[0] + s[2] / 2, s[1]);
        ctx.lineTo(s[0] + s[2], s[1] + s[3]);
        ctx.fill();
    }

    ctx.fillStyle = "#55dd55";
    ctx.fillRect(...level.goal);

    // A simple orange that rolls. No face, arms, or legs.
    ctx.save();

    const centerX = player.x + player.width / 2;
    const centerY = player.y + player.height / 2;

    ctx.translate(centerX, centerY);
    ctx.rotate(player.rotation);

    const orangeGradient = ctx.createRadialGradient(-7, -8, 2, 0, 0, 20);
    orangeGradient.addColorStop(0, "#ffad32");
    orangeGradient.addColorStop(0.6, "#f47c00");
    orangeGradient.addColorStop(1, "#c95500");

    ctx.fillStyle = orangeGradient;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();

    // Small natural dimples.
    ctx.fillStyle = "#d96a00";
    for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI * 2 / 12;
        const x = Math.cos(angle) * 13;
        const y = Math.sin(angle) * 13;

        ctx.beginPath();
        ctx.arc(x, y, 0.8, 0, Math.PI * 2);
        ctx.fill();
    }

    // Small green stem.
    ctx.fillStyle = "#397b26";
    ctx.beginPath();
    ctx.ellipse(0, -17, 3, 2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function gameLoop() {
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

// Save progress when the player leaves the page or switches tabs.
window.addEventListener("pagehide", saveProgress);
window.addEventListener("beforeunload", saveProgress);

document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") saveProgress();
});

loadLevel();
gameLoop();
