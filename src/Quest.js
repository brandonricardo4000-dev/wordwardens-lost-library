import { GUARDIAN_ENCOUNTERS } from './EncounterBank.js';
import { BELIEFS } from './Beliefs.js';
export const GUARDIANS=[
 {id:'fear',name:'THE IRON WARDEN',lie:'FEAR',model:'fear',x:28,z:-23,color:'#d17a69',kicker:'TRIAL OF COURAGE',story:'The mine entrance shakes as the Iron Warden steps into the light. He feeds on the thought that you are alone. The miner’s journal points you toward Paul’s words to Timothy.',type:'sequence',prompt:'Paul names three gifts that answer fear. Restore them in the order they appear.',words:['of power','and of love','and of a sound mind'],answer:['of power','and of love','and of a sound mind'],hint:'The verse begins “For God hath not given us the spirit of fear; but…”',verse:'For God hath not given us the spirit of fear; but of power, and of love, and of a sound mind.',ref:'2 TIMOTHY 1:7 · KJV',lesson:'Courage is not pretending danger is absent. Scripture anchors courage in God’s gifts: power, love and a sound mind.'},
 {id:'deceit',name:'THE WHISPERER',lie:'DECEIT',model:'deceit',x:-39,z:-28,color:'#79b9a8',kicker:'TRIAL OF DISCERNMENT',story:'In the grove, the Whisperer speaks with a familiar voice. Mira’s note warns that not every confident voice tells the truth. Find the passage that instructs believers to test what they hear.',type:'reference',prompt:'Which reference contains the instruction, “Beloved, believe not every spirit, but try the spirits whether they are of God”?',choices:['1 John 4:1','James 1:5','Romans 8:28','Proverbs 3:5'],answer:'1 John 4:1',hint:'The passage begins with “Beloved” and is in John’s first letter.',verse:'Beloved, believe not every spirit, but try the spirits whether they are of God.',ref:'1 JOHN 4:1 · KJV',lesson:'Discernment is not suspicion of everyone. It is the careful practice of testing claims against God’s revealed truth.'},
 {id:'pride',name:'THE GOLDEN SENTINEL',lie:'PRIDE',model:'pride',x:-34,z:-5,color:'#d6b66f',kicker:'TRIAL OF HUMILITY',story:'The Golden Sentinel guards the windmill fields. His boast is carved into the millstone. The miller’s note reminds you that the Kingdom reverses the logic of self-exaltation.',type:'unscramble',prompt:'Rebuild the central clause from James. Select the words in the correct order.',words:['the proud','God','resisteth'],answer:['God','resisteth','the proud'],hint:'The sentence begins with the One who opposes arrogance.',verse:'God resisteth the proud, but giveth grace unto the humble.',ref:'JAMES 4:6 · KJV',lesson:'Humility is not self-hatred. It is an honest posture before God that makes room to receive grace.'},
 {id:'despair',name:'THE ASHEN SCRIBE',lie:'DESPAIR',model:'despair',x:-49,z:36,color:'#8fb6ce',kicker:'TRIAL OF HOPE',story:'The Scribe waits among the monastery’s silent cloisters. A tablet speaks of God’s presence in the darkest valley. Complete the line the Scribe has tried to erase.',type:'fill',prompt:'Complete the Scripture: “Yea, though I walk through the valley of the shadow of death, I will fear no ____.”',choices:['evil','night','enemy','sorrow'],answer:'evil',hint:'The missing word follows the word “no” and appears in Psalm 23:4.',verse:'Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me.',ref:'PSALM 23:4 · KJV',lesson:'The promise is not that the valley disappears. It is that the Shepherd is present within it.'}
];
export const FINAL_TRIAL={
 id:'hollow',name:'THE HOLLOW KING',kicker:'THE LAST ECHO',story:'The Hollow King gathers the four falsehoods into one final claim. He does not challenge your strength, but your understanding. Bring together Scripture, evidence, context and the hope you have learned across the valley.',type:'review',prompt:'The last trial revisits the truths you recovered. Three answers must be right.',questions:[
  {q:'Which gift stands opposite the spirit of fear?',choices:['Power, love and a sound mind','Fame, wealth and strength','Silence, anger and pride'],answer:'Power, love and a sound mind'},
  {q:'What does 1 John 4:1 tell believers to do?',choices:['Test the spirits','Trust every voice','Avoid all questions'],answer:'Test the spirits'},
  {q:'What does the Shepherd promise in Psalm 23:4?',choices:['His presence in the valley','A life without valleys','A path without difficulty'],answer:'His presence in the valley'}
 ],verse:'Thy word is a lamp unto my feet, and a light unto my path.',ref:'PSALM 119:105 · KJV',lesson:'The Word is not a shortcut around every valley. It is light for the next faithful step.'};


/**
 * Build a varied knowledge encounter.
 * Lower levels receive three stages; established learners receive four.
 * The selection uses varied interaction types and avoids recent repeats.
 */
export function buildGuardianEncounter(guardianId, playerLevel = 1, usedIds = []) {
  const guardian = GUARDIANS.find(item => item.id === guardianId);
  const bank = GUARDIAN_ENCOUNTERS[guardianId] || [];
  if (!guardian || !bank.length) return guardian;

  // Expand each guardian's subject matter with the existing 28-belief Academy
  // bank: 3 authored questions per related belief, at three thinking levels.
  const relatedBeliefs = {
    fear: [8, 9, 10, 11, 25],
    deceit: [1, 2, 5, 13, 18],
    pride: [10, 12, 14, 17, 19, 21, 22, 23],
    despair: [25, 26, 27, 28]
  };
  const academyQuestions = BELIEFS
    .filter(item => (relatedBeliefs[guardianId] || []).includes(item.number))
    .flatMap(item => item.questions.map((question, index) => ({
      id: `belief-${item.number}-q${index + 1}`,
      kind: 'choice',
      skill: index === 0 ? 'recall' : index === 1 ? 'comprehension' : 'application',
      difficulty: index === 0 ? 'foundational' : index === 1 ? 'intermediate' : 'advanced',
      beliefNumber: item.number,
      ref: item.references[0],
      prompt: question.prompt,
      choices: question.choices,
      answer: question.answer,
      explanation: question.explanation,
      hint: 'Open the Academy and study ' + item.title + ' before trying again.'
    })));
  const completeBank = [...bank, ...academyQuestions];

  const recent = new Set(usedIds.slice(-24));
  let available = completeBank.filter(item => !recent.has(item.id));
  if (available.length < 4) available = completeBank.slice();

  const shuffled = items => [...items].sort(() => Math.random() - 0.5);
  const byKind = new Map();
  for (const item of shuffled(available)) {
    if (!byKind.has(item.kind)) byKind.set(item.kind, []);
    byKind.get(item.kind).push(item);
  }

  const kindOrder = shuffled([...byKind.keys()]);
  const count = playerLevel >= 4 ? 4 : 3;
  const selected = [];
  for (const kind of kindOrder) {
    if (selected.length >= count) break;
    selected.push(byKind.get(kind)[0]);
  }
  if (selected.length < count) {
    for (const item of shuffled(available)) {
      if (selected.some(existing => existing.id === item.id)) continue;
      selected.push(item);
      if (selected.length >= count) break;
    }
  }

  return {
    ...guardian,
    type: 'encounter',
    story: guardian.story + ' The guardian will test more than recall: interpret evidence, connect passages and apply what Scripture teaches.',
    prompt: 'Complete each stage. Correct answers reveal explanations before the next challenge.',
    questions: shuffled(selected),
    encounterCount: count
  };
}

/** A final mixed-format synthesis trial drawn from all four guardian banks. */
export function buildFinalEncounter(playerLevel = 10, usedIds = []) {
  const recent = new Set(usedIds.slice(-32));
  const all = Object.values(GUARDIAN_ENCOUNTERS).flat();
  let available = all.filter(item => !recent.has(item.id));
  if (available.length < 5) available = all;
  const requiredKinds = ['choice','sequence','match','evidence','scenario'];
  const selected = [];
  for (const kind of requiredKinds) {
    const choices = available.filter(item => item.kind === kind && !selected.some(s => s.id === item.id));
    if (choices.length) selected.push(choices[Math.floor(Math.random() * choices.length)]);
  }
  for (const item of [...available].sort(() => Math.random() - .5)) {
    if (selected.length >= 5) break;
    if (!selected.some(s => s.id === item.id)) selected.push(item);
  }
  return {
    ...FINAL_TRIAL,
    type: 'encounter',
    kicker: 'THE LAST ECHO · SYNTHESIS TRIAL',
    story: FINAL_TRIAL.story,
    prompt: 'Five stages. Bring together what you have learned and support each answer with Scripture.',
    questions: selected.slice(0,5),
    encounterCount: Math.min(5,selected.length)
  };
}
