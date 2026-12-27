'use strict';
const API_URL = document.querySelector('meta[name="matches-api-url"]')?.content || '';
const TIME_ZONE = 'Asia/Aden';
const list = document.getElementById('matches');
const button = document.getElementById('refresh');
const count = document.getElementById('count');
const connection = document.getElementById('connection');
const updated = document.getElementById('updated');

function text(value, fallback = 'غير محدد') {
  if (value === null || value === undefined) return fallback;
  const result = String(value).trim();
  return result || fallback;
}
function formatKickoff(value) {
  if (!value) return 'لم يحدد موعد المباراة';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return 'لم يحدد موعد المباراة';
  try {
    return new Intl.DateTimeFormat('ar-YE', {
      timeZone: TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long',
      hour: 'numeric', minute: '2-digit', hour12: true
    }).format(date);
  } catch (_) { return 'لم يحدد موعد المباراة'; }
}
function safeHttpUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    return (url.protocol === 'http:' || url.protocol === 'https:') ? url.href : null;
  } catch (_) { return null; }
}
function makeDetail(label, value) {
  const box = document.createElement('div');
  box.className = 'detail';
  const title = document.createElement('span');
  title.textContent = label;
  const strong = document.createElement('strong');
  strong.textContent = text(value);
  box.append(title, strong);
  return box;
}
function stateOf(match) {
  const s = text(match.status, '');
  if (/انته|finished|^ft$/i.test(s)) return 'done';
  return /مباشر|live/i.test(s) ? 'live' : 'soon';
}
function addCoverage(card, match) {
  const items = (Array.isArray(match.coverage) ? match.coverage : String(match.coverage || '').split('\n'))
    .map(item => text(item, '')).filter(Boolean);
  if (!items.length) return;
  const box = document.createElement('details');
  box.className = 'coverage';
  box.open = stateOf(match) === 'live';
  const title = document.createElement('summary');
  title.textContent = 'تغطية المباراة';
  const ul = document.createElement('ul');
  items.forEach(item => { const li = document.createElement('li'); li.textContent = item; ul.append(li); });
  box.append(title, ul);
  card.append(box);
}
function makeCard(match) {
  const card = document.createElement('article');
  card.className = 'card';
  const leagueRow = document.createElement('div');
  leagueRow.className = 'league-row';
  const league = document.createElement('span');
  league.className = 'league';
  league.textContent = text(match.league, 'مباراة');
  const badge = document.createElement('span');
  const state = stateOf(match);
  badge.className = `badge ${state}`;
  badge.textContent = { live: 'مباشر', soon: 'قريباً', done: 'انتهت' }[state];
  leagueRow.append(league, badge);

  const teams = document.createElement('div');
  teams.className = 'teams';
  const home = document.createElement('div');
  home.className = 'team';
  home.textContent = text(match.home_team_ar, 'الفريق الأول');
  const vs = document.createElement('span');
  vs.className = 'vs';
  const h = text(match.home_score, ''), a = text(match.away_score, '');
  vs.textContent = h && a ? `${h} - ${a}` : 'VS';
  if (h && a) vs.classList.add('score');
  const away = document.createElement('div');
  away.className = 'team away';
  away.textContent = text(match.away_team_ar, 'الفريق الثاني');
  [[home, match.home_logo], [away, match.away_logo]].forEach(([box, src]) => {
    const url = safeHttpUrl(src);
    if (!url) return;
    const img = document.createElement('img');
    img.src = url;
    img.alt = '';
    img.loading = 'lazy';
    box.prepend(img);
  });
  teams.append(home, vs, away);

  const kickoff = document.createElement('div');
  kickoff.className = 'kickoff';
  kickoff.textContent = `موعد المباراة · ${formatKickoff(match.kickoff_aden)}`;
  const details = document.createElement('div');
  details.className = 'details';
  details.append(makeDetail('القناة', match.channel), makeDetail('المعلّق', match.commentator));
  card.append(leagueRow, teams, kickoff, details);

  addCoverage(card, match);

  const streamUrl = safeHttpUrl(match.stream_url);
  if (streamUrl) {
    const watch = document.createElement('a');
    watch.className = 'watch';
    watch.textContent = 'مشاهدة البث';
    watch.href = streamUrl;
    watch.target = '_blank';
    watch.rel = 'noopener noreferrer';
    card.append(watch);
  }
  return card;
}
function showState(title, message) {
  const box = document.createElement('div');
  box.className = 'state';
  const strong = document.createElement('strong');
  strong.textContent = title;
  const description = document.createElement('span');
  description.textContent = message;
  box.append(strong, description);
  list.replaceChildren(box);
}
let matches = [];
let filter = 'today';
const dayKey = date => new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
function inTab(match) {
  if (filter === 'live') return stateOf(match) === 'live';
  const date = new Date(match.kickoff_aden || NaN);
  if (!Number.isFinite(date.getTime())) return filter === 'later';
  const key = dayKey(date), at = n => dayKey(new Date(Date.now() + n * 864e5));
  if (filter === 'later') return key > at(1);
  return key === at({ yesterday: -1, today: 0, tomorrow: 1 }[filter]);
}
const tabs = document.getElementById('tabs');
function render() {
  const shown = matches.filter(inTab)
    .sort((a, b) => (Date.parse(a.kickoff_aden) || Infinity) - (Date.parse(b.kickoff_aden) || Infinity));
  count.textContent = `${shown.length} ${shown.length === 1 ? 'مباراة' : 'مباريات'}`;
  if (!shown.length) showState('لا توجد مباريات حالياً', 'تحقق مجدداً لاحقاً أو اضغط تحديث الآن.');
  else {
    const groups = new Map();
    shown.forEach(m => {
      const name = text(m.league, 'مباريات أخرى');
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push(m);
    });
    list.replaceChildren(...[...groups].flatMap(([name, items]) => {
      const heading = document.createElement('h3');
      heading.className = 'group';
      heading.textContent = name;
      return [heading, ...items.map(makeCard)];
    }));
  }
}
tabs.addEventListener('click', event => {
  const tab = event.target.closest('button');
  if (!tab) return;
  filter = tab.dataset.filter;
  tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === tab)));
  render();
});
// ESPN scoreboard: free, no key, unofficial
const LEAGUES = { 'ksa.1': 'الدوري السعودي', 'eng.1': 'الدوري الإنجليزي', 'esp.1': 'الدوري الإسباني', 'ita.1': 'الدوري الإيطالي', 'ger.1': 'الدوري الألماني', 'fra.1': 'الدوري الفرنسي', 'uefa.champions': 'دوري أبطال أوروبا', 'uefa.europa': 'الدوري الأوروبي', 'uefa.europa.conf': 'دوري المؤتمر الأوروبي', 'afc.champions': 'دوري أبطال آسيا', 'egy.1': 'الدوري المصري', 'eng.fa': 'كأس الاتحاد الإنجليزي', 'esp.copa_del_rey': 'كأس ملك إسبانيا', 'ita.coppa_italia': 'كأس إيطاليا' };
function fromEspn(event, league) {
  const game = event.competitions?.[0];
  const home = game?.competitors?.find(c => c.homeAway === 'home');
  const away = game?.competitors?.find(c => c.homeAway === 'away');
  const type = event.status?.type;
  if (!home || !away || !type || (type.state === 'post' && !type.completed)) return null;
  const started = type.state !== 'pre';
  return {
    league,
    home_logo: home.team?.logo,
    away_logo: away.team?.logo,
    home_team_ar: home.team?.displayName,
    away_team_ar: away.team?.displayName,
    kickoff_aden: event.date,
    status: { pre: 'قريباً', in: 'مباشر', post: 'انتهت' }[type.state],
    home_score: started ? home.score : '',
    away_score: started ? away.score : '',
    coverage: (game.details || []).map(d => [d.clock?.displayValue, d.type?.text, d.athletesInvolved?.[0]?.displayName].filter(Boolean).join(' · '))
  };
}
async function loadProvider() {
  const day = offset => new Date(Date.now() + offset * 864e5).toISOString().slice(0, 10).replaceAll('-', '');
  const results = await Promise.allSettled(Object.entries(LEAGUES).map(async ([code, name]) => {
    const response = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${code}/scoreboard?dates=${day(-1)}-${day(7)}&limit=300`, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    return (data.events || []).map(e => fromEspn(e, name)).filter(Boolean);
  }));
  const ok = results.filter(r => r.status === 'fulfilled');
  if (!ok.length) throw new Error('تعذر الوصول إلى مزود المباريات');
  return { items: ok.flatMap(r => r.value), partial: ok.length < results.length };
}
async function loadOwn() {
  if (!API_URL) throw new Error('رابط API غير موجود في الصفحة');
  const response = await fetch(API_URL, { method: 'GET', mode: 'cors', cache: 'no-store', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const payload = await response.json();
  if (!payload || !Array.isArray(payload.matches)) throw new Error('صيغة بيانات غير متوقعة');
  return payload.matches.filter(m => m && typeof m === 'object' && !Array.isArray(m));
}
async function loadMatches() {
  button.disabled = true;
  list.setAttribute('aria-busy', 'true');
  connection.textContent = 'جارٍ تحديث بيانات المباريات…';
  try {
    const [own, provider] = await Promise.allSettled([loadOwn(), loadProvider()]);
    if (own.status === 'rejected' && provider.status === 'rejected') throw own.reason;
    matches = [...(own.value || []), ...(provider.value?.items || [])];
    render();
    connection.textContent = own.status === 'rejected' ? 'تعذّر جلب بياناتك — تظهر بيانات ESPN'
      : provider.status === 'rejected' || provider.value.partial ? 'بعض مباريات ESPN غير متاحة حالياً' : 'متصل — البيانات محدثة';
    updated.textContent = `آخر تحديث ${new Intl.DateTimeFormat('ar-YE', { timeZone: TIME_ZONE, hour: 'numeric', minute: '2-digit' }).format(new Date())}`;
  } catch (error) {
    connection.textContent = 'تعذّر الاتصال بالمصدر';
    count.textContent = '—';
    showState('لم نتمكن من تحميل المباريات', 'تحقق من اتصال الإنترنت ثم اضغط «تحديث الآن».');
    console.error('Matches request failed:', error);
  } finally {
    list.setAttribute('aria-busy', 'false');
    button.disabled = false;
  }
}
button.addEventListener('click', loadMatches);
loadMatches();
setInterval(() => { if (!document.hidden && !button.disabled) loadMatches(); }, 60000);
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(error => console.warn('PWA offline support unavailable:', error)));
}
