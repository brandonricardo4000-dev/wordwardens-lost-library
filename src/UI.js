export const $=id=>document.getElementById(id);
export const show=id=>$(id).classList.remove('hidden');
export const hide=id=>$(id).classList.add('hidden');
export function toast(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),2600);}
export function dialogue(name,text,role='A VOICE IN THE VALLEY'){ $('dialogueName').textContent=name;$('dialogueText').textContent=text;$('dialogueRole').textContent=role;show('dialogueScreen');}
export function revelation(title,verse,ref,lesson){$('revealTitle').textContent=title;$('revealVerse').textContent='“'+verse+'”';$('revealRef').textContent=ref;$('revealLesson').textContent=lesson;show('revelationScreen');}
export function renderPuzzle(data,{onSolved,onHint}){
 const root=$('puzzleContent'),feedback=$('puzzleFeedback');root.replaceChildren();feedback.textContent='';feedback.className='';
 $('puzzleKicker').textContent=data.kicker;$('puzzleTitle').textContent=data.name||'SCRIPTURE TRIAL';$('puzzleStory').textContent=data.story;$('puzzleProgress').textContent=data.type==='review'?'RETRIEVAL PRACTICE':'RESTORE THE INSCRIPTION';
 const say=(msg,bad=false)=>{feedback.textContent=msg;feedback.className=bad?'error':'';};
 $('hintBtn').onclick=()=>{say(data.hint||'Look for the clue you discovered nearby.');onHint?.();};
 const correct=(value)=>{if(value===data.answer){say('The inscription responds. The truth is restored.');setTimeout(()=>onSolved(),450);}else say('Not quite. Revisit the clue and try again.',true);};
 if(data.type==='sequence'||data.type==='unscramble'){
  const prompt=document.createElement('div');prompt.className='puzzle-prompt';prompt.textContent=data.prompt;root.append(prompt);
  const line=document.createElement('div');line.className='answer-line';line.setAttribute('aria-label','Your answer in order');root.append(line);
  const bank=document.createElement('div');bank.className='word-bank';root.append(bank);
  let chosen=[];const words=[...data.words].sort(()=>Math.random()-.5);
  const check=document.createElement('button');check.className='puzzle-option';check.textContent='CHECK THE INSCRIPTION';check.disabled=true;root.append(check);
  const reset=()=>{chosen=[];line.replaceChildren();bank.replaceChildren();check.disabled=true;words.sort(()=>Math.random()-.5).forEach((w,i)=>{const b=document.createElement('button');b.className='word';b.textContent=w;b.onclick=()=>{if(chosen.includes(w))return;chosen.push(w);b.classList.add('selected');const t=document.createElement('span');t.className='word';t.textContent=w;t.title='Click to remove';t.onclick=()=>{chosen=chosen.filter(x=>x!==w);t.remove();b.classList.remove('selected');check.disabled=chosen.length!==data.answer.length;};line.append(t);check.disabled=chosen.length!==data.answer.length;};bank.append(b);});};
  check.onclick=()=>{if(chosen.join('|')===data.answer.join('|')){say('The inscription responds. The truth is restored.');setTimeout(()=>onSolved(),450);}else say('The words are true, but their order is not. Try again.',true);};
  const resetBtn=document.createElement('button');resetBtn.className='puzzle-option';resetBtn.textContent='CLEAR AND REBUILD';resetBtn.onclick=reset;root.append(resetBtn);reset();
 }else if(data.type==='review'){
  let step=0;const qwrap=document.createElement('div');root.append(qwrap);
  const draw=()=>{const q=data.questions[step];qwrap.replaceChildren();const p=document.createElement('div');p.className='puzzle-prompt';p.textContent=`${step+1}. ${q.q}`;qwrap.append(p);const opts=document.createElement('div');opts.className='answer-options';q.choices.forEach(choice=>{const b=document.createElement('button');b.className='puzzle-option';b.textContent=choice;b.onclick=()=>{if(choice===q.answer){const explanation=q.explanation||'Your answer is supported by the passage.';step++;if(step===data.questions.length){say('Correct. '+explanation);setTimeout(onSolved,650);}else{say('Correct. '+explanation);setTimeout(draw,700);}}else say(q.hint||'Think back to the Scripture you studied. Check the passage context and try again.',true);};opts.append(b);});qwrap.append(opts);$('puzzleProgress').textContent=`REVIEW ${step+1} / ${data.questions.length}`;};draw();
 }else{
  const p=document.createElement('div');p.className='puzzle-prompt';p.textContent=data.prompt;root.append(p);
  const opts=document.createElement('div');opts.className='answer-options';data.choices.forEach(choice=>{const b=document.createElement('button');b.className='puzzle-option';b.textContent=choice;b.onclick=()=>correct(choice);opts.append(b);});root.append(opts);
 }
 show('puzzleScreen');
}
export function updateQuest(title,body,restored=0){$('questTitle').textContent=title;$('questBody').textContent=body;$('sealCount').textContent=`${restored} / 4 SEALS`;$('sealRow').querySelectorAll('i').forEach((el,i)=>el.classList.toggle('active',i<restored));}
export function updateVitals(hp,xp){$('healthText').textContent=hp;$('healthBar').style.width=hp+'%';$('xpText').textContent=xp+' XP';$('xpBar').style.width=Math.min(100,xp/4)+'%';}