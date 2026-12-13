import * as Audio from './Audio.js';

export const $=id=>document.getElementById(id);
export const show=id=>$(id).classList.remove('hidden');
export const hide=id=>$(id).classList.add('hidden');
export function toast(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),2600);}
export function dialogue(name,text,role='A VOICE IN THE VALLEY'){ $('dialogueName').textContent=name;$('dialogueText').textContent=text;$('dialogueRole').textContent=role;show('dialogueScreen');}
export function revelation(title,verse,ref,lesson){$('revealTitle').textContent=title;$('revealVerse').textContent='“'+verse+'”';$('revealRef').textContent=ref;$('revealLesson').textContent=lesson;show('revelationScreen');}
export function renderPuzzle(data,{onSolved,onHint}){
 const root=$('puzzleContent'),feedback=$('puzzleFeedback');root.replaceChildren();feedback.textContent='';feedback.className='';
 $('puzzleKicker').textContent=data.kicker;$('puzzleTitle').textContent=data.name||'SCRIPTURE TRIAL';$('puzzleStory').textContent=data.story;
 $('puzzleProgress').textContent=data.type==='review'?'RETRIEVAL PRACTICE':data.type==='match'?'MATCH THE WITNESSES':data.type==='evidence'?'EVIDENCE HUNT · STAGE 1 / 2':'RESTORE THE INSCRIPTION';
 const say=(msg,bad=false)=>{feedback.textContent=msg;feedback.className=bad?'error':'';};
 let wrongAttempts=0, activeQuestion=data, solved=false;
 const registerWrong=msg=>{if(solved)return;wrongAttempts++;Audio.sfx.wrong();say(wrongAttempts>=2&&(activeQuestion?.hint||data.hint)?msg+' HINT: '+(activeQuestion?.hint||data.hint):msg,true);};
 const solve=msg=>{if(solved)return;solved=true;say(msg);Audio.sfx.correct();setTimeout(()=>onSolved(),450);};
 $('hintBtn').onclick=()=>{Audio.sfx.hint();say(activeQuestion?.hint||data.hint||'Look for the clue you discovered nearby.');onHint?.();};
 const correct=value=>{if(value===data.answer)solve('The inscription responds. The truth is restored.');else registerWrong('Not quite. Revisit the clue and try again.');};
 if(data.type==='sequence'||data.type==='unscramble'){
  const prompt=document.createElement('div');prompt.className='puzzle-prompt';prompt.textContent=data.prompt;root.append(prompt);
  const line=document.createElement('div');line.className='answer-line';line.setAttribute('aria-label','Your answer in order');root.append(line);
  const bank=document.createElement('div');bank.className='word-bank';root.append(bank);
  let chosen=[];const words=[...data.words].sort(()=>Math.random()-.5);
  const check=document.createElement('button');check.className='puzzle-option';check.textContent='CHECK THE INSCRIPTION';check.disabled=true;root.append(check);
  const reset=()=>{chosen=[];line.replaceChildren();bank.replaceChildren();check.disabled=true;words.sort(()=>Math.random()-.5).forEach((w,i)=>{const b=document.createElement('button');b.className='word';b.textContent=w;b.onclick=()=>{if(chosen.includes(w))return;chosen.push(w);b.classList.add('selected');const t=document.createElement('span');t.className='word';t.textContent=w;t.title='Click to remove';t.onclick=()=>{chosen=chosen.filter(x=>x!==w);t.remove();b.classList.remove('selected');check.disabled=chosen.length!==data.answer.length;};line.append(t);check.disabled=chosen.length!==data.answer.length;};bank.append(b);});};
  check.onclick=()=>{if(chosen.join('|')===data.answer.join('|'))solve('The inscription responds. The truth is restored.');else registerWrong('The words are true, but their order is not. Try again.');};
  const resetBtn=document.createElement('button');resetBtn.className='puzzle-option';resetBtn.textContent='CLEAR AND REBUILD';resetBtn.onclick=reset;root.append(resetBtn);reset();
 }else if(data.type==='match'){
  const prompt=document.createElement('div');prompt.className='puzzle-prompt';prompt.textContent=data.prompt||'Match each figure to the event or role that belongs to them.';root.append(prompt);
  const grid=document.createElement('div');grid.className='match-grid';root.append(grid);
  const leftCol=document.createElement('div'),rightCol=document.createElement('div');leftCol.className='match-col';rightCol.className='match-col';grid.append(leftCol,rightCol);
  let selected=null;const matched=new Set(),leftButtons=new Map(),total=data.pairs.length;
  const progress=()=>{$('puzzleProgress').textContent='MATCH '+matched.size+' / '+total;};
  data.pairs.forEach(pair=>{
   const button=document.createElement('button');button.type='button';button.className='match-item';button.textContent=pair.left;
   button.onclick=()=>{if(matched.has(pair.left))return;leftButtons.forEach(el=>el.classList.remove('selected'));selected=pair.left;button.classList.add('selected');};
   leftButtons.set(pair.left,button);leftCol.append(button);
  });
  [...data.pairs].sort(()=>Math.random()-.5).forEach(pair=>{
   const button=document.createElement('button');button.type='button';button.className='match-item';button.textContent=pair.right;
   button.onclick=()=>{
    if(!selected||matched.has(pair.left))return;
    if(selected===pair.left){
     matched.add(pair.left);leftButtons.get(pair.left).classList.remove('selected');leftButtons.get(pair.left).classList.add('matched');button.classList.add('matched');selected=null;progress();
     if(matched.size===total)solve('Every connection is supported by the text.');
     else{Audio.sfx.correct();say('Correct connection.');}
    }else{button.classList.remove('shake');void button.offsetWidth;button.classList.add('shake');registerWrong('That connection is not supported by the passages. Try again.');}
   };
   rightCol.append(button);
  });
  progress();
 }else if(data.type==='evidence'){
  const claim=document.createElement('div');claim.className='puzzle-prompt';claim.textContent=data.claim;root.append(claim);
  const options=document.createElement('div');options.className='answer-options';root.append(options);
  const stageTwo=()=>{
   $('puzzleProgress').textContent='EVIDENCE HUNT · STAGE 2 / 2';root.replaceChildren();wrongAttempts=0;
   const prompt=document.createElement('div');prompt.className='puzzle-prompt';prompt.textContent=data.weakPrompt||'Why is this passage a weaker fit for the claim?';root.append(prompt);
   const reasons=document.createElement('div');reasons.className='answer-options';root.append(reasons);
   data.weakReasons.forEach(reason=>{
    const button=document.createElement('button');button.className='puzzle-option';button.textContent=reason.text;
    button.onclick=()=>{if(reason.id===data.correctWeakReasonId)solve(data.weakWhy||'That is the stronger reading of the evidence.');else registerWrong('Look again at what the passage actually claims.');};
    reasons.append(button);
   });
  };
  options.textContent='';
  data.options.forEach(option=>{
   const button=document.createElement('button');button.className='puzzle-option';button.textContent=option.text;
   button.onclick=()=>{
    if(option.id===data.bestId){say(data.bestWhy||'That passage most directly supports the claim.');Audio.sfx.correct();setTimeout(stageTwo,650);}
    else registerWrong('That passage may be true, but it is not the strongest support for this specific claim.');
   };
   options.append(button);
  });
 }else if(data.type==='encounter'){
  let step=0,locked=false;
  const qwrap=document.createElement('div');root.append(qwrap);
  const updateProgress=()=>{$('puzzleProgress').textContent=`STAGE ${Math.min(step+1,data.questions.length)} / ${data.questions.length}`;};
  const advance=message=>{
   if(locked)return;locked=true;Audio.sfx.correct();say(message||'Correct. Your reasoning is supported by Scripture.');
   setTimeout(()=>{
    step++;
    if(step>=data.questions.length){
     locked=true;
     say('The guardian’s challenge is complete. The truth has been restored.');
     Audio.sfx.sealRestored();
     setTimeout(onSolved,650);
    }else{
     locked=false;wrongAttempts=0;draw();
    }
   },650);
  };
  const wrong=message=>{
   if(locked)return;wrongAttempts++;Audio.sfx.wrong();
   const hint=wrongAttempts>=2&&activeQuestion?.hint?' HINT: '+activeQuestion.hint:'';
   say((message||'Not quite. Re-examine the passage and try again.')+hint,true);
  };
  const addPrompt=(text)=>{
   const prompt=document.createElement('div');prompt.className='puzzle-prompt';prompt.textContent=text;qwrap.append(prompt);
  };
  const addChoice=(choices,answer,explanation)=>{
   const opts=document.createElement('div');opts.className='answer-options';
   choices.forEach(choice=>{
    const value=typeof choice==='string'?choice:choice.text;
    const button=document.createElement('button');button.type='button';button.className='puzzle-option';button.textContent=value;
    button.addEventListener('click',()=>{if(value===answer)advance(explanation||activeQuestion.explanation||'That answer is supported by the passage.');else wrong(activeQuestion.incorrect||'That answer does not fit the passage. Check the context and try again.');});
    opts.append(button);
   });qwrap.append(opts);
  };
  const draw=()=>{
   if(step>=data.questions.length)return;
   activeQuestion=data.questions[step];locked=false;qwrap.replaceChildren();updateProgress();
   const q=activeQuestion;
   const meta=document.createElement('div');meta.className='encounter-meta';
   meta.textContent=(q.skill||'SCRIPTURE STUDY').replaceAll('-',' ').toUpperCase()+'  ·  '+(q.difficulty||'FOUNDATIONAL').toUpperCase()+(q.ref?'  ·  '+q.ref:'');
   qwrap.append(meta);addPrompt(q.prompt||q.q||'Examine the Scripture and choose the strongest response.');
   if(q.kind==='sequence'){
    const line=document.createElement('div');line.className='answer-line';line.setAttribute('aria-label','Your answer in order');qwrap.append(line);
    const bank=document.createElement('div');bank.className='word-bank';qwrap.append(bank);
    let chosen=[];const words=[...q.words].sort(()=>Math.random()-.5);
    const check=document.createElement('button');check.type='button';check.className='puzzle-option';check.textContent='CHECK THE ORDER';check.disabled=true;qwrap.append(check);
    const build=()=>{
     bank.replaceChildren();
     words.forEach(word=>{
      const button=document.createElement('button');button.type='button';button.className='word';button.textContent=word;
      button.disabled=chosen.includes(word);
      button.addEventListener('click',()=>{
       if(chosen.includes(word)||locked)return;
       chosen.push(word);const chip=document.createElement('button');chip.type='button';chip.className='word selected';chip.textContent=word;chip.title='Remove this word';
       chip.addEventListener('click',()=>{if(locked)return;chosen=chosen.filter(item=>item!==word);chip.remove();build();check.disabled=chosen.length!==q.answer.length;});
       line.append(chip);button.disabled=true;check.disabled=chosen.length!==q.answer.length;
      });bank.append(button);
     });
    };
    check.addEventListener('click',()=>{if(chosen.join('|')===q.answer.join('|'))advance(q.explanation);else wrong('The ideas are related, but the order is not correct. Try again.');});
    build();
   }else if(q.kind==='match'){
    const grid=document.createElement('div');grid.className='match-grid';qwrap.append(grid);
    const left=document.createElement('div'),right=document.createElement('div');left.className='match-col';right.className='match-col';grid.append(left,right);
    let selected=null;const matched=new Set(),leftButtons=new Map();
    q.pairs.forEach(pair=>{
     const button=document.createElement('button');button.type='button';button.className='match-item';button.textContent=pair.left;
     button.addEventListener('click',()=>{if(locked||matched.has(pair.left))return;leftButtons.forEach(el=>el.classList.remove('selected'));selected=pair.left;button.classList.add('selected');});
     leftButtons.set(pair.left,button);left.append(button);
    });
    [...q.pairs].sort(()=>Math.random()-.5).forEach(pair=>{
     const button=document.createElement('button');button.type='button';button.className='match-item';button.textContent=pair.right;
     button.addEventListener('click',()=>{
      if(locked||!selected)return;
      if(selected===pair.left){
       matched.add(pair.left);leftButtons.get(pair.left).classList.remove('selected');leftButtons.get(pair.left).classList.add('matched');button.classList.add('matched');selected=null;
       say('Correct connection. '+(matched.size===q.pairs.length?'All passages now connect.':'Continue matching the remaining evidence.'));
       Audio.sfx.correct();$('puzzleProgress').textContent=`MATCH ${matched.size} / ${q.pairs.length} · STAGE ${step+1} / ${data.questions.length}`;
       if(matched.size===q.pairs.length)advance(q.explanation||'Each connection is supported by the cited passages.');
      }else wrong('Those two do not belong together. Compare the passages again.');
     });right.append(button);
    });
   }else if(q.kind==='evidence'){
    const options=document.createElement('div');options.className='answer-options';q.options.forEach(option=>{
     const button=document.createElement('button');button.type='button';button.className='puzzle-option';button.textContent=option.text;
     button.addEventListener('click',()=>{
      if(locked)return;
      if(option.id!==q.bestId){wrong('That passage may be true, but it does not provide the strongest evidence for this claim.');return;}
      Audio.sfx.correct();say(q.bestWhy||'This passage directly supports the claim.');
      wrongAttempts=0;
      qwrap.replaceChildren();updateProgress();const meta2=document.createElement('div');meta2.className='encounter-meta';meta2.textContent='EVIDENCE CHECK · '+q.ref;qwrap.append(meta2);
      addPrompt(q.weakPrompt||'Why is this the strongest evidence?');
      const reasons=document.createElement('div');reasons.className='answer-options';q.weakReasons.forEach(reason=>{
       const rb=document.createElement('button');rb.type='button';rb.className='puzzle-option';rb.textContent=reason.text;
       rb.addEventListener('click',()=>{if(reason.id===q.correctWeakReasonId)advance(q.weakWhy||q.explanation);else wrong('Look again at how directly the passage supports the claim.');});
       reasons.append(rb);
      });qwrap.append(reasons);
     });options.append(button);
    });qwrap.append(options);
   }else{
    addChoice(q.choices||[],q.answer,q.explanation);
   }
  };
  draw();
 }else if(data.type==='review'){
  let step=0;const qwrap=document.createElement('div');root.append(qwrap);
  const draw=()=>{const q=data.questions[step];qwrap.replaceChildren();const p=document.createElement('div');p.className='puzzle-prompt';p.textContent=`${step+1}. ${q.q}`;qwrap.append(p);const opts=document.createElement('div');opts.className='answer-options';q.choices.forEach(choice=>{const b=document.createElement('button');b.className='puzzle-option';b.textContent=choice;b.onclick=()=>{if(choice===q.answer){const explanation=q.explanation||'Your answer is supported by the passage.';step++;if(step===data.questions.length){say('Correct. '+explanation);setTimeout(onSolved,650);}else{say('Correct. '+explanation);setTimeout(draw,700);}}else registerWrong(q.hint||'Think back to the Scripture you studied. Check the passage context and try again.');};opts.append(b);});qwrap.append(opts);$('puzzleProgress').textContent=`REVIEW ${step+1} / ${data.questions.length}`;};draw();
 }else{
  const p=document.createElement('div');p.className='puzzle-prompt';p.textContent=data.prompt;root.append(p);
  const opts=document.createElement('div');opts.className='answer-options';data.choices.forEach(choice=>{const b=document.createElement('button');b.className='puzzle-option';b.textContent=choice;b.onclick=()=>correct(choice);opts.append(b);});root.append(opts);
 }
 show('puzzleScreen');
}
export function updateQuest(title,body,restored=0){$('questTitle').textContent=title;$('questBody').textContent=body;$('sealCount').textContent=`${restored} / 4 SEALS`;$('sealRow').querySelectorAll('i').forEach((el,i)=>el.classList.toggle('active',i<restored));}
export function updateVitals(hp,xp){$('healthText').textContent=hp;$('healthBar').style.width=hp+'%';$('xpText').textContent=xp+' XP';$('xpBar').style.width=Math.min(100,xp/4)+'%';}