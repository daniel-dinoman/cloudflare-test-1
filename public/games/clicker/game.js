// ==========================================
// ORANGE CLICKER
// ==========================================

let oranges = 0;
let totalOranges = 0;

let perClick = 1;
let orangesPerSecond = 0;

let upgrades = {
    peel: 0,
    juice: 0,
    doublePeel: 0,
    tree: 0,
    sharpness: 0,
    juicer: 0,
    grandma: 0,
    goldenPeel: 0,
    factory: 0,
    orangePress: 0,
    government: 0,
    roboticArm: 0,
    dimension: 0,
    orchard: 0,
    megaPeeler: 0,
    greenhouse: 0,
    delivery: 0,
    superJuicer: 0,
    laboratory: 0,
    megaFarm: 0,
    quantumPeeler: 0,
    moonBase: 0,
    dysonArray: 0,
    antimatterPeel: 0,
    multiverse: 0,
    singularity: 0,
    goldenTree: 0,
    godlyPeel: 0
};


// ==========================================
// ELEMENTS
// ==========================================

const orangeButton = document.getElementById("orangeButton");
const orangeCount = document.getElementById("orangeCount");
const perSecond = document.getElementById("perSecond");
const perClickDisplay = document.getElementById("perClick");
const perSecondSmall = document.getElementById("perSecondSmall");
const upgradeCount = document.getElementById("upgradeCount");
const clickText = document.getElementById("clickText");
const resetSaveButton = document.getElementById("resetSave");
const majorUpgradeList = document.getElementById("majorUpgradeList");


// ==========================================
// UPGRADE DATA
// ==========================================

const COST_MULTIPLIER = 1.15;

const majorUpgradeData = {
    orangeEmpire: {
        name: "🏰 Orange Empire",
        description: "Doubles all click power and passive production.",
        cost: 1000000,
        multiplier: 2
    },
    industrialRevolution: {
        name: "🏭 Industrial Revolution",
        description: "Triples all orange production.",
        cost: 100000000,
        multiplier: 3
    },
    orbitalHarvest: {
        name: "🛰️ Orbital Harvest",
        description: "Multiplies all production by 5.",
        cost: 10000000000,
        multiplier: 5
    },
    citrusDimension: {
        name: "🌀 Citrus Dimension",
        description: "Multiplies all production by 10.",
        cost: 1000000000000,
        multiplier: 10
    },
    orangeAscension: {
        name: "👑 Orange Ascension",
        description: "Multiplies all production by 25.",
        cost: 100000000000000,
        multiplier: 25
    }
};

let majorUpgradesOwned = {};


const upgradeData = {

    // Early game
    peel: {
        cost: 15,
        click: 1,
        passive: 0
    },

    juice: {
        cost: 100,
        click: 0,
        passive: 1
    },

    doublePeel: {
        cost: 250,
        click: 3,
        passive: 0
    },

    tree: {
        cost: 500,
        click: 0,
        passive: 5
    },

    sharpness: {
        cost: 750,
        click: 8,
        passive: 0
    },

    juicer: {
        cost: 1800,
        click: 20,
        passive: 0
    },

    grandma: {
        cost: 2500,
        click: 0,
        passive: 25
    },

    // Mid game
    goldenPeel: {
        cost: 7500,
        click: 65,
        passive: 0
    },

    factory: {
        cost: 10000,
        click: 0,
        passive: 100
    },

    orangePress: {
        cost: 30000,
        click: 200,
        passive: 0
    },

    government: {
        cost: 50000,
        click: 0,
        passive: 500
    },

    roboticArm: {
        cost: 150000,
        click: 1000,
        passive: 0
    },

    dimension: {
        cost: 250000,
        click: 0,
        passive: 2500
    },

    // Late mid game
    orchard: {
        cost: 1250000,
        click: 0,
        passive: 12500
    },

    megaPeeler: {
        cost: 3000000,
        click: 15000,
        passive: 0
    },

    greenhouse: {
        cost: 6500000,
        click: 0,
        passive: 65000
    },

    delivery: {
        cost: 18000000,
        click: 350,
        passive: 0
    },

    superJuicer: {
        cost: 30000000,
        click: 250000,
        passive: 0
    },

    laboratory: {
        cost: 45000000,
        click: 0,
        passive: 450000
    },

    // End game
    megaFarm: {
        cost: 180000000,
        click: 0,
        passive: 1800000
    },

    quantumPeeler: {
        cost: 400000000,
        click: 5000000,
        passive: 0
    },

    moonBase: {
        cost: 750000000,
        click: 0,
        passive: 7500000
    },

    dysonArray: {
        cost: 3500000000,
        click: 25000,
        passive: 0
    },

    antimatterPeel: {
        cost: 7000000000,
        click: 100000000,
        passive: 0
    },

    multiverse: {
        cost: 15000000000,
        click: 0,
        passive: 150000000
    },

    singularity: {
        cost: 80000000000,
        click: 0,
        passive: 800000000
    },

    goldenTree: {
        cost: 400000000000,
        click: 0,
        passive: 4000000000
    },

    godlyPeel: {
        cost: 1000000000000,
        click: 25000000000,
        passive: 0
    }
};



// ==========================================
// NUMBER FORMAT
// ==========================================

function formatNumber(number) {

    if (number < 1000) {
        return Math.floor(number).toLocaleString();
    }

    if (number < 1000000) {
        return (number / 1000)
            .toFixed(1)
            .replace(".0", "") + "K";
    }

    if (number < 1000000000) {
        return (number / 1000000)
            .toFixed(1)
            .replace(".0", "") + "M";
    }

    if (number < 1000000000000) {
        return (number / 1000000000)
            .toFixed(1)
            .replace(".0", "") + "B";
    }

    if (number < 1000000000000000) {
        return (number / 1000000000000)
            .toFixed(1)
            .replace(".0", "") + "T";
    }

    return number.toExponential(2);
}


// ==========================================
// GET UPGRADE COST
// ==========================================

function getUpgradeCost(type) {

    const upgrade = upgradeData[type];

    const amountOwned = upgrades[type];

    return Math.floor(
        upgrade.cost *
        Math.pow(
            COST_MULTIPLIER,
            amountOwned
        )
    );
}


// ==========================================
// CALCULATE STATS
// ==========================================

function getMajorUpgradeMultiplier() {
    let multiplier = 1;

    for (const type in majorUpgradesOwned) {
        if (majorUpgradesOwned[type]) {
            multiplier *= majorUpgradeData[type].multiplier;
        }
    }

    return multiplier;
}

function calculateStats() {
    let basePerClick = 1;
    let basePerSecond = 0;

    for (const type in upgrades) {
        const data = upgradeData[type];

        basePerClick += upgrades[type] * data.click;
        basePerSecond += upgrades[type] * data.passive;
    }

    const multiplier = getMajorUpgradeMultiplier();

    perClick = basePerClick * multiplier;
    orangesPerSecond = basePerSecond * multiplier;
}


// ==========================================
// UPDATE DISPLAY
// ==========================================

function updateDisplay() {

    calculateStats();

    orangeCount.textContent =
        formatNumber(oranges);

    perSecond.textContent =
        formatNumber(orangesPerSecond) +
        " peels / second";

    perClickDisplay.textContent =
        formatNumber(perClick);

    perSecondSmall.textContent =
        formatNumber(orangesPerSecond);

    let totalUpgrades = 0;

    for (const type in upgrades) {
        totalUpgrades += upgrades[type];
    }

    for (const type in majorUpgradesOwned) {
        if (majorUpgradesOwned[type]) totalUpgrades++;
    }

    upgradeCount.textContent = totalUpgrades;

    updateShop();
    updateMajorUpgradeShop();
}


// ==========================================
// CLICK ORANGE
// ==========================================

orangeButton.addEventListener(
    "click",
    function(event) {

        oranges += perClick;

        totalOranges += perClick;

        updateDisplay();

        showClickText(
            perClick,
            event
        );
    }
);


// ==========================================
// CLICK POPUP
// ==========================================

function showClickText(amount, event) {

    clickText.textContent =
        "+" +
        formatNumber(amount) +
        " 🍊";

    clickText.style.left =
        event.clientX + "px";

    clickText.style.top =
        event.clientY + "px";

    clickText.classList.remove("pop");

    void clickText.offsetWidth;

    clickText.classList.add("pop");
}


// ==========================================
// SHOP BUTTONS
// ==========================================

const buttons = {

    peel:
        document.getElementById("upgradePeel"),

    juice:
        document.getElementById("upgradeJuice"),

    tree:
        document.getElementById("upgradeTree"),

    sharpness:
        document.getElementById("upgradeSharpness"),

    grandma:
        document.getElementById("upgradeGrandma"),

    factory:
        document.getElementById("upgradeFactory"),

    government:
        document.getElementById("upgradeGovernment"),

    dimension:
        document.getElementById("upgradeDimension")
};

// Extra upgrades are generated here, so you do not need to edit the HTML.
// They are inserted into the same shop container as the existing upgrade buttons.
const extraUpgradeInfo = {
    doublePeel: ["Double Peel", "Peel oranges more effectively."],
    juicer: ["Orange Juicer", "Squeeze more juice with every click."],
    goldenPeel: ["Golden Peel", "A golden peel makes every click stronger."],
    orangePress: ["Orange Press", "Press oranges for extra juice."],
    roboticArm: ["Robotic Arm", "Let a robotic arm help you peel."],
    orchard: ["Orange Orchard", "A whole orchard producing oranges."],
    megaPeeler: ["Mega Peeler", "An enormous machine for peeling oranges."],
    greenhouse: ["Mega Greenhouse", "Grow oranges all year round."],
    delivery: ["Orange Delivery", "A stronger click from every order."],
    superJuicer: ["Super Juicer", "An extremely powerful orange juicer."],
    laboratory: ["Citrus Laboratory", "Scientists optimize orange production."],
    megaFarm: ["Mega Farm", "An enormous automated orange farm."],
    quantumPeeler: ["Quantum Peeler", "Peel oranges using quantum technology."],
    moonBase: ["Lunar Orange Base", "Grow oranges on the moon."],
    dysonArray: ["Solar Juicer Array", "Harness stellar energy for juice."],
    antimatterPeel: ["Antimatter Peel", "Harness antimatter for incredible clicks."],
    multiverse: ["Multiverse Orchard", "Harvest oranges across realities."],
    singularity: ["Orange Singularity", "An impossible amount of orange energy."],
    goldenTree: ["Golden Orange Tree", "The ultimate orange producer."],
    godlyPeel: ["Godly Peel", "The ultimate clicking upgrade."]
};

// Find the nearest shared container holding the existing upgrade buttons.
const existingButtons = Object.values(buttons).filter(Boolean);
let shopContainer = existingButtons[0] ? existingButtons[0].parentElement : null;

while (
    shopContainer &&
    !existingButtons.every(button => shopContainer.contains(button))
) {
    shopContainer = shopContainer.parentElement;
}

for (const type in extraUpgradeInfo) {
    const [name, description] = extraUpgradeInfo[type];
    const button = document.createElement("button");

    // Copy the styling of the existing shop buttons.
    if (buttons.peel) {
        button.className = buttons.peel.className;
    }

    button.id = "upgrade" + type.charAt(0).toUpperCase() + type.slice(1);
    button.type = "button";
    button.innerHTML = `
        <strong>${name}</strong>
        <small>${description}</small>
        <span class="upgrade-cost"></span>
    `;

    if (shopContainer) {
        shopContainer.appendChild(button);
    }

    buttons[type] = button;
}


// ==========================================
// ONE-TIME MAJOR UPGRADES
// ==========================================

const majorUpgradeButtons = {};

for (const type in majorUpgradeData) {
    const data = majorUpgradeData[type];
    const button = document.createElement("button");

    button.className = "major-upgrade";
    button.type = "button";
    button.innerHTML = `
        <span class="upgrade-name">${data.name}</span>
        <span class="upgrade-description">${data.description}</span>
        <span class="upgrade-cost"></span>
    `;

    button.addEventListener("click", function() {
        if (majorUpgradesOwned[type]) return;
        if (oranges < data.cost) return;

        oranges -= data.cost;
        majorUpgradesOwned[type] = true;

        updateDisplay();
        saveGame();
    });

    majorUpgradeList.appendChild(button);
    majorUpgradeButtons[type] = button;
}

function updateMajorUpgradeShop() {
    for (const type in majorUpgradeButtons) {
        const button = majorUpgradeButtons[type];
        const data = majorUpgradeData[type];
        const owned = !!majorUpgradesOwned[type];

        button.disabled = owned || oranges < data.cost;
        button.classList.toggle("owned", owned);

        const costText = button.querySelector(".upgrade-cost");
        costText.textContent = owned
            ? "OWNED ✓"
            : "Cost: " + formatNumber(data.cost) + " 🍊";
    }
}


// ==========================================
// BUY UPGRADES
// ==========================================

for (const type in buttons) {

    buttons[type].addEventListener(
        "click",
        function() {

            const cost =
                getUpgradeCost(type);

            if (oranges < cost) {
                return;
            }

            oranges -= cost;

            upgrades[type]++;

            updateDisplay();

            saveGame();
        }
    );
}


// ==========================================
// UPDATE SHOP
// ==========================================

function updateShop() {

    for (const type in buttons) {

        const button =
            buttons[type];

        const cost =
            getUpgradeCost(type);

        button.disabled =
            oranges < cost;

        const costText =
            button.querySelector(
                ".upgrade-cost"
            );

        costText.textContent =
            "Cost: " +
            formatNumber(cost) +
            " 🍊";
    }
}


// ==========================================
// PASSIVE PRODUCTION
// ==========================================

setInterval(function() {

    if (orangesPerSecond <= 0) {
        return;
    }

    const amount =
        orangesPerSecond / 10;

    oranges += amount;

    totalOranges += amount;

    updateDisplay();

}, 100);


// ==========================================
// SAVE GAME
// ==========================================

function saveGame() {

    const saveData = {

        oranges: oranges,

        totalOranges: totalOranges,

        upgrades: upgrades,

        majorUpgradesOwned: majorUpgradesOwned,

        lastSave: Date.now()
    };

    localStorage.setItem(
        "orangeClickerSave",
        JSON.stringify(saveData)
    );
}


// ==========================================
// LOAD GAME
// ==========================================

function loadGame() {

    const saved =
        localStorage.getItem(
            "orangeClickerSave"
        );

    if (!saved) {

        updateDisplay();

        return;
    }

    try {

        const data =
            JSON.parse(saved);

        oranges =
            Number(data.oranges) || 0;

        totalOranges =
            Number(data.totalOranges) || 0;


        // Load upgrades

        if (data.upgrades) {

            for (const type in upgrades) {

                upgrades[type] =
                    Number(
                        data.upgrades[type]
                    ) || 0;
            }
        }


        // Load one-time major upgrades (older saves simply have none).
        majorUpgradesOwned = {};
        if (data.majorUpgradesOwned) {
            for (const type in majorUpgradeData) {
                majorUpgradesOwned[type] = data.majorUpgradesOwned[type] === true;
            }
        }

        // Recalculate stats

        calculateStats();


        // Update the game

        updateDisplay();

    } catch (error) {

        console.error(
            "Could not load save:",
            error
        );

        localStorage.removeItem(
            "orangeClickerSave"
        );

        oranges = 0;

        totalOranges = 0;

        for (const type in upgrades) {
            upgrades[type] = 0;
        }

        majorUpgradesOwned = {};

        updateDisplay();
    }
}


// ==========================================
// RESET SAVE
// ==========================================

resetSaveButton.addEventListener(
    "click",
    function() {

        const confirmed =
            confirm(
                "Are you sure you want to reset your Orange Clicker save?\n\n" +
                "This will delete ALL oranges and upgrades."
            );

        if (!confirmed) {
            return;
        }


        // Delete saved data

        localStorage.removeItem(
            "orangeClickerSave"
        );


        // Reset game

        oranges = 0;

        totalOranges = 0;

        perClick = 1;

        orangesPerSecond = 0;


        // Reset upgrades

        for (const type in upgrades) {
            upgrades[type] = 0;
        }

        majorUpgradesOwned = {};


        // Update screen

        updateDisplay();


        alert(
            "🍊 Save reset! Starting fresh."
        );
    }
);


// ==========================================
// AUTO SAVE
// ==========================================

setInterval(function() {

    saveGame();

}, 5000);


// ==========================================
// SAVE WHEN LEAVING
// ==========================================

window.addEventListener(
    "beforeunload",
    saveGame
);


// ==========================================
// START GAME
// ==========================================

loadGame();
// ==========================================
// SECRET CHEAT CODE
// ==========================================

let secretCodeInput = "";

document.addEventListener("keydown", function(event) {
    if (event.ctrlKey || event.altKey || event.metaKey) return;

    if (event.key === "Enter") {
        const match = secretCodeInput.match(/^PEELSFREE(\d+)$/);

        if (match) {
            const amount = Number(match[1]);

            if (Number.isSafeInteger(amount) && amount > 0) {
                oranges += amount;
                totalOranges += amount;

                updateDisplay();
                saveGame();

                console.log("🍊 Secret code activated!");
            }
        }

        secretCodeInput = "";
        return;
    }

    if (event.key.length === 1) {
        secretCodeInput += event.key.toUpperCase();

        // Prevent the buffer from growing forever.
        if (secretCodeInput.length > 30) {
            secretCodeInput = secretCodeInput.slice(-30);
        }
    }
});
console.log(
    "🍊 Orange Clicker loaded!"
);
