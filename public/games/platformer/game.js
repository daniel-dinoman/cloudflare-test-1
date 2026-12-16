
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const levelText = document.getElementById("level");

const gravity = 0.6;
const speed = 5;
const jumpPower = 12;

let currentLevel = 0;
let keys = {};

const player = {
    x: 50,
    y: 350,
    width: 30,
    height: 40,
    vx: 0,
    vy: 0,
    grounded: false
};

const levels = [
    {
        platforms: [
            [0, 460, 900, 40],
            [180, 380, 120, 20],
            [370, 310, 120, 20],
            [570, 240, 120, 20]
        ],
        spikes: [
            [320, 440, 50, 20],
            [500, 440, 50, 20]
        ],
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
        spikes: [
            [230, 440, 60, 20],
            [400, 440, 70, 20],
            [570, 440, 70, 20]
        ],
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
        spikes: [
            [200, 440, 60, 20],
            [400, 440, 60, 20],
            [600, 440, 60, 20]
        ],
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
            [250, 440, 70, 20],
            [420, 440, 70, 20],
            [600, 440, 70, 20],
            [740, 440, 70, 20]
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
            [180, 440, 70, 20],
            [350, 440, 70, 20],
            [520, 440, 70, 20],
            [690, 440, 70, 20]
        ],
        goal: [850, 90, 35, 60]
    }
];

function loadLevel() {
    player.x = 50;
    player.y = 350;
    player.vx = 0;
    player.vy = 0;
    player.grounded = false;

    levelText.textContent = `Level ${currentLevel + 1} / 5`;
}

function restart() {
    loadLevel();
}

document.addEventListener("keydown", e => {
    keys[e.key.toLowerCase()] = true;

    if ([" ", "arrowup", "arrowleft", "arrowright"].includes(e.key.toLowerCase())) {
        e.preventDefault();
    }

    if (e.key.toLowerCase() === "r") {
        restart();
    }
});

document.addEventListener("keyup", e => {
    keys[e.key.toLowerCase()] = false;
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

    // Movement
    player.vx = 0;

    if (keys["a"] || keys["arrowleft"]) player.vx = -speed;
    if (keys["d"] || keys["arrowright"]) player.vx = speed;

    // Jump
    if (
        (keys["w"] || keys["arrowup"] || keys[" "]) &&
        player.grounded
    ) {
        player.vy = -jumpPower;
        player.grounded = false;
    }

    // Horizontal movement
    player.x += player.vx;

    // Keep player inside screen
    player.x = Math.max(0, Math.min(canvas.width - player.width, player.x));

    // Vertical movement
    player.vy += gravity;
    player.y += player.vy;
    player.grounded = false;

    // Platform collisions
    for (const p of level.platforms) {
        if (touching(player, p)) {
            if (player.vy > 0) {
                player.y = p[1] - player.height;
                player.vy = 0;
                player.grounded = true;
            }
        }
    }

    // Spike collisions
    for (const spike of level.spikes) {
        if (touching(player, spike)) {
            restart();
            return;
        }
    }

    // Falling off the map
    if (player.y > canvas.height) {
        restart();
        return;
    }

    // Reaching the goal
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

    // Background
    ctx.fillStyle = "#24150d";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Platforms
    ctx.fillStyle = "#a85b1c";
    for (const p of level.platforms) {
        ctx.fillRect(...p);
    }

    // Spikes
    ctx.fillStyle = "#ff3333";
    for (const s of level.spikes) {
        ctx.beginPath();
        ctx.moveTo(s[0], s[1] + s[3]);
        ctx.lineTo(s[0] + s[2] / 2, s[1]);
        ctx.lineTo(s[0] + s[2], s[1] + s[3]);
        ctx.fill();
    }

    // Goal
    ctx.fillStyle = "#55dd55";
    ctx.fillRect(...level.goal);

    // Player
    ctx.fillStyle = "#f47c00";
    ctx.fillRect(player.x, player.y, player.width, player.height);
}

function gameLoop() {
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

loadLevel();
gameLoop();
