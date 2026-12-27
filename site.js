'use strict';
const $ = id => document.getElementById(id);
const stage = document.querySelector('.stage');
const demo = $('demo'), launch = $('ar'), save = $('save'), guide = $('guide'), play = $('play');
const progress = play.querySelector('.line i'), seek = $('seek');
// On older WebKit, keep the crop fixed when an inner control takes focus.
if (!CSS.supports('overflow','clip')) stage.addEventListener('scroll',()=>{stage.scrollTop = 0;});
const fitSlider = () => {
  const rail = progress.parentElement.getBoundingClientRect();
  const parent = stage.getBoundingClientRect();
  seek.style.left = rail.left - parent.left - 6 + 'px';
  seek.style.top = rail.top - parent.top + rail.height / 2 - 20 + 'px';
  seek.style.width = rail.width + 12 + 'px';
};
const sizeObserver = new ResizeObserver(fitSlider);
sizeObserver.observe(progress.parentElement);
sizeObserver.observe(stage);
let dragging = false, resume = false;

const sizes = {"bow-once":"2.07","bow":"2.07","clap-once":"2.07","clap":"2.07","hello-once":"2.07","hello":"2.07","idle-once":"2.17","idle":"2.17","left-once":"2.10","left":"2.10","reel-repeat":"2.49","reel":"2.47","right-once":"2.10","right":"2.10","talk-once":"2.17","talk":"2.17","walk-once":"2.11","walk":"2.11","welcome-once":"2.07","welcome":"2.07"};
let active = document.querySelector('#motions [aria-pressed=true]');
const repeat = $('repeat');
let loop = false, controller, movieKey;
try { loop = localStorage.getItem('akari.loop') === 'on'; } catch {}
function syncLoop(){
  repeat.setAttribute('aria-checked', String(loop));
  $('loopState').textContent = loop ? 'ON' : 'OFF';
  demo.loop = loop;
}
function message(key){
  if(key === 'walk') return loop ? 'その場で歩き続けます。' : '標準サイズで約1.2m前進し、両足をそろえて止まります。';
  if(key === 'reel') return loop ? '見本は繰り返し、ARでは18秒の動きを3回再生します。' : 'iPhoneのSafariで開くと床や地面に置けます。';
  return loop ? 'ARでも同じ動きを繰り返します。' : 'ARでは1回動いたあと、静止します。';
}
repeat.addEventListener('click',()=>{
  loop = !loop;
  try { localStorage.setItem('akari.loop', loop ? 'on' : 'off'); } catch {}
  const playing = !demo.paused;
  select(active);
  if (playing && !demo.hasAttribute('src')) play.click();
});
let currentObject, token = 0;
const appleMobile = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let quickLook = appleMobile;
try { quickLook = quickLook || launch.relList.supports('ar'); } catch {}
const format = n => '0:' + String(Math.max(0, Math.ceil(n))).padStart(2,'0');
function resetMovie() {
  demo.pause();
  demo.removeAttribute('src');
  demo.load();
  stage.classList.remove('has-frame','is-playing');
  progress.style.width = '0';
  seek.hidden = true;
  seek.value = 0;
  seek.max = active.dataset.sec;
  dragging = resume = false;
  $('clock').textContent = format(active.dataset.sec);
  $('watch').textContent = '動きを再生';
  play.setAttribute('aria-label','動きの見本を再生');
}
function note(text) {
  $('notice').hidden = !text;
  $('notice').textContent = text;
}
function select(btn) {
  active.setAttribute('aria-pressed','false');
  active = btn;
  btn.setAttribute('aria-pressed','true');
  syncLoop();
  const key = btn.dataset.key;
  const variant = key === 'reel' ? (loop?'reel-repeat':'reel') : key+(loop?'':'-once');
  const file = 'akari-' + variant + '.usdz';
  const url = file + '?v=5';
  const nextMovie = key==='walk' && !loop ? 'walk-once' : key;
  const reload = nextMovie!==movieKey;
  movieKey = nextMovie;
  $('hero').src = movieKey + '.webp?v=5';
  $('kb').textContent = sizes[variant] + ' MB';
  $('hint').textContent = message(key);
  if (controller) controller.abort();
  controller = new AbortController();
  save.href = url;
  save.download = file;
  launch.href = url;
  launch.setAttribute('aria-label','「'+btn.querySelector('strong').textContent+'」をARで開く');
  if (currentObject) URL.revokeObjectURL(currentObject);
  currentObject = undefined;
  note('');
  if(reload) resetMovie();
  const rev = ++token;
  // For a private host or a host serving a generic MIME type, give Quick Look
  // a typed local copy. Only download the selected motion.
  if (quickLook && location.protocol.startsWith('http')) {
    fetch(url,{signal:controller.signal,credentials:'same-origin',cache:'force-cache'}).then(async response=>{
      if (!response.ok || rev!==token) return;
      const bytes = await response.arrayBuffer();
      if (rev!==token || bytes.byteLength<4 || new DataView(bytes).getUint32(0,true)!==0x04034b50) return;
      const mime = 'model/vnd.usdz+zip';
      if (!response.headers.get('content-type')?.toLowerCase().includes(mime) || location.hostname.endsWith('.chatgpt.site')) {
        currentObject = URL.createObjectURL(new Blob([bytes],{type:mime}));
        launch.href = currentObject;
        save.href = currentObject;
      }
    }).catch(()=>{ /* Keep the ordinary relative URL as a fallback. */ });
  }
}
for (const btn of document.querySelectorAll('#motions button')) {
  btn.addEventListener('click',()=>{if (btn!==active) select(btn);});
}
play.addEventListener('click',async()=>{
  if (!demo.paused) return demo.pause();
  note('');
  if(!demo.hasAttribute('src')) demo.src = movieKey+'.mp4?v=5';
  if (demo.ended) demo.currentTime = 0;
  try { await demo.play(); }
  catch(e) {if(e.name!=='AbortError') note('見本を再生できませんでした。USDZは保存リンクから保存できます。');}
});
demo.addEventListener('playing',()=>{
  stage.classList.add('has-frame','is-playing');
  play.setAttribute('aria-label','見本を一時停止');
  $('watch').textContent = '一時停止';
  seek.hidden = false;
  requestAnimationFrame(fitSlider);
});
demo.addEventListener('pause',()=>{
  stage.classList.remove('is-playing');
  play.setAttribute('aria-label','動きの見本を再生');
  $('watch').textContent = demo.ended?'もう一度':demo.hasAttribute('src')?'再生':'動きを再生';
});
function showTime(now) {
  const dur = Number(active.dataset.sec);
  progress.style.width = Math.min(100,now/dur*100)+'%';
  $('clock').textContent = format(dur-now);
  seek.setAttribute('aria-valuetext', now.toFixed(1)+'秒 / '+dur+'秒');
}
demo.addEventListener('timeupdate',()=>{
  if(!demo.hasAttribute('src') || dragging) return;
  seek.value = demo.currentTime;
  showTime(demo.currentTime);
});
seek.addEventListener('pointerdown',ev=>{
  dragging = true;
  resume = !demo.paused;
  demo.pause();
  seek.setPointerCapture(ev.pointerId);
});
seek.addEventListener('input',()=>{
  const value = Number(seek.value);
  if (demo.readyState > 0) demo.currentTime = value;
  showTime(value);
  if (demo.paused) $('watch').textContent = '再生';
});
function finishSeek() {
  if (!dragging) return;
  dragging = false;
  if (resume && !document.hidden && Number(seek.value) < Number(seek.max)) demo.play().catch(()=>{});
  resume = false;
}
seek.addEventListener('pointerup',finishSeek);
seek.addEventListener('pointercancel',finishSeek);
seek.addEventListener('lostpointercapture',finishSeek);
demo.addEventListener('ended',()=>{$('watch').textContent='もう一度';});
launch.addEventListener('click',ev=>{
  demo.pause();
  if (!quickLook) {
    ev.preventDefault();
    note('AR撮影はiPhoneのSafariでこのページを開いてください。モデルを保存する場合は「USDZを保存」を選びます。');
    $('notice').scrollIntoView({block:'nearest'});
  }
});
$('help').addEventListener('click',()=>{demo.pause();guide.showModal();});
$('close').addEventListener('click',()=>guide.close());
guide.addEventListener('click',ev=>{
  const r=guide.getBoundingClientRect();
  if(ev.target===guide && (ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom))guide.close();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)demo.pause();});
select(active);

const detail = $('detail');
const details = {
  portrait: '顔を明るく見せるため、帽子の下の影をやわらげました。首の継ぎ目を桜貝柄のスカーフで包み、結び目を横に寄せています。',
  brooch: '金色の縁の中に、灯台の帽子、白黒のボーダー、オレンジのポーチを身に着けた西能登あかりを描きました。',
  hands: '銀色の手に、金色の関節と銅色の配線を組み合わせました。指先まで動きます。',
  shoes: 'ふくらはぎから足首に向けて金属のカバーが細くなり、隙間から配線が見えます。',
  heels: '上から見た立ち姿です。かかとを寄せ、つま先を左右に22.5度ずつ、合わせて45度開いています。'
};
const picks = [...detail.querySelectorAll('button[data-view]')];
let selectedView = 0;
function inspectPart(n) {
  selectedView = (n+picks.length) % picks.length;
  const target = picks[selectedView];
  const key = target.dataset.view;
  picks.forEach(btn=>btn.setAttribute('aria-pressed', String(btn===target)));
  $('closeup').src = 'detail-' + key + '.webp?v=5';
  $('closeup').alt = '西能登あかりの' + target.textContent;
  $('caption').textContent = details[key];
}
picks.forEach((btn,n)=>btn.addEventListener('click',()=>inspectPart(n)));
$('inspect').addEventListener('click',()=>{
  demo.pause();
  inspectPart(0);
  detail.showModal();
});
$('dismiss').addEventListener('click',()=>detail.close());
detail.addEventListener('keydown',e=>{
  if (e.key==='ArrowRight' || e.key==='ArrowLeft') {
    e.preventDefault();
    inspectPart(selectedView + (e.key==='ArrowRight'?1:-1));
    picks[selectedView].focus();
  }
});
detail.addEventListener('click',ev=>{
  const r=detail.getBoundingClientRect();
  if(ev.target===detail && (ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom))detail.close();
});
let startSwipe;
$('closeup').addEventListener('touchstart',ev=>{
  startSwipe = ev.touches.length === 1 ? ev.touches[0] : null;
},{passive:true});
$('closeup').addEventListener('touchend',ev=>{
  const point=ev.changedTouches[0];
  if (startSwipe && point) {
    const dx = point.clientX-startSwipe.clientX;
    if (Math.abs(dx)>38 && Math.abs(dx)>1.6*Math.abs(point.clientY-startSwipe.clientY)) inspectPart(selectedView + (dx<0?1:-1));
  }
  startSwipe=null;
},{passive:true});
