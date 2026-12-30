const VERSION = 'v2';
let theme = localStorage.getItem('flip7-theme')||'dark';
function applyTheme(){
  document.documentElement.dataset.theme=theme;
  document.querySelector('meta[name=theme-color]').content=theme==='light'?'#f4f2fb':'#070914';
  document.getElementById('menuThemeBtn').textContent=`🌓 Tema: ${theme==='light'?'claro':'escuro'}`;
}
function toggleTheme(){theme=theme==='light'?'dark':'light';localStorage.setItem('flip7-theme',theme);applyTheme();}
const STORAGE_KEY = 'flip7-spa-v3-fixed';
const colors = ['#ffcc00','#8a3ffc','#ff7426','#2583ff','#e9499c','#24c45a','#b0b7c9'];
let state = loadState();
let roundDraft = {};
let lastFeedback = null;
let current = 'players';
const LAYOUTS={auto:'automática',portrait:'retrato',landscape:'paisagem'};
let layout=localStorage.getItem('flip7-layout')||'auto';
function applyLayout(){
  document.getElementById('menuLayoutBtn').textContent=`📱 Orientação: ${LAYOUTS[layout]}`;
  try{ if(layout==='auto') screen.orientation?.unlock?.(); else screen.orientation?.lock?.(layout)?.catch(()=>{}); }catch(e){}
}
function cycleLayout(){
  const k=Object.keys(LAYOUTS);
  layout=k[(k.indexOf(layout)+1)%k.length];
  localStorage.setItem('flip7-layout',layout);
  applyLayout();
  if(layout==='landscape'&&innerWidth<700) alert('Gire o aparelho para ver o placar em paisagem.');
  go(current);
}
let wakeLock = null;
let keepAwake = localStorage.getItem('flip7-awake') !== 'off';
const wide = matchMedia('(orientation: landscape) and (min-width: 900px)');
state.players.forEach((p,i)=>{p.color=p.color||colors[i%colors.length];});

async function applyWakeLock(){
  try{
    if(keepAwake && !wakeLock && 'wakeLock' in navigator && document.visibilityState==='visible'){
      wakeLock=await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release',()=>{wakeLock=null;updateAwake();});
    }else if(!keepAwake && wakeLock){await wakeLock.release();}
  }catch(e){}
  updateAwake();
}
function updateAwake(){
  const text=!('wakeLock' in navigator)?'não suportada':!keepAwake?'desligada':wakeLock?'ligada':'toque para ativar';
  document.getElementById('menuAwakeBtn').textContent=`☀️ Tela sempre acesa: ${text}`;
  document.getElementById('awakeBtn').classList.toggle('on',!!wakeLock);
}
function toggleAwake(){
  keepAwake=!(keepAwake && wakeLock);
  localStorage.setItem('flip7-awake',keepAwake?'on':'off');
  applyWakeLock();
}
function movePlayer(i,step){
  const j=i+step;
  if(j<0||j>=state.players.length)return;
  [state.players[i],state.players[j]]=[state.players[j],state.players[i]];
  saveState();renderPlayers();
}
function removePlayer(p){
  if(state.history.length && !confirm(`Remover ${p.name} da partida? Os pontos continuam no histórico.`))return;
  if(dealer()===p) state.dealer=nextAfter(p).id;
  state.players=state.players.filter(x=>x.id!==p.id);
  if(state.history.some(r=>p.id in r.scores)) state.removed.push(p);
  saveState();renderPlayers();
}

function defaultState(){return {players:[],started:false,round:1,history:[],champions:[],removed:[],past:[],dealer:null,gameEnded:false};}
function loadState(){try{return {...defaultState(), ...(JSON.parse(localStorage.getItem(STORAGE_KEY))||{})};}catch(e){return defaultState();}}
function saveState(){localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); updateRoundPill();}
function uid(){return crypto?.randomUUID ? crypto.randomUUID() : String(Date.now()+Math.random());}
function scoreOf(id){return state.history.reduce((sum,r)=>sum+(Number(r.scores[id])||0),0);}
function sortedPlayers(){return [...state.players].sort((a,b)=>scoreOf(b.id)-scoreOf(a.id));}
function roundNumber(){return state.history.length+1;}
function leaders(){const top=sortedPlayers()[0]; return top&&scoreOf(top.id)>=200?state.players.filter(p=>scoreOf(p.id)===scoreOf(top.id)):[];}
function championCandidate(){const l=leaders(); return l.length===1?l[0]:null;}
function dealer(){return state.players.find(p=>p.id===state.dealer)||state.players[0];}
function nextAfter(p){const i=state.players.indexOf(p); return state.players[(i+1)%state.players.length];}
const CARDS='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="6" width="11" height="15" rx="2" transform="rotate(-10 8 13)"/><rect x="10" y="4" width="11" height="15" rx="2" transform="rotate(10 15 11)"/></svg>';
function badge(p){return dealer()&&dealer().id===p.id?`<small class="dealer">${CARDS} Dá as cartas</small>`:'';}
function tiedTop(){const top=sortedPlayers()[0]; return top?state.players.filter(p=>scoreOf(p.id)===scoreOf(top.id)):[];}
const isBust=(r,id)=>r.busts?!!r.busts[id]:r.scores[id]===0;
function escapeHtml(s){return String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]));}
function formatDate(iso){return new Intl.DateTimeFormat('pt-BR').format(new Date(iso));}
function updateRoundPill(){document.getElementById('roundPill').textContent = `Rodada ${roundNumber()}`;}

function go(screen){
  const split=state.started && (layout==='landscape'?innerWidth>=700:layout==='auto'&&wide.matches);
  if(split && screen==='ranking') screen='round';
  current=screen;
  document.querySelector('.app').classList.toggle('split',split);
  if(split) renderRanking();
  document.getElementById('startGameBtn').textContent=state.started?'✓ Voltar ao placar':'▶ Iniciar partida';
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
  document.getElementById(screen).classList.add('active');
  document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('active', b.dataset.go===screen));
  if(screen==='ranking') renderRanking();
  if(screen==='players') renderPlayers();
  if(screen==='round') renderRoundInputs();
  if(screen==='history') renderHistory();
  if(screen==='champions') renderChampions();
  if(screen==='stats') renderStats();
}

function renderPlayers(){
  const list=document.getElementById('playersList');
  list.innerHTML='';
  if(!state.players.length){list.innerHTML='<p class="helper">Nenhum participante ainda.</p>';return;}
  state.players.forEach((p,i)=>{
    const row=document.createElement('div');
    row.className='player-row';
    row.innerHTML=`<div class="avatar" style="background:${p.color}">●</div><span>${escapeHtml(p.name)}</span><button class="up deal ${badge(p)?'on':''}" aria-label="dá as cartas">${CARDS}</button><button class="mv-up" aria-label="subir">↑</button><button class="down" aria-label="descer">↓</button><button class="del" aria-label="remover">×</button>`;
    row.querySelector('.deal').onclick=()=>{state.dealer=p.id;saveState();renderPlayers();};
    row.querySelector('.mv-up').onclick=()=>movePlayer(i,-1);
    row.querySelector('.down').onclick=()=>movePlayer(i,1);
    row.querySelector('.del').onclick=()=>removePlayer(p);
    list.appendChild(row);
  });
}

function renderRanking(){
  const list=document.getElementById('rankingList');
  list.innerHTML='';
  document.getElementById('rankFinishBtn').classList.toggle('hidden',!championCandidate()||state.gameEnded);
  document.querySelector('#ranking .title-block p').textContent=leaders().length>1?'🤝 Empate! Joguem mais uma rodada.':'Primeiro a 200 pontos vence.';
  if(!state.players.length){list.innerHTML='<p class="helper">Adicione participantes para começar.</p>';return;}
  const ranked=sortedPlayers(), top=scoreOf(ranked[0].id);
  ranked.forEach(p=>{
    const s=scoreOf(p.id), diff=s-200, pos=1+ranked.filter(x=>scoreOf(x.id)>s).length;
    const card=document.createElement('div');
    card.className='rank-card '+(state.history.length&&s===top?'leader':'');
    card.innerHTML=`
      <div class="pos">${pos}</div>
      <div class="avatar" style="background:${p.color}">●</div>
      <div class="rank-name">${escapeHtml(p.name)}${badge(p)}</div>
      <div class="rank-score">${s}<small>(${diff>=0?`+${diff}`:diff})</small></div>`;
    list.appendChild(card);
  });
}

function renderRoundInputs(){
  document.getElementById('roundSubtitle').textContent=`Rodada ${roundNumber()}`;
  const box=document.getElementById('roundInputs');
  box.innerHTML='';
  state.players.forEach(p=>{
    roundDraft[p.id]=roundDraft[p.id]||{points:'',bust:false};
    const row=document.createElement('div');
    row.className='round-line';
    row.innerHTML=`
      <div class="avatar" style="background:${p.color}">●</div>
      <div class="round-name">${escapeHtml(p.name)}${badge(p)}</div>
      <input inputmode="numeric" pattern="[0-9]*" placeholder="0" />
      <button class="bomb" aria-label="estourou">💣</button>`;
    const input=row.querySelector('input');
    const bomb=row.querySelector('.bomb');
    input.value=roundDraft[p.id].points;
    input.disabled=roundDraft[p.id].bust;
    bomb.classList.toggle('active',roundDraft[p.id].bust);
    input.oninput=()=>{roundDraft[p.id].points=input.value;if(input.value && Number(input.value)>0){roundDraft[p.id].bust=false;bomb.classList.remove('active');}};
    bomb.onclick=()=>{roundDraft[p.id].bust=!roundDraft[p.id].bust;bomb.classList.toggle('active',roundDraft[p.id].bust);input.disabled=roundDraft[p.id].bust;input.value=roundDraft[p.id].bust?'0':'';roundDraft[p.id].points=input.value;};
    box.appendChild(row);
  });
}

function saveRound(){
  if(!state.players.length)return;
  const beforeLeader=sortedPlayers()[0];
  const scores={};
  state.players.forEach(p=>{const d=roundDraft[p.id]||{};scores[p.id]=d.bust?0:Math.max(0,Number(d.points)||0);});
  const busts={};
  state.players.forEach(p=>{const d=roundDraft[p.id]||{};busts[p.id]=!!d.bust;});
  const d=dealer();
  state.history.push({round:roundNumber(),date:new Date().toISOString(),scores,busts,dealer:d.id});
  state.dealer=nextAfter(d).id;
  roundDraft={};
  saveState();
  const afterLeader=sortedPlayers()[0];
  const champ=championCandidate();
  if(leaders().length>1){
    lastFeedback={type:'tie',player:afterLeader,score:scoreOf(afterLeader.id)};
  }else if(champ){
    lastFeedback={type:'champion',player:champ,score:scoreOf(champ.id)};
  }else if(tiedTop().length>1){
    lastFeedback={type:'leadTie',player:afterLeader,score:scoreOf(afterLeader.id)};
  }else if(beforeLeader && afterLeader && beforeLeader.id!==afterLeader.id){
    lastFeedback={type:'newLeader',player:afterLeader,score:scoreOf(afterLeader.id)};
  }else{
    lastFeedback={type:'sameLeader',player:afterLeader,score:scoreOf(afterLeader.id)};
  }
  renderFeedback();
  go('feedback');
}

function renderFeedback(){
  const title=document.getElementById('feedbackTitle');
  const text=document.getElementById('feedbackText');
  const card=document.getElementById('feedbackCard');
  const finish=document.getElementById('finishGameBtn');
  const p=lastFeedback.player;
  const tie=lastFeedback.type==='tie'||lastFeedback.type==='leadTie';
  const names=tie?tiedTop().map(x=>x.name):[p.name];
  document.getElementById('feedback').classList.toggle('gold',lastFeedback.type==='champion');
  if(lastFeedback.type==='leadTie'){
    document.getElementById('feedbackIcon').textContent='🤝';
    title.textContent='Empate na liderança!';
    text.textContent=`${names.join(' e ')} estão empatados.`;
    finish.classList.add('hidden');
  } else if(lastFeedback.type==='tie'){
    document.getElementById('feedbackIcon').textContent='🤝';
    title.textContent='Empate!';
    text.textContent=`${leaders().map(x=>x.name).join(' e ')} empataram. Joguem mais uma rodada.`;
    finish.classList.add('hidden');
  } else if(lastFeedback.type==='champion'){
    document.getElementById('feedbackIcon').textContent='🏆';
    title.textContent='Temos um campeão!';
    text.textContent='Maior pontuação acima de 200 é campeã.';
    finish.classList.remove('hidden');
  } else if(lastFeedback.type==='newLeader'){
    document.getElementById('feedbackIcon').textContent='👑';
    title.textContent='Nova liderança!';
    text.textContent=`${p.name} assumiu o primeiro lugar.`;
    finish.classList.add('hidden');
  } else {
    document.getElementById('feedbackIcon').textContent='👑';
    title.textContent='Líder mantido!';
    text.textContent=`${p.name} continua na liderança.`;
    finish.classList.add('hidden');
  }
  card.innerHTML=`<div class="big-name">${escapeHtml(names.join(' e '))}</div><div class="big-score">${lastFeedback.score}</div><div>pontos</div>`;
}

function finishGame(){
  const champ=championCandidate();
  if(!champ)return;
  state.champions.unshift({id:uid(),playerName:champ.name,score:scoreOf(champ.id),date:new Date().toISOString(),round:state.history.length});
  state.gameEnded=true;
  saveState();
  renderChampions();
  go('champions');
}

function renderHistory(){
  const table=document.getElementById('historyTable');
  if(!state.history.length){table.innerHTML='<tr><td>Nenhuma rodada salva.</td></tr>';return;}
  const players=[...state.players,...state.removed];
  const header=`<tr><th>Rodada</th>${players.map(p=>`<th>${escapeHtml(p.name)}</th>`).join('')}</tr>`;
  const body=[...state.history].reverse().map(r=>`<tr data-round="${r.round}"><td>${r.round} ✎</td>${players.map(p=>`<td>${isBust(r,p.id)?'💣':(r.scores[p.id]??'–')}</td>`).join('')}</tr>`).join('');
  const foot=`<tr><th>Total</th>${players.map(p=>`<th>${scoreOf(p.id)}</th>`).join('')}</tr>`;
  table.innerHTML=header+body+foot;
  table.querySelectorAll('[data-round]').forEach(tr=>tr.onclick=()=>openEdit(Number(tr.dataset.round)));
}

function named(r){
  const o={scores:{},busts:{}};
  [...state.players,...state.removed].forEach(p=>{if(p.id in r.scores){o.scores[p.name]=r.scores[p.id];o.busts[p.name]=isBust(r,p.id);}});
  return o;
}
function renderStats(){
  const all=[...state.past,...state.history.map(named)], t={};
  all.forEach(r=>Object.keys(r.scores).forEach(n=>{const s=t[n]=t[n]||{n:0,sum:0,best:0,bust:0};s.n++;s.sum+=r.scores[n];s.best=Math.max(s.best,r.scores[n]);s.bust+=r.busts[n]?1:0;}));
  document.getElementById('statsTable').innerHTML=Object.keys(t).length?'<tr><th>Jogador</th><th>Vitórias</th><th>Melhor</th><th>Média</th><th>💣</th></tr>'+Object.entries(t).map(([n,s])=>`<tr><td>${escapeHtml(n)}</td><td>${state.champions.filter(c=>c.playerName===n).length}</td><td>${s.best}</td><td>${Math.round(s.sum/s.n)}</td><td>${s.bust}</td></tr>`).join(''):'<tr><td>Nenhuma rodada salva.</td></tr>';
}
let editing=null;
function openEdit(n){
  if(state.gameEnded){alert('Partida encerrada. Não é possível corrigir rodadas.');return;}
  editing=state.history.find(r=>r.round===n);
  document.getElementById('editTitle').textContent=`Corrigir rodada ${n}`;
  document.getElementById('editRows').innerHTML=[...state.players,...state.removed].filter(p=>p.id in editing.scores).map(p=>`<div class="edit-row" data-id="${p.id}"><span>${escapeHtml(p.name)}</span><input type="number" min="0" inputmode="numeric" value="${editing.scores[p.id]}"><label>💣<input type="checkbox" class="b" ${isBust(editing,p.id)?'checked':''}></label></div>`).join('');
  document.querySelectorAll('.edit-row').forEach(row=>{
    const b=row.querySelector('.b'), inp=row.querySelector('input[type=number]');
    inp.disabled=b.checked;
    b.onchange=()=>{inp.disabled=b.checked;if(b.checked)inp.value=0;};
  });
  document.getElementById('editPanel').classList.remove('hidden');
}
function closeEdit(){document.getElementById('editPanel').classList.add('hidden');}
function saveEdit(){
  editing.busts=editing.busts||Object.fromEntries(Object.keys(editing.scores).map(id=>[id,editing.scores[id]===0]));
  document.querySelectorAll('.edit-row').forEach(row=>{
    const id=row.dataset.id, bust=row.querySelector('.b').checked;
    editing.busts[id]=bust;
    editing.scores[id]=bust?0:Math.max(0,Number(row.querySelector('input[type=number]').value)||0);
  });
  saveState();closeEdit();go('history');
}
function renderChampions(){
  const box=document.getElementById('championsList');
  box.innerHTML='';
  if(!state.champions.length){box.innerHTML='<p class="helper">Nenhuma partida finalizada ainda.</p>';return;}
  state.champions.forEach((c,i)=>{
    const div=document.createElement('div');
    div.className='champ-card '+(i===0?'first':'');
    div.innerHTML=`<div class="medal">${i===0?'🏆':(i+1)+'º'}</div><div><div class="champ-name">${escapeHtml(c.playerName)}</div><div class="champ-meta">${formatDate(c.date)} · Rodada ${c.round}</div></div><div class="champ-score">${c.score}</div>`;
    box.appendChild(div);
  });
}

function newGame(keepPlayers=true){
  state.past.push(...state.history.map(named));
  state.history=[];
  state.removed=[];
  roundDraft={};
  state.started=keepPlayers && state.players.length>0;
  state.gameEnded=false;
  saveState();
  closeMenu();
  go(state.started?'ranking':'players');
}

function clearScoreData(){
  const champions=state.champions||[];
  const past=[...state.past,...state.history.map(named)];
  state={...defaultState(), champions, past};
  roundDraft={};
  lastFeedback=null;
  saveState();
  closeMenu();
  go('players');
}

async function openAbout(){
  closeMenu();
  document.getElementById('aboutPanel').classList.remove('hidden');
  document.getElementById('localVersion').textContent=VERSION.replace('v','Versão ');
  const out=document.getElementById('onlineVersion');
  out.textContent='Consultando a versão online…';
  try{
    const r=await fetch('version.json?t='+Date.now(),{cache:'no-store'});
    if(!r.ok)throw new Error();
    const v=(await r.json()).version;
    out.textContent=v===VERSION?`Versão online: ${v}. Você está atualizado.`:`Versão online: ${v}. Feche e abra o app para atualizar.`;
  }catch(e){out.textContent='Não foi possível consultar a versão online. Verifique a internet.';}
}
function openMenu(){document.getElementById('menuPanel').classList.remove('hidden');}
function closeMenu(){document.getElementById('menuPanel').classList.add('hidden');}

function undo(){
  if(!state.history.length)return;
  const last=state.history.pop();
  if(state.players.some(p=>p.id===last.dealer)) state.dealer=last.dealer;
  state.gameEnded=false;
  roundDraft={};
  saveState();
  go('ranking');
}

function addPlayer(){
  const input=document.getElementById('playerNameInput');
  const name=input.value.trim();
  if(!name)return;
  const color=colors.find(c=>!state.players.some(p=>p.color===c))||colors[state.players.length%colors.length];
  state.players.push({id:uid(),name,color});
  input.value='';
  saveState();
  renderPlayers();
}

window.addEventListener('DOMContentLoaded',()=>{
  updateRoundPill();
  document.getElementById('rankFinishBtn').onclick=finishGame;
  document.getElementById('editSaveBtn').onclick=saveEdit;
  document.getElementById('editCancelBtn').onclick=closeEdit;
  document.getElementById('newsBtn').onclick=()=>{document.getElementById('aboutPanel').classList.add('hidden');go('news');};
  document.getElementById('menuLayoutBtn').onclick=cycleLayout;
  addEventListener('resize',()=>{const s=state.started&&(layout==='landscape'?innerWidth>=700:layout==='auto'&&wide.matches);if(s!==document.querySelector('.app').classList.contains('split'))go(current);});
  applyLayout();
  applyTheme();
  document.getElementById('menuThemeBtn').onclick=toggleTheme;
  document.getElementById('menuAboutBtn').onclick=openAbout;
  document.getElementById('aboutCloseBtn').onclick=()=>document.getElementById('aboutPanel').classList.add('hidden');
  document.getElementById('menuPlayersBtn').onclick=()=>{closeMenu();go('players');};
  document.getElementById('menuAwakeBtn').onclick=toggleAwake;
  document.getElementById('awakeBtn').onclick=toggleAwake;
  document.addEventListener('visibilitychange',applyWakeLock);
  document.addEventListener('click',e=>{if(!e.target.closest('#awakeBtn,#menuAwakeBtn'))applyWakeLock();});
  wide.addEventListener('change',()=>go(current));
  applyWakeLock();
  document.getElementById('addPlayerBtn').onclick=addPlayer;
  document.getElementById('playerNameInput').addEventListener('keydown',e=>{if(e.key==='Enter')addPlayer();});
  document.getElementById('startGameBtn').onclick=()=>{if(!state.players.length)return;state.started=true;saveState();go('ranking');};
  document.getElementById('endRoundBtn').onclick=()=>go('round');
  document.getElementById('historyBtn').onclick=()=>go('history');
  document.getElementById('undoBtn').onclick=undo;
  document.getElementById('saveRoundBtn').onclick=saveRound;
  document.getElementById('feedbackRankingBtn').onclick=()=>go('ranking');
  document.getElementById('feedbackHistoryBtn').onclick=()=>go('history');
  document.getElementById('finishGameBtn').onclick=finishGame;
  document.getElementById('championsNewGameBtn').onclick=()=>newGame(true);
  document.getElementById('menuBtn').onclick=openMenu;
  document.getElementById('menuCloseBtn').onclick=closeMenu;
  document.getElementById('menuPanel').addEventListener('click',e=>{if(e.target.id==='menuPanel')closeMenu();});
  document.getElementById('menuNewGameBtn').onclick=()=>newGame(true);
  document.getElementById('menuClearScoreBtn').onclick=()=>{if(confirm('Limpar placar, jogadores e rodadas? O histórico de campeões será mantido.')) clearScoreData();};
  document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.go)));
  if('serviceWorker' in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('./service-worker.js').catch(()=>{}));}
  go(state.started?'ranking':'players');
});
