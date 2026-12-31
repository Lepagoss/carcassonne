import {getValidPlacements, getValidMeepleSpots, previewMove} from '../engine/index.js';
import {BASE_TILES} from '../../data/tiles-base.js';
import {createTileSvg} from './tile-svg.js';

// Evaluate only the board immediately before this move. Empty deck requests
// hypothetical final scoring, with completed points preserved separately.
export function replayTrial(before, played) {
  const state = {phase:'playing', board:before.board, players:before.players,
    turnNumber:before.turnNumber, currentPlayerIndex:before.currentPlayerIndex,
    currentTileId:played.tileId, deck:[]};
  const placements = getValidPlacements(state);
  const original = placements.findIndex(p => p.x===played.x && p.y===played.y && p.rotation===played.rotation);
  if (original < 0) throw new Error('REPLAY_INVALID_PLACEMENT');
  function evaluate(index, meeple) {
    const result = previewMove(state,{...placements[index],meeple});
    return state.players.map(({id}) => ({
      completed:result.finalBreakdown[id].completed, total:result.scores.byPlayer[id].total
    }));
  }
  return {placements, original, baseline:evaluate(original,played.meeple), evaluate,
    spots:index => getValidMeepleSpots(state,placements[index])};
}

const labels = {city:'Город',road:'Дорога',field:'Поле',monastery:'Монастырь'};
const key = p => p.x + ',' + p.y;
const delta = (a,b) => a + ' → ' + b + ' (' + (b>a?'+':'') + (b-a) + ')';

export function practiceGoals(frames) {
  const goals = [];
  for (let i=1; i<frames.length; i++) {
    const after = frames[i], before = frames[i-1];
    if (after.technicalResult || !after.lastMove) continue;
    const actor = before.players[before.currentPlayerIndex];
    const completed = after.finalBreakdown?.[actor.id]?.completed ??
      after.players.find(p=>p.id===actor.id).score;
    const target = completed - actor.score;
    if (target <= 0) continue;
    // Require a legal witness, even if an imported journal reports a gain.
    try {
      const {baseline} = replayTrial(before,after.lastMove);
      if (checkGoal(before,baseline,target).gained === target) goals.push({index:i,target});
    } catch {
      // A bad candidate must not prevent viewing the rest of the replay.
      continue;
    }
  }
  return goals;
}

export function checkGoal(before, result, target) {
  const i = before.currentPlayerIndex;
  const gained = result[i].completed - before.players[i].score;
  return {gained, solved:gained >= target};
}

function openTrial(before, played, target=0) {
  const trial = replayTrial(before,played);
  const dialog = document.createElement('dialog');
  dialog.id = 'replayTrial';
  dialog.setAttribute('aria-labelledby','trialTitle');
  dialog.style.cssText = 'width:min(96vw,640px);max-height:94dvh;border:none;border-radius:14px;padding:12px;background:#fffdf8;color:#243026';
  dialog.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
      <strong id="trialTitle"></strong><button type="button" style="min-height:44px">К повтору</button>
    </div>
    <p style="font-size:14px;margin:6px 0">Выберите клетку «+» или вариант из списка. Песочница не меняет партию.</p>
    <div style="overflow:auto;max-height:34dvh;background:#ebe4d6"><div data-board style="display:grid;width:max-content;margin:auto"></div></div>
    <div style="display:grid;gap:5px;margin:8px 0">
      <select aria-label="Клетка и поворот"></select>
      <select aria-label="Поставить мипла"></select>
      <button type="button">Вернуть сыгранный ход</button>
    </div>
    <small>В партии → в варианте (разница). Очки без штрафов за время.</small>
    <table style="width:100%;font-size:14px;text-align:left;overflow-wrap:anywhere">
      <thead><tr><th>Игрок</th><th>Начислено</th><th>Если закончить сейчас</th></tr></thead>
      <tbody aria-live="polite"></tbody>
    </table>`;
  const [close,reset] = dialog.querySelectorAll('button');
  const [position,follower] = dialog.querySelectorAll('select');
  for (const control of [position,follower,reset]) control.style.cssText = 'width:100%;min-width:0;min-height:44px;font:inherit';
  const board = dialog.querySelector("[data-board]");
  const actor = before.players[before.currentPlayerIndex];
  dialog.querySelector('strong').textContent = 'Ход ' + before.turnNumber + ' · ' + actor.name + ' · тайл ' + played.tileId;
  dialog.onkeydown = e => e.stopPropagation();
  close.onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();

  const cells = new Map();
  trial.placements.forEach((p,i) => {
    position.add(new Option('('+key(p)+') · '+p.rotation*90+'°'+(!target && i===trial.original?' · в партии':''),i));
    if (!cells.has(key(p))) cells.set(key(p),[]);
    cells.get(key(p)).push(i);
  });
  const tiles = Object.values(before.board);
  const points = [...tiles,...trial.placements];
  const left = Math.min(...points.map(p=>p.x)), top = Math.min(...points.map(p=>p.y));
  function place(node,p) {
    node.style.gridColumn = p.x-left+1;
    node.style.gridRow = p.y-top+1;
    board.append(node);
  }
  board.style.gridAutoColumns = board.style.gridAutoRows = '48px';
  function tile(p) {
    const svg = createTileSvg(BASE_TILES.find(t=>t.id===p.tileId),{rotation:p.rotation});
    svg.style.cssText = 'width:100%;height:100%;display:block';
    return svg;
  }
  // Mark a port belonging to the chosen segment, including split fields.
  function mark(cell,p,m,owner) {
    const def = BASE_TILES.find(t=>t.id===p.tileId);
    const part = [...def.cities,...def.roads,...def.fields].find(s=>s.id===m.segmentId);
    const port = part?.edges?.[0] ?? part?.ports?.[0];
    let x = 50, y = 50;
    if (port) {
      x = port[1]==='0' ? 24 : port[1]==='1' ? 76 : 50;
      y = 18;
      const turns = 'NESW'.indexOf(port[0]) + p.rotation;
      for (let i=0;i<turns;i++) [x,y] = [100-y,x];
    }
    const dot = document.createElement('span');
    dot.title = owner.name + ' · ' + labels[m.type] + ' ' + m.segmentId;
    dot.style.cssText = 'position:absolute;transform:translate(-50%,-50%);width:12px;height:12px;border:2px solid white;border-radius:50%;box-shadow:0 0 0 1px #333';
    dot.style.left = x+'%';
    dot.style.top = y+'%';
    dot.style.backgroundColor = owner.color;
    cell.append(dot);
  }
  for (const p of tiles) {
    const cell = document.createElement('div');
    cell.style.position = 'relative';
    cell.append(tile(p));
    if (p.meeple) {
      const owner = before.players.find(q=>q.id===p.meeple.playerId);
      mark(cell,p,p.meeple,owner);
    }
    place(cell,p);
  }
  const buttons = new Map();
  for (const [coord,indices] of cells) {
    const button = document.createElement('button');
    button.type = 'button';
    if (target) button.tabIndex = -1; // Equivalent keyboard choices in the placement select.
    button.setAttribute('aria-label','Клетка '+coord+' · выбрать или повернуть');
    button.style.cssText = 'position:relative;padding:1px;border:2px solid #53775d;background:#f2fff3;color:#294e3d;font-size:20px';
    button.textContent = '+';
    button.onclick = () => choose(indices[(indices.indexOf(position.selectedIndex)+1)%indices.length]);
    buttons.set(coord,button);
    place(button,trial.placements[indices[0]]);
  }

  let selected, spots;
  const feedback = document.createElement('div');
  feedback.setAttribute('role','status');
  const check = document.createElement('button');
  function compare() {
    const meeple = spots[follower.selectedIndex-1] ?? null;
    selected.querySelector('span')?.remove();
    if (meeple) mark(selected,{...trial.placements[position.selectedIndex],tileId:played.tileId},meeple,actor);
    if (target) {
      feedback.textContent = '';
      check.disabled = false;
      follower.disabled = !spots.length;
      check.onclick = () => {
        const result = trial.evaluate(position.selectedIndex,meeple);
        const {gained,solved} = checkGoal(before,result,target);
        feedback.textContent = (solved ? 'Цель достигнута! ' : 'Попробуйте ещё. ') +
          'За завершённые объекты +' + gained + ' из нужных ' + target + '.';
        reset.hidden = false;
        check.disabled = true;
      };
      return;
    }
    const result = trial.evaluate(position.selectedIndex,meeple);
    const body = dialog.querySelector('tbody');
    body.replaceChildren();
    result.forEach((score,i) => {
      const row = body.insertRow(), base = trial.baseline[i];
      row.insertCell().textContent = before.players[i].name;
      row.insertCell().textContent = delta(base.completed,score.completed);
      row.insertCell().textContent = delta(base.total,score.total);
    });
  }
  function choose(index,restore=false) {
    if (selected) {
      selected.textContent = '+';
      selected.style.outline = '';
    }
    position.selectedIndex = index;
    const p = trial.placements[index];
    selected = buttons.get(key(p));
    selected.replaceChildren(tile({...p,tileId:played.tileId}));
    selected.style.outline = '3px solid #b44d24';
    selected.scrollIntoView({block:'nearest',inline:'nearest'});
    spots = trial.spots(index);
    follower.replaceChildren(new Option(spots.length?'Без мипла':'Нет доступных мест для мипла',''));
    for (const s of spots) follower.add(new Option(labels[s.type]+' · '+s.segmentId,s.segmentId));
    if (restore && played.meeple) follower.value = played.meeple.segmentId;
    compare();
  }
  reset.onclick = () => choose(trial.original,true);
  position.onchange = () => choose(position.selectedIndex);
  follower.onchange = compare;
  document.body.append(dialog);
  if (target) {
    dialog.style.boxShadow = '0 0 0 100vmax #ebe4d6';
    dialog.querySelector('table').remove();
    dialog.querySelector('small').remove();
    const instruction = dialog.querySelector('p');
    instruction.textContent = 'Наберите не менее ' + target + ' очк. за завершённые объекты этим ходом. ' +
      'Финальные бонусы и штрафы не учитываются. Нажмите «+» ещё раз для поворота.';
    const preview = tile({...played,rotation:0});
    preview.style.cssText = 'float:left;width:56px;height:56px;margin-right:8px';
    instruction.prepend(preview);
    position.selectedIndex = -1;
    follower.disabled = true;
    follower.add(new Option('Сначала выберите клетку',''));
    check.type = 'button';
    check.textContent = 'Проверить ход';
    check.disabled = true;
    check.style.minHeight = '44px';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.style.minHeight = '44px';
    retry.textContent = 'Попробовать снова';
    retry.onclick = () => {
      if (selected) {
        selected.textContent = '+';
        selected.style.outline = '';
        selected = null;
      }
      position.selectedIndex = -1;
      follower.replaceChildren(new Option('Сначала выберите клетку',''));
      follower.disabled = check.disabled = reset.hidden = true;
      feedback.textContent = '';
      position.focus();
    };
    reset.before(check,feedback,retry);
    reset.hidden = true;
    reset.textContent = 'Показать ход из партии';
    reset.onclick = () => {
      choose(trial.original,true);
      check.disabled = true;
      feedback.textContent = 'В партии игрок набрал +' + target + '. Другие варианты тоже могут подойти.';
    };
  }
  dialog.showModal();
  if (target) position.focus();
  else choose(trial.original,true);
}

export function addReplayTrial(panel,frames) {
  const button = document.createElement('button');
  button.type = 'button';
  button.style.minHeight = '44px';
  panel.append(button);
  const goals = practiceGoals(frames);
  if (goals.length) {
    const practice = document.createElement('select');
    practice.setAttribute('aria-label','Практика по партии');
    practice.style.cssText = 'width:100%;min-width:0;min-height:44px;font:inherit';
    for (const {index,target} of goals) {
      practice.add(new Option('Ход ' + index + ' · набрать от ' + target + ' очк.',index));
    }
    const start = document.createElement('button');
    start.type = 'button';
    start.textContent = 'Начать задание';
    start.style.minHeight = '44px';
    start.onclick = () => {
      const {index,target} = goals[practice.selectedIndex];

      openTrial(frames[index-1],frames[index].lastMove,target);
    };
    const group = document.createElement('div');
    group.style.cssText = 'min-width:0;display:grid;gap:4px';
    group.append('Практика по партии · ' + goals.length,practice,start);
    panel.append(group);
  }
  return index => {
    const i = index || 1;
    const frame = frames[i];
    button.hidden = !frame?.lastMove || !!frame.technicalResult;
    button.textContent = 'Попробовать другой ход · №' + i;
    button.onclick = () => openTrial(frames[i-1],frame.lastMove);
  };
}
