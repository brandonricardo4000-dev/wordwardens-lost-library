# Wordwardens Bible Knowledge League — Product & Technical Specification

**Status:** Design specification  
**Target season:** 2026–2027 / 2027 school-year season (exact dates configurable by school administrator)  
**Platforms:** Windows PC + browser  
**Audience:** Primary and secondary students  
**Design principle:** Reward demonstrated biblical understanding, not repeated grinding, fastest tapping, or access to outside answer tools.

## 1. Product objective

Expand Wordwardens from a small set of fixed Scripture puzzles into a structured Bible-learning adventure and fair, school-year knowledge competition.

The system has three separate progression tracks:

1. **Learning XP and levels** — rewards practice, exploration, improvement and mastery. XP is not the prize leaderboard score.
2. **Mastery** — records what the learner understands by skill and Bible topic, including what needs review.
3. **Season League Points** — earned only in approved, limited-attempt ranked activities and supervised checkpoints. These determine the school-year awards.

Unlimited practice must never generate unlimited competition points.

## 2. Learner experience and interaction catalogue

The game should vary the thinking task, not simply change the wording of multiple-choice questions.

### Core interaction types

| Interaction | What the learner does | Knowledge assessed |
|---|---|---|
| Scripture Navigator | Use the in-game Bible index to find a book, chapter, passage or cross-reference | Bible structure and navigation |
| Passage Detective | Identify speaker, audience, setting, purpose and the evidence in the passage | Context and interpretation |
| Narrative Timeline | Place events, people or actions in a defensible sequence | Biblical history and chronology |
| Character Connections | Match people to events, places, relationships and passages | People and narrative knowledge |
| Verse Reconstruction | Arrange shuffled clauses or select the missing phrase using the surrounding context | Recall and close reading |
| Map the Journey | Trace a biblical journey or identify a location from clues | Geography and historical setting |
| Evidence Hunt | Select the sentence or passage that best supports a claim, then identify why a tempting distractor is weaker | Evidence-based reading |
| Scenario Decisions | Respond to a fictional school, family or community dilemma and connect the decision to a relevant biblical principle | Application and reasoning |
| Conversation Challenge | Speak with an NPC; ask useful questions, distinguish reliable information and choose a text-supported response | Discernment and comprehension |
| Audio Challenge | Listen to a passage or narrated clue and identify its source, sequence or meaning | Listening and recall |
| Object / Environment Puzzle | Manipulate objects, symbols, maps, scrolls or mechanisms using clues gathered in the world | Transfer and multi-step reasoning |
| Boss Knowledge Trial | Complete a mixed challenge that draws on several earlier learning objectives | Integrated mastery |

### Design rules

- Every region should teach and assess knowledge that belongs to its story and setting.
- Answers should require using evidence, not merely recognizing a familiar phrase.
- A question should normally provide feedback explaining the correct reasoning after the ranked window closes.
- Practice mode should teach immediately, offer hints and allow retries.
- Ranked mode should not reveal answer keys or hints until the challenge closes.
- Subjective written responses must be marked by a published rubric and, for prize-bearing checkpoints, reviewed by an authorized educator. Do not silently rely on an LLM as the final judge.

### Example multi-stage challenge

**The Missing Messenger**
1. Find the passage using a book/chapter clue.
2. Identify who is speaking and to whom.
3. Select the event that happened immediately before the passage.
4. Choose the statement that is supported by the text.
5. Apply the principle to a new fictional scenario.
6. Explain or select the strongest evidence for the decision.

The scenario details, passage pool, distractors and ordering can vary, but every version must assess the same approved learning objectives and comparable difficulty.

## 3. Question-bank and randomization design

Randomization alone does not guarantee fairness. Randomized forms must follow an assessment blueprint so students receive comparable coverage and difficulty.

### Question bank structure

Every approved question item should include:

- Stable item ID and version.
- Bible book, passage reference and translation.
- Learning objective and topic tags.
- Age / grade division.
- Skill type: recall, comprehension, context, application or integrated reasoning.
- Difficulty band: foundational, intermediate or advanced.
- Interaction type and validated answer format.
- Correct answer and scoring rubric (server-side only).
- Plausible distractors and why they are wrong.
- Explanation / feedback shown after submission closes.
- Author, reviewer, approval date and review status.
- Exposure count and retirement status.
- Variant-generation rules, if applicable.

### Challenge blueprint

A weekly challenge should draw a fixed distribution from tagged pools. Example blueprint for an 8-task ranked round:

- 2 foundational recall / navigation tasks.
- 2 comprehension tasks.
- 2 context / chronology / evidence tasks.
- 1 application task.
- 1 integrated interactive task.

The exact distribution can change by age division and curriculum unit, but it must be fixed for every form within that division and round.

### Randomization controls

- Select questions on the server, not in the browser or game client.
- Randomize item selection, order, names / variables and answer-option order where pedagogically valid.
- Use approved templates with curated values. Do not use uncontrolled live AI generation to invent scored biblical facts.
- Do not repeat an exact item for the same learner within a season unless it is deliberately assigned as a later mastery check.
- Track exposure across the cohort and retire or refresh overexposed items.
- Give each attempt a unique server-generated challenge ID and seed.
- Store the blueprint version and item versions used for every scored attempt.
- Keep questions balanced by learning objective and difficulty; never allow random selection to produce an easier or harder test by accident.
- Build enough bank depth for the number of rounds and expected participants. Pilot target: 60–100 reviewed items per division. Full-season target: at least 300 approved item variants per division, expanding by region and learning objective. The no-repeat rule applies per learner; cohort-wide exposure is separately monitored.

## 4. Learning progression: XP, levels and mastery

XP and season points must be separate ledgers.

### XP

XP may be earned through:
- Completing practice activities.
- Discovering a new Bible location or topic.
- Correcting an earlier misunderstanding.
- Completing a spaced-review activity.
- Completing a multi-step region quest.
- Explaining evidence in a practice task.
- Helping an NPC or completing a learning side quest.

Practice XP can be unlimited within reasonable activity limits, but it never changes the ranked season score.

### Suggested level ladder

1. Seeker
2. Explorer
3. Pathfinder
4. Scribe
5. Scholar
6. Disciple
7. Guardian
8. Keeper
9. Steward
10. Wordwarden

Level thresholds should be calibrated after playtesting. They should reward sustained learning without demanding excessive screen time.

### Mastery map

Track proficiency separately for:
- Bible navigation.
- People and relationships.
- Places and geography.
- Narrative chronology.
- Passage context.
- Themes and concepts.
- Evidence and interpretation.
- Practical application.

Use spaced review: when a learner struggles with an objective, the system should offer a different practice activity on that objective later. Review is for learning and XP, not repeatable league points.

### Rewards

- XP unlocks level titles, cosmetic equipment, avatar details and optional journal decorations.
- Achievements recognize learning milestones and improvement.
- Cosmetic items must not improve ranked scores or make questions easier.
- No paid boosts, purchasable competition points or streak penalties.
- Do not encourage compulsive daily play. Missed days should not erase earned progress.

## 5. School-year competition and award scoring

### Separate practice from competition

| Mode | Attempts | Rewards |
|---|---|---|
| Explore / Practice | Unlimited | XP, mastery progress, learning feedback |
| Weekly League Challenge | One official scored attempt per learner per round | League Points |
| Monthly School Checkpoint | Supervised, one official attempt | League Points |
| End-of-year Championship | Supervised, one official attempt | League Points and award eligibility |

A technical failure verified by the system or teacher should allow a controlled replacement attempt. Repeated voluntary retries must not create more points.

### Suggested season scoring model

A season administrator sets the opening and closing dates. The school calendar—not a hard-coded date—determines the final day.

| Scored component | Maximum | Weight |
|---|---:|---:|
| Best 20 of 24 weekly League Challenges (up to 50 each) | 1,000 | 50% |
| Six monthly supervised checkpoints (up to 100 each) | 600 | 30% |
| End-of-year supervised Championship | 400 | 20% |
| **Total** | **2,000** | **100%** |

This is a proposed starting model and should be piloted with teachers before being declared official. Best-of-24 scoring allows a limited number of absences, illness or access disruptions without forcing students to grind to catch up.

No speed bonus should affect prize points. The window should be long enough for different reading speeds and reasonable access constraints.

### Age and grade fairness

Do not compare a younger primary-school learner and an older secondary-school learner using an unadjusted raw total.

Use separate divisions, for example:
- Primary.
- Lower Secondary.
- Upper Secondary.

The school must define the exact grade bands. Each division receives its own age-appropriate question bank and equivalent scoring blueprint. If an overall award is desired, calculate it from normalized division performance using a transparent method approved before the season starts. Do not create a surprise formula at the end.

### Tie-break rules

Publish tie-breaks before the competition:
1. Highest score on the supervised Championship.
2. Highest supervised checkpoint total.
3. Highest mastery breadth across the published learning objectives.
4. If still tied, a supervised tie-break round with equivalent randomized forms.

Do not use fastest completion time as a tie-breaker.

### Leaderboard policy

- Show aliases or school-approved display names, not full legal names.
- Separate leaderboards by division.
- Publish only the information needed to understand rankings.
- Do not show individual answer histories, personal details or chat.
- Keep final standings provisional until the audit and teacher review period closes.
- Establish an appeal window before awarding prizes.

## 6. AI and cheating resistance

No online assessment can be guaranteed to be AI-proof if the learner can send the visible prompt to another device or person. Random questions help reduce copying and memorized answer sharing, but they do not prevent outside assistance.

The design must therefore combine randomized assessment, secure scoring and supervised evidence.

### Ranked challenge safeguards

- One official attempt per round.
- A question form generated for that learner and bound to a server-side session.
- Forward-only progression where appropriate; do not allow learners to browse an entire answer sheet before beginning.
- Correct answers and scoring rules remain on the server.
- No client-side award of competition points.
- Option order, question order and approved scenario details vary.
- No answer key or detailed feedback until the round closes.
- Server timestamps, rate limits and attempt limits.
- Audit for repeated answer patterns, impossible timing or suspiciously synchronized attempts.
- An audit flag triggers human review; it does not automatically prove cheating or disqualify a child.

### Stronger proof of learning

- Monthly teacher-supervised challenges.
- Classroom pair / group activities in which each learner must contribute an answer or explanation.
- Short oral follow-up questions for a sample of prize-eligible learners.
- End-of-year supervised Championship.
- Practical tasks where students must navigate a passage, identify evidence and apply it to a new scenario.

Do not depend on AI-detection scores, webcams, invasive monitoring or keystroke logging. These are not reliable substitutes for good assessment design and are inappropriate as the default for a children's learning game.

Practice mode can explicitly teach responsible AI use. The rules for the ranked competition should clearly state when outside assistance is not allowed.

## 7. Backend and authoritative scoring architecture

The existing browser implementation currently stores game progression in localStorage. That is acceptable for a prototype but not for a prize-bearing competition. Browser-local values can be edited; they cannot be the official source of points.

Use Supabase Postgres, Authentication, Row Level Security and server-side Edge Functions / database functions.

### Proposed tables

- seasons
- divisions
- schools
- classes
- participants
- consents
- question_items
- question_variants
- challenge_blueprints
- challenge_sessions
- challenge_responses
- attempts
- xp_ledger
- season_points_ledger
- mastery_records
- teacher_checkpoints
- teacher_reviews
- leaderboard_snapshots
- audit_flags
- award_decisions

### Server-side operations

- start-ranked-challenge: validates eligibility, checks attempts, selects the blueprint and creates the randomized session.
- submit-challenge-response: accepts the response and validates it against the private answer key.
- complete-ranked-challenge: closes the attempt and calculates official points.
- award-learning-xp: writes an XP event for practice / mastery activity.
- get-learner-progress: returns the learner's own progress.
- get-division-leaderboard: returns approved public aliases and totals only.
- create-supervised-checkpoint: creates a teacher-controlled event.
- review-flagged-attempt: records a human review decision.

### Security rules

- The client sends answers; the server decides whether they are correct and how many points are awarded.
- Correct answers and scoring logic must never be bundled in the public browser files.
- Enable Row Level Security on exposed tables and test both allowed and denied operations.
- Students can see their own learning records; teachers can see only their assigned classes; administrators manage seasons and awards.
- Keep service secrets on the server.
- Use immutable ledgers for XP and League Points; do not let a client directly edit totals.
- Every adjustment has an actor, reason and audit record.

## 8. Child safety and school governance

Because this is intended for children and students:
- Collect the minimum data required to run classes and award prizes.
- Prefer school-issued participant codes and display aliases.
- Do not collect home addresses, precise locations or unnecessary birth-date data.
- No public chat, direct messages or open user-generated profiles in the initial release.
- Provide clear parent / school notices and consent workflows as applicable.
- Separate educational progress data from prize fulfilment information.
- Define how long competition records are retained and when they are deleted.
- Provide an educator review and appeal process.
- Offer an offline or supervised alternative where a learner lacks reliable home internet.
- Avoid streak penalties and excessive engagement prompts.

The exact privacy and consent requirements must be checked against the countries and schools where the service will operate. COPPA may apply to services directed to or knowingly collecting personal information from U.S. children under 13. Local Antiguan and school requirements must also be reviewed before enrolment. The FTC describes requirements around notice, parental consent, access/deletion and data security; school consent is limited to the educational context and not unrelated commercial use.

## 9. Educator administration

A teacher / administrator dashboard should allow authorized staff to:
- Create seasons and set the school-year dates.
- Configure grade divisions.
- Enrol classes using roster codes.
- Assign or approve curriculum units.
- Schedule weekly and supervised rounds.
- Review lesson coverage and question approvals.
- View class-level learning gaps.
- Audit flagged attempts.
- Verify prize eligibility and finalize standings.
- Export the approved final results.

Teachers should be able to see what a learner needs to learn next, not merely who is winning.

## 10. Content quality and review workflow

Bible questions must be authored and reviewed, not improvised at runtime.

Each item should pass:
1. Biblical accuracy check.
2. Passage context check.
3. Age / reading-level review.
4. Learning-objective tagging.
5. Answer and distractor validation.
6. Difficulty review.
7. Translation / copyright review.
8. Final approval by the designated content editor.

The game should clearly label the translation used. Any translation beyond public-domain material needs a permissions review.

## 11. Implementation phases

### Phase A — Product and content design
- Confirm age / grade divisions.
- Confirm the school-year dates and award rules.
- Build the learning-objective map.
- Design the question data format and randomized blueprints.
- Have educators approve the initial assessment bank.

### Phase B — Secure competition foundation
- Configure authentication and school roles.
- Build database migrations and RLS policies.
- Implement server-generated challenge sessions.
- Implement server-side scoring and immutable points ledgers.
- Build leaderboard snapshots and audit records.

### Phase C — Learning and interaction systems
- Implement practice, XP and level progression.
- Implement mastery records and spaced review.
- Add Scripture navigation, chronology, evidence, map and scenario interactions.
- Integrate the interaction framework into the six game regions.

### Phase D — Pilot
- Test with a small supervised group.
- Check difficulty balance across grade divisions.
- Review question exposure and repeat rates.
- Test low-bandwidth and shared-device situations.
- Collect teacher and learner feedback.
- Validate that points cannot be altered from the client.

### Phase E — School-year season
- Publish official rules before opening.
- Freeze the scoring blueprint for the season.
- Monitor question-bank exposure.
- Run scheduled weekly and supervised challenges.
- Audit and review before final awards.

## 12. Acceptance criteria

The competition is not ready for a prize-bearing season until:

- A learner cannot award themselves points from browser tools or local storage.
- Every ranked attempt is server-generated and server-scored.
- The correct answer key is not exposed to the game client.
- No learner can earn League Points by replaying practice challenges.
- Every division follows an equivalent question blueprint.
- Item exposure and same-student repetition are tracked.
- Supervised checkpoints and the final tie-break process work.
- Teachers can review disputed or flagged attempts.
- Learner aliases protect students on public leaderboards.
- School-year dates and published rules are configurable and auditable.
- The complete system has passed a supervised pilot.

## Immediate recommendation

Start with Phase A and Phase B, not with adding hundreds of random questions to the current browser code. The present Quest.js contains four fixed guardian puzzles and a three-question final review; the current game is not yet structured to run a fair school-year competition. Build the item bank, assessment blueprint and secure scoring service first, then connect the new interactive experiences to the regions.
