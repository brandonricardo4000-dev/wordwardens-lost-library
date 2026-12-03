import { BELIEF_CATEGORIES, BELIEFS, MASTERY_STAGES, getLevelInfo, getNextMasteryStage, buildBeliefChallenge } from './Beliefs.js';
import * as UI from './UI.js';

const $ = UI.$;
const el = (tag, className = '', text) => {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== undefined) n.textContent = text;
  return n;
};

export function createBeliefAcademy({ state, save, onProgress, setPaused }) {
  state.beliefsProgress ||= {};
  let selectedCategory = 'god';
  let selectedBeliefId = null;
  let challengeActive = false;
  let pendingCompletion = null;

  const progressFor = belief => state.beliefsProgress[belief.id] || { completedStages: [] };

  function render() {
    const level = getLevelInfo(state.xp);
    $('beliefLevel').textContent = level.title.toUpperCase() + ' · LEVEL ' + level.level + ' · ' + state.xp + ' XP';
    const rail = $('beliefCategoryRail');
    rail.replaceChildren();
    BELIEF_CATEGORIES.forEach(category => {
      const group = BELIEFS.filter(item => item.category === category.id);
      const mastery = group.reduce((sum, item) => sum + progressFor(item).completedStages.length, 0);
      const button = el('button', 'belief-category' + (selectedCategory === category.id ? ' active' : ''));
      button.type = 'button';
      button.append(el('b', '', category.title), el('small', '', category.subtitle), el('span', '', mastery + '/' + (group.length * MASTERY_STAGES.length) + ' MASTERY'));
      button.onclick = () => { selectedCategory = category.id; selectedBeliefId = null; render(); };
      rail.append(button);
    });

    if (selectedBeliefId) {
      const selected = BELIEFS.find(item => item.id === selectedBeliefId);
      if (selected) { renderDetail(selected); return; }
    }
    $('beliefBrowse').classList.remove('hidden');
    $('beliefDetail').classList.add('hidden');
    const category = BELIEF_CATEGORIES.find(item => item.id === selectedCategory);
    $('beliefCategoryCount').textContent = BELIEFS.filter(item => item.category === selectedCategory).length.toString().padStart(2, '0') + ' STUDY PATHS';
    $('beliefBrowse').querySelector('h3').textContent = category.title + ' · ' + category.subtitle;
    const cards = $('beliefCards');
    cards.replaceChildren();
    BELIEFS.filter(item => item.category === selectedCategory).forEach(item => {
      const done = progressFor(item).completedStages.length;
      const button = el('button', 'belief-card');
      button.type = 'button';
      button.append(el('span', 'belief-number', String(item.number).padStart(2, '0')));
      const copy = el('span', 'belief-card-copy');
      copy.append(el('b', '', item.title), el('small', '', item.theme), el('span', 'belief-card-status', done + '/5'));
      button.append(copy);
      const bar = el('i', 'belief-card-bar');
      const fill = el('s');
      fill.style.width = (done / 5 * 100) + '%';
      bar.append(fill);
      button.append(bar);
      button.onclick = () => { selectedBeliefId = item.id; render(); };
      cards.append(button);
    });
  }

  function renderDetail(belief) {
    $('beliefBrowse').classList.add('hidden');
    const root = $('beliefDetail');
    root.classList.remove('hidden');
    root.replaceChildren();
    const progress = progressFor(belief);
    const done = progress.completedStages.length;
    const level = getLevelInfo(state.xp);
    const next = getNextMasteryStage(progress);

    const back = el('button', 'belief-back', '← ALL BELIEFS');
    back.type = 'button';
    back.onclick = () => { selectedBeliefId = null; render(); };
    root.append(back);

    const category = BELIEF_CATEGORIES.find(item => item.id === belief.category);
    const hero = el('div', 'belief-detail-hero');
    hero.append(el('small', '', 'FUNDAMENTAL BELIEF ' + String(belief.number).padStart(2, '0') + ' · ' + category.title));
    hero.append(el('h3', '', belief.title), el('p', 'belief-theme', belief.theme), el('p', 'belief-summary', belief.summary));
    root.append(hero);

    const mission = el('div', 'belief-mission');
    mission.append(el('small', '', 'FIELD INVESTIGATION'), el('p', '', belief.mission));
    root.append(mission);

    const study = el('div', 'belief-study');
    study.append(el('small', '', 'OPEN YOUR BIBLE · STUDY THESE PASSAGES'));
    const refs = el('div', 'belief-references');
    belief.references.forEach(reference => {
      const link = el('a', '', reference);
      link.href = 'https://www.biblegateway.com/passage/?search=' + encodeURIComponent(reference) + '&version=KJV';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      refs.append(link);
    });
    study.append(refs);
    root.append(study);

    const mastery = el('div', 'belief-mastery');
    mastery.append(el('div', 'belief-mastery-heading', 'MASTERY PATH · ' + done + '/5 COMPLETE'));
    const steps = el('div', 'belief-mastery-steps');
    MASTERY_STAGES.forEach(stage => {
      const complete = progress.completedStages.includes(stage.id);
      const isNext = next && next.id === stage.id;
      const unlocked = level.level >= stage.requiredLevel;
      const card = el('div', 'belief-mastery-step' + (complete ? ' complete' : isNext && unlocked ? ' current' : ''));
      card.append(el('b', '', stage.title));
      card.append(el('small', '', complete ? 'MASTERED' : isNext ? (unlocked ? 'READY' : 'REQUIRES LEVEL ' + stage.requiredLevel) : 'COMPLETE EARLIER STAGE'));
      steps.append(card);
    });
    mastery.append(steps);
    root.append(mastery);

    const action = el('div', 'belief-action');
    if (!next) {
      action.append(el('p', 'belief-complete', '✦ FULL MASTERY · All five levels of this belief are complete.'));
    } else {
      const canStart = level.level >= next.requiredLevel;
      action.append(el('p', '', canStart ? next.subtitle + ' · ' + next.xp + ' learning XP' : 'Reach player level ' + next.requiredLevel + ' to unlock ' + next.title.toLowerCase() + '.'));
      const start = el('button', 'belief-start' + (canStart ? '' : ' locked'), canStart ? 'BEGIN ' + next.title + ' TRIAL →' : 'LOCKED · LEVEL ' + next.requiredLevel);
      start.type = 'button';
      start.disabled = !canStart;
      start.onclick = () => startChallenge(belief, next);
      action.append(start);
    }
    root.append(action);
  }

  function startChallenge(belief, stage) {
    const challenge = buildBeliefChallenge(belief, stage);
    challengeActive = true;
    UI.hide('beliefScreen');
    setPaused(true);
    UI.renderPuzzle(challenge, {
      onSolved: () => {
        UI.hide('puzzleScreen');
        const connected = stage.id === 'analysis' ? 1 : stage.id === 'synthesis' ? 3 : 0;
        const note = connected ? ' This trial also connected ' + connected + ' other beliefs.' : '';
        UI.dialogue('MASTERY ADVANCED',
          belief.title + ' · ' + stage.title + ' complete.\n\n' + belief.summary +
          '\n\nYou have earned ' + stage.xp + ' learning XP.' + note +
          '\n\nYour mastery record is saved on this device. These are practice rewards, not official League Points.',
          'SCRIPTURE ACADEMY');
        pendingCompletion = () => {
          const record = progressFor(belief);
          if (!record.completedStages.includes(stage.id)) {
            record.completedStages.push(stage.id);
            record.lastCompletedAt = new Date().toISOString();
            state.beliefsProgress[belief.id] = record;
            state.xp += stage.xp;
            save();
          }
          onProgress();
        };
      }
    });
  }

  function open() {
    selectedCategory = 'god';
    selectedBeliefId = null;
    challengeActive = false;
    render();
    setPaused(true);
    UI.show('beliefScreen');
  }

  function close() {
    UI.hide('beliefScreen');
    selectedBeliefId = null;
    challengeActive = false;
    setPaused(false);
  }

  function closePuzzle() {
    if (!challengeActive) return false;
    challengeActive = false;
    render();
    UI.show('beliefScreen');
    setPaused(true);
    return true;
  }

  function continueAfterDialogue() {
    if (!pendingCompletion) return false;
    const complete = pendingCompletion;
    pendingCompletion = null;
    complete();
    challengeActive = false;
    render();
    UI.show('beliefScreen');
    setPaused(true);
    return true;
  }

  return { open, close, closePuzzle, continueAfterDialogue };
}
