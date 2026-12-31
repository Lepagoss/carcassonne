const categories = {city:'Город', road:'Дорога', monastery:'Монастырь', field:'Поле'};
const breakdown = {city:'cities', road:'roads', monastery:'monasteries', field:'fields'};
const threshold = 8;

export function keyMoments(frames, history, player = '', feature = '') {
  const rows = [];
  const players = frames[0].players;
  const names = ids => players.filter(p => ids.includes(p.id)).map(p => p.name).join(', ');
  const matches = ids => !player || ids.includes(player);
  let leaders = players.map(p => p.id);
  for (let index = 1; index < frames.length; index++) {
    const frame = frames[index];
    const final = frame.phase === 'finished';
    const turn = 'Ход ' + frame.revision;
    const add = label => rows.push({index,label});
    for (const event of history[index-1]?.events ?? []) {
      if (event.type !== 'feature_scored' || event.points < threshold || !event.playerIds.length) continue;
      if (!matches(event.playerIds) || (feature && event.featureType !== feature)) continue;
      const each = event.playerIds.length > 1 ? ' каждому' : '';
      add(turn + ' · ' + categories[event.featureType] + ' · ' + names(event.playerIds) + ' +' + event.points + each);
    }

    const scores = frame.players.map(p => p.score - frame.timePenalties[p.id]);
    const high = Math.max(...scores);
    const next = frame.players.filter((p,i) => scores[i] === high).map(p => p.id);
    const changed = next.length !== leaders.length || next.some(id => !leaders.includes(id));
    if (changed && !feature && matches([...leaders,...next])) {
      add((final ? 'Итог' : turn) + ' · Лидеры по очкам · ' + names(leaders) + ' → ' + names(next) + ' (' + high + ')');
    }
    leaders = next;
    if (final) {
      for (const p of frame.players) {
        if (!matches([p.id])) continue;
        const b = frame.finalBreakdown[p.id];
        const extra = feature ? b[breakdown[feature]] : p.score - b.completed;
        if (feature && !extra) continue;
        add((frame.technicalResult ? 'Технический итог' : 'Финальный подсчёт') + ' · ' + p.name +
          (feature ? ' · ' + categories[feature] : '') + ' +' + extra);
      }
    }
  }
  return rows;
}

export function addKeyMoments(panel, frames, history, slider) {
  const details = document.createElement('details');
  details.id = 'replayMoments';
  details.style.minWidth = '0';
  details.innerHTML = `
    <summary style="cursor:pointer;line-height:44px;font-weight:600">Ключевые моменты</summary>
    <p style="font-size:14px;margin:0 0 6px">От ${threshold} очков за объект, смена лидеров по счёту после штрафов и финальные начисления. Фильтр объекта показывает только начисления.</p>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px">
      <select aria-label="Игрок в ключевых моментах"><option value="">Все игроки</option></select>
      <select aria-label="Тип объекта"><option value="">Все объекты</option></select>
    </div>
    <div role="status" style="margin:6px 0"></div>
    <div style="display:grid;gap:4px;max-height:24vh;overflow:auto"></div>`;
  const [player,feature] = details.querySelectorAll('select');
  for (const select of [player,feature]) select.style.cssText = 'min-width:0;min-height:44px;font:inherit';
  frames[0].players.forEach(p => player.add(new Option(p.name,p.id)));
  for (const [id,label] of Object.entries(categories)) feature.add(new Option(label,id));
  const list = details.lastElementChild;
  function render() {
    const rows = keyMoments(frames,history,player.value,feature.value);
    list.previousElementSibling.textContent = rows.length ? 'Событий · ' + rows.length : 'Нет подходящих событий';
    list.replaceChildren();
    list.scrollTop = 0;
    for (const {index,label} of rows) {
      const button = document.createElement('button');
      button.type = 'button';
      button.style.cssText = 'min-height:44px;text-align:left;white-space:normal;overflow-wrap:anywhere';
      button.textContent = label;
      button.onclick = () => {
        slider.value = String(index);
        slider.dispatchEvent(new Event('input',{bubbles:true}));
        slider.focus();
      };
      list.append(button);
    }
  }
  details.onchange = render;
  details.ontoggle = () => {
    if (!details.open) return;
    render();
    details.scrollIntoView({block:'nearest'});
  };
  panel.append(details);
}
