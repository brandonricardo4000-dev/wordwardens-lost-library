import assert from 'node:assert/strict';
import { GUARDIAN_ENCOUNTERS } from '../src/EncounterBank.js';
import { GUARDIANS, buildGuardianEncounter, buildFinalEncounter } from '../src/Quest.js';
import { BELIEFS } from '../src/Beliefs.js';

const expectedKinds = ['choice', 'sequence', 'match', 'evidence', 'scenario'];
const validSkills = ['recall', 'comprehension', 'chronology', 'context', 'evidence', 'application'];
const validDifficulties = ['foundational', 'intermediate', 'advanced'];
const globalQuestionIds = new Set();
let questionCount = 0;

assert.equal(BELIEFS.length, 28, 'The Academy must expose all 28 Fundamental Beliefs.');
for (const belief of BELIEFS) {
  assert.equal(belief.questions.length, 3, 'Each belief must contain three mastery questions.');
  for (const question of belief.questions) {
    assert.ok(question.prompt && question.explanation, 'A belief question is missing prompt or explanation.');
    assert.ok(question.choices.includes(question.answer), 'A belief answer key must match a choice.');
    assert.equal(new Set(question.choices).size, question.choices.length, 'A belief question must not repeat an option.');
  }
}

assert.equal(GUARDIANS.length, 4, 'The four story guardians must remain present.');
for (const guardian of GUARDIANS) {
  const bank = GUARDIAN_ENCOUNTERS[guardian.id];
  assert.ok(Array.isArray(bank) && bank.length >= 6, guardian.id + ' needs at least six curated encounter tasks.');
  assert.equal(new Set(bank.map(q => q.id)).size, bank.length, guardian.id + ' question IDs must be unique.');
  const kinds = new Set(bank.map(q => q.kind));
  for (const kind of expectedKinds) assert.ok(kinds.has(kind), guardian.id + ' is missing ' + kind + ' tasks.');

  for (const q of bank) {
    questionCount++;
    assert.ok(q.id && q.prompt && q.ref && q.explanation, (q.id || guardian.id) + ' is missing core content.');
    assert.ok(!globalQuestionIds.has(q.id), q.id + ' must be unique across the entire guardian bank.');
    globalQuestionIds.add(q.id);
    assert.ok(validSkills.includes(q.skill), q.id + ' has an unsupported learning skill.');
    assert.ok(validDifficulties.includes(q.difficulty), q.id + ' has an unsupported difficulty.');
    assert.ok(q.beliefNumber >= 1 && q.beliefNumber <= 28, q.id + ' must reference one of the 28 Fundamental Beliefs.');
    assert.ok(expectedKinds.includes(q.kind), q.id + ' has an unsupported interaction type.');

    if (q.kind === 'choice' || q.kind === 'scenario') {
      assert.ok(Array.isArray(q.choices) && q.choices.length >= 3, q.id + ' needs at least three choices.');
      assert.equal(new Set(q.choices).size, q.choices.length, q.id + ' choices must not contain duplicates.');
      assert.equal(q.choices.filter(choice => choice === q.answer).length, 1, q.id + ' must have exactly one keyed answer.');
    } else if (q.kind === 'sequence') {
      assert.ok(Array.isArray(q.words) && Array.isArray(q.answer), q.id + ' needs a word bank and ordered answer.');
      assert.equal(new Set(q.words).size, q.words.length, q.id + ' sequence word bank must not contain duplicates.');
      assert.deepEqual([...q.words].sort(), [...q.answer].sort(), q.id + ' sequence answer must contain exactly its word bank.');
    } else if (q.kind === 'match') {
      assert.ok(Array.isArray(q.pairs) && q.pairs.length >= 2, q.id + ' needs at least two matching pairs.');
      assert.equal(new Set(q.pairs.map(p => p.left)).size, q.pairs.length, q.id + ' left pairs must be unique.');
      assert.equal(new Set(q.pairs.map(p => p.right)).size, q.pairs.length, q.id + ' right pairs must be unique.');
      assert.ok(q.pairs.every(p => p.left && p.right), q.id + ' matching pairs must be complete.');
    } else if (q.kind === 'evidence') {
      assert.ok(Array.isArray(q.options) && q.options.length >= 3, q.id + ' needs at least three evidence options.');
      assert.equal(new Set(q.options.map(o => o.id)).size, q.options.length, q.id + ' evidence option IDs must be unique.');
      assert.ok(q.options.every(o => o.id && o.text), q.id + ' evidence options must have IDs and text.');
      assert.ok(q.options.some(o => o.id === q.bestId), q.id + ' must identify the best evidence option.');
      assert.ok(q.weakPrompt && Array.isArray(q.weakReasons) && q.weakReasons.length >= 2, q.id + ' needs a reasoning follow-up.');
      assert.equal(new Set(q.weakReasons.map(o => o.id)).size, q.weakReasons.length, q.id + ' reasoning option IDs must be unique.');
      assert.ok(q.weakReasons.some(o => o.id === q.correctWeakReasonId), q.id + ' must identify the correct reasoning follow-up.');
    }
  }

  const challenge = buildGuardianEncounter(guardian.id, 4, []);
  assert.equal(challenge.type, 'encounter');
  assert.equal(challenge.questions.length, 4, guardian.id + ' should give four stages to an established learner.');
  assert.equal(new Set(challenge.questions.map(q => q.kind)).size, challenge.questions.length, guardian.id + ' stages should vary interaction type.');
  const earlyChallenge = buildGuardianEncounter(guardian.id, 1, []);
  assert.equal(earlyChallenge.questions.length, 3, guardian.id + ' should give three stages to a new learner.');
  assert.equal(new Set(earlyChallenge.questions.map(q => q.id)).size, 3, guardian.id + ' stages must not repeat within one trial.');
  const repeatAvoidance = buildGuardianEncounter(guardian.id, 4, challenge.questions.map(q => q.id));
  assert.equal(repeatAvoidance.questions.length, 4, guardian.id + ' should still produce a complete trial after recent questions.');
  assert.ok(repeatAvoidance.questions.every(q => !challenge.questions.some(previous => previous.id === q.id)), guardian.id + ' should avoid immediately repeating questions.');
}

const finalTrial = buildFinalEncounter(10, []);
assert.equal(finalTrial.type, 'encounter');
assert.equal(finalTrial.questions.length, 5, 'The Hollow King final trial should have five stages.');
assert.ok(expectedKinds.every(kind => finalTrial.questions.some(q => q.kind === kind)), 'The final trial must include all five interaction types.');

console.log('Validated ' + questionCount + ' guardian-authored tasks, ' + (BELIEFS.length * 3) + ' Academy questions across all 28 beliefs, four varied guardian trials, and the five-stage final synthesis trial.');
