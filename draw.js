// draw.js — Drawing Mode logic

const DRAW_WORDS = [
  'ปากกา','ดินสอ','กรรไกร','ร่ม','นาฬิกา','แว่นตา','กุญแจ','โทรศัพท์','กล้อง','หูฟัง',
  'คอมพิวเตอร์','แล็ปท็อป','เมาส์','คีย์บอร์ด','จอมอนิเตอร์','โทรทัศน์','รีโมท','ลำโพง',
  'รถยนต์','รถบัส','รถไฟ','เครื่องบิน','เรือ','จักรยาน','มอเตอร์ไซค์','เฮลิคอปเตอร์','จรวด','โดรน',
  'บ้าน','ปราสาท','หอคอย','สะพาน','ประภาคาร','เต็นท์','กระท่อม',
  'ต้นไม้','ดอกไม้','ดวงอาทิตย์','ดวงจันทร์','ดาว','เมฆ','ภูเขา','เกาะ','น้ำตก',
  'แมว','สุนัข','ปลา','นก','กระต่าย','ช้าง','สิงโต','ยีราฟ','หมี','เพนกวิน',
  'ไดโนเสาร์','มังกร','ปลาฉลาม','ปลาวาฬ','กบ','เต่า','นกเพนกวิน',
  'เป็ด','ไก่','หมู','วัว','ม้า','แกะ','ลิง',
  'พิซซ่า','เค้ก','ไอศกรีม','โดนัท','เบอร์เกอร์','ขนมปัง','กาแฟ','ถ้วย','ชาม','ช้อน','ส้อม',
  'ลูกบอล','ไม้เทนนิส','กีตาร์','เปียโน','กลอง','ว่าว','ลูกโป่ง','เทียน','หนังสือ','สมุด',
  'ดาบ','โล่','มงกุฎ','ถุงเท้า','หมวก','รองเท้า','กระเป๋า','เนคไท',
];

// ===== DRAW STATE =====
let drawMode = false;
let drawCanvas = null;
let drawCtx = null;
let isDrawing = false;
let drawTimer = null;
let drawSeconds = 5;
let drawSyncTimer = null;
let drawStrokePoints = [];
let allStrokes = []; // local cache of all strokes
let strokeColor = '#1e3a5f';

// ===== DRAW WORDS =====
function getDrawRandom() { return DRAW_WORDS[Math.floor(Math.random() * DRAW_WORDS.length)]; }

// ===== INIT DRAW SCREEN =====
function initDrawScreen() {
  drawCanvas = document.getElementById('drawCanvas');
  if(!drawCanvas) return;
  drawCtx = drawCanvas.getContext('2d');
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  setupDrawEvents();
}

function resizeCanvas() {
  if(!drawCanvas) return;
  const wrap = drawCanvas.parentElement;
  const w = Math.min(wrap.clientWidth - 4, 520);
  const h = Math.min(window.innerHeight * 0.4, 340);
  drawCanvas.width  = w;
  drawCanvas.height = h;
  redrawAllStrokes();
}

// ===== DRAW EVENTS (mouse + touch) =====
function setupDrawEvents() {
  // Mouse
  drawCanvas.addEventListener('mousedown',  e => { e.preventDefault(); startStroke(getPos(e)); });
  drawCanvas.addEventListener('mousemove',  e => { e.preventDefault(); continueStroke(getPos(e)); });
  drawCanvas.addEventListener('mouseup',    e => { e.preventDefault(); endStroke(); });
  drawCanvas.addEventListener('mouseleave', e => { if(isDrawing) endStroke(); });
  // Touch
  drawCanvas.addEventListener('touchstart', e => { e.preventDefault(); startStroke(getTouchPos(e)); }, { passive:false });
  drawCanvas.addEventListener('touchmove',  e => { e.preventDefault(); continueStroke(getTouchPos(e)); }, { passive:false });
  drawCanvas.addEventListener('touchend',   e => { e.preventDefault(); endStroke(); });
}

function getPos(e) {
  const r = drawCanvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function getTouchPos(e) {
  const r = drawCanvas.getBoundingClientRect();
  const t = e.touches[0] || e.changedTouches[0];
  return { x: t.clientX - r.left, y: t.clientY - r.top };
}

function startStroke(pos) {
  if(!canDrawNow()) return;
  isDrawing = true;
  drawStrokePoints = [pos];
  drawCtx.beginPath();
  drawCtx.moveTo(pos.x, pos.y);
  drawCtx.strokeStyle = strokeColor;
  drawCtx.lineWidth   = 3;
  drawCtx.lineCap     = 'round';
  drawCtx.lineJoin    = 'round';
}

function continueStroke(pos) {
  if(!isDrawing || !canDrawNow()) return;
  drawStrokePoints.push(pos);
  // Smooth draw using quadratic curves
  const pts = drawStrokePoints;
  const n   = pts.length;
  drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
  redrawAllStrokes();
  drawCtx.beginPath();
  drawCtx.strokeStyle = strokeColor;
  drawCtx.lineWidth   = 3;
  drawCtx.lineCap     = 'round';
  drawCtx.lineJoin    = 'round';
  drawCtx.moveTo(pts[0].x, pts[0].y);
  for(let i = 1; i < n - 1; i++) {
    const mx = (pts[i].x + pts[i+1].x) / 2;
    const my = (pts[i].y + pts[i+1].y) / 2;
    drawCtx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  if(n > 1) drawCtx.lineTo(pts[n-1].x, pts[n-1].y);
  drawCtx.stroke();
}

function endStroke() {
  if(!isDrawing) return;
  isDrawing = false;
  if(drawStrokePoints.length > 1) {
    allStrokes.push({ pts: drawStrokePoints, color: strokeColor, w: 3 });
    syncStrokesToFirebase();
  }
  drawStrokePoints = [];
}

function canDrawNow() {
  // Only current player's turn
  const gd = currentDrawGameData;
  if(!gd) return false;
  const curId = gd.playerOrder[gd.currentTurnIndex];
  return curId === myId && gd.phase === 'drawing';
}

// ===== RENDER =====
function redrawAllStrokes() {
  if(!drawCtx) return;
  drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
  allStrokes.forEach(stroke => {
    const pts = stroke.pts;
    if(!pts || pts.length < 2) return;
    drawCtx.beginPath();
    drawCtx.strokeStyle = stroke.color || '#1e3a5f';
    drawCtx.lineWidth   = stroke.w || 3;
    drawCtx.lineCap     = 'round';
    drawCtx.lineJoin    = 'round';
    drawCtx.moveTo(pts[0].x, pts[0].y);
    for(let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i+1].x) / 2;
      const my = (pts[i].y + pts[i+1].y) / 2;
      drawCtx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    drawCtx.lineTo(pts[pts.length-1].x, pts[pts.length-1].y);
    drawCtx.stroke();
  });
}

// ===== FIREBASE SYNC =====
// Store strokes as compact JSON: encode points as array of [x,y] rounded
function syncStrokesToFirebase() {
  // Throttle — sync max every 200ms
  if(drawSyncTimer) return;
  drawSyncTimer = setTimeout(async () => {
    drawSyncTimer = null;
    const compact = allStrokes.map(s => ({
      c: s.color, w: s.w,
      p: s.pts.map(pt => [Math.round(pt.x*10)/10, Math.round(pt.y*10)/10])
    }));
    const json = JSON.stringify(compact);
    if(json.length > 900000) return; // safety: firebase 1MB limit
    await dbUpdate('rooms/'+roomCode+'/drawData', { strokes: json });
  }, 200);
}

function loadStrokesFromFirebase(json) {
  if(!json) { allStrokes = []; redrawAllStrokes(); return; }
  try {
    const compact = JSON.parse(json);
    allStrokes = compact.map(s => ({
      color: s.c, w: s.w,
      pts: s.p.map(([x,y]) => ({ x, y }))
    }));
    redrawAllStrokes();
  } catch(e) { console.error('stroke parse error', e); }
}

// ===== DRAW GAME FLOW =====
let currentDrawGameData = null;
let drawGameDataListener = null;
let drawDataListener = null;
let drawTurnTimerInterval = null;
let drawTimerBarInterval  = null;

function startDrawMode(gd) {
  drawMode = true;
  currentDrawGameData = gd;
  allStrokes = [];
  showScreen('drawScreen');
  initDrawScreen();
  setupDrawDataListener();
  setupDrawGameListener();
  updateDrawTurnUI(gd);
}

function setupDrawDataListener() {
  if(drawDataListener) dbOff(drawDataListener);
  drawDataListener = dbOn('rooms/'+roomCode+'/drawData', snap => {
    if(!snap.exists()) return;
    const data = snap.val();
    if(data.strokes !== undefined) loadStrokesFromFirebase(data.strokes);
  });
  pendingListeners.push(drawDataListener);
}

function setupDrawGameListener() {
  if(drawGameDataListener) dbOff(drawGameDataListener);
  drawGameDataListener = dbOn('rooms/'+roomCode+'/gameData', snap => {
    if(!snap.exists()) return;
    const gd = snap.val();
    currentDrawGameData = gd;
    if(gd.phase === 'draw_turn') {
      updateDrawTurnUI(gd);
    } else if(gd.phase === 'vote') {
      clearDrawTimers();
      startVotePhase(gd);
    } else if(gd.phase === 'result') {
      clearDrawTimers();
      showResult(gd);
    }
  });
  pendingListeners.push(drawGameDataListener);
}

function clearDrawTimers() {
  clearInterval(drawTurnTimerInterval);
  clearInterval(drawTimerBarInterval);
}

function updateDrawTurnUI(gd) {
  currentDrawGameData = gd;
  const idx   = gd.currentTurnIndex;
  const order = gd.playerOrder;
  const roles = gd.roles;
  const curId = order[idx];

  // Update header
  const $ = id => document.getElementById(id);
  $('drawRoundDisplay').textContent      = gd.currentRound;
  $('drawTotalRoundsDisplay').textContent = gd.totalRounds;
  $('drawCurrentPlayer').textContent     = roles[curId].name;
  $('drawTurnBadge').textContent         = roles[curId].order;

  // Update order chips
  const orderList = $('drawPlayerOrderList');
  orderList.innerHTML = '';
  order.forEach((pid, i) => {
    const chip = document.createElement('div');
    chip.className = 'order-chip' + (i===idx?' active':'');
    chip.innerHTML = `<span class="num">${roles[pid].order}</span>${roles[pid].name}`;
    orderList.appendChild(chip);
  });

  const isMyTurn = curId === myId;
  $('drawMyTurnBanner').style.display    = isMyTurn ? 'block' : 'none';
  $('drawWaitingBanner').style.display   = isMyTurn ? 'none' : 'block';
  $('drawWaitingForName').textContent    = roles[curId].name;
  $('drawCanvas').style.cursor           = isMyTurn ? 'crosshair' : 'default';
  $('drawCanvas').style.opacity          = isMyTurn ? '1' : '0.9';

  // Start turn timer
  clearDrawTimers();
  let secs = 5;
  $('drawTimerDisplay').textContent = '✏️ 5';
  $('drawTimerBar').style.width = '100%';
  $('drawTimerBar').classList.remove('urgent');

  drawTurnTimerInterval = setInterval(async () => {
    secs--;
    $('drawTimerDisplay').textContent = `✏️ ${secs}`;
    $('drawTimerBar').style.width = (secs/5*100)+'%';
    if(secs <= 2) $('drawTimerBar').classList.add('urgent');
    if(secs <= 0) {
      clearDrawTimers();
      if(isMyTurn) await advanceDrawTurn();
    }
  }, 1000);
}

async function advanceDrawTurn() {
  const snap = await dbGet('rooms/'+roomCode+'/gameData');
  const gd   = snap.val();
  let idx   = gd.currentTurnIndex;
  let round = gd.currentRound;
  idx++;
  const isEndOfRound = idx >= gd.playerOrder.length;
  if(isEndOfRound) { idx = 0; round++; }
  const done = round > gd.totalRounds;
  if(done) {
    await dbUpdate('rooms/'+roomCode+'/gameData', { phase:'vote', currentTurnIndex:0, currentRound:gd.totalRounds });
  } else {
    await dbUpdate('rooms/'+roomCode+'/gameData', { currentTurnIndex:idx, currentRound:round, phase:'draw_turn' });
  }
}

// ===== START DRAW GAME (called from game.js startGame override) =====
window.startDrawGame = async function() {
  const snap    = await dbGet('rooms/'+roomCode);
  const data    = snap.val();
  const players = Object.values(data.players||{});
  if(players.length < 3) { showToast('ต้องมีอย่างน้อย 3 คน!'); return; }

  const word     = getDrawRandom();
  const shuffled = shuffle(players);
  const impIdx   = Math.floor(Math.random() * shuffled.length);
  const roles    = {};
  shuffled.forEach((p,i) => {
    roles[p.id] = { name:p.name, id:p.id, role:i===impIdx?'imposter':'word', order:i+1 };
  });

  // Clear canvas
  await dbRemove('rooms/'+roomCode+'/drawData');

  await dbUpdate('rooms/'+roomCode, {
    status: 'draw_role_reveal',
    gameData: {
      word, roles,
      playerOrder: shuffled.map(p=>p.id),
      currentTurnIndex: 0, currentRound: 1,
      totalRounds: data.totalRounds || 4,
      phase: 'draw_role_reveal',
      confirmedRoles: {}, votes: {},
      gameMode: 'draw'
    }
  });
};
