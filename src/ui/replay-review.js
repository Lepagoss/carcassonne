import { addReplayTrial } from './replay-sandbox.js';
import { addKeyMoments } from './replay-moments.js';
import { addScoreChart } from './replay-chart.js';

const features = {city:'Город', road:'Дорога', monastery:'Монастырь'};

// Use the journal even for the last move. Terminal scores include unfinished features.
export function scoringMoments(players, history) {
  const names = new Map(players.map(p => [p.id, p.name]));
  const moments = new Map();
  for (const {revision, events} of history) {
    const lines = [];
    for (const event of events) {
      if (event.type === 'feature_scored' && event.points && event.playerIds.length) {
        const winners = event.playerIds.map(id => names.get(id)).join(', ');
        const each = event.playerIds.length > 1 ? ' каждому' : '';
        lines.push((features[event.featureType] || 'Объект') + ' · ' + winners + ' +' + event.points + each);
      }
    }
    if (lines.length) moments.set(revision + 1, lines);
  }
  return moments;
}

let observer;
export function mountReplayReview(players, history, frames) {
  const controls = globalThis.document?.getElementById('replayControls');
  const slider = controls?.querySelector('#replaySlider');
  if (!slider) return;
  observer?.disconnect();
  controls.querySelector('#replayReview')?.remove();

  const moments = scoringMoments(players, history);
  const panel = document.createElement('div');
  panel.id = 'replayReview';
  panel.style.cssText = 'display:grid;gap:6px;min-width:0;overflow-wrap:anywhere';
  const select = document.createElement('select');
  select.setAttribute('aria-label', 'Перейти к ходу с очками');
  select.style.cssText = 'width:100%;min-width:0;min-height:44px;font:inherit';
  select.add(new Option('Ходы с очками · ' + moments.size, ''));
  select.options[0].disabled = true;
  select.disabled = !moments.size;
  for (const [index, lines] of moments) {
    select.add(new Option('№' + index + ' · ' + lines.join(' / '), String(index)));
  }
  select.onchange = () => {
    slider.value = select.value;
    slider.dispatchEvent(new Event('input', {bubbles:true}));
  };
  const summary = document.createElement('div');
  summary.setAttribute('aria-live', 'polite');
  panel.append(select, summary);
  controls.append(panel);
  const updateTrial = addReplayTrial(panel, frames);
  const updateChart = addScoreChart(panel, frames, slider);
  addKeyMoments(panel, frames, history, slider);

  function sync() {
    const index = Number(slider.value);
    updateChart(index);
    updateTrial(index);
    const lines = moments.get(index);
    select.value = lines ? String(index) : '';
    const notes = [];
    if (index && index <= history.length) {
      if (!lines) notes.push('За этот ход очков не начислено.');
      else notes.push(...lines);
      const actor = players.find(p => p.id === history[index - 1].playerId);
      if (index === history.length && index === Number(slider.max)) {
        notes.push('Последний ход · ' + actor.name + '. Финальные бонусы здесь не учтены.');
      }
    }
    summary.textContent = notes.join(' ');
    summary.hidden = !notes.length;
  }
  // Existing step buttons and slider all update aria-valuetext after seeking.
  observer = new MutationObserver(sync);
  observer.observe(slider, {attributes:true, attributeFilter:['aria-valuetext']});
  sync();
}
