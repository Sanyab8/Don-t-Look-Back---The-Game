// Canvas and game state

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const now = performance.now();
const audioCtx = new AudioContext();

let gameStarted = false;
let gameOver = false;
let gameWon = false;
let jumpscareSize = 25;
let jumpscareFrame = 0;
let lastHeartbeat = 0;
let canRestart = false;
let movementTouch = null;
let aimingTouch = null;
let aimDirection = null;

// Player, monster, and map

const player = {
    x: 400,
    y: 250,
    size: 20,
    color: "#79e8bb",
    angle: -Math.PI / 2,
    targetAngle: -Math.PI / 2
};

const monster = {
    x: 650,
    y: 150,
    size: 25,
    color: "#e00d37",
    speed: 1.2
};

const boundaryWalls = [
    { x: 0, y: 0, width: 800, height: 20 },
    { x: 0, y: 480, width: 800, height: 20 },
    { x: 0, y: 0, width: 20, height: 500 },
    { x: 780, y: 0, width: 20, height: 500 }
];

let walls = [...boundaryWalls];

function randomInt(min,max){
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateWalls() {
    const newWalls = [...boundaryWalls];

    for (let i = 0; i < 6; i++) {
        const horizontal = Math.random() < 0.5;
        const length = randomInt(3, 8) * 20;

        const width = horizontal ? length : 20;
        const height = horizontal ? 20 : length;

        const x = randomInt(2, Math.floor((760 - width) / 20)) * 20;
        const y = randomInt(2, Math.floor((460 - height) / 20)) * 20;

        let blocked = false;

        for (let wall of newWalls) {
            if (checkCollision(x, y, wall, width, height)) {
                blocked = true;
                break;
            }
        }

        if (!blocked) {
            newWalls.push({ x, y, width, height });
        }
    }

    return newWalls;
}

const door = {
    x: 745,
    y: 45,
    width: 35,
    height: 65
};

const collectibles = [
    { x: 80, y: 80, size: 15, collected: false },
    { x: 500, y: 100, size: 15, collected: false },
    { x: 700, y: 420, size: 15, collected: false }
];

const currentLevel = {
    playerSpawn: { x: 400, y: 250 },
    monsterSpawn: { x: 650, y: 150 }
};

// Keyboard and mouse controls

const key = {};

const mouse = {
    x: 400,
    y: 250
};

document.addEventListener("keydown", function (event) {
    key[event.key.toLowerCase()] = true;

    if (canRestart && event.key.toLowerCase() === "r") {
        restart();
    }

    if (canRestart && event.key.toLowerCase() === "n") {
        restart(true);
    }

    if (audioCtx.state === "suspended") {
        audioCtx.resume();
    }

    if (!gameStarted && event.key === "Enter") {
        gameStarted = true;
    }
});

document.addEventListener("keyup", function (event) {
    key[event.key.toLowerCase()] = false;
});

function getCanvasPosition(event) {
    const rect = canvas.getBoundingClientRect();

    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    return {
        x: (event.clientX - rect.left) * scaleX,
        y: (event.clientY - rect.top) * scaleY
    };
}

canvas.addEventListener("pointermove", function (event) {
    const position = getCanvasPosition(event);

    if (event.pointerType === "mouse") {
        aimDirection = null;

        mouse.x = position.x;
        mouse.y = position.y;
    }


    if (movementTouch && movementTouch.id === event.pointerId) {
        movementTouch.x = position.x;
        movementTouch.y = position.y;
}
    if (aimingTouch && aimingTouch.id === event.pointerId) {
        aimingTouch.x = position.x;
        aimingTouch.y = position.y;
        
        const dx = aimingTouch.x - aimingTouch.startX;
        const dy = aimingTouch.y - aimingTouch.startY;   
        
        if (Math.hypot(dx,dy) > 12) {
            aimDirection = { x: dx, y: dy};
    }
    }
});
canvas.addEventListener("pointerdown", function (event) {
    if (event.pointerType !== "touch") {
        return;
    }

    const position = getCanvasPosition(event);

    if (audioCtx.state === "suspended") {
    audioCtx.resume();
}

    if (!gameStarted) {
        gameStarted = true;
        return;
    }

    if (canRestart) {
        if (position.x >= 150 && position.x <= 650) {
            if (position.y >= 250 && position.y <= 315) {
                restart();
            } else if (position.y >= 335 && position.y <= 400) {
                restart(true);
            }
        }

        return;
    }

    if (gameOver || gameWon) {
        return;
    }


    if (position.x < canvas.width / 2 && movementTouch === null) {
        movementTouch = {
            id: event.pointerId,
            startX: position.x,
            startY: position.y,
            x: position.x,
            y: position.y
        };
    } else if (position.x >= canvas.width / 2 && aimingTouch === null) {
        aimingTouch = {
            id: event.pointerId,
            startX: position.x,
            startY: position.y,
            x: position.x,
            y: position.y
        };
    } else {
        return;
    }

    canvas.setPointerCapture(event.pointerId);
});

function releaseTouch(event) {
    if (movementTouch && movementTouch.id === event.pointerId) {
        movementTouch = null;
    }

    if (aimingTouch && aimingTouch.id === event.pointerId) {
        aimingTouch = null;
    }
}

canvas.addEventListener("pointerup", releaseTouch);
canvas.addEventListener("pointercancel", releaseTouch);
canvas.addEventListener("lostpointercapture", releaseTouch);
canvas.addEventListener("touchmove", function (event) {
    if (event.cancelable) {
        event.preventDefault();
    }
}, { passive: false });

canvas.addEventListener("contextmenu", function (event) {
    event.preventDefault();
});

// Player movement and wall collisions

function update() {
    let dx = 0;
    let dy = 0;

    let touchDX = 0;
    let touchDY = 0;

    const deadZone = 12;

    if (movementTouch) {
        touchDX = movementTouch.x - movementTouch.startX;
        touchDY = movementTouch.y - movementTouch.startY;
    }

    if ((key["w"] || touchDY < -deadZone) &&
        canMove(player.x, player.y - 2)) {

        player.y -= 2;
        dy -= 1;
    }

    if ((key["s"] || touchDY > deadZone) &&
        canMove(player.x, player.y + 2)) {

        player.y += 2;
        dy += 1;
    }

    if ((key["a"] || touchDX < -deadZone) &&
        canMove(player.x - 2, player.y)) {

        player.x -= 2;
        dx -= 1;
    }

    if ((key["d"] || touchDX > deadZone) &&
        canMove(player.x + 2, player.y)) {

        player.x += 2;
        dx += 1;
    }

    if (dx !== 0 || dy !== 0) {
        player.targetAngle = Math.atan2(dy, dx);
    }

    let difference = player.targetAngle - player.angle;

    difference = Math.atan2(
        Math.sin(difference),
        Math.cos(difference)
    );

    player.angle += difference * 0.1;

    if (aimDirection) {
        mouse.x = player.x + player.size / 2 + aimDirection.x;
        mouse.y = player.y + player.size / 2 + aimDirection.y;
    }
}

function checkCollision(x, y, wall, width, height = width) {
    return (
        x < wall.x + wall.width &&
        x + width > wall.x &&
        y < wall.y + wall.height &&
        y + height > wall.y
    );
}

function findFreePosition(width, height, occupied) {
    const validPositions = [];

    for (let x = 20; x + width <= canvas.width - 20; x += 20) {
        for (let y = 20; y + height <= canvas.height - 20; y += 20) {

            const candidate = { x, y, width, height };

            const blocked = occupied.some(
                object => checkCollision(x, y, object, width, height)
            );

            if (!blocked) {
                validPositions.push(candidate);
            }
        }
    }

    if (validPositions.length === 0) {
        throw new Error("No free positions available");
    }

    const index = randomInt(0, validPositions.length - 1);

    return validPositions[index];
}

function generateLevel() {
    walls = generateWalls();

    const occupied = [...walls];

    const playerSpawn = findFreePosition(
        player.size, player.size, occupied
    );

    occupied.push(playerSpawn);

    const monsterSpawn = findFreePosition(
        monster.size, monster.size, occupied
    );

    occupied.push(monsterSpawn);

    const doorSpawn = findFreePosition(
        door.width, door.height, occupied
    );

    occupied.push(doorSpawn);

    door.x = doorSpawn.x;
    door.y = doorSpawn.y;

    collectibles.length = 0;

    for (let i = 0; i < 3; i++) {
        const keySpawn = findFreePosition(15, 15, occupied);

        occupied.push(keySpawn);

        collectibles.push({
            x: keySpawn.x,
            y: keySpawn.y,
            size: 15,
            collected: false
        });
    }

    currentLevel.playerSpawn = playerSpawn;
    currentLevel.monsterSpawn = monsterSpawn;

    player.x = playerSpawn.x;
    player.y = playerSpawn.y;

    monster.x = monsterSpawn.x;
    monster.y = monsterSpawn.y;
}

function canMove(newX, newY) {
    for (let wall of walls) {
        if (checkCollision(newX, newY, wall, player.size)) {
            player.color = "#e8798f";
            return false;
        }
    }

    player.color = "#79e8bb";
    return true;
}
function generatePlayableLevel() {
    for (let attempt = 0; attempt < 100; attempt++) {
        generateLevel();

        const start = pixelToGrid(player.x, player.y);

        const targets = [...collectibles, door];

        const allReachable = targets.every(target => {
            const goal = pixelToGrid(target.x, target.y);

            const path = findPath(start, goal, player.size);

            return path.length > 0;
        });

        if (allReachable) {
            return;
        }
    }

    throw new Error("Could not generate a playable level");
}

function canMonsterMove(newX, newY, size = monster.size) {
    for (let wall of walls) {
        if (checkCollision(newX, newY, wall, size)) {
            return false;
        }
    }

    return true;
}

// Monster movement and pathfinding

const cellSize = 20;
const cols = canvas.width / cellSize;
const rows = canvas.height / cellSize;

let monsterPath = [];
let pathIndex = 0;
let lastGoalKey = "";

function updateMonster() {
    if (isMonsterInLight()) {
        return;
    }
    
    const directPath = isPathClear(
    monster.x,
    monster.y,
    player.x,
    player.y
    );

    let target;
    
    if (directPath) {
        target = {
            x: player.x,
            y: player.y
        };
    monsterPath = [];
    pathIndex = 0;
    }

    else {

        if (pathIndex >= monsterPath.length) {
            monsterPath = findPath();
            pathIndex = 0;
        }

        if (monsterPath.length === 0) {
            return;
        }

        const waypoint = monsterPath[pathIndex];
        target = gridToPixel(waypoint.col, waypoint.row);
    }

    const dx = target.x - monster.x;
    const dy = target.y - monster.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
        
    if (distance < 0.001) {
        if (canMonsterMove(target.x, target.y)) {
            monster.x = target.x;
            monster.y = target.y;

            if (!directPath) {
                pathIndex++;
            }
        }
        return;
    }

    const directionX = dx / distance;
    const directionY = dy / distance;

    const speed = Math.min(monster.speed, distance);
    const newX = monster.x + directionX * speed;
    const newY = monster.y + directionY * speed;

    if (canMonsterMove(newX, monster.y)) {
        monster.x = newX;
    }

    if (canMonsterMove(monster.x, newY)) {
        monster.y = newY;
    }
}

function pixelToGrid(x, y) {
    const col = Math.floor(x / cellSize);
    const row = Math.floor(y / cellSize);

    return { col, row };
}

function gridToPixel(col, row) {
    const x = col * cellSize;
    const y = row * cellSize;

    return { x, y };
}

function cellKey(col, row) {
    return `${col},${row}`;
}

function isWalkable(col, row, size = monster.size) {
    if (col < 0 || col >= cols || row < 0 || row >= rows) {
        return false;
    }

    const position = gridToPixel(col, row);

    return canMonsterMove(position.x, position.y, size);
}

function isPathClear(startX, startY, endX, endY) {
    const dx = endX - startX;
    const dy = endY - startY;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const steps = Math.max(1, Math.ceil(distance / 2));
    for (let i = 0; i <= steps; i++) {
        const t = i / steps;

        const x = startX + dx * t;
        const y = startY + dy * t;
        if (!canMonsterMove(x, y)) {
            return false;
        }
    }
    
    return true;
}

function findPath(
    start = pixelToGrid(monster.x, monster.y),
    goal = pixelToGrid(player.x, player.y),
    size = monster.size
) {
    const queue = [];
    queue.push(start);

    const visited = new Set();
    visited.add(cellKey(start.col, start.row));

    const parent = new Map();

    const directions = [
        { col: 0, row: -1 },
        { col: 0, row: 1 },
        { col: -1, row: 0 },
        { col: 1, row: 0 },
        { col: -1, row: -1 },
        { col: 1, row: -1 },
        { col: -1, row: 1 },
        { col: 1, row: 1 }
    ];

    while (queue.length > 0) {
        const current = queue.shift();

        for (let direction of directions) {
            const newCol = current.col + direction.col;
            const newRow = current.row + direction.row;

            if (direction.col !== 0 && direction.row !== 0) {
                if (!isWalkable(newCol, current.row, size) ||
                    !isWalkable(current.col, newRow, size)) {
                    continue;
                }
            }

            const neighborKey = cellKey(newCol, newRow);

            if (isWalkable(newCol, newRow, size) &&
                !visited.has(neighborKey)) {

                visited.add(neighborKey);
                parent.set(neighborKey, current);
                queue.push({ col: newCol, row: newRow });
            }
        }
    }

    if (!visited.has(cellKey(goal.col, goal.row))) {
        return [];
    }

    const path = [];
    let current = goal;

    while (current) {
        path.push(current);
        current = parent.get(cellKey(current.col, current.row));
    }

    return path.reverse();
}

// Flashlight

function isMonsterInLight() {
    const centerX = player.x + player.size / 2;
    const centerY = player.y + player.size / 2;

    const monsterCenterX = monster.x + monster.size / 2;
    const monsterCenterY = monster.y + monster.size / 2;

    const dx = monsterCenterX - centerX;
    const dy = monsterCenterY - centerY;

    const distance = Math.sqrt(dx * dx + dy * dy);
    const range = 170;

    if (distance > range) {
        return false;
    }

    const mouseDX = mouse.x - centerX;
    const mouseDY = mouse.y - centerY;

    const flashlightAngle = Math.atan2(mouseDY, mouseDX);
    const monsterAngle = Math.atan2(dy, dx);

    let angleDifference = monsterAngle - flashlightAngle;

    angleDifference = Math.atan2(
        Math.sin(angleDifference),
        Math.cos(angleDifference)
    );

    angleDifference = Math.abs(angleDifference);

    const spread = Math.PI / 7;

    if (angleDifference > spread) {
        return false;
    }

    const ray = castRay(
        centerX, centerY, monsterAngle, distance
    );

    return !ray.hit;
}

function drawdark(points, opacity){     
    const centerX = player.x + player.size / 2;
    const centerY = player.y + player.size / 2;

    ctx.beginPath();
    ctx.rect(0, 0, canvas.width, canvas.height);

    ctx.moveTo(centerX, centerY);

    for (let point of points) {
        ctx.lineTo(point.x, point.y);
    }

    ctx.closePath();

    ctx.fillStyle = `rgba(0, 0, 0, ${opacity})`;    
    ctx.fill("evenodd");
}

function drawLightFade(points) {
    const centerX = player.x + player.size / 2;
    const centerY = player.y + player.size / 2;
    const range = 170;

    const gradient = ctx.createRadialGradient(
        centerX, centerY, 0,
        centerX, centerY, range
    );

    gradient.addColorStop(0, "rgba(0, 0, 0, 0)");
    gradient.addColorStop(1, "rgba(0, 0, 0, 0.96)");

    ctx.beginPath();
    ctx.moveTo(centerX, centerY);

    for (let point of points) {
        ctx.lineTo(point.x, point.y);
    }

    ctx.closePath();

    ctx.fillStyle = gradient;
    ctx.fill();
}

function castRay(startX, startY, angle, range) {
    const directionX = Math.cos(angle);
    const directionY = Math.sin(angle);

    for (let d = 0; d <= range; d++) {
    const x = startX + directionX * d;
    const y = startY + directionY * d;

    for (let wall of walls) {
        if (checkCollision(x, y, wall, 1)) {
            return {x, y, hit: true};
        }
    }
}
    return {
    x: startX + directionX * range,
    y: startY + directionY * range,
    hit: false
    };
}

function getFlashlightPoints() {
    const centerX = player.x + player.size / 2;
    const centerY = player.y + player.size / 2;

    const dx = mouse.x - centerX;
    const dy = mouse.y - centerY;

    const angle = Math.atan2(dy, dx);
    const range = 170;
    const spread = Math.PI / 7;

    const rayCount = 100;
    const angleStep = (2 * spread) / rayCount;
    const points = [];

    for (let i = 0; i <= rayCount; i++) {
        const rayAngle = angle - spread + i * angleStep;

        const point = castRay(
            centerX, centerY, rayAngle, range
        );

        points.push(point);
    }

    return points;
}
// Keys, win and loss checks, and restart

function pickUpKeys() {
    for (let item of collectibles) {
        if (!item.collected) {
            const hitbox = {
                x: item.x,
                y: item.y,
                width: item.size,
                height: item.size
            };

            if (checkCollision(player.x, player.y, hitbox, player.size)) {
                item.collected = true;
            }
        }
    }
}

function countKeys() {
    let count = 0;

    for (let item of collectibles) {
        if (item.collected) {
            count++;
        }
    }

    return count;
}

function checkWon() {
    if (countKeys() === collectibles.length) {
        if (checkCollision(player.x, player.y, door, player.size)) {
            player.color = "#ffffff00";
            gameWon = true;
        }
    }
}

function checkMonsterCatch() {
    if (
        player.x < monster.x + monster.size &&
        player.x + player.size > monster.x &&
        player.y < monster.y + monster.size &&
        player.y + player.size > monster.y
    ) {
        gameOver = true;
    }
}

function restart(newLevel = false) {
    if (newLevel) {
        generatePlayableLevel();
    }

    player.x = currentLevel.playerSpawn.x;
    player.y = currentLevel.playerSpawn.y;
    player.color = "#79e8bb";

    player.angle = -Math.PI / 2;
    player.targetAngle = -Math.PI / 2;

    monster.x = currentLevel.monsterSpawn.x;
    monster.y = currentLevel.monsterSpawn.y;

    monsterPath = [];
    pathIndex = 0;
    lastGoalKey = "";
    movementTouch = null;
    aimingTouch = null;
    aimDirection = null;

    for (let k in key) {
        key[k] = false;
    }

    for (let item of collectibles) {
        item.collected = false;
    }

    jumpscareSize = 25;
    jumpscareFrame = 0;
    gameOver = false;
    gameWon = false;
    canRestart = false;
    lastHeartbeat = performance.now();

    gameLoop();
}

// Drawing the game

function drawFloor() {
    const tileSize = 40;

    ctx.fillStyle = "#25272a";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "#17181b";
    ctx.lineWidth = 1;

    for (let x = 0; x < canvas.width; x += tileSize) {
        for (let y = 0; y < canvas.height; y += tileSize) {
            ctx.strokeRect(x, y, tileSize, tileSize);
        }
    }
}

function drawWalls() {
    for (let wall of walls) {
        ctx.fillStyle = "#101012";
        ctx.fillRect(wall.x + 5, wall.y + 5, wall.width, wall.height);

        ctx.fillStyle = "#56585b";
        ctx.fillRect(wall.x, wall.y, wall.width, wall.height);

        ctx.fillStyle = "#737579";
        ctx.fillRect(wall.x, wall.y, wall.width, 3);

        ctx.fillStyle = "#202124";
        ctx.fillRect(wall.x, wall.y + wall.height - 4, wall.width, 4);
    }
}

function drawKeys() {
    ctx.font = "20px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle"
    ctx.save();
    ctx.shadowColor = "#ffcc00"
    ctx.shadowBlur = 15;

    for (let item of collectibles) {
        if (!item.collected) {
            const float = Math.sin(performance.now() / 300) * 4;

            ctx.fillText("🗝️", item.x + item.size / 2, item.y + item.size/2 + float);
        }
    }
    ctx.restore();

}

function drawDoor() {
    if (countKeys() === collectibles.length) {
        ctx.fillStyle = "#79e8bb";
    } else {
        ctx.fillStyle = "#e63946";
    }

    ctx.fillRect(door.x, door.y, door.width, door.height);

    ctx.font = "30px Arial";
    ctx.textAlign = "right";
    ctx.fillStyle = "black";

    ctx.save(); 
    ctx.translate(door.x + 30, door.y + 10);    
    ctx.rotate(-Math.PI / 2);
    ctx.fillText("Exit", 0, 0);
    ctx.restore();
}

function drawPlayer() {
    const centerX = player.x + player.size / 2;
    const centerY = player.y + player.size / 2;

    ctx.fillStyle = "#77777a";

    ctx.beginPath();
    ctx.ellipse(
        centerX, centerY,
        player.size / 2, player.size / 2,
        0, 0, Math.PI * 2
    );
    ctx.fill();

    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(player.angle + Math.PI / 2);

    ctx.fillStyle = "#79e8bb";
    ctx.shadowBlur = 10;

    ctx.beginPath();
    ctx.arc(-5, -3, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(5, -3, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function drawMonster() {
    const centerX = monster.x + monster.size / 2;
    const centerY = monster.y + monster.size / 2;
    const playerCenterX = player.x + player.size / 2;
    const playerCenterY = player.y + player.size / 2;

    const dx = playerCenterX - centerX;
    const dy = playerCenterY - centerY;
    const angle = Math.atan2(dy, dx);

    ctx.fillStyle = "#050507";

    ctx.beginPath();
    ctx.ellipse(
        centerX, centerY,
        monster.size / 2, monster.size / 2,
        0, 0, Math.PI * 2
    );
    ctx.fill();

    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(angle + Math.PI / 2);

    ctx.fillStyle = "#ff163d";
    ctx.shadowColor = "#ff163d";
    ctx.shadowBlur = 10;

    ctx.beginPath();
    ctx.arc(-5, -3, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(5, -3, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function drawInventory() {
    ctx.fillStyle = "#ffcc55";
    ctx.font = "20px Arial";
    ctx.textAlign = "left";

    ctx.fillText(
        "Keys: " + countKeys() + " / " + collectibles.length,
        30,
        40
    );
}

function drawRestartOptions() {
    ctx.save();

    ctx.fillStyle = "#29292d";

    ctx.fillRect(150, 250, 500, 65);
    ctx.fillRect(150, 335, 500, 65);

    ctx.fillStyle = "white";
    ctx.font = "25px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillText("Retry Same Level (R)", 400, 282.5);
    ctx.fillText("New Level (N)", 400, 367.5);

    ctx.restore();
}

// Menus and jumpscare

function drawStartMenu() {
    ctx.fillStyle = "rgba(0, 0, 0, 0.9)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#ff163d";
    ctx.font = "bold 60px Arial";
    ctx.textAlign = "center";
    ctx.fillText(" DON'T LOOK BACK", canvas.width / 2, 130);

    ctx.fillStyle = "white";
    ctx.font = "20px Arial";
    ctx.fillText("WASD / Left thumb - Move", canvas.width / 2, 250);
    ctx.fillText("Mouse / Right thumb - Aim", canvas.width / 2, 280);
    ctx.fillText("Collect all 3 keys and escape.", canvas.width / 2, 310);
    ctx.fillText("Keep the monster in your light.", canvas.width / 2, 340);

    ctx.fillStyle = "#00ffb3";
    ctx.font = "bold 25px Arial";
    ctx.fillText("PRESS ENTER / TAP TO START", canvas.width / 2, 420);
}

function drawGameOver() {
    ctx.fillStyle = "rgba(0, 0, 0, 0.9)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#ff163d";
    ctx.font = "bold 60px Arial";
    ctx.textAlign = "center";

    ctx.fillText("YOU WERE CAUGHT 💀", canvas.width / 2, 190);

    drawRestartOptions();
}

function drawWon() {
    ctx.fillStyle = "rgba(0, 0, 0, 0.9)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#00ffb3";
    ctx.font = "bold 60px Arial";
    ctx.textAlign = "center";

    ctx.fillText("🏆 YOU ESCAPED", canvas.width / 2, 190);

    drawRestartOptions();
}

function drawJumpscare() {
    jumpscareSize += 9;
    jumpscareFrame += 0.5;

    ctx.fillStyle = "#080810";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;

    ctx.fillStyle = "#050507";
    ctx.beginPath();
    ctx.arc(centerX, centerY, jumpscareSize / 2, 0, Math.PI * 2);
    ctx.fill();

    const eyeOffset = jumpscareSize * 0.2;
    const eyeHeight = jumpscareSize * 0.12;
    const eyeRadius = jumpscareSize * 0.08;

    ctx.save();

    ctx.fillStyle = "#ff163d";
    ctx.shadowColor = "#ff163d";
    ctx.shadowBlur = 20;

    if (jumpscareFrame === 35) {
        ctx.shadowBlur += 10;
    }

    ctx.beginPath();
    ctx.arc(centerX - eyeOffset, centerY - eyeHeight, eyeRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(centerX + eyeOffset, centerY - eyeHeight, eyeRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}


function drawJoyStick() {   
    if (!movementTouch){
        return;
    }

    const x = movementTouch.startX
    const y = movementTouch.startY;

    ctx.save();

    ctx.beginPath();
    ctx.arc(x, y, 45, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(
    movementTouch.x,
    movementTouch.y,
    18,
    0,
    Math.PI * 2
    );

    ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
    ctx.fill();

    ctx.restore();
}
// Heartbeat audio

function getMonsterDistance() {
    const dx = player.x - monster.x;
    const dy = player.y - monster.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    return distance;
}

function getHeartbeatInterval() {
    const distance = getMonsterDistance();
    let interval = distance * 4;

    if (interval < 200) {
        interval = 200;
    }

    if (interval > 1000) {
        interval = 1000;
    }

    return interval;
}

function updateHeartbeat() {
    const now = performance.now();
    const interval = getHeartbeatInterval();
    const elapsed = now - lastHeartbeat;

    if (elapsed >= interval) {
        playHeartbeat();
        lastHeartbeat = now;
    }
}

function playHeartbeat() {
    if (audioCtx.state !== "running") {
        return;
    }

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.type = "sine";
    osc.frequency.value = 60;

    const time = audioCtx.currentTime;

    gain.gain.setValueAtTime(0.5, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.15);

    osc.start(time);
    osc.stop(time + 0.15);
}

// Main game loop

function gameLoop() {
    if (!gameStarted) {
        drawStartMenu();
        requestAnimationFrame(gameLoop);
        return;
    }

    if (!gameOver && !gameWon) {
        update();
        pickUpKeys();
        // updateMonster();
        checkMonsterCatch();

        if (!gameOver) {
            checkWon();
        }
    }

    if (!gameOver && !gameWon) {
        updateHeartbeat();
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawFloor();
    drawWalls();
    drawKeys();
    drawMonster();
    const points = getFlashlightPoints();

    // drawdark(points, 0.96);
    // drawDoor();
    // drawdark(points, 0.93);

    drawLightFade(points);
    drawPlayer();
    drawInventory();
    drawJoyStick();

    if (gameOver) {
        if (jumpscareFrame < 40) {
            drawJumpscare();
            requestAnimationFrame(gameLoop);
        } else {
            drawGameOver();
            canRestart = true
        }

        return;
    }

    if (gameWon) {
        drawWon();
        canRestart = true
        return;
    }

    requestAnimationFrame(gameLoop);
}

generateLevel();
gameLoop();