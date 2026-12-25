'use strict';
const get = id => document.getElementById(id);
const stage = get('stage');
const frames = [...document.querySelectorAll('#frames img')];
const nav = document.querySelector('nav');
const draft = get('draft');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
let busy = true;
let reversed = false;
let text = '';
let reading = false;

// UTF-8 → URL에 사용할 수 있는 Base64. 암호화가 아니므로 링크는 신중하게 공유한다.
function encodeMessage(value) {
  const bytes = new TextEncoder().encode(value);
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
function decodeMessage(token) {
  if (!/^[\w-]{1,500}$/.test(token)) throw Error();
  const raw = atob(token.replaceAll('-', '+').replaceAll('_', '/'));
  const value = new TextDecoder('utf-8', { fatal: true })
    .decode(Uint8Array.from(raw, c => c.charCodeAt(0)));
  if (!value.trim() || value.length > 80 || value.split('\n').length > 6) throw Error();
  return value;
}
function restore() {
  reading = false;
  text = '';
  get('status').textContent = '';
  if (location.hash.startsWith('#m=')) {
    try {
      text = decodeMessage(location.hash.slice(3));
      reading = true;
    } catch {
      get('status').textContent = '링크가 잘렸거나 올바르지 않아요.';
    }
  }
  get('message').textContent = text || '새해 복 많이 받으시고\n부자되세요! ^^';
}
function buttons() {
  get('write').hidden = !reversed;
  get('write').textContent = reading ? '나도 쓰기' : text ? 'Edit' : 'Write';
  get('share').hidden = !reversed || reading || !text;
  nav.hidden = false;
}
async function intro() {
  restore();
  try {
    await Promise.all([...document.images].map(img => img.decode()));
  } catch {
    get('status').textContent = '이미지를 불러오지 못했어요. 새로고침해 주세요.';
    return;
  }
  const delays = [1500, 700, 700, 700];
  for (let i = 1; i < frames.length; i++) {
    if (!reduced.matches) await wait(delays[i-1]);
    frames[i-1].hidden = true;
    frames[i].hidden = false;
    if (i === 4) get('front').hidden = false;
  }
  if (!reduced.matches) await wait(800);
  busy = false;
  buttons();
}

// 카드가 옆면을 보이는 순간 앞뒷면을 교체한다.
const face = 'perspective(900px) rotateY(0deg) rotate(0deg) scale(1)';
const frontEdge = 'perspective(900px) rotateY(90deg) rotate(45deg) scale(1.6)';
const backEdge = 'perspective(900px) rotateY(-90deg) rotate(-45deg) scale(.61)';
async function turn() {
  if (busy) return;
  busy = true;
  nav.hidden = true;
  const from = reversed ? get('back') : get('front');
  const to = reversed ? get('front') : get('back');
  const duration = reduced.matches ? 0 : 320;
  get('frames').animate([{opacity: +!reversed}, {opacity: +reversed}],
    {duration: duration * 2, fill:'forwards'});
  await from.animate([{transform:face},{transform:reversed ? backEdge : frontEdge}],
    {duration, easing:'ease-in'}).finished;
  from.hidden = true;
  to.hidden = false;
  reversed = !reversed;
  stage.classList.toggle('is-back', reversed);
  fitText();
  await to.animate([{transform:reversed ? backEdge : frontEdge},{transform:face}],
    {duration, easing:'ease-out'}).finished;
  busy = false;
  buttons();
}
get('flip').onclick = turn;
function fitText() {
  if (!reversed) return;
  const msg = get('message');
  let size = stage.clientWidth * .0355;
  msg.style.fontSize = size + 'px';
  while (msg.scrollHeight > msg.clientHeight + 1 && size > 8) {
    size -= .5;
    msg.style.fontSize = size + 'px';
  }
}
new ResizeObserver(fitText).observe(stage);

function count() {
  const lines = draft.value.split('\n').length;
  draft.setCustomValidity(lines > 6 ? '6줄 안에 적어주세요.' :
    draft.value.trim() ? '' : '메시지를 적어주세요.');
  get('count').textContent = draft.value.length + ' / 80자 · ' + lines + ' / 6줄';
}
get('write').onclick = () => {
  draft.value = reading ? '' : text;
  count();
  get('editor').showModal();
  draft.focus();
};
draft.oninput = count;
get('cancel').onclick = () => get('editor').close();
get('form').onsubmit = event => {
  event.preventDefault();
  if (reading) history.replaceState(null, '', location.href.split('#')[0]);
  reading = false;
  text = draft.value.trim();
  get('message').textContent = text;
  get('editor').close();
  get('status').textContent = '';
  fitText();
  buttons();
};
get('share').onclick = async () => {
  if (!text || reading) return;
  const url = new URL(location.href);
  url.hash = 'm=' + encodeMessage(text);
  if (location.protocol === 'file:') {
    get('status').textContent = '링크 공유는 웹 주소에서 열어주세요.';
    return;
  }
  if (navigator.share) {
    try {
      await navigator.share({title: document.title, url: url.href});
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  get('address').value = url.href;
  get('copy').textContent = '링크 복사';
  get('links').showModal();
};
get('close').onclick = () => get('links').close();
get('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(get('address').value);
    get('copy').textContent = '복사 완료';
  } catch {
    get('address').select();
    get('copy').textContent = '직접 복사해 주세요';
  }
};
window.addEventListener('hashchange', () => location.reload());
intro();
