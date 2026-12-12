
/* -------------------- PARAMETRI IGRE ------------------------ */

// Predefinirani parametri igre 
const BRICK_ROWS = 5;                          
const BRICK_COLS = 10;                         
const INITIAL_BALL_SPEED = 360; // početna brzina loptice (px u sekundi)

// Ostali parametri loptice
const BALL_SIZE = 10; // loptica je kvadrat 10 x 10 px
const MAX_BALL_SPEED = 600;  // gornja granica brzine (da igra ostane igriva)
const CORNER_SPEEDUP = 1.1;   // faktor ubrzanja kod udara u cigle
const CORNER_ZONE = 4;  // koliko px preklapanja u obje osi se smatra kutom
const MAX_STEP = 2;  // najveći pomak loptice u jednom podkoraku (px)

// Parametri palice
const PADDLE_WIDTH = 120;
const PADDLE_HEIGHT = 15;
const PADDLE_BOTTOM_MARGIN = 40;               
const PADDLE_SPEED = 750;  // brzina palice (px u sekundi)
const MAX_BOUNCE_ANGLE = Math.PI / 3;  // najveći kut odbijanja od palice (60 stupnjeva) mjeren od okomice

// Parametri cigli
const BRICK_WIDTH = 70;
const BRICK_HEIGHT = 25;
const BRICK_GAP_X = 30; // vodoravni razmak >= 30 px
const BRICK_GAP_Y = 15;  // okomiti razmak >= 15 px
const BRICK_OFFSET_TOP = 70;

const BRICK_COLORS = [
    "rgb(153, 51, 0)",    
    "rgb(255, 0, 0)",      
    "rgb(255, 153, 204)", 
    "rgb(0, 255, 0)",      
    "rgb(255, 255, 153)"  
];

// Boje loptice i palice
const BALL_COLOR = "#e6e6e6";
const PADDLE_COLOR = "#e6e6e6";

const FONT_FAMILY = "Verdana";
const STORAGE_KEY = "breakoutBestScore";


/* -------------------- GLOBALNE VARIJABLE ------------------------ */

let canvas; // canvas element iz HTML-a
let ctx;  // kontekst iscrtavanja 
let gameState; // "ready" | "playing" | "gameover" | "win"
let score; // trenutni broj bodova
let bestScore; // najbolji rezultat
let bricksLeft; // broj preostalih cigli
let bricks; // polje objekata cigli
let lastTimestamp; // vrijeme prethodnog kadra animacije

// Objekt palice
const paddle = { x: 0, y: 0, w: PADDLE_WIDTH, h: PADDLE_HEIGHT };

// Objekt loptice
// vx i vy su komponente brzine, a speed je iznos brzine
const ball = { x: 0, y: 0, size: BALL_SIZE, vx: 0, vy: 0, speed: INITIAL_BALL_SPEED };

// Stanje tipki za upravljanje palicom
const keys = { left: false, right: false };


/* -------------------- POHRANA NAJBOLJEG REZULTATA ------------------------ */

// Učitava najbolji rezultat, ako ga nema ili Web Storage nije dostupan, vraća 0
function loadBestScore() {
    try {
        if (typeof Storage !== "undefined") {    // provjera podrške
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored !== null) {
                return parseInt(stored, 10) || 0;
            }
        }
    } catch (e) {
        // localStorage možda blokiran 
    }
    return 0;
}

// Sprema najbolji rezultat u localStorage
function saveBestScore(value) {
    try {
        if (typeof Storage !== "undefined") {
            localStorage.setItem(STORAGE_KEY, String(value));
        }
    } catch (e) {
        // localStorage možda blokiran 
    }
}


/* -------------------- INICIJALIZACIJA I RESET IGRE ------------------------ */

// Stvara 50 cigli (5 redaka x 10 stupaca) s točnim razmacima i bojama
function createBricks() {
    bricks = [];
    // Lijevi odmak računa se tako da je blok cigli vodoravno centriran na canvasu
    const totalWidth = BRICK_COLS * BRICK_WIDTH + (BRICK_COLS - 1) * BRICK_GAP_X;
    const offsetLeft = (canvas.width - totalWidth) / 2;

    for (let row = 0; row < BRICK_ROWS; row++) {
        for (let col = 0; col < BRICK_COLS; col++) {
            bricks.push({
                x: offsetLeft + col * (BRICK_WIDTH + BRICK_GAP_X),
                y: BRICK_OFFSET_TOP + row * (BRICK_HEIGHT + BRICK_GAP_Y),
                w: BRICK_WIDTH,
                h: BRICK_HEIGHT,
                color: BRICK_COLORS[row],
                alive: true // false kad je cigla razbijena
            });
        }
    }
    bricksLeft = bricks.length;
}

// Postavlja lopticu na središte palice
function resetBall() {
    ball.speed = INITIAL_BALL_SPEED;
    ball.x = paddle.x + paddle.w / 2 - ball.size / 2;
    ball.y = paddle.y - ball.size;
    ball.vx = 0;
    ball.vy = 0;
}

// Priprema novu igru: cigle, bodovi, palica, loptica; stanje "ready" (početni ekran)
function resetGame() {
    createBricks();
    score = 0;
    paddle.x = (canvas.width - paddle.w) / 2;
    paddle.y = canvas.height - PADDLE_BOTTOM_MARGIN - paddle.h;
    resetBall();
    gameState = "ready";
}

// Lansira lopticu slučajno lijevo-gore ili desno-gore pod kutem od 45 stupnjeva
function launchBall() {
    const direction = Math.random() < 0.5 ? -1 : 1;     // -1 = lijevo, 1 = desno
    ball.vx = direction * ball.speed / Math.SQRT2;  // brzina * cos(45)
    ball.vy = -ball.speed / Math.SQRT2;  // brzina * sin(45), negativno = prema gore
    gameState = "playing";
}

// Dodaje bod i po potrebi osvježava i sprema najbolji rezultat
function addScore() {
    score += 1; // 1 uništena cigla = 1 bod
    if (score > bestScore) {
        bestScore = score;
        saveBestScore(bestScore);
    }
}

// Završava igru
function endGame(newState) {
    gameState = newState;
    saveBestScore(bestScore);
}


/* -------------------- AŽURIRANJE STANJA IGRE ------------------------ */

// Pomiče palicu prema pritisnutim tipkama i drži je unutar canvasa
function updatePaddle(dt) {
    if (keys.left)  paddle.x -= PADDLE_SPEED * dt;
    if (keys.right) paddle.x += PADDLE_SPEED * dt;
    if (paddle.x < 0) paddle.x = 0;
    if (paddle.x + paddle.w > canvas.width) paddle.x = canvas.width - paddle.w;
}

// Kolizija loptice s lijevim, desnim i gornjim rubom canvasa
function handleWallCollision() {
    if (ball.x < 0) {
        ball.x = 0;
        ball.vx = Math.abs(ball.vx); // odbij udesno
    } else if (ball.x + ball.size > canvas.width) {
        ball.x = canvas.width - ball.size;
        ball.vx = -Math.abs(ball.vx); // odbij ulijevo
    }
    if (ball.y < 0) {
        ball.y = 0;
        ball.vy = Math.abs(ball.vy); // odbij prema dolje
    }
}

/* Kolizija loptice s palicom
   Kut odbijanja ovisi o mjestu pogotka na palici (sredina = gotovo okomito, rub = strmiji kut do 60 stupnjeva) 
   Iznos brzine ostaje isti*/
function handlePaddleCollision() {
    const ballBottom = ball.y + ball.size;
    const overlapsHorizontally = ball.x + ball.size > paddle.x && ball.x < paddle.x + paddle.w;
    const touchesPaddleTop = ballBottom >= paddle.y && ballBottom <= paddle.y + paddle.h;

    if (ball.vy > 0 && overlapsHorizontally && touchesPaddleTop) {
        // relativni položaj pogotka: -1 (lijevi rub), 0 (sredina), 1 (desni rub)
        const ballCenter = ball.x + ball.size / 2;
        const paddleCenter = paddle.x + paddle.w / 2;
        let rel = (ballCenter - paddleCenter) / (paddle.w / 2);
        rel = Math.max(-1, Math.min(1, rel));

        let angle = rel * MAX_BOUNCE_ANGLE;

        ball.vx = ball.speed * Math.sin(angle);
        ball.vy = -ball.speed * Math.cos(angle);        
        ball.y = paddle.y - ball.size; // loptica sjeda na vrh palice
    }
}

/* Kolizija loptice s ciglama
   Cigla nestaje, igrač dobiva bod, smjer se mijenja ovisno o strani udara,
   a pri udaru u KUT cigle mijenjaju se oba smjera i loptica se ubrzava.*/
function handleBrickCollision() {
    for (const b of bricks) {
        if (!b.alive) continue;

        // dubina preklapanja po osi x i po osi y
        const overlapX = Math.min(ball.x + ball.size, b.x + b.w) - Math.max(ball.x, b.x);
        const overlapY = Math.min(ball.y + ball.size, b.y + b.h) - Math.max(ball.y, b.y);

        if (overlapX > 0 && overlapY > 0) {
            // cigla je pogođena
            b.alive = false;
            bricksLeft--;
            addScore();

            // položaj središta loptice u odnosu na središte cigle određuje smjer odbijanja
            const ballCx = ball.x + ball.size / 2, ballCy = ball.y + ball.size / 2;
            const brickCx = b.x + b.w / 2, brickCy = b.y + b.h / 2;
            const reflectX = () => { ball.vx = (ballCx < brickCx ? -1 : 1) * Math.abs(ball.vx); };
            const reflectY = () => { ball.vy = (ballCy < brickCy ? -1 : 1) * Math.abs(ball.vy); };

            if (overlapX <= CORNER_ZONE && overlapY <= CORNER_ZONE) {
                // udar u kut cigl => promjena oba smjera + povećanje brzine
                reflectX();
                reflectY();
                const newSpeed = Math.min(ball.speed * CORNER_SPEEDUP, MAX_BALL_SPEED);
                const factor = newSpeed / ball.speed;
                ball.speed = newSpeed;
                ball.vx *= factor;
                ball.vy *= factor;
            } else if (overlapX < overlapY) {
                reflectX(); // udar u lijevu/desnu stranu cigle
            } else {
                reflectY(); // udar u gornju/donju stranu cigle
            }
            break;  // najviše jedna cigla po podkoraku
        }
    }
}

// Pomiče lopticu u malim podkoracima kako bi se kolizije otkrivale u svakom koraku animacije i loptica ne bi preskočila ciglu
function updateBall(dt) {
    const distance = ball.speed * dt;
    const steps = Math.max(1, Math.ceil(distance / MAX_STEP));
    const stepDt = dt / steps;

    for (let i = 0; i < steps && gameState === "playing"; i++) {
        ball.x += ball.vx * stepDt;
        ball.y += ball.vy * stepDt;

        handleWallCollision();
        handlePaddleCollision();
        handleBrickCollision();

        if (bricksLeft === 0) {  // sve cigle razbijene – pobjeda
            endGame("win");
        } else if (ball.y > canvas.height) {  // loptica izašla kroz donji rub – kraj
            endGame("gameover");
        }
    }
}

// Ažurira cijelu igru za proteklo vrijeme dt (u sekundama)
function update(dt) {
    if (gameState !== "playing") return;
    updatePaddle(dt);
    updateBall(dt);
}


/* -------------------- ISCRTAVANJE ------------------------ */

/* Crta pravokutnik s 3D efektom: gornji i lijevi rub su svjetliji,
   donji i desni tamniji. Rubovi su trapezi nacrtani putanjama (beginPath/lineTo/fill)*/
function draw3DRect(x, y, w, h, color, bevel) {
    ctx.fillStyle = color;  // osnovna boja
    ctx.fillRect(x, y, w, h);

    // pomoćna funkcija: ispuni četverokut zadanim vrhovima zadanom bojom
    function fillPoly(fillColor, pts) {
        ctx.fillStyle = fillColor;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath();
        ctx.fill();
    }
    const b = bevel;
    // gornji rub
    fillPoly("rgba(255,255,255,0.55)", [[x, y], [x + w, y], [x + w - b, y + b], [x + b, y + b]]);
    // lijevi rub 
    fillPoly("rgba(255,255,255,0.30)", [[x, y], [x + b, y + b], [x + b, y + h - b], [x, y + h]]);
    // donji rub 
    fillPoly("rgba(0,0,0,0.50)", [[x, y + h], [x + b, y + h - b], [x + w - b, y + h - b], [x + w, y + h]]);
    // desni rub 
    fillPoly("rgba(0,0,0,0.30)", [[x + w, y], [x + w, y + h], [x + w - b, y + h - b], [x + w - b, y + b]]);
}

// Crta sve neuništene cigle
function drawBricks() {
    for (const b of bricks) {
        if (b.alive) draw3DRect(b.x, b.y, b.w, b.h, b.color, 3);
    }
}

// Crta palicu
function drawPaddle() {
    draw3DRect(paddle.x, paddle.y, paddle.w, paddle.h, PADDLE_COLOR, 3);
}

// Crta lopticu 
function drawBall() {
    draw3DRect(ball.x, ball.y, ball.size, ball.size, BALL_COLOR, 2);
}

// Crta trenutne i najbolje bodove
function drawScores() {
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 18px " + FONT_FAMILY;
    ctx.textBaseline = "top";

    // trenutni broj bodova: 20 px od lijevog ruba, 20 px od gornjeg ruba, poravnanje lijevo
    ctx.textAlign = "left";
    ctx.fillText("Score: " + score, 20, 20);

    // maksimalni broj bodova: 100 px od desnog ruba, 20 px od gornjeg ruba, poravnanje desno
    ctx.textAlign = "right";
    ctx.fillText("High score: " + bestScore, canvas.width - 100, 20);
    ctx.restore();
}

// Početni ekran: naslov na sredini canvasa i uputa 10 px ispod njega
function drawStartScreen() {
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";  // vodoravno centrirano
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;

    // "BREAKOUT" – bijela, bold, veličina 36, okomito centrirano
    ctx.font = "bold 36px " + FONT_FAMILY;
    ctx.textBaseline = "middle";
    ctx.fillText("BREAKOUT", centerX, centerY);

    // "Press SPACE to begin" – bijela, bold + italic, veličina 18;
    // gornji rub teksta je 10 px ispod donjeg ruba naslova (centar + pola visine fonta 36 + 10)
    ctx.font = "italic bold 18px " + FONT_FAMILY;
    ctx.textBaseline = "top";
    ctx.fillText("Press SPACE to begin", centerX, centerY + 18 + 10);
    ctx.restore();
}

// Završna poruka (žuta, bold, 40 px) centrirana 
function drawEndMessage(text) {
    ctx.save();
    ctx.fillStyle = "yellow";
    ctx.font = "bold 40px " + FONT_FAMILY;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
    ctx.restore();
}

// Iscrtava cijeli kadar
function draw() {
    // brisanje prethodnog kadra i crna pozadina
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drawBricks();
    drawPaddle();
    drawBall();
    drawScores();

    if (gameState === "ready")    drawStartScreen();
    if (gameState === "gameover") drawEndMessage("GAME OVER");
    if (gameState === "win")      drawEndMessage("YOU WIN!");
}


/* -------------------- PETLJA ANIMACIJE ------------------------ */

// Poziva se prije svakog iscrtavanja ekrana; timestamp je vrijeme u ms
function gameLoop(timestamp) {
    // proteklo vrijeme u sekundama (ograničeno da nakon pauze/prebacivanja taba ne dođe do skoka)
    const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.05);
    lastTimestamp = timestamp;

    update(dt);
    draw();
    requestAnimationFrame(gameLoop);
}


/* -------------------- UPRAVLJANJE TIPKOVNICOM ------------------------ */

// Pritisak tipke
function onKeyDown(e) {
    // spriječi pomicanje stranice strelicama i razmaknicom
    if (e.code === "ArrowLeft" || e.code === "ArrowRight" || e.code === "Space") {
        e.preventDefault();
    }

    if (e.code === "ArrowLeft"  || e.code === "KeyA") keys.left = true;
    if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = true;

    if (e.code === "Space" && !e.repeat) {
        if (gameState === "ready") {
            launchBall(); // SPACE pokreće igru
        } else if (gameState === "gameover" || gameState === "win") {
            resetGame(); // SPACE nakon kraja – nova igra
            launchBall();
        }
    }
}

// Otpuštanje tipke
function onKeyUp(e) {
    if (e.code === "ArrowLeft"  || e.code === "KeyA") keys.left = false;
    if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
}


/* -------------------- POKRETANJE ------------------------ */

function init() {
    canvas = document.getElementById("gameCanvas");
    ctx = canvas.getContext("2d");

    bestScore = loadBestScore(); // najbolji rezultat iz localStorage
    resetGame(); // priprema cigli, palice i loptice

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("keyup", onKeyUp);

    lastTimestamp = performance.now();
    requestAnimationFrame(gameLoop);  // pokreće petlju animacije
}

window.onload = init;                  