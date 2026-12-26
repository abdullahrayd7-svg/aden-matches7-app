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
function makeCard(match) {
  const card = document.createElement('article');
  card.className = 'card';
  const leagueRow = document.createElement('div');
  leagueRow.className = 'league-row';
  const league = document.createElement('span');
  league.className = 'league';
  league.textContent = text(match.league, 'مباراة');
  const badge = document.createElement('span');
  const isLive = /مباشر|live/i.test(text(match.status, ''));
  badge.className = `badge ${isLive ? 'live' : 'soon'}`;
  badge.textContent = isLive ? 'مباشر' : 'قريباً';
  leagueRow.append(league, badge);

  const teams = document.createElement('div');
  teams.className = 'teams';
  const home = document.createElement('div');
  home.className = 'team';
  home.textContent = text(match.home_team_ar, 'الفريق الأول');
  const vs = document.createElement('span');
  vs.className = 'vs';
  vs.textContent = 'VS';
  const away = document.createElement('div');
  away.className = 'team away';
  away.textContent = text(match.away_team_ar, 'الفريق الثاني');
  teams.append(home, vs, away);

  const kickoff = document.createElement('div');
  kickoff.className = 'kickoff';
  kickoff.textContent = `موعد المباراة · ${formatKickoff(match.kickoff_aden)}`;
  const details = document.createElement('div');
  details.className = 'details';
  details.append(makeDetail('القناة', match.channel), makeDetail('المعلّق', match.commentator));
  card.append(leagueRow, teams, kickoff, details);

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
async function loadMatches() {
  button.disabled = true;
  list.setAttribute('aria-busy', 'true');
  connection.textContent = 'جارٍ تحديث بيانات المباريات…';
  try {
    if (!API_URL) throw new Error('رابط API غير موجود في الصفحة');
    const response = await fetch(API_URL, { method: 'GET', mode: 'cors', cache: 'no-store', headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = await response.json();
    if (!payload || !Array.isArray(payload.matches)) throw new Error('صيغة بيانات غير متوقعة');
    const fragment = document.createDocumentFragment();
    if (payload.matches.length === 0) {
      showState('لا توجد مباريات حالياً', 'تحقق مجدداً لاحقاً أو اضغط تحديث الآن.');
    } else {
      payload.matches.forEach(match => {
        if (match && typeof match === 'object' && !Array.isArray(match)) fragment.append(makeCard(match));
      });
      if (!fragment.childNodes.length) showState('لا توجد مباريات للعرض', '');
      else list.replaceChildren(fragment);
    }
    count.textContent = `${payload.matches.length} ${payload.matches.length === 1 ? 'مباراة' : 'مباريات'}`;
    connection.textContent = 'متصل — البيانات محدثة';
    const stamp = payload.updated_at ? new Date(payload.updated_at) : new Date();
    updated.textContent = Number.isFinite(stamp.getTime())
      ? `آخر تحديث ${new Intl.DateTimeFormat('ar-YE', { timeZone: TIME_ZONE, hour: 'numeric', minute: '2-digit' }).format(stamp)}`
      : 'تم التحديث الآن';
  } catch (error) {
    connection.textContent = 'تعذّر الاتصال بالمصدر';
    count.textContent = '—';
    showState('لم نتمكن من تحميل المباريات', 'تحقق من اتصال الإنترنت ثم اضغط «تحديث الآن».');
    console.error('Matches API request failed:', error);
  } finally {
    list.setAttribute('aria-busy', 'false');
    button.disabled = false;
  }
}
button.addEventListener('click', loadMatches);
loadMatches();
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(error => console.warn('PWA offline support unavailable:', error)));
}
