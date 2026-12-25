/**
 * Segregatornia – Telefony drużyn (dodatek). Na pytania i wybór pojemnika odpowiada cała klasa naraz.
 * W turze liczy się najczęstsza odpowiedź drużyny, która ma kolejkę; pozostałe drużyny zbierają punkty dodatkowe (PTS.vote).
 * Bez pokoju gra działa jak dotąd. Połączenie: js/core/kapi-room.js (kopia modułu CappyRoom, nie zmieniać tutaj).
 */
Object.assign(UI.pl,{
  rTitle:'Telefony drużyn', rOpen:'Otwórz pokój', rHave:'Mam kod pokoju', rShow:'Pokaż kod', rShuffle:'Rozlosuj drużyny',
  rLead:'Uczniowie dołączają kodem albo QR do drużyn z listy. Na każde pytanie odpowiadają wszyscy naraz, także drużyny, które czekają na swoją kolej.',
  rNote:'Telefony dostają losowe pseudonimy, bez imion i kont. Potrzebny jest internet.',
  rChip:(c,n)=>`Kod pokoju ${c}, telefonów: ${n}`, rCodeH:'Dołączanie do pokoju',
  rAsk:n=>`Odpowiada cała klasa. W tej turze liczy się najczęstsza odpowiedź drużyny ${n}.`,
  rMore:'+15 s', rEnd:'Zakończ odpowiadanie', rHere:'Odpowiedz tutaj',
  rTie:'Remis w drużynie. Ustalcie odpowiedź i wybierzcie ją tutaj.', rNone:'Drużyna nie odpowiedziała na telefonach. Wybierzcie odpowiedź tutaj.', rManual:'Drużyna odpowiada na tym ekranie.',
  rRight:(a,b)=>`${a} z ${b} dobrze`, rNoAns:'bez odpowiedzi', rVoted:'dobrze głosowali',
  rSide:p=>`Bezbłędna karta, +${p}:`, rRules:p=>`Z telefonami drużyn: inne drużyny dostają +${p}, gdy dobrze odpowiedzą na wszystkie pytania przy karcie, i +${p} na kontroli za dobry pojemnik.`,
  log_side:(L,p)=>`Bezbłędna karta na telefonach: ${L.map(i=>S.players[i].name).join(', ')} (+${p}).`,
  rPick:'Wybierz drużynę', rChange:'Zmień drużynę', rYour:'Twoja drużyna', rWait:'Czekaj na pytanie. Planszę widać na wspólnym ekranie.',
  rTurn:'Kolej Twojej drużyny', rOther:n=>`Kolej drużyny ${n}. Odpowiadacie o dodatkowe punkty.`,
  rSent:'Odpowiedź wysłana', rSentBin:'Wybór zapisany. Sprawdzi go Kontrola sortowni.', rSentD:'Czekamy na pozostałych.', rMissed:'Tym razem bez odpowiedzi',
  rGood:'Dobrze!', rCorrect:'Poprawna odpowiedź', rMine:(a,b)=>`Kontrola: ${a} z ${b} Twoich wyborów w dobrym pojemniku`, rYou:'Twój wybór',
  rLost:'Brak połączenia, łączę ponownie…', rOver:'Pokój jest zamknięty', rLeave:'Wyjdź z pokoju', rBack:'Wróć do gry'
});
Object.assign(UI.en,{
  rTitle:'Team phones', rOpen:'Open a room', rHave:'I have a room code', rShow:'Show the code', rShuffle:'Shuffle teams',
  rLead:'Students join the teams on the list with a code or QR. Everyone answers every question at once, including teams waiting for their turn.',
  rNote:'Phones get random nicknames, no names or accounts. Internet is needed.',
  rChip:(c,n)=>`Room code ${c}, phones: ${n}`, rCodeH:'Joining the room',
  rAsk:n=>`The whole class answers. This turn, the most common answer of ${n} counts.`,
  rMore:'+15 s', rEnd:'Close answers', rHere:'Answer here',
  rTie:'The team is tied. Agree on an answer and choose it here.', rNone:'The team did not answer on phones. Choose an answer here.', rManual:'The team answers on this screen.',
  rRight:(a,b)=>`${a} of ${b} correct`, rNoAns:'no answers', rVoted:'voted correctly',
  rSide:p=>`Flawless card, +${p}:`, rRules:p=>`With team phones: other teams get +${p} for answering every question on a card correctly, and +${p} at inspection for the right bin.`,
  log_side:(L,p)=>`Flawless card on phones: ${L.map(i=>S.players[i].name).join(', ')} (+${p}).`,
  rPick:'Pick a team', rChange:'Change team', rYour:'Your team', rWait:'Wait for a question. The board is on the shared screen.',
  rTurn:'It’s your team’s turn', rOther:n=>`It’s ${n}’s turn. You are answering for extra points.`,
  rSent:'Answer sent', rSentBin:'Choice saved. The sorting inspection will check it.', rSentD:'Waiting for the others.', rMissed:'No answer this time',
  rGood:'Correct!', rCorrect:'Correct answer', rMine:(a,b)=>`Inspection: ${a} of ${b} of your choices were in the right bin`, rYou:'Your choice',
  rLost:'Connection lost, reconnecting…', rOver:'The room is closed', rLeave:'Leave the room', rBack:'Back to the game'
});
const Room = (()=>{
  const KR = window.CappyRoom, SECS = 45, QUIZ = ['material','polymer','metal','harm','bonus','pool'];
  let host=null, guest=null, timer=0, sent='', ctlN=0;
  function opts(){
    const q=new URLSearchParams(location.search), o={app:'segregatornia',lang:LANG,nicks:'generated'};
    if(!/^https?:$/.test(location.protocol)) o.joinUrl='https://app.cappysoft.pl/Segregatornia/';
    if(/^\d+$/.test(q.get('broker')||'')){ o.brokers=['ws://127.0.0.1:'+q.get('broker')]; o.rtc=false; } // testy: tools/room-test.js
    if(q.has('local')) o.local=true;                                                                      // karty tej samej przeglądarki, bez internetu
    return o;
  }
  const problem = ()=>KR?KR.support():'unsupported';
  const say = e=>toast(KR.errorText(e,LANG));
  const online = ()=>host?host.people.filter(p=>p.online&&!p.pilot):[];
  const ofTeam = i=>online().filter(p=>p.team==='t'+i);

  /* --- prowadzący: pokój, kod, drużyny --- */
  function useHost(r){
    host=r; sent=''; ctlN=(r.state&&r.state.ctl&&r.state.ctl.n)||0;
    r.on('people status',()=>{ chip(); progress(); late(); });
    r.on('vote',progress);
    r.on('closed',()=>setTimeout(()=>finish(false),0));
    r.on('end',()=>{ host=null; clearInterval(timer); if(S&&S.screen!=='setup') render(); else renderSetup(); });
    sync();
  }
  function sync(){
    if(!host) return;
    if(host.round&&(!S||S.phase!=='turn')) host.clearRound();
    const L = S&&S.players ? S.players.map(p=>p.name) : Array.from({length:setup.n},(_,i)=>(setup.names[i]||'').trim()||tr('team',i+1));
    const key=JSON.stringify([L,LANG]); if(key===sent) return; sent=key;
    host.setTeams(L.map((name,i)=>({id:'t'+i,name,color:COLORS[i]})),'choose');
    host.setState({...(host.state||{}),lang:LANG});
  }
  /** Kto nie wybrał drużyny, trafia do najmniejszej. */
  function fill(){ for(const p of online()) if(!p.team){ let b=0; S.players.forEach((_,i)=>{ if(ofTeam(i).length<ofTeam(b).length) b=i; }); host.setTeam(p.id,'t'+b); } }
  const chipIn = ()=>`<b>${esc(host.displayCode)}</b><span>📱 ${online().length}</span>`;
  const chipHTML = ()=>host?`<button class="btn room-chip" data-room="code" aria-label="${esc(tr('rChip',host.displayCode,online().length))}">${chipIn()}</button>`:'';
  function chip(){ const c=$('.room-chip'); if(c&&host){ c.innerHTML=chipIn(); c.classList.toggle('off',host.status!=='connected'); } document.querySelectorAll('[data-phones]').forEach(e=>{ e.textContent=host?'📱 '+ofTeam(+e.dataset.phones).length:''; }); }
  function box(title,fill){
    const r=$('#modal-root'); r.innerHTML=`<div class="ov"><div class="modal" role="dialog" aria-modal="true"><h2>${title}</h2><div class="kr-box"></div><div class="next-row"><button class="btn-main" id="m-close">${tr('close')}</button></div></div></div>`;
    const ui=fill(r.querySelector('.kr-box')); $('#m-close').onclick=()=>{ if(ui&&ui.destroy) ui.destroy(); r.innerHTML=''; };
  }
  const showCode = ()=>box(tr('rCodeH'),el=>KR.ui.host(el,host,{lang:LANG}));
  const showJoin = ()=>box(tr('rHave'),el=>KR.ui.join(el,opts(),{lang:LANG,onJoin:r=>{ $('#modal-root').innerHTML=''; useGuest(r); }}));
  function card(){
    const w=problem();
    return `<section class="box room-card"><h2>${tr('rTitle')}</h2><p>${tr('rLead')}</p>${w?`<p class="est">${esc(KR?KR.errorText(w,LANG):w)}</p>`:''}<div class="start-row">${host?
      `<button class="btn-main" data-room="code">${tr('rShow')}</button><button class="btn" data-room="shuffle">${tr('rShuffle')}</button>`:
      `<button class="btn-main" data-room="open" ${w?'disabled':''}>${tr('rOpen')}</button><button class="btn" data-room="join" ${w?'disabled':''}>${tr('rHave')}</button>`}</div><p class="est">${tr('rNote')}</p></section>`;
  }
  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-room]'); if(!b) return;
    const a=b.dataset.room;
    if(a==='code'){ if(host) showCode(); }
    else if(a==='shuffle') host.shuffleTeams();
    else if(a==='join') showJoin();
    else if(a==='open'){ b.disabled=true; syncNames(); try{ useHost(await KR.create(opts())); if(!S) renderSetup(); showCode(); }catch(err){ b.disabled=false; say(err); } }
  });

  /* --- wspólne pytanie --- */
  const stepKey = ()=>{ const t=S.turn; return [S.round,S.cur,t.si,t.card??t.pq].join(':'); };
  const mine = r=>!!r&&!!S&&!!S.turn&&r.meta&&r.meta.key===stepKey();
  /** Najczęstsza odpowiedź każdej drużyny: {top: id | null (remis lub brak), n, ok(id): ile osób} */
  function count(r){
    const team={}; host.people.forEach(p=>{ if(p.team) team[p.id]=+p.team.slice(1); });
    const T=S.players.map(()=>({n:0,by:{},top:null}));
    for(const id in r.votes||{}){ const x=T[team[id]], v=r.votes[id]; if(x){ x.n++; x.by[v]=(x.by[v]||0)+1; } }
    T.forEach(x=>{ const L=Object.entries(x.by).sort((a,b)=>b[1]-a[1]); if(L.length&&(L.length===1||L[0][1]>L[1][1])) x.top=L[0][0]; });
    return T;
  }
  function open(step){
    fill();
    const t=S.turn, d=step==='bin'?null:quizDef(step), me=P();
    host.clearRound();
    host.openRound({question:d?d.prompt:tr('binQ'), seconds:SECS, allowChange:false, autoClose:true, validate:p=>!!p.team||tr('rPick'),
      options:d?t.ord[step].map((oi,pos)=>({id:String(pos),text:d.opts[oi]})):BIN_ORDER.map(k=>({id:k,text:bn(k)})),
      meta:{key:stepKey(), kind:d?(d.codes?'codes':'quiz'):'bin', card:t.card??null, cur:S.cur, name:me.name}});
  }
  function teamsRow(f){ return `<div class="room-teams">${S.players.map((p,i)=>`<span class="${i===S.cur?'cur':''}"><span class="dot" style="background:${p.color}"></span><span class="pn">${esc(p.name)}</span><b>${f(i)}</b></span>`).join('')}</div>`; }
  function progress(){ const el=$('#room-prog'); if(!el||!host||!mine(host.round)) return; const T=count({votes:(host.round&&host.round.votes)||{}}); el.innerHTML=teamsRow(i=>`${T[i].n} / ${ofTeam(i).length}`); }
  /** Telefony drużyny pojawiły się już w trakcie tury. */
  function late(){ const t=S&&S.phase==='turn'&&S.turn; if(!t||host.round||t.here===t.si||!ofTeam(S.cur).length) return; const step=t.steps[t.si]; if(step==='bin'||(QUIZ.includes(step)&&t.ans[step]===undefined)) renderPanel(); }
  /** Wołane po każdym narysowaniu panelu tury. */
  function panel(){
    clearInterval(timer);
    if(!host||!S||S.phase!=='turn'){ if(host&&host.round) host.clearRound(); return; }
    const t=S.turn, step=t.steps[t.si], st=$('#station'), quiz=QUIZ.includes(step);
    if(step==='control') control(t.ctl,S.round+':'+S.cur);
    if(step!=='bin'&&!quiz){ if(host.round) host.clearRound(); return; }
    if(quiz&&t.ans[step]!==undefined){
      const r=host.round, d=quizDef(step);
      if(mine(r)&&!r.result) host.showResults({correct:String(t.ord[step].indexOf(d.correct)),note:d.expl,tally:false});
      if(t.res&&t.res.si===t.si) st.querySelector('.fb').insertAdjacentHTML('afterend',teamsRow(i=>t.res.T[i][0]?tr('rRight',t.res.T[i][1],t.res.T[i][0]):tr('rNoAns')));
      return;
    }
    if(t.here!==t.si&&online().length) fill();
    if(t.here===t.si||(!mine(host.round)&&!ofTeam(S.cur).length)){ // trwające pytanie zostaje, nawet gdy telefony na chwilę znikną
      if(host.round) host.clearRound();
      if(t.here===t.si) st.querySelector('.hint').insertAdjacentHTML('afterend',`<p class="room-msg" role="status">${tr(t.why)}</p>`);
      return;
    }
    if(!mine(host.round)) open(step);
    if(step==='bin') renderBins(false); else st.querySelectorAll('.opt').forEach(b=>{ b.disabled=true; });
    st.querySelector('.hint').insertAdjacentHTML('afterend',`<div class="room-ask"><p>${esc(tr('rAsk',P().name))}</p><div class="room-bar" id="room-bar"><i></i></div><div id="room-prog"></div>
      <div class="start-row"><button class="btn-main" id="r-end">${tr('rEnd')}</button><button class="btn" id="r-more">${tr('rMore')}</button><button class="btn" id="r-here">${tr('rHere')}</button></div></div>`);
    $('#r-end').onclick=()=>{ host.closeRound(); }; $('#r-more').onclick=()=>host.addTime(15); $('#r-here').onclick=()=>finish(true);
    progress();
    let total=SECS*1000;
    timer=setInterval(()=>{ const b=$('#room-bar'); if(!b||!host) return clearInterval(timer); const left=Math.max(0,host.timeLeft||0); total=Math.max(total,left); b.firstElementChild.style.width=left/total*100+'%'; b.classList.toggle('warn',left<6000); },250);
  }
  /** Koniec odpowiadania: punktuje inne drużyny i zapisuje odpowiedź drużyny z kolejki. */
  function finish(here){
    const r=host&&host.round; if(!S||S.phase!=='turn'||!mine(r)) return;
    const t=S.turn, step=t.steps[t.si], bin=step==='bin'; if(t.here===t.si||(!bin&&t.ans[step]!==undefined)) return;
    const T=count(r), right=bin?CARDS[t.card].bin:String(t.ord[step].indexOf(quizDef(step).correct));
    const good=S.players.map((_,i)=>i).filter(i=>i!==S.cur&&T[i].top===right);
    if(bin) t.v=good; else { t.res={si:t.si,T:T.map(x=>[x.n,x.by[right]||0])}; (t.side=t.side||[]).push(good); }
    const top=T[S.cur].top;
    if(!here&&top!==null) return bin?chooseBin(top):answer(step,t.ord[step][+top]);
    t.here=t.si; t.why=here?'rManual':T[S.cur].n?'rTie':'rNone';
    save(); renderPanel();
  }
  /** Punkty innych drużyn za kartę: wszystkie pytania dobrze. Pojemnik rozlicza dopiero kontrola. */
  function settle(){
    const t=S.turn; if(!t.side||t.sideDone) return;
    t.sideDone=S.players.map((_,i)=>i).filter(i=>t.side.every(L=>L.includes(i)));
    if(t.sideDone.length){ t.sideDone.forEach(i=>{ S.players[i].score+=PTS.vote; }); log(['side',t.sideDone,PTS.vote]); }
  }
  const summary = ()=>{ const L=S.turn.sideDone; return L&&L.length?`<p class="room-side">${tr('rSide',PTS.vote)} ${L.map(pChip).join(' ')}</p>`:''; };
  /** Po kontroli każdy telefon porównuje własne wybory z właściwymi pojemnikami. */
  function control(ctl,key){ if(!host) return; const st=host.state||{}; if(st.ctl&&st.ctl.key===key) return; host.setState({...st,ctl:{n:++ctlN,key,cards:ctl.map(r=>r.c)}}); }

  /* --- telefon ucznia: treść z sieci tylko przez esc(), identyfikatory sprawdzone na listach gry --- */
  function useGuest(room){
    guest=room; document.body.classList.add('is-guest');
    const el=document.createElement('div'); el.id='guest'; document.body.appendChild(el);
    const KEY='segregatornia-tel'; let my={}, msg='', sig='', busyVote=false;
    try{ const d=JSON.parse(sessionStorage.getItem(KEY)||'{}'); if(d.id===room.id) my=d.my||{}; }catch(e){}
    const store=()=>{ try{ sessionStorage.setItem(KEY,JSON.stringify({id:room.id,my})); }catch(e){} };
    const teamNo=()=>{ const m=/^t([0-5])$/.exec((room.me&&room.me.team)||''); return m&&(room.teams||[])[+m[1]]?+m[1]:-1; };
    const cardOf=id=>Number.isInteger(id)&&CARDS[id]?C(id):null;
    const optText=(o,kind)=>kind==='bin'?(BINS[o.id]?binChip(o.id):''):kind==='codes'&&/^[1-7]$/.test(o.text)?tri(+o.text):`<span>${esc(o.text)}</span>`;
    function draw(){
      const s=room.state||{}, r=room.round, st=room.status, T=(room.teams||[]).slice(0,COLORS.length), i=teamNo(), over=['ended','kicked','left','replaced'].includes(st);
      const now=JSON.stringify([s,r,room.me,T,st,msg,busyVote]); if(now===sig) return; sig=now;
      if(s.lang==='pl'||s.lang==='en'){ LANG=s.lang; document.documentElement.lang=LANG; }
      const pick=()=>`<h1>${tr('rPick')}</h1><div class="g-list">${T.map((x,k)=>`<button class="g-team" data-team="${k}" style="--pc:${COLORS[k]}">${esc(x.name)}</button>`).join('')}</div>`;
      const m=(r&&r.meta)||{}, c=cardOf(m.card), dis=busyVote?'disabled':'';
      const head=c?`<div class="g-card"><span aria-hidden="true">${c.icon}</span><div><b>${esc(c.name)}</b><p>${esc(c.desc)}</p></div></div>`:'';
      let b;
      if(over) b=`<h1>${st==='replaced'?esc(KR.errorText('replaced',LANG)):tr('rOver')}</h1>`;
      else if(i<0) b=pick();
      else if(r&&r.open&&!r.voted) b=`<p class="g-turn">${m.cur===i?tr('rTurn'):esc(tr('rOther',m.name||''))}</p>${head}<h1>${esc(r.question)}</h1><div class="g-list ${m.kind==='bin'?'g-bins':m.kind==='codes'?'g-codes':''}">${r.options.map(o=>`<button class="g-ans" data-v="${esc(o.id)}" ${dis}>${optText(o,m.kind)}</button>`).join('')}</div>`;
      else if(r&&r.open){ const o=r.options.find(o=>o.id===String(r.mine)); b=`${head}<h1>${m.kind==='bin'?tr('rSentBin'):tr('rSent')}</h1>${o?`<p>${tr('rYou')}: ${optText(o,m.kind)}</p>`:''}<p>${tr('rSentD')}</p>`; }
      else if(r&&r.result&&m.kind!=='bin'){ const o=r.options.find(o=>o.id===r.result.correct), ok=r.voted&&String(r.mine)===r.result.correct;
        b=`${head}<div class="fb ${r.voted?(ok?'ok':'no'):''}"><h1>${r.voted?(ok?tr('rGood'):tr('bad')):tr('rMissed')}</h1><p><b>${tr('rCorrect')}: ${o?optText(o,m.kind):''}</b></p><p>${esc(r.result.note||'')}</p></div>`; }
      else b=`<h1>${tr('rYour')}: ${esc(T[i].name)}</h1><p>${tr('rWait')}</p>${check(s.ctl)}<details><summary>${tr('rChange')}</summary>${pick()}</details>`;
      el.innerHTML=`<header class="g-top" style="--pc:${i<0?'var(--belt)':COLORS[i]}"><b>${i<0?'Segregatornia':esc(T[i].name)}</b><span>${esc((room.me&&room.me.nick)||'')}</span></header><main>${st==='reconnecting'?`<p class="room-msg" role="status">${tr('rLost')}</p>`:''}${msg?`<p class="g-err" role="alert">${esc(msg)}</p>`:''}${b}</main>
        <footer><button class="btn" data-leave>${over?tr('rBack'):tr('rLeave')}</button><a href="https://cappysoft.pl" target="_blank" rel="noopener">© 2026 CappySoft.pl</a></footer>`;
    }
    /** własne wybory z kart, które właśnie sprawdziła kontrola */
    function check(ctl){
      if(!ctl||!Array.isArray(ctl.cards)) return '';
      const L=ctl.cards.filter(id=>cardOf(id)&&BINS[my[id]]); if(!L.length) return '';
      const bad=L.filter(id=>my[id]!==CARDS[id].bin);
      return `<section class="g-check"><h2>${tr('rMine',L.length-bad.length,L.length)}</h2>${bad.map(id=>{ const c=C(id); return `<div class="fb no"><b>${c.icon} ${esc(c.name)}</b>${tr('rYou')}: ${binChip(my[id])} · ${tr('correctly')}: ${binChip(c.bin)}<p>${esc(c.why)}</p></div>`; }).join('')}</section>`;
    }
    el.onclick=async e=>{
      const v=e.target.closest('[data-v]'), tm=e.target.closest('[data-team]');
      if(e.target.closest('[data-leave]')){ try{ room.leave(); }catch(err){} try{ sessionStorage.removeItem(KEY); }catch(err){} history.replaceState(null,'',location.pathname+location.search); location.reload(); return; }
      if(!v&&!tm||busyVote) return;
      msg=''; busyVote=true; draw();
      try{ if(v){ const m=room.round.meta, id=v.dataset.v; await room.vote(id); if(m.kind==='bin'){ my[m.card]=id; store(); } } else await room.chooseTeam('t'+tm.dataset.team); }
      catch(err){ msg=KR.errorText(err,LANG); }
      busyVote=false; draw();
    };
    room.on('state me people round status end',draw); draw();
  }
  async function boot(){
    if(problem()) return;
    try{
      const h=await KR.resumeHost(opts()); if(h){
        const d=loadSaved(); // gra i drużyny wracają razem z pokojem
        if(d){ S=d; if(S.phase==='moving'){ S.phase='idle'; S.turn=null; } }
        else if(h.teams.length){ setup.n=h.teams.length; h.teams.forEach((x,i)=>{ setup.names[i]=x.name; }); }
        useHost(h); render(); return;
      }
      const g=await KR.resumeJoin(opts()); if(g) return useGuest(g);
    }catch(e){ say(e); }
    if(KR.parseJoin(location.hash)) showJoin();
  }
  return {card,chipHTML,sync,panel,settle,summary,control,boot,get host(){ return host; },get guest(){ return guest; }};
})();
