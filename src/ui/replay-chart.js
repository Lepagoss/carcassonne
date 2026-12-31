import { getScores } from '../engine/index.js';

export function scoreSeries(frames) {
  return frames.map(frame => {
    const {byPlayer} = getScores(frame);
    const scores = frame.players.map(({id}) => {
      const penalty = frame.timePenalties[id];
      return {confirmed:byPlayer[id].confirmed - penalty, total:byPlayer[id].total - penalty};
    });
    const best = Math.max(...scores.map(s => s.confirmed));
    const bestTotal = Math.max(...scores.map(s => s.total));
    return scores.map(s => ({...s, gap:best - s.confirmed, totalGap:bestTotal - s.total}));
  });
}

export function addScoreChart(panel, frames, slider) {
  const details = document.createElement('details');
  details.style.minWidth = '0';
  details.innerHTML = `
    <summary style="cursor:pointer;line-height:44px;font-weight:600">График очков</summary>
    <select aria-label="Игрок на графике" style="width:100%;min-height:44px;font:inherit"></select>
    <svg viewBox="0 0 280 118" role="slider" tabindex="0" aria-label="Позиция в повторе"
      aria-valuemin="0" style="display:block;width:100%;cursor:crosshair;background:#fffdf8;border-radius:8px;margin:6px 0"></svg>
    <div style="font-size:14px;font-variant-numeric:tabular-nums">
      <strong></strong>
      <div style="color:#294e3d">━ Начислено <span></span></div>
      <div style="color:#254ca2">┄ Если закончить <span></span></div>
      <p style="margin:5px 0">Вторая линия учитывает поля и незавершённые объекты. Штрафы вычтены из обеих сумм. Это не вероятность победы.</p>
    </div>`;
  panel.append(details);
  const select = details.querySelector('select');
  frames[0].players.forEach((p,i) => select.add(new Option(p.name, String(i))));
  const svg = details.querySelector('svg');
  const last = frames.length - 1;
  svg.setAttribute('aria-valuemax', last);
  let series, marker;
  const x = i => 32 + 236 * i / Math.max(1,last);

  function draw() {
    if (!details.open) return;
    series ??= scoreSeries(frames);
    const points = series.map(row => row[select.selectedIndex]);
    const min = Math.min(0, ...points.map(p => p.confirmed));
    const max = Math.max(1, ...points.map(p => p.total));
    const y = value => 94 - 82 * (value - min) / (max - min);
    svg.replaceChildren();
    function shape(tag, attrs, label) {
      const node = document.createElementNS(svg.namespaceURI, tag);
      for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
      if (label !== undefined) node.textContent = label;
      svg.append(node);
      return node;
    }
    const label = {'font-size':11, fill:'#38443b', 'text-anchor':'end'};
    for (const value of new Set([min,0,max])) {
      shape('line',{x1:32,x2:268,y1:y(value),y2:y(value),stroke:'#dadad0'});
      if (value === 0 && min < 0 && Math.min(y(min)-y(0), y(0)-y(max)) < 12) continue;
      shape('text',{...label,x:28,y:y(value)+4},value);
    }
    shape('text',{...label,x:32,y:111,'text-anchor':'start'},'Старт');
    shape('text',{...label,x:268,y:111},'Итог');
    for (const key of ['confirmed','total']) {
      shape('polyline',{points:points.map((p,i) => x(i)+','+y(p[key])).join(' '),
        fill:'none',stroke:key==='confirmed'?'#294e3d':'#254ca2','stroke-width':2,
        'stroke-dasharray':key==='confirmed'?'none':'5 3'});
    }
    marker = shape('line',{y1:5,y2:98,stroke:'#a44c41','stroke-width':2});
    update(Number(slider.value));
  }

  function update(index) {
    if (!details.open || !series) return;
    marker.setAttribute('x1',x(index));
    marker.setAttribute('x2',x(index));
    const frame = frames[index];
    const title = frame.technicalResult ? 'Технический итог' :
      frame.phase === 'finished' ? 'Итог с финальным подсчётом' : index ? 'Ход ' + index : 'Старт';
    const {confirmed,total,gap,totalGap} = series[index][select.selectedIndex];
    const format = (value,diff) => value + (diff ? ' · до лидера ' + diff : ' · максимум очков');
    details.querySelector('strong').textContent = title;
    const [a,b] = details.querySelectorAll('span');
    a.textContent = format(confirmed,gap);
    b.textContent = format(total,totalGap);
    svg.setAttribute('aria-valuenow',index);
    svg.setAttribute('aria-valuetext',select.selectedOptions[0].text + ', ' + title +
      ', начислено ' + a.textContent + ', если закончить ' + b.textContent);
  }

  function seek(index) {
    slider.value = String(Math.max(0, Math.min(last,index)));
    slider.dispatchEvent(new Event('input',{bubbles:true}));
  }
  svg.onclick = event => {
    const point = new DOMPoint(event.clientX,event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    seek(Math.round((point.x - 32) * last / 236));
  };
  svg.onkeydown = event => {
    const i = Number(slider.value);
    const keys = {ArrowLeft:i-1, ArrowDown:i-1, ArrowRight:i+1, ArrowUp:i+1, Home:0, End:last};
    if (!Object.hasOwn(keys,event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    seek(keys[event.key]);
  };
  details.ontoggle = () => {
    draw();
    if (details.open) details.scrollIntoView({block:'nearest'});
  };
  select.onchange = draw;
  return update;
}
