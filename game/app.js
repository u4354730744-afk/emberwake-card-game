// UI orchestration: click and keyboard play, readable feedback, and a complete voyage.
import { Game, CARDS, MODES } from './engine.js';
import { SUITS, icon, cardArt, keeperArt, enemyArt } from './art.js';

const $ = id => document.getElementById(id);
const escape = text => String(text).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const STORE = 'emberwake-v1';
let game, busy = false, previousHand = new Set(), toastTimer, resultTimer;
let tutorialStep = 0;
const query = new URLSearchParams(location.search);
const suppliedSeed = query.get('seed');
const seed = suppliedSeed === null ? 20261218 : suppliedSeed;
try {
  const saved = suppliedSeed === null ? localStorage.getItem(STORE) : null;
  game = saved ? Game.restore(saved) : new Game('expedition', seed);
} catch { game = new Game('expedition', seed); }
try {
  if (localStorage.getItem('emberwake-motion') === 'reduced') document.body.classList.add('reduced-motion');
} catch { /* A private browser may disable storage. The game still plays. */ }

function saveVoyage() {
  try { localStorage.setItem(STORE, JSON.stringify(game.snapshot())); } catch { /* Storage is optional. */ }
}
function toast(text) {
  $('toast').textContent = text; $('toast').classList.add('visible');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('visible'), 2600);
}
function closeModal() { $('modal').close(); }
function openModal(content, type = '') {
  $('modal').className = type;
  $('modal-content').innerHTML = content;
  if (!$('modal').open) $('modal').showModal();
}
function modeName() { return MODES.find(mode => mode.id === game.state.mode).name; }
function highlightRules(text) {
  return escape(text).replace(/(\d+)/g,'<b>$1</b>');
}
function cardMarkup(instance, index = 0, context = 'hand') {
  const definition = CARDS[instance.id], suit = SUITS[definition.suit];
  const disabled = context === 'hand' && (definition.cost > game.state.energy || game.state.stage !== 'combat' || busy);
  const newlyDealt = context === 'hand' && !previousHand.has(instance.uid);
  const title = definition.name + '. Cost ' + definition.cost + '. ' + definition.description;
  const attrs = context === 'hand' ? 'data-uid="'+escape(instance.uid)+'"' : context === 'reward' ? 'data-reward="'+definition.id+'"' : '';
  const tag = context === 'atlas' ? 'article' : 'button';
  const rotation = context === 'hand' ? (index - (game.state.hand.length - 1) / 2) * 1.05 : 0;
  return '<'+tag+' class="card '+definition.suit+(newlyDealt?' dealt':'')+'" '+attrs+' '+(disabled?'disabled ':'')+'aria-label="'+escape(title)+'" style="--rotation:'+rotation+'deg;--delay:'+(index*50)+'ms">'+
    '<div class="card-top"><span class="card-cost">'+definition.cost+'</span><span class="suit-symbol" aria-hidden="true">'+suit.symbol+'</span></div>'+
    '<div class="card-art">'+cardArt(definition)+'</div><div class="card-type">'+suit.name+' · '+(definition.damage?'Strike':definition.block?'Ward':definition.draw?'Insight':'Ritual')+'</div>'+
    '<h3>'+definition.name+'</h3><p class="card-description">'+highlightRules(definition.description)+'</p>'+
    '<div class="card-bottom"><span class="card-number">'+(context==='hand'?'['+(index+1)+']':suit.symbol)+'</span><span class="card-rarity">'+definition.rarity+'</span></div></'+tag+'>';
}
function renderJourney() {
  const s = game.state, chapter = (s.round-1)%3;
  const names = ['The Shoals', 'Glass Cathedral', 'Last Light'];
  $('journey').innerHTML = names.map((name,index) => '<li class="'+(index<chapter?'done':index===chapter?'active':'')+'"><b>'+(index<chapter?'✓':['I','II','III'][index])+'</b><span>'+name+'</span></li>').join('');
  const titles = ['The tide remembers.', 'A thousand quiet eyes.', 'A light worth fighting for.'];
  $('location').textContent = ['THE SALT GARDEN','THE GLASS CATHEDRAL','THE SUNKEN HORIZON'][chapter];
  $('encounter-title').textContent = titles[chapter];
  $('encounter-kicker').textContent = s.mode === 'endless' ? 'ENDLESS SEA · ENCOUNTER '+s.round : 'ENCOUNTER '+['I','II','III'][chapter]+' / III';
}
function renderIntent() {
  const intent = game.state.enemy.intent;
  const isGuard = intent.kind === 'defend';
  $('enemy-hand').innerHTML = '<div class="intent-card"><span class="eyebrow">'+(isGuard?'WARD + HIT':'ATTACK')+'</span>'+icon(isGuard?'block':'attack')+'<strong>'+intent.damage+'</strong><small>'+escape(intent.name)+'</small></div><div class="intent-back" aria-hidden="true">✧</div><div class="intent-back" aria-hidden="true">✧</div>';
  $('intent-description').innerHTML = '<b>Next:</b> '+escape(intent.description)+'<br><span style="color:#7f9a9d">Acts when you end your turn.</span>';
}
function renderResources() {
  const s = game.state;
  $('player-hp').innerHTML = s.hp+' <small>/ '+s.maxHp+'</small>';
  $('player-health-fill').style.width = (s.hp/s.maxHp*100)+'%';
  $('player-block').textContent = s.block ? '◈ '+s.block+' BLOCK' : '';
  $('enemy-hp').textContent = s.enemy.hp+' / '+s.enemy.maxHp;
  $('enemy-health-fill').style.width = (s.enemy.hp/s.enemy.maxHp*100)+'%';
  $('enemy-status').innerHTML = (s.enemy.block?'<span class="status-pill">◈ '+s.enemy.block+' block</span>':'')+(s.enemy.burn?'<span class="status-pill burn">✦ '+s.enemy.burn+' burn</span>':'')+(s.enemy.weak?'<span class="status-pill weak">✧ '+s.enemy.weak+' weak</span>':'');
  $('energy-number').textContent = s.energy;
  $('energy-pips').innerHTML = Array.from({length:Math.max(s.maxEnergy,s.energy)},(_,i)=>'<i class="'+(i>=s.energy?'empty':'')+'"></i>').join('');
  $('score').textContent = String(s.score).padStart(4,'0');
  $('combo-slots').innerHTML = Array.from({length:3},(_,i)=>{
    const suit = SUITS[s.combo[i]];
    return '<span class="combo-slot '+(suit?'filled':'')+'" style="'+(suit?'color:'+suit.light+';border-color:'+suit.light:'')+'" aria-label="'+(suit?suit.name:'Empty chain slot')+'">'+(suit?suit.symbol:'·')+'</span>';
  }).join('');
  $('combo-note').textContent = s.triadUsed ? 'Triad complete · pairs still grant +3 block' : '3 different suits → 6 damage + 1 energy';
  $('turn-label').textContent = 'TURN '+String(s.turn).padStart(2,'0');
  const deckCount = s.hand.length+s.drawPile.length+s.discardPile.length+s.exhaustPile.length;
  $('deck-status').textContent = deckCount+'-CARD DECK';
  $('draw-count').textContent = s.drawPile.length;
  $('discard-count').textContent = s.discardPile.length+' in discard'+(s.exhaustPile.length?' · '+s.exhaustPile.length+' exhausted':'');
}
function render() {
  const s = game.state;
  $('mode-button').innerHTML = modeName()+' <span>⌄</span>';
  $('enemy-name').textContent = s.enemy.name;
  $('enemy-title').textContent = s.enemy.title;
  if ($('enemy-art').dataset.foe !== s.enemy.id) {
    $('enemy-art').innerHTML = enemyArt(s.enemy.id); $('enemy-art').dataset.foe = s.enemy.id;
  }
  renderJourney(); renderIntent(); renderResources();
  $('hand').innerHTML = s.hand.map((instance,index)=>cardMarkup(instance,index)).join('');
  previousHand = new Set(s.hand.map(card=>card.uid));
  $('log-message').textContent = s.log[0] || 'The crossing begins.';
  $('end-turn').disabled = busy;
  $('end-turn').innerHTML = s.stage === 'combat' ? '<span>End turn</span><span class="keycap">SPACE</span><span>→</span>' : '<span>'+(s.stage==='reward'?'Choose a reward':'Voyage results')+'</span><span>→</span>';
  $('hand-hint').textContent = s.stage !== 'combat' ? 'Every crossing leaves a story' : s.energy === 0 ? 'No energy left · end your turn' : 'Click a card to play it';
  $('motion-button').setAttribute('aria-pressed',String(document.body.classList.contains('reduced-motion')));
  $('motion-button').textContent = document.body.classList.contains('reduced-motion')?'Motion reduced':'Reduce motion';
}
function animateEvents(events) {
  for (const event of events) {
    if (['damage','combo','burnDamage','enemyAttack','block','heal'].includes(event.type) && event.amount > 0) {
      const zone = $(event.target==='enemy'?'enemy-zone':'player-zone'), rect = zone.getBoundingClientRect();
      const number = document.createElement('span');
      number.className = 'floating-number '+(['block','heal'].includes(event.type)?'block':event.type==='combo'?'combo':'');
      number.textContent = (['block','heal'].includes(event.type)?'+':'−')+event.amount+(event.type==='block'?' ◈':'');
      number.style.left = (rect.left+rect.width*.5)+'px'; number.style.top = (rect.top+rect.height*.5)+'px';
      $('effects').appendChild(number); setTimeout(()=>number.remove(),950);
      if (event.type === 'damage' || event.type === 'enemyAttack') {
        zone.classList.remove('hit'); void zone.offsetWidth; zone.classList.add('hit');
        setTimeout(()=>zone.classList.remove('hit'),400);
      }
    }
    if (event.type==='triad' || event.type==='resonance') {
      toast(event.text); $('combo-slots').classList.remove('prism-flash'); void $('combo-slots').offsetWidth; $('combo-slots').classList.add('prism-flash');
    }
    if (event.type==='shuffle') toast('Your discard pile returns to the draw pile.');
  }
}
function handleResult(result) {
  if (!result.ok) { toast(result.error); return; }
  saveVoyage(); render(); animateEvents(result.events);
  clearTimeout(resultTimer);
  if (game.state.stage !== 'combat') resultTimer = setTimeout(showStage,450);
}
async function playCard(uid) {
  if (busy || $('modal').open || game.state.stage !== 'combat') return;
  const instance = game.state.hand.find(card=>card.uid===uid), definition = instance && CARDS[instance.id];
  if (!definition) return;
  if (definition.cost>game.state.energy) { toast('Not enough energy. End your turn to recharge.'); return; }
  busy = true;
  const button = $('hand').querySelector('[data-uid="'+uid+'"]');
  if (button) button.classList.add('playing');
  await new Promise(resolve=>setTimeout(resolve,document.body.classList.contains('reduced-motion')?0:180));
  const result = game.play(uid); busy = false; handleResult(result);
  tutorialStep++;
  if (tutorialStep===1 && game.state.stage==='combat') $('hand-hint').textContent = 'Try a different suit to build your Prism Chain';
}
function endTurn() {
  if (busy || $('modal').open) return;
  if (game.state.stage!=='combat') { showStage(); return; }
  previousHand.clear(); handleResult(game.endTurn());
}
function startVoyage(mode = game.state.mode) {
  clearTimeout(resultTimer); closeModal();
  game = new Game(mode, seed); previousHand.clear(); busy = false; tutorialStep = 0;
  saveVoyage(); render(); toast(modeName()+' · A new crossing begins');
}
function showStage() {
  const s = game.state;
  if (s.stage==='combat') return;
  if (s.stage==='reward') {
    openModal('<div class="reward-heading"><span class="modal-kicker">SAFE HARBOR · ENCOUNTER '+s.round+' CLEARED</span><h2>A gift from the deep.</h2><p>Choose one card for your deck. Recover '+(s.mode==='tempest'?'5':'9')+' life before the next guardian.</p></div><div class="reward-cards">'+s.rewards.map((id,index)=>cardMarkup({id},index,'reward')).join('')+'</div><div class="modal-actions"><button class="secondary-button" data-skip-reward>Travel light · +35 score</button></div>','result-victory');
    return;
  }
  const won = s.stage==='won', bestKey = 'emberwake-best-'+s.mode;
  let best = s.score;
  try { best = Math.max(s.score,Number(localStorage.getItem(bestKey))||0); localStorage.setItem(bestKey,String(best)); } catch { /* Scores are optional local data. */ }
  openModal('<div class="result-view"><span class="modal-kicker">'+modeName().toUpperCase()+' · '+(won?'VOYAGE COMPLETE':'VOYAGE ENDED')+'</span><div class="result-symbol">'+(won?'✺':'◐')+'</div><h2>'+(won?'The light lives on.':'Even embers return.')+'</h2><p>'+(won?'Three guardians quieted. One lighthouse rekindled.<br>You carried a little warmth to the edge of the world.':'The sea took this crossing. It has not taken your resolve.<br>Read the next intent, save a ward, and let your light return.')+'</p><div class="result-stats"><div><strong>'+s.score+'</strong><span>FINAL SCORE</span></div><div><strong>'+s.battlesWon+'</strong><span>GUARDIANS</span></div><div><strong>'+s.combos+'</strong><span>PRISM TRIADS</span></div><div><strong>'+best+'</strong><span>PERSONAL BEST</span></div></div><div class="modal-actions"><button class="gold-button" data-new-voyage>'+(won?'Sail again':'Try another crossing')+' →</button><button class="secondary-button" data-modes>Choose voyage</button></div><p style="font-size:10px;margin:20px 0 0">SEED '+s.seed+' · '+s.cardsPlayed+' CARDS PLAYED · '+s.totalDamage+' DAMAGE DEALT</p></div>',won?'result-victory':'result-defeat');
}
function showTutorial() {
  openModal('<span class="modal-kicker">THE LIGHTKEEPER’S FIELD GUIDE</span><h2>A small flame. A deep sea.</h2><p class="modal-intro">Defeat three guardians to rekindle the last lighthouse. Your cards are your tools. Your opponent tells you exactly what comes next.</p><div class="tutorial-grid"><div class="tutorial-step"><span>1</span><h3>Read the tide</h3><p>The face-up opponent card shows the damage you will take when you end your turn. A Shell & Surge also gives the enemy armor. Heavy waves arrive every third turn.</p></div><div class="tutorial-step"><span>2</span><h3>Spend your embers</h3><p>Start each turn with <b>3 energy</b> and draw <b>5 cards</b>. A card’s upper-left number is its cost. Click it or press its number key. Block absorbs damage and expires at your next turn.</p></div><div class="tutorial-step"><span>3</span><h3>Weave a constellation</h3><p>Play <b>three different suits in a row</b>: deal 6 extra damage and recover 1 energy, once per turn. Play <b>two matching suits in a row</b>: gain 3 block. Card order matters.</p></div><div class="tutorial-step"><span>4</span><h3>Keep the light alive</h3><p><b>Burn</b> deals its value before the enemy acts, ignores armor, then fades by 1. <b>Weaken</b> reduces attacks by 3. Unplayed cards are discarded each turn. Exhausted cards return at the next battle. Choose a reward between guardians.</p></div></div><div style="display:flex;gap:18px;flex-wrap:wrap;color:#a8b9b1;font-size:11px">'+Object.values(SUITS).map(suit=>'<span><b style="color:'+suit.light+'">'+suit.symbol+'</b> '+suit.name+'</span>').join('')+'</div><div class="modal-actions"><button class="gold-button" data-close>Back to my hand →</button></div>');
}
function showModes() {
  openModal('<span class="modal-kicker">CHOOSE YOUR CROSSING</span><h2>The sea has many moods.</h2><p>Each voyage starts with a fresh deck. Your current crossing is replaced when you choose one.</p><div class="mode-grid">'+MODES.map((mode,index)=>'<button class="mode-card" data-mode="'+mode.id+'"><span class="mode-icon">'+['◈','✺','∞'][index]+'</span><h3>'+mode.name+'</h3><span class="eyebrow">'+['3 GUARDIANS · CLASSIC','3 GUARDIANS · HARD','INFINITE · SCORE CHASE'][index]+'</span><p>'+mode.description+'</p></button>').join('')+'</div>');
}
function showAtlas() {
  openModal('<span class="modal-kicker">16 ORIGINAL CARDS · 4 ELEMENTAL SUITS</span><h2>The card atlas.</h2><p>Eight discoveries wait beyond the first guardian. A small deck draws its best tools more often.</p><div class="atlas-grid">'+Object.values(CARDS).map((definition,index)=>cardMarkup({id:definition.id},index,'atlas')).join('')+'</div>');
}
function showDrawPile() {
  const cards = [...game.state.drawPile].sort((a,b)=>CARDS[a.id].name.localeCompare(CARDS[b.id].name));
  openModal('<span class="modal-kicker">YOUR DRAW PILE · '+cards.length+' CARDS</span><h2>Still beneath the surface.</h2><p>Listed alphabetically. The draw order stays a mystery. An empty draw pile reshuffles your discard automatically.</p><div class="draw-list">'+cards.map(card=>'<div class="draw-row"><span style="color:'+SUITS[CARDS[card.id].suit].light+'">'+SUITS[CARDS[card.id].suit].symbol+'</span>'+CARDS[card.id].name+'<small>'+CARDS[card.id].cost+' energy</small></div>').join('')+'</div>');
}
function confirmRestart() {
  openModal('<span class="modal-kicker">A FRESH CROSSING</span><h2>Return to the shallows?</h2><p>Your current voyage will end. Start a fresh '+modeName()+' run with the same seed and a full lantern.</p><div class="modal-actions"><button class="gold-button" data-new-voyage>Restart voyage →</button><button class="secondary-button" data-close>Keep sailing</button></div>');
}

$('keeper-art').innerHTML = keeperArt();
$('hand').addEventListener('click',event=>{ const card=event.target.closest('[data-uid]'); if(card)playCard(card.dataset.uid); });
$('end-turn').addEventListener('click',endTurn);
$('mode-button').addEventListener('click',showModes);
$('help-button').addEventListener('click',showTutorial);
$('collection-button').addEventListener('click',showAtlas);
$('draw-button').addEventListener('click',showDrawPile);
$('restart-button').addEventListener('click',confirmRestart);
$('log-button').addEventListener('click',()=>openModal('<span class="modal-kicker">THE CAPTAIN’S LOG</span><h2>What the sea remembers.</h2><ol class="log-list">'+game.state.log.map(line=>'<li>'+escape(line)+'</li>').join('')+'</ol>'));
$('modal-close').addEventListener('click',closeModal);
$('modal').addEventListener('click',event=>{
  const target=event.target;
  const reward=target.closest('[data-reward]'), mode=target.closest('[data-mode]');
  if(reward) { closeModal(); previousHand.clear(); handleResult(game.chooseReward(reward.dataset.reward)); }
  else if(target.closest('[data-skip-reward]')) { closeModal(); previousHand.clear(); handleResult(game.chooseReward('skip')); }
  else if(mode) startVoyage(mode.dataset.mode);
  else if(target.closest('[data-new-voyage]')) startVoyage();
  else if(target.closest('[data-modes]')) showModes();
  else if(target.closest('[data-close]')) closeModal();
  else if(target===$('modal')) { const r=target.getBoundingClientRect(); if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeModal(); }
});
$('motion-button').addEventListener('click',()=>{
  document.body.classList.toggle('reduced-motion');
  try{localStorage.setItem('emberwake-motion',document.body.classList.contains('reduced-motion')?'reduced':'full');}catch{}
  render();
});
document.addEventListener('keydown',event=>{
  if(event.repeat || event.ctrlKey || event.metaKey || event.altKey || /INPUT|TEXTAREA|SELECT/.test(event.target.tagName))return;
  if($('modal').open)return;
  if(event.code==='Space'){event.preventDefault();endTurn();}
  else if(/^[1-8]$/.test(event.key)){event.preventDefault();const card=game.state.hand[Number(event.key)-1];if(card)playCard(card.uid);}
  else if(event.key==='?'){event.preventDefault();showTutorial();}
});
render();
if(game.state.stage!=='combat') setTimeout(showStage,500);
