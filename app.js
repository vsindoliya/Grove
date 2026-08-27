/* ============================================================
   GROVE — Habit Tracker
   Vanilla JS, single-file app, localStorage persistence.
   ============================================================ */

/* ---------------------------------------------------------------
   1. CONSTANTS
--------------------------------------------------------------- */
const STORAGE_KEY = 'grove_habit_tracker_v1';

const ICONS = ['💪','📚','🧘','💧','🥗','😴','🎯','🧠','📝','📱','🎸','🏃','☀️','🌙','💼','💰','🧹','🎨','🚭','🙏'];

const HABIT_COLORS = ['#2F6B4F','#4C8A68','#6B8CAE','#D99A3D','#C97456','#8B6BAE','#4CA6A8','#B85C8A'];

const CATEGORIES = ['Health','Fitness','Study','Work','Personal','Finance','Sleep','Other'];

const DAY_MS = 86400000;
const DOW_NAMES = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];

function uid(){ return 'h_' + Math.random().toString(36).slice(2,10) + Date.now().toString(36); }

function defaultHabits(){
  const specs = [
    ['Workout','💪','Fitness','boolean',1,'session','#2F6B4F',26],
    ['4 Hour Deep Work','🧠','Work','duration',4,'hrs','#6B8CAE',26],
    ['Reading','📚','Personal','duration',0.5,'hrs','#4C8A68',25],
    ['Screen Time Control','📱','Personal','boolean',1,'day','#C97456',22],
    ['Healthy Diet','🥗','Health','boolean',1,'day','#4CA6A8',24],
    ['Water Intake','💧','Health','numeric',8,'glasses','#6B8CAE',28],
    ['Meditation','🧘','Personal','duration',0.25,'hrs','#8B6BAE',20],
    ['Skill Learning','🎯','Study','duration',1,'hrs','#D99A3D',22],
    ['Planning','📝','Work','boolean',1,'session','#2F6B4F',26],
    ['Sleep','😴','Sleep','boolean',1,'night','#B85C8A',27],
  ];
  return specs.map((s,i)=>({
    id: uid(),
    name:s[0], icon:s[1], category:s[2], type:s[3],
    target:s[4], unit:s[5], color:s[6],
    goalPerMonth:s[7],
    description:'',
    frequency:'daily',
    startDate: (()=>{ const t=new Date(); return t.getFullYear()+'-'+pad2(t.getMonth()+1)+'-01'; })(),
    endDate:'',
    reminder:'',
    archived:false,
    order:i,
    createdAt: Date.now()+i,
  }));
}

/* ---------------------------------------------------------------
   2. STATE + PERSISTENCE
--------------------------------------------------------------- */
let DATA = null;

function freshData(){
  return {
    habits: defaultHabits(),
    logs: {},      // { 'YYYY-MM-DD': { habitId: value } }
    notes: {},     // { 'YYYY-MM-DD': 'text' }
    settings: { motivational:true, weekStart:0 }, // weekStart 0=Sun
  };
}

function load(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw){ DATA = freshData(); save(); return; }
    const parsed = JSON.parse(raw);
    if(!parsed.habits || !parsed.logs){ DATA = freshData(); save(); return; }
    DATA = parsed;
  }catch(e){
    console.error('Grove: failed to load data, starting fresh.', e);
    DATA = freshData();
    save();
  }
}

function save(){
  try{
    localStorage.setItem(STORAGE_KEY, JSON.stringify(DATA));
  }catch(e){
    console.error('Grove: failed to save data', e);
    showToast('⚠️ Could not save — storage may be full.');
  }
}

/* ---------------------------------------------------------------
   3. DATE HELPERS
--------------------------------------------------------------- */
function pad2(n){ return String(n).padStart(2,'0'); }
function todayStr(){ return fmtDate(new Date()); }
function fmtDate(d){ return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate()); }
function parseDate(s){ const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); }
function addDays(dateStr, n){ const d = parseDate(dateStr); d.setDate(d.getDate()+n); return fmtDate(d); }
function daysInMonth(y,m){ return new Date(y, m+1, 0).getDate(); }
function dowOf(dateStr){ return parseDate(dateStr).getDay(); } // 0=Sun
function isFuture(dateStr){ return dateStr > todayStr(); }
function isToday(dateStr){ return dateStr === todayStr(); }
function monthLabel(y,m){ return MONTH_NAMES[m] + ' ' + y; }
function weekOfMonth(dateStr){
  const d = parseDate(dateStr);
  return Math.ceil((d.getDate() + new Date(d.getFullYear(),d.getMonth(),1).getDay()) / 7);
}
function clampCursorToToday(cursor){
  const now = new Date();
  if(cursor.y > now.getFullYear() || (cursor.y===now.getFullYear() && cursor.m > now.getMonth())){
    return {y:now.getFullYear(), m:now.getMonth()};
  }
  return cursor;
}

/* ---------------------------------------------------------------
   4. HABIT VALUE / COMPLETION LOGIC
--------------------------------------------------------------- */
function activeHabits(){
  return DATA.habits.filter(h=>!h.archived).sort((a,b)=>a.order-b.order);
}
function allHabitsSorted(){
  return [...DATA.habits].sort((a,b)=>a.order-b.order);
}
function getHabit(id){ return DATA.habits.find(h=>h.id===id); }

function isHabitActiveOnDate(habit, dateStr){
  if(habit.startDate && dateStr < habit.startDate) return false;
  if(habit.endDate && dateStr > habit.endDate) return false;
  return true;
}

function getValue(habitId, dateStr){
  const day = DATA.logs[dateStr];
  if(!day) return undefined;
  return day[habitId];
}

function setValue(habitId, dateStr, value){
  if(!DATA.logs[dateStr]) DATA.logs[dateStr] = {};
  if(value===undefined || value===null || value===false || value===0){
    delete DATA.logs[dateStr][habitId];
    if(Object.keys(DATA.logs[dateStr]).length===0) delete DATA.logs[dateStr];
  }else{
    DATA.logs[dateStr][habitId] = value;
  }
  save();
}

// ratio 0..1 of how "done" a habit is for a given raw value
function ratioFor(habit, value){
  if(value===undefined || value===null) return 0;
  if(habit.type==='boolean') return value ? 1 : 0;
  const target = habit.target || 1;
  const r = Number(value) / target;
  return Math.max(0, Math.min(1, r));
}
function isComplete(habit, value){ return ratioFor(habit, value) >= 1; }
function isPartial(habit, value){ const r = ratioFor(habit,value); return r>0 && r<1; }

function toggleBoolean(habitId, dateStr){
  const cur = getValue(habitId, dateStr);
  setValue(habitId, dateStr, cur ? undefined : true);
}
function setNumeric(habitId, dateStr, num){
  setValue(habitId, dateStr, num>0 ? num : undefined);
}

/* ---------------------------------------------------------------
   5. STREAKS
--------------------------------------------------------------- */
function habitCurrentStreak(habit){
  let streak = 0;
  let d = todayStr();
  // if today not complete yet, start counting from yesterday (don't break streak mid-day)
  if(!isComplete(habit, getValue(habit.id, d))){
    d = addDays(d,-1);
  }
  while(isHabitActiveOnDate(habit, d) && isComplete(habit, getValue(habit.id, d))){
    streak++;
    d = addDays(d,-1);
  }
  return streak;
}
function habitBestStreak(habit){
  // scan across all dates that have any logs, plus habit's active range up to today
  const dates = Object.keys(DATA.logs).sort();
  if(dates.length===0) return habitCurrentStreak(habit);
  let best=0, cur=0;
  let d = habit.startDate && habit.startDate < dates[0] ? habit.startDate : dates[0];
  const end = todayStr();
  while(d <= end){
    if(isHabitActiveOnDate(habit,d) && isComplete(habit, getValue(habit.id,d))){
      cur++; best = Math.max(best,cur);
    } else {
      cur = 0;
    }
    d = addDays(d,1);
  }
  return best;
}

function overallDailyPercent(dateStr){
  const habits = activeHabits().filter(h=>isHabitActiveOnDate(h,dateStr));
  if(habits.length===0) return null;
  let sum=0;
  habits.forEach(h=> sum += ratioFor(h, getValue(h.id,dateStr)));
  return Math.round((sum/habits.length)*100);
}
function overallCurrentStreak(){
  let streak=0, d = todayStr();
  let p = overallDailyPercent(d);
  if(p===null || p<100) d = addDays(d,-1);
  while(true){
    const pct = overallDailyPercent(d);
    if(pct===100){ streak++; d = addDays(d,-1); } else break;
  }
  return streak;
}
function overallBestStreak(){
  const dates = Object.keys(DATA.logs).sort();
  if(dates.length===0) return 0;
  let best=0, cur=0;
  let d = dates[0];
  const end = todayStr();
  while(d <= end){
    const pct = overallDailyPercent(d);
    if(pct===100){ cur++; best=Math.max(best,cur); } else { cur=0; }
    d = addDays(d,1);
  }
  return best;
}

/* ---------------------------------------------------------------
   6. DAILY / WEEKLY / MONTHLY AGGREGATES
--------------------------------------------------------------- */
function dailyStats(dateStr){
  const habits = activeHabits().filter(h=>isHabitActiveOnDate(h,dateStr));
  const total = habits.length;
  let completed=0, missed=0;
  habits.forEach(h=>{ if(isComplete(h,getValue(h.id,dateStr))) completed++; else missed++; });
  const percent = total ? Math.round((completed/total)*100) : null;
  return {total, completed, missed, percent, habits};
}

// returns array of {y,m,d(date obj), dateStr} for the ISO-ish weeks of a month, grouped by weekOfMonth
function monthWeekRanges(y,m){
  const dim = daysInMonth(y,m);
  const weeks = {}; // weekNum -> [dateStr,...]
  for(let day=1; day<=dim; day++){
    const dateStr = y+'-'+pad2(m+1)+'-'+pad2(day);
    const wk = weekOfMonth(dateStr);
    if(!weeks[wk]) weeks[wk]=[];
    weeks[wk].push(dateStr);
  }
  return weeks; // {1:[...dates], 2:[...], ...}
}

function weekStats(dateArr){
  let completed=0, missed=0, activeCount=0;
  const perHabit = {}; // habitId -> {completed, missed}
  dateArr.forEach(dateStr=>{
    if(isFuture(dateStr)) return;
    const habits = activeHabits().filter(h=>isHabitActiveOnDate(h,dateStr));
    habits.forEach(h=>{
      if(!perHabit[h.id]) perHabit[h.id] = {completed:0, missed:0, name:h.name};
      if(isComplete(h,getValue(h.id,dateStr))){ completed++; perHabit[h.id].completed++; }
      else { missed++; perHabit[h.id].missed++; }
    });
  });
  activeCount = Object.keys(perHabit).length;
  const total = completed+missed;
  const percent = total ? Math.round((completed/total)*100) : 0;
  let best=null, worst=null;
  Object.values(perHabit).forEach(p=>{
    const tot = p.completed+p.missed;
    const rate = tot? p.completed/tot : 0;
    if(!best || rate > best.rate) best = {name:p.name, rate};
    if(!worst || rate < worst.rate) worst = {name:p.name, rate};
  });
  return {completed, missed, percent, activeCount, best, worst};
}

function monthStats(y,m){
  const dim = daysInMonth(y,m);
  let completed=0, missed=0, perfectDays=0, daysWithData=0, scoreSum=0;
  for(let day=1; day<=dim; day++){
    const dateStr = y+'-'+pad2(m+1)+'-'+pad2(day);
    if(isFuture(dateStr)) continue;
    const s = dailyStats(dateStr);
    if(s.total===0) continue;
    daysWithData++;
    completed += s.completed;
    missed += s.missed;
    scoreSum += s.percent;
    if(s.percent===100) perfectDays++;
  }
  const total = completed+missed;
  const percent = total? Math.round((completed/total)*100) : 0;
  const avgScore = daysWithData? Math.round(scoreSum/daysWithData) : 0;
  return {completed, missed, percent, perfectDays, avgScore, daysWithData};
}

function habitGoalProgress(habit, y, m){
  const dim = daysInMonth(y,m);
  let done=0, elapsedDays=0;
  const end = todayStr();
  for(let day=1; day<=dim; day++){
    const dateStr = y+'-'+pad2(m+1)+'-'+pad2(day);
    if(dateStr>end) continue;
    if(!isHabitActiveOnDate(habit,dateStr)) continue;
    elapsedDays++;
    if(isComplete(habit,getValue(habit.id,dateStr))) done++;
  }
  const goal = habit.goalPerMonth || dim;
  const remaining = Math.max(0, goal - done);
  const pct = goal? Math.min(100, Math.round((done/goal)*100)) : 0;
  return {goal, done, remaining, pct};
}

/* ---------------------------------------------------------------
   7. ANALYTICS
--------------------------------------------------------------- */
function habitOverallRate(habit){
  const dates = Object.keys(DATA.logs);
  const start = habit.startDate || (dates.length? dates.sort()[0] : todayStr());
  let done=0, total=0;
  let d = start;
  const end = todayStr();
  while(d<=end){
    if(isHabitActiveOnDate(habit,d)){
      total++;
      if(isComplete(habit,getValue(habit.id,d))) done++;
    }
    d = addDays(d,1);
  }
  return total? done/total : 0;
}

function analyticsBestWorst(){
  const habits = activeHabits();
  const rated = habits.map(h=>({h, rate: habitOverallRate(h)})).sort((a,b)=>b.rate-a.rate);
  return {
    best: rated.slice(0,3),
    worst: rated.slice(-3).reverse(),
  };
}

function consistencyByDow(){
  // across all logged history, average percent per day-of-week
  const dates = Object.keys(DATA.logs);
  if(dates.length===0) return null;
  const sums = [0,0,0,0,0,0,0], counts=[0,0,0,0,0,0,0];
  const sorted = dates.sort();
  let d = sorted[0];
  const end = todayStr();
  while(d<=end){
    const s = dailyStats(d);
    if(s.total>0){
      const dow = dowOf(d);
      sums[dow]+=s.percent; counts[dow]++;
    }
    d = addDays(d,1);
  }
  const avgs = sums.map((s,i)=> counts[i]? s/counts[i] : null);
  let bestIdx=-1, worstIdx=-1;
  avgs.forEach((v,i)=>{
    if(v===null) return;
    if(bestIdx===-1 || v>avgs[bestIdx]) bestIdx=i;
    if(worstIdx===-1 || v<avgs[worstIdx]) worstIdx=i;
  });
  return {avgs, bestIdx, worstIdx};
}

function mostProductiveWeek(y,m){
  const weeks = monthWeekRanges(y,m);
  let best=null;
  Object.entries(weeks).forEach(([wk,dates])=>{
    const s = weekStats(dates);
    if(s.completed+s.missed===0) return;
    if(!best || s.percent>best.percent) best = {week:wk, percent:s.percent};
  });
  return best;
}

function monthlyTrend(y,m){
  // compare this month's avg score vs previous month's
  const cur = monthStats(y,m);
  let pm = m-1, py=y;
  if(pm<0){ pm=11; py=y-1; }
  const prev = monthStats(py,pm);
  if(prev.daysWithData===0 || cur.daysWithData===0) return {dir:'flat', diff:0};
  const diff = cur.avgScore - prev.avgScore;
  if(diff>=3) return {dir:'up', diff};
  if(diff<=-3) return {dir:'down', diff};
  return {dir:'flat', diff};
}

/* ---------------------------------------------------------------
   8. SMALL RENDER HELPERS
--------------------------------------------------------------- */
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

function ringSVG(percent, size, stroke, color, label, sublabel){
  const r = (size - stroke) / 2;
  const c = 2*Math.PI*r;
  const off = c - (Math.min(100,Math.max(0,percent))/100)*c;
  const center = size/2;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${center}" cy="${center}" r="${r}" fill="none" stroke="var(--bg-sunk)" stroke-width="${stroke}"/>
    <circle cx="${center}" cy="${center}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}"
      stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}"
      transform="rotate(-90 ${center} ${center})" style="transition:stroke-dashoffset .4s ease"/>
    <text x="50%" y="${sublabel? '46%':'52%'}" text-anchor="middle" dominant-baseline="middle" class="ring-label" font-size="${size*0.19}" fill="${color}">${label}</text>
    ${sublabel? `<text x="50%" y="65%" text-anchor="middle" dominant-baseline="middle" font-size="${size*0.09}" fill="var(--text-soft)" font-family="Inter,sans-serif">${sublabel}</text>` : ''}
  </svg>`;
}

function sproutIcon(){
  return `<svg viewBox="0 0 24 24" fill="none"><path d="M12 22V11" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M12 11C12 6 7 5 4 6C4 11 7 14 12 14" fill="currentColor" opacity="0.25"/><path d="M12 11C12 6 7 5 4 6C4 11 7 14 12 14" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 14C12 9 17 8 20 9C20 14 17 17 12 17" fill="currentColor" opacity="0.4"/><path d="M12 14C12 9 17 8 20 9C20 14 17 17 12 17" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
}
function checkIcon(){ return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>`; }
function trophyIcon(){ return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M7 5H4a1 1 0 0 0-1 1c0 2.5 1.5 4 4 4M17 5h3a1 1 0 0 1 1 1c0 2.5-1.5 4-4 4"/></svg>`; }

function showToast(msg){
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(()=> t.classList.remove('show'), 2200);
}

/* ---------------------------------------------------------------
   9. GLOBAL UI STATE
--------------------------------------------------------------- */
const UI = {
  view: 'dashboard',
  monthCursor: null,   // {y,m} used by monthly/weekly/goals
  calCursor: null,     // {y,m} used by calendar
  editingHabitId: null,
  selectedColor: HABIT_COLORS[0],
  selectedIcon: ICONS[0],
  dayModalDate: null,
  charts: {},
};

function initCursors(){
  const now = new Date();
  UI.monthCursor = {y:now.getFullYear(), m:now.getMonth()};
  UI.calCursor = {y:now.getFullYear(), m:now.getMonth()};
}

/* ---------------------------------------------------------------
   10. VIEW: DASHBOARD
--------------------------------------------------------------- */
function motivationalLine(pct){
  if(pct===null) return "Add your first habit to start tracking.";
  if(pct>=90) return `You're ${pct}% consistent this month. That's excellent — keep the momentum going.`;
  if(pct>=70) return `You're ${pct}% consistent this month. Keep going.`;
  if(pct>=40) return `You're ${pct}% consistent this month. Small steps still count — build from here.`;
  return `You're ${pct}% consistent this month. Pick one habit today and just start.`;
}

function renderDashboard(){
  const el = document.getElementById('view-dashboard');
  const now = new Date();
  const today = todayStr();
  const ds = dailyStats(today);
  const ms = monthStats(now.getFullYear(), now.getMonth());
  const curStreak = overallCurrentStreak();
  const bestStreak = overallBestStreak();
  const totalHabits = activeHabits().length;

  el.innerHTML = `
    <div class="page-head">
      <div>
        <h1>Dashboard</h1>
        <div class="page-sub">${DOW_NAMES[dowOf(today)]}, ${MONTH_NAMES[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()} · Week ${weekOfMonth(today)} of ${monthLabel(now.getFullYear(),now.getMonth())}</div>
      </div>
      <button class="btn btn-primary" onclick="switchView('today')">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
        Go to Today
      </button>
    </div>

    <div class="hero-banner">
      <div class="hero-text">
        <div class="hero-eyebrow">This month</div>
        <div class="hero-msg">${esc(motivationalLine(totalHabits? ms.percent : null))}</div>
      </div>
      <div class="hero-ring-wrap">
        ${ringSVG(totalHabits? ms.percent : 0, 92, 9, '#ffffff', (totalHabits? ms.percent:0)+'%', 'consistency')}
      </div>
    </div>

    <div class="stat-grid">
      <div class="card stat-card">
        <div class="stat-label">Today's completion</div>
        <div class="stat-value">${ds.total? ds.percent : 0}<small>%</small></div>
        <div class="stat-delta">${ds.completed}/${ds.total} habits done today</div>
      </div>
      <div class="card stat-card">
        <div class="stat-label">Overall completion</div>
        <div class="stat-value">${ms.percent}<small>%</small></div>
        <div class="stat-delta">${ms.completed} completed · ${ms.missed} missed</div>
      </div>
      <div class="card stat-card">
        <div class="stat-label">Current streak</div>
        <div class="stat-value">${curStreak}<small>d</small></div>
        <div class="stat-delta">Perfect days in a row</div>
      </div>
      <div class="card stat-card">
        <div class="stat-label">Best streak</div>
        <div class="stat-value">${bestStreak}<small>d</small></div>
        <div class="stat-delta">All-time record</div>
      </div>
      <div class="card stat-card">
        <div class="stat-label">Total habits</div>
        <div class="stat-value">${totalHabits}</div>
        <div class="stat-delta">Being tracked</div>
      </div>
      <div class="card stat-card">
        <div class="stat-label">Completed today</div>
        <div class="stat-value">${ds.completed}</div>
        <div class="stat-delta up">On track</div>
      </div>
      <div class="card stat-card">
        <div class="stat-label">Missed today</div>
        <div class="stat-value">${ds.missed}</div>
        <div class="stat-delta ${ds.missed>0?'down':''}">${ds.missed>0? 'Still time today' : 'None yet'}</div>
      </div>
      <div class="card stat-card">
        <div class="stat-label">Monthly goal progress</div>
        <div class="stat-value">${ms.avgScore}<small>%</small></div>
        <div class="stat-delta">Average daily score</div>
      </div>
    </div>

    <div class="section-row">
      <div class="card card-pad">
        <div class="section-title">Today's habits <button class="btn btn-ghost btn-sm" onclick="switchView('today')">Open Today →</button></div>
        <div id="dashTodayList"></div>
      </div>
      <div class="card card-pad">
        <div class="section-title">This week</div>
        <div id="dashWeekSummary"></div>
      </div>
    </div>
  `;

  // today mini list (first 6)
  const listEl = el.querySelector('#dashTodayList');
  const habits = activeHabits().filter(h=>isHabitActiveOnDate(h,today)).slice(0,6);
  if(habits.length===0){
    listEl.innerHTML = `<div class="empty-state" style="padding:24px 10px;"><h3>No habits yet</h3><div class="muted">Add your first habit to begin tracking.</div></div>`;
  } else {
    listEl.innerHTML = habits.map(h=>habitRowHTML(h, today)).join('');
  }

  // week summary
  const weeks = monthWeekRanges(now.getFullYear(), now.getMonth());
  const curWeek = weekOfMonth(today);
  const wdates = weeks[curWeek] || [];
  const ws = weekStats(wdates.filter(d=>d<=today));
  const weekEl = el.querySelector('#dashWeekSummary');
  weekEl.innerHTML = `
    <div class="week-stat-line"><span>Completed</span><b>${ws.completed}</b></div>
    <div class="week-stat-line"><span>Missed</span><b>${ws.missed}</b></div>
    <div class="week-stat-line"><span>Progress</span><b>${ws.percent}%</b></div>
    <div class="pbar" style="margin-top:8px;"><div style="width:${ws.percent}%"></div></div>
    <div class="week-stat-line" style="margin-top:12px;"><span>Best habit</span><b>${ws.best? esc(ws.best.name) : '—'}</b></div>
    <div class="week-stat-line"><span>Needs focus</span><b>${ws.worst? esc(ws.worst.name) : '—'}</b></div>
  `;

  attachHabitRowEvents(el);
}

function habitRowHTML(h, dateStr){
  const val = getValue(h.id, dateStr);
  const complete = isComplete(h, val);
  const ratio = ratioFor(h, val);
  const streak = habitCurrentStreak(h);
  const future = isFuture(dateStr);
  let control = '';
  if(h.type==='boolean'){
    control = `<div class="habit-check" data-toggle="${h.id}" data-date="${dateStr}" role="checkbox" aria-checked="${complete}" tabindex="0">${checkIcon()}</div>`;
  } else {
    const cur = val || 0;
    control = `<div class="numeric-input">
      <input type="number" min="0" step="${h.type==='duration'?'0.25':'1'}" value="${cur||''}" placeholder="0"
        data-numeric="${h.id}" data-date="${dateStr}" ${future?'disabled':''}/>
      <span>/ ${h.target}${h.unit? ' '+esc(h.unit):''}</span>
    </div>`;
  }
  return `
    <div class="habit-row ${complete?'done':''}" style="${future?'opacity:.55;':''}">
      <div class="habit-icon" style="background:${h.color}22;">${h.icon}</div>
      <div class="habit-main">
        <div class="habit-name">${esc(h.name)}</div>
        <div class="habit-meta">
          <span>${targetLabel(h)}</span>
          <span>${Math.round(ratio*100)}% today</span>
        </div>
      </div>
      <div class="habit-progress-mini"><div style="width:${Math.round(ratio*100)}%; background:${h.color};"></div></div>
      <div class="habit-streak">${sproutIcon()} ${streak}</div>
      ${future? `<div class="habit-check" style="opacity:.4;">${checkIcon()}</div>` : control}
    </div>
  `;
}
function targetLabel(h){
  if(h.type==='boolean') return `${h.target} ${h.unit||'time'}/day`;
  if(h.type==='duration') return `${h.target} hrs/day`;
  return `${h.target} ${h.unit||''}/day`;
}

function attachHabitRowEvents(root){
  root.querySelectorAll('[data-toggle]').forEach(elm=>{
    elm.addEventListener('click', ()=>{
      toggleBoolean(elm.dataset.toggle, elm.dataset.date);
      rerenderCurrentAndRelated();
    });
    elm.addEventListener('keydown', (e)=>{
      if(e.key==='Enter' || e.key===' '){ e.preventDefault(); elm.click(); }
    });
  });
  root.querySelectorAll('[data-numeric]').forEach(elm=>{
    elm.addEventListener('change', ()=>{
      setNumeric(elm.dataset.numeric, elm.dataset.date, parseFloat(elm.value)||0);
      rerenderCurrentAndRelated();
    });
  });
}

function rerenderCurrentAndRelated(){
  renderView(UI.view);
}

/* ---------------------------------------------------------------
   11. VIEW: TODAY
--------------------------------------------------------------- */
function renderToday(){
  const el = document.getElementById('view-today');
  const today = todayStr();
  const ds = dailyStats(today);
  const habits = activeHabits().filter(h=>isHabitActiveOnDate(h,today));
  const perfect = habits.length>0 && ds.percent===100;

  el.innerHTML = `
    <div class="page-head">
      <div>
        <h1>Today</h1>
        <div class="page-sub">${DOW_NAMES[dowOf(today)]}, ${MONTH_NAMES[parseDate(today).getMonth()]} ${parseDate(today).getDate()} — check things off as you go</div>
      </div>
      <button class="btn btn-primary" onclick="openHabitModal(null)">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
        Add Habit
      </button>
    </div>

    <div class="section-row" style="grid-template-columns: 1fr 300px;">
      <div class="card card-pad">
        <div class="section-title">
          <span>${habits.length? `${ds.completed} of ${ds.total} done` : 'No habits yet'}</span>
          ${perfect? `<span class="pill" style="background:var(--green-100); color:var(--green-900);">🌿 Perfect Day — 100%</span>`:''}
        </div>
        <div id="todayList"></div>
      </div>
      <div class="card card-pad" style="text-align:center;">
        <div class="section-title" style="justify-content:center;">Daily score</div>
        <div style="display:flex; justify-content:center; margin:6px 0 14px;">
          ${ringSVG(habits.length? ds.percent:0, 150, 13, habits.length && ds.percent===100 ? '#2F6B4F':'#4C8A68', (habits.length?ds.percent:0)+'%','completed')}
        </div>
        <div class="muted">${ds.completed} completed · ${ds.missed} missed</div>
        <div style="margin-top:18px; text-align:left;">
          <label style="font-size:12px; font-weight:600; color:var(--text-soft);">Note for today</label>
          <textarea id="todayNote" placeholder="How did today go?" style="width:100%; margin-top:6px; padding:9px 11px; border:1px solid var(--border); border-radius:9px; min-height:70px;">${esc(DATA.notes[today]||'')}</textarea>
        </div>
      </div>
    </div>
  `;

  const listEl = el.querySelector('#todayList');
  if(habits.length===0){
    listEl.innerHTML = `<div class="empty-state"><h3>Nothing to track yet</h3><div class="muted">Add your first habit to start building your grove.</div></div>`;
  } else {
    listEl.innerHTML = habits.map(h=>habitRowHTML(h, today)).join('');
  }
  attachHabitRowEvents(el);

  const noteEl = el.querySelector('#todayNote');
  noteEl.addEventListener('change', ()=>{
    if(noteEl.value.trim()) DATA.notes[today] = noteEl.value.trim();
    else delete DATA.notes[today];
    save();
    showToast('Note saved');
  });
}

/* ---------------------------------------------------------------
   12. VIEW: HABITS (manage list)
--------------------------------------------------------------- */
function renderHabits(){
  const el = document.getElementById('view-habits');
  const habits = allHabitsSorted();
  el.innerHTML = `
    <div class="page-head">
      <div>
        <h1>Habits</h1>
        <div class="page-sub">Add, edit, reorder, and archive your habits</div>
      </div>
      <button class="btn btn-primary" onclick="openHabitModal(null)">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
        Add Habit
      </button>
    </div>
    <div class="card card-pad">
      <div class="grid-scroll">
      <table class="tbl">
        <thead><tr>
          <th></th><th>Habit</th><th>Category</th><th>Type</th><th>Target</th><th>Goal/mo</th><th>Streak</th><th>Status</th><th></th>
        </tr></thead>
        <tbody id="habitsTbody"></tbody>
      </table>
      </div>
    </div>
  `;
  const tbody = el.querySelector('#habitsTbody');
  if(habits.length===0){
    tbody.innerHTML = `<tr><td colspan="9"><div class="empty-state"><h3>No habits yet</h3><div class="muted">Click "Add Habit" to create your first one.</div></div></td></tr>`;
    return;
  }
  tbody.innerHTML = habits.map((h,i)=>`
    <tr style="${h.archived?'opacity:.5;':''}">
      <td>
        <div style="display:flex; flex-direction:column; gap:2px;">
          <button class="icon-btn" style="width:22px;height:18px;" onclick="moveHabit('${h.id}',-1)" title="Move up">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 15l-6-6-6 6"/></svg>
          </button>
          <button class="icon-btn" style="width:22px;height:18px;" onclick="moveHabit('${h.id}',1)" title="Move down">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 9l6 6 6-6"/></svg>
          </button>
        </div>
      </td>
      <td>
        <div style="display:flex; align-items:center; gap:9px;">
          <div class="habit-icon" style="width:28px;height:28px;font-size:14px;background:${h.color}22;">${h.icon}</div>
          <div><div style="font-weight:600;">${esc(h.name)}</div><div class="muted" style="font-size:11.5px;">${esc(h.description||'')}</div></div>
        </div>
      </td>
      <td><span class="pill" style="background:var(--bg-sunk); color:var(--text-soft);">${esc(h.category)}</span></td>
      <td style="text-transform:capitalize;">${h.type}</td>
      <td>${targetLabel(h)}</td>
      <td>${h.goalPerMonth} days</td>
      <td><span class="habit-streak" style="display:inline-flex;">${sproutIcon()} ${habitCurrentStreak(h)}</span></td>
      <td>${h.archived? '<span class="pill" style="background:var(--clay-100);color:var(--clay);">Archived</span>' : '<span class="pill" style="background:var(--green-100);color:var(--green-900);">Active</span>'}</td>
      <td>
        <div class="row-actions">
          <button class="icon-btn" onclick="openHabitModal('${h.id}')" title="Edit">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
          </button>
          <button class="icon-btn" onclick="toggleArchive('${h.id}')" title="${h.archived?'Unarchive':'Archive'}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8M10 13h4"/></svg>
          </button>
          <button class="icon-btn" onclick="deleteHabit('${h.id}')" title="Delete">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14z"/></svg>
          </button>
        </div>
      </td>
    </tr>
  `).join('');
}

function moveHabit(id, dir){
  const list = allHabitsSorted();
  const idx = list.findIndex(h=>h.id===id);
  const swapIdx = idx+dir;
  if(swapIdx<0 || swapIdx>=list.length) return;
  const a = list[idx], b = list[swapIdx];
  const tmp = a.order; a.order = b.order; b.order = tmp;
  save();
  renderHabits();
}
function toggleArchive(id){
  const h = getHabit(id); h.archived = !h.archived; save(); renderHabits();
  showToast(h.archived? 'Habit archived' : 'Habit restored');
}
function deleteHabit(id){
  if(!confirm('Delete this habit permanently? This also removes its logged history.')) return;
  DATA.habits = DATA.habits.filter(h=>h.id!==id);
  Object.keys(DATA.logs).forEach(d=> delete DATA.logs[d][id]);
  save();
  renderHabits();
  showToast('Habit deleted');
}

/* ---------------------------------------------------------------
   13. HABIT MODAL (add / edit)
--------------------------------------------------------------- */
function openHabitModal(habitId){
  UI.editingHabitId = habitId;
  const h = habitId ? getHabit(habitId) : null;
  UI.selectedColor = h? h.color : HABIT_COLORS[Math.floor(Math.random()*HABIT_COLORS.length)];
  UI.selectedIcon = h? h.icon : ICONS[Math.floor(Math.random()*ICONS.length)];

  const root = document.getElementById('modalRoot');
  root.innerHTML = `
    <div class="modal-overlay" id="habitModalOverlay">
      <div class="modal modal-wide">
        <div class="modal-head">
          <h2>${h? 'Edit Habit' : 'Add Habit'}</h2>
          <button class="icon-btn" onclick="closeModal()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>
        <div class="form-grid">
          <div class="form-field full">
            <label>Habit name</label>
            <input id="hf_name" type="text" value="${h?esc(h.name):''}" placeholder="e.g. Morning Run">
          </div>
          <div class="form-field full">
            <label>Description</label>
            <textarea id="hf_desc" placeholder="Optional detail or reminder to yourself">${h?esc(h.description||''):''}</textarea>
          </div>
          <div class="form-field full">
            <label>Icon</label>
            <div class="icon-swatches" id="hf_icons">
              ${ICONS.map(ic=>`<div class="icon-swatch ${ic===UI.selectedIcon?'selected':''}" data-icon="${ic}">${ic}</div>`).join('')}
            </div>
          </div>
          <div class="form-field full">
            <label>Color</label>
            <div class="color-swatches" id="hf_colors">
              ${HABIT_COLORS.map(c=>`<div class="swatch ${c===UI.selectedColor?'selected':''}" data-color="${c}" style="background:${c};"></div>`).join('')}
            </div>
          </div>
          <div class="form-field">
            <label>Category</label>
            <select id="hf_category">${CATEGORIES.map(c=>`<option ${h&&h.category===c?'selected':''}>${c}</option>`).join('')}</select>
          </div>
          <div class="form-field">
            <label>Frequency</label>
            <select id="hf_frequency">
              <option value="daily" ${!h||h.frequency==='daily'?'selected':''}>Daily</option>
              <option value="weekly" ${h&&h.frequency==='weekly'?'selected':''}>Weekly</option>
              <option value="monthly" ${h&&h.frequency==='monthly'?'selected':''}>Monthly</option>
            </select>
          </div>
          <div class="form-field">
            <label>Habit type</label>
            <select id="hf_type" onchange="onHabitTypeChange()">
              <option value="boolean" ${!h||h.type==='boolean'?'selected':''}>Boolean (done / not done)</option>
              <option value="numeric" ${h&&h.type==='numeric'?'selected':''}>Numeric (e.g. glasses of water)</option>
              <option value="duration" ${h&&h.type==='duration'?'selected':''}>Duration (hours)</option>
              <option value="count" ${h&&h.type==='count'?'selected':''}>Count (e.g. pages)</option>
            </select>
          </div>
          <div class="form-field">
            <label id="hf_targetLabel">Daily target</label>
            <input id="hf_target" type="number" min="0" step="0.25" value="${h?h.target:1}">
          </div>
          <div class="form-field">
            <label>Unit (optional)</label>
            <input id="hf_unit" type="text" value="${h?esc(h.unit||''):''}" placeholder="e.g. glasses, pages, hrs">
          </div>
          <div class="form-field">
            <label>Monthly goal (days)</label>
            <input id="hf_goal" type="number" min="1" max="31" value="${h?h.goalPerMonth:22}">
          </div>
          <div class="form-field">
            <label>Start date</label>
            <input id="hf_start" type="date" value="${h?h.startDate:todayStr()}">
          </div>
          <div class="form-field">
            <label>End date (optional)</label>
            <input id="hf_end" type="date" value="${h?h.endDate||'':''}">
          </div>
          <div class="form-field">
            <label>Reminder (optional)</label>
            <input id="hf_reminder" type="time" value="${h?h.reminder||'':''}">
          </div>
        </div>
        <div class="modal-actions">
          <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
          <button class="btn btn-primary" onclick="saveHabitForm()">${h?'Save Changes':'Add Habit'}</button>
        </div>
      </div>
    </div>
  `;
  root.querySelectorAll('[data-icon]').forEach(elm=>{
    elm.addEventListener('click', ()=>{
      UI.selectedIcon = elm.dataset.icon;
      root.querySelectorAll('[data-icon]').forEach(x=>x.classList.remove('selected'));
      elm.classList.add('selected');
    });
  });
  root.querySelectorAll('[data-color]').forEach(elm=>{
    elm.addEventListener('click', ()=>{
      UI.selectedColor = elm.dataset.color;
      root.querySelectorAll('[data-color]').forEach(x=>x.classList.remove('selected'));
      elm.classList.add('selected');
    });
  });
  onHabitTypeChange();
  root.querySelector('#habitModalOverlay').addEventListener('click', (e)=>{ if(e.target.id==='habitModalOverlay') closeModal(); });
}

function onHabitTypeChange(){
  const type = document.getElementById('hf_type').value;
  const label = document.getElementById('hf_targetLabel');
  if(type==='boolean') label.textContent = 'Daily target (times/day)';
  else if(type==='duration') label.textContent = 'Daily target (hours)';
  else if(type==='numeric') label.textContent = 'Daily target (amount)';
  else label.textContent = 'Daily target (count)';
}

function saveHabitForm(){
  const name = document.getElementById('hf_name').value.trim();
  if(!name){ showToast('Please enter a habit name'); return; }
  const fields = {
    name,
    description: document.getElementById('hf_desc').value.trim(),
    icon: UI.selectedIcon,
    color: UI.selectedColor,
    category: document.getElementById('hf_category').value,
    frequency: document.getElementById('hf_frequency').value,
    type: document.getElementById('hf_type').value,
    target: parseFloat(document.getElementById('hf_target').value) || 1,
    unit: document.getElementById('hf_unit').value.trim(),
    goalPerMonth: parseInt(document.getElementById('hf_goal').value) || 22,
    startDate: document.getElementById('hf_start').value || todayStr(),
    endDate: document.getElementById('hf_end').value || '',
    reminder: document.getElementById('hf_reminder').value || '',
  };
  if(UI.editingHabitId){
    Object.assign(getHabit(UI.editingHabitId), fields);
    showToast('Habit updated');
  } else {
    const maxOrder = DATA.habits.reduce((m,h)=>Math.max(m,h.order),-1);
    DATA.habits.push({ id: uid(), archived:false, order: maxOrder+1, createdAt: Date.now(), ...fields });
    showToast('Habit added 🌱');
  }
  save();
  closeModal();
  renderView(UI.view);
}

function closeModal(){
  document.getElementById('modalRoot').innerHTML = '';
}

/* ---------------------------------------------------------------
   14. VIEW: MONTHLY GRID
--------------------------------------------------------------- */
function monthNavHTML(cursorKey, headingId){
  const c = UI[cursorKey];
  return `
    <div class="month-nav">
      <button class="icon-btn" onclick="shiftMonth('${cursorKey}',-1)" title="Previous month">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg>
      </button>
      <div class="month-nav-label" id="${headingId}">${monthLabel(c.y,c.m)}</div>
      <button class="icon-btn" onclick="shiftMonth('${cursorKey}',1)" title="Next month">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
      </button>
    </div>
  `;
}
function shiftMonth(cursorKey, dir){
  const c = UI[cursorKey];
  let m = c.m + dir, y = c.y;
  if(m<0){ m=11; y--; } if(m>11){ m=0; y++; }
  const now = new Date();
  if(y>now.getFullYear() || (y===now.getFullYear() && m>now.getMonth())) return; // no future months
  UI[cursorKey] = {y,m};
  renderView(UI.view);
}

function renderMonthly(){
  const el = document.getElementById('view-monthly');
  const {y,m} = UI.monthCursor;
  const dim = daysInMonth(y,m);
  const habits = activeHabits();
  const ms = monthStats(y,m);

  el.innerHTML = `
    <div class="page-head">
      <div><h1>Monthly Grid</h1><div class="page-sub">Click any day to toggle it. ${ms.percent}% completed this month.</div></div>
      ${monthNavHTML('monthCursor','monthlyHeading')}
    </div>
    <div class="card card-pad">
      <div class="grid-scroll">
        <table class="month-grid" id="monthGridTable"></table>
      </div>
    </div>
    <div class="legend-row" style="margin-top:14px;">
      <div class="legend-item"><span class="legend-dot" style="background:var(--green-500);"></span> Completed</div>
      <div class="legend-item"><span class="legend-dot" style="background:var(--amber);"></span> Partial</div>
      <div class="legend-item"><span class="legend-dot" style="background:#fff;border:1.5px solid var(--border);"></span> Missed / empty</div>
    </div>
  `;

  if(habits.length===0){
    el.querySelector('#monthGridTable').outerHTML = `<div class="empty-state"><h3>No habits to show</h3><div class="muted">Add a habit to see the monthly grid.</div></div>`;
    return;
  }

  const table = el.querySelector('#monthGridTable');
  let thead = '<thead><tr><th class="habit-label-col"></th>';
  for(let d=1; d<=dim; d++){
    const dateStr = y+'-'+pad2(m+1)+'-'+pad2(d);
    thead += `<th class="week-band-${((weekOfMonth(dateStr)-1)%5)+1}">${d}</th>`;
  }
  thead += '<th class="mg-goal-col">Goal</th><th class="mg-goal-col">Progress</th></tr></thead>';

  let tbody = '<tbody>';
  habits.forEach(h=>{
    tbody += `<tr><td class="habit-label-col"><div class="mg-habit-name">${h.icon} ${esc(h.name)}</div><div class="mg-habit-target">${targetLabel(h)}</div></td>`;
    for(let d=1; d<=dim; d++){
      const dateStr = y+'-'+pad2(m+1)+'-'+pad2(d);
      const band = `week-band-${((weekOfMonth(dateStr)-1)%5)+1}`;
      if(!isHabitActiveOnDate(h,dateStr)){
        tbody += `<td class="mg-day-cell ${band}"><div class="day-dot na"></div></td>`;
        continue;
      }
      if(isFuture(dateStr)){
        tbody += `<td class="mg-day-cell ${band}"><div class="day-dot future"></div></td>`;
        continue;
      }
      const val = getValue(h.id, dateStr);
      const cls = isComplete(h,val) ? 'filled' : (isPartial(h,val) ? 'partial' : '');
      tbody += `<td class="mg-day-cell ${band}"><div class="day-dot ${cls}" data-mg-habit="${h.id}" data-mg-date="${dateStr}" style="${cls==='filled'?`background:${h.color};border-color:${h.color};`:''}"></div></td>`;
    }
    const gp = habitGoalProgress(h,y,m);
    tbody += `<td class="mg-goal-col">${gp.goal}d</td><td class="mg-goal-col">${gp.done}/${gp.goal} (${gp.pct}%)</td></tr>`;
  });
  tbody += '</tbody>';
  table.innerHTML = thead + tbody;

  table.querySelectorAll('[data-mg-habit]').forEach(dot=>{
    dot.addEventListener('click', ()=>{
      const h = getHabit(dot.dataset.mgHabit);
      const dateStr = dot.dataset.mgDate;
      if(h.type==='boolean'){
        toggleBoolean(h.id, dateStr);
      } else {
        const cur = getValue(h.id, dateStr);
        // clicking on numeric/duration/count cell toggles between 0 and full target
        setValue(h.id, dateStr, cur ? undefined : h.target);
      }
      renderMonthly();
    });
  });
}

/* ---------------------------------------------------------------
   15. VIEW: WEEKLY
--------------------------------------------------------------- */
function renderWeekly(){
  const el = document.getElementById('view-weekly');
  const {y,m} = UI.monthCursor;
  const weeks = monthWeekRanges(y,m);

  el.innerHTML = `
    <div class="page-head">
      <div><h1>Weekly Progress</h1><div class="page-sub">${monthLabel(y,m)}, broken into weeks</div></div>
      ${monthNavHTML('monthCursor','weeklyHeading')}
    </div>
    <div id="weeklyCards"></div>
    <div class="chart-grid" style="margin-top:8px;">
      <div class="card chart-card"><h3>Weekly completion</h3><div class="chart-wrap"><canvas id="chartWeeklyCompletion"></canvas></div></div>
      <div class="card chart-card"><h3>Weekly missed habits</h3><div class="chart-wrap"><canvas id="chartWeeklyMissed"></canvas></div></div>
    </div>
  `;

  const cardsEl = el.querySelector('#weeklyCards');
  const weekNums = Object.keys(weeks).map(Number).sort((a,b)=>a-b);
  const labels = [], completedArr = [], missedArr = [], percentArr = [];

  cardsEl.innerHTML = weekNums.map(wk=>{
    const dates = weeks[wk];
    const past = dates.filter(d=>!isFuture(d));
    const s = weekStats(past);
    labels.push('Week '+wk); completedArr.push(s.completed); missedArr.push(s.missed); percentArr.push(s.percent);
    const rangeLabel = `${parseDate(dates[0]).getDate()}–${parseDate(dates[dates.length-1]).getDate()}`;
    if(past.length===0){
      return `<div class="card week-card"><div class="week-card-head"><div class="week-card-title">Week ${wk} <span class="muted" style="font-weight:400;font-size:12px;">(${rangeLabel})</span></div></div><div class="muted">Upcoming</div></div>`;
    }
    return `
      <div class="card week-card">
        <div class="week-card-head">
          <div class="week-card-title">Week ${wk} <span class="muted" style="font-weight:400;font-size:12px;">(${rangeLabel})</span></div>
          <div style="font-family:var(--font-mono); font-weight:700; color:var(--green-700);">${s.percent}%</div>
        </div>
        <div class="pbar"><div style="width:${s.percent}%"></div></div>
        <div class="week-stat-line" style="margin-top:10px;"><span>Completed</span><b>${s.completed}</b></div>
        <div class="week-stat-line"><span>Missed</span><b>${s.missed}</b></div>
        <div class="week-stat-line"><span>Active habits</span><b>${s.activeCount}</b></div>
        <div class="week-stat-line"><span>Best-performing</span><b>${s.best?esc(s.best.name):'—'}</b></div>
        <div class="week-stat-line"><span>Worst-performing</span><b>${s.worst?esc(s.worst.name):'—'}</b></div>
      </div>
    `;
  }).join('');

  drawBarChart('chartWeeklyCompletion', labels, [{label:'Completion %', data:percentArr, color:'#2F6B4F'}], '%');
  drawBarChart('chartWeeklyMissed', labels, [{label:'Missed', data:missedArr, color:'#C97456'}], '');
}

/* ---------------------------------------------------------------
   16. CHART HELPERS (Chart.js)
--------------------------------------------------------------- */
function destroyChart(id){
  if(UI.charts[id]){ UI.charts[id].destroy(); delete UI.charts[id]; }
}
function chartsAvailable(){ return typeof Chart !== 'undefined'; }
function chartFallback(ctx){
  if(!ctx) return;
  const wrap = ctx.closest('.chart-wrap');
  if(wrap) wrap.innerHTML = '<div class="muted" style="padding:20px; text-align:center;">Chart library unavailable — check that vendor/chart.umd.js loaded.</div>';
}
function drawBarChart(canvasId, labels, series, suffix){
  destroyChart(canvasId);
  const ctx = document.getElementById(canvasId);
  if(!ctx) return;
  if(!chartsAvailable()){ chartFallback(ctx); return; }
  UI.charts[canvasId] = new Chart(ctx, {
    type:'bar',
    data:{ labels, datasets: series.map(s=>({label:s.label, data:s.data, backgroundColor:s.color, borderRadius:6, maxBarThickness:34})) },
    options:{
      responsive:true, maintainAspectRatio:false,
      plugins:{ legend:{display: series.length>1}, tooltip:{callbacks:{label:(c)=> `${c.dataset.label}: ${c.parsed.y}${suffix||''}`}} },
      scales:{ y:{ beginAtZero:true, grid:{color:'#EDF1EA'}, ticks:{color:'#5B6960', font:{size:11}} }, x:{ grid:{display:false}, ticks:{color:'#5B6960', font:{size:11}} } }
    }
  });
}
function drawLineChart(canvasId, labels, series){
  destroyChart(canvasId);
  const ctx = document.getElementById(canvasId);
  if(!ctx) return;
  if(!chartsAvailable()){ chartFallback(ctx); return; }
  UI.charts[canvasId] = new Chart(ctx, {
    type:'line',
    data:{ labels, datasets: series.map(s=>({label:s.label, data:s.data, borderColor:s.color, backgroundColor:s.color+'22', fill:true, tension:0.35, pointRadius:3})) },
    options:{
      responsive:true, maintainAspectRatio:false,
      plugins:{ legend:{display:false} },
      scales:{ y:{ min:0, max:100, grid:{color:'#EDF1EA'}, ticks:{color:'#5B6960', font:{size:11}} }, x:{ grid:{display:false}, ticks:{color:'#5B6960', font:{size:11}} } }
    }
  });
}
function drawDonut(canvasId, pct, color){
  destroyChart(canvasId);
  const ctx = document.getElementById(canvasId);
  if(!ctx) return;
  if(!chartsAvailable()){ chartFallback(ctx); return; }
  UI.charts[canvasId] = new Chart(ctx, {
    type:'doughnut',
    data:{ labels:['Done','Remaining'], datasets:[{ data:[pct, 100-pct], backgroundColor:[color,'#F1F4EF'], borderWidth:0 }] },
    options:{ responsive:true, maintainAspectRatio:false, cutout:'72%', plugins:{legend:{display:false}, tooltip:{enabled:false}} }
  });
}
function drawHorizontalBar(canvasId, labels, data, color){
  destroyChart(canvasId);
  const ctx = document.getElementById(canvasId);
  if(!ctx) return;
  if(!chartsAvailable()){ chartFallback(ctx); return; }
  UI.charts[canvasId] = new Chart(ctx, {
    type:'bar',
    data:{ labels, datasets:[{ data, backgroundColor:color, borderRadius:6, maxBarThickness:18 }] },
    options:{
      indexAxis:'y', responsive:true, maintainAspectRatio:false,
      plugins:{ legend:{display:false}, tooltip:{callbacks:{label:(c)=>c.parsed.x+'%'}} },
      scales:{ x:{ min:0, max:100, grid:{color:'#EDF1EA'}, ticks:{color:'#5B6960', font:{size:11}} }, y:{ grid:{display:false}, ticks:{color:'#1C2621', font:{size:11.5, weight:600}} } }
    }
  });
}

/* ---------------------------------------------------------------
   17. VIEW: ANALYTICS
--------------------------------------------------------------- */
function renderAnalytics(){
  const el = document.getElementById('view-analytics');
  const {y,m} = UI.monthCursor;
  const bw = analyticsBestWorst();
  const dowc = consistencyByDow();
  const prodWeek = mostProductiveWeek(y,m);
  const trend = monthlyTrend(y,m);
  const ms = monthStats(y,m);

  const trendIcon = trend.dir==='up' ? '↑' : (trend.dir==='down' ? '↓' : '→');
  const trendClass = trend.dir==='up' ? 'trend-up' : (trend.dir==='down' ? 'trend-down' : 'trend-flat');
  const trendText = trend.dir==='up' ? 'Improving' : (trend.dir==='down' ? 'Declining' : 'Stable');

  el.innerHTML = `
    <div class="page-head">
      <div><h1>Analytics</h1><div class="page-sub">Understand your behavior across ${monthLabel(y,m)}</div></div>
      ${monthNavHTML('monthCursor','analyticsHeading')}
    </div>

    <div class="stat-grid">
      <div class="card stat-card"><div class="stat-label">Monthly trend</div><div class="stat-value ${trendClass}">${trendIcon} <small style="font-size:16px;">${trendText}</small></div></div>
      <div class="card stat-card"><div class="stat-label">Most productive week</div><div class="stat-value">${prodWeek? prodWeek.percent : 0}<small>%</small></div><div class="stat-delta">${prodWeek? 'Week '+prodWeek.week : '—'}</div></div>
      <div class="card stat-card"><div class="stat-label">Most consistent day</div><div class="stat-value">${dowc && dowc.bestIdx>-1 ? DOW_NAMES[dowc.bestIdx] : '—'}</div><div class="stat-delta">${dowc && dowc.bestIdx>-1 ? Math.round(dowc.avgs[dowc.bestIdx])+'%' : ''}</div></div>
      <div class="card stat-card"><div class="stat-label">Least consistent day</div><div class="stat-value">${dowc && dowc.worstIdx>-1 ? DOW_NAMES[dowc.worstIdx] : '—'}</div><div class="stat-delta">${dowc && dowc.worstIdx>-1 ? Math.round(dowc.avgs[dowc.worstIdx])+'%' : ''}</div></div>
    </div>

    <div class="section-row">
      <div class="card card-pad">
        <div class="section-title">Best habits</div>
        <div class="chart-wrap" style="height:${Math.max(120,bw.best.length*46)}px;"><canvas id="chartBestHabits"></canvas></div>
      </div>
      <div class="card card-pad">
        <div class="section-title">Weakest habits</div>
        <div class="chart-wrap" style="height:${Math.max(120,bw.worst.length*46)}px;"><canvas id="chartWorstHabits"></canvas></div>
      </div>
    </div>

    <div class="card card-pad" style="margin-bottom:22px;">
      <div class="section-title">Consistency by day of week</div>
      <div class="chart-wrap"><canvas id="chartDow"></canvas></div>
    </div>

    <div class="card card-pad">
      <div class="section-title">Monthly Report — ${monthLabel(y,m)}</div>
      <div class="stat-grid" style="margin-bottom:0;">
        <div><div class="stat-label">Overall progress</div><div class="stat-value">${ms.percent}<small>%</small></div></div>
        <div><div class="stat-label">Completed</div><div class="stat-value">${ms.completed}</div></div>
        <div><div class="stat-label">Missed</div><div class="stat-value">${ms.missed}</div></div>
        <div><div class="stat-label">Perfect days</div><div class="stat-value">${ms.perfectDays}</div></div>
        <div><div class="stat-label">Average daily score</div><div class="stat-value">${ms.avgScore}<small>%</small></div></div>
      </div>
    </div>
  `;

  drawHorizontalBar('chartBestHabits', bw.best.map(x=>x.h.name), bw.best.map(x=>Math.round(x.rate*100)), '#2F6B4F');
  drawHorizontalBar('chartWorstHabits', bw.worst.map(x=>x.h.name), bw.worst.map(x=>Math.round(x.rate*100)), '#C97456');
  if(dowc){
    drawBarChart('chartDow', DOW_NAMES, [{label:'Avg completion', data:dowc.avgs.map(v=>v===null?0:Math.round(v)), color:'#6B8CAE'}], '%');
  }
}

/* ---------------------------------------------------------------
   18. VIEW: CALENDAR
--------------------------------------------------------------- */
function calStatusClass(pct){
  if(pct===null) return 'cal-nodata';
  if(pct>=80) return 'cal-excellent';
  if(pct>=40) return 'cal-average';
  return 'cal-poor';
}
function renderCalendar(){
  const el = document.getElementById('view-calendar');
  const {y,m} = UI.calCursor;
  const dim = daysInMonth(y,m);
  const firstDow = new Date(y,m,1).getDay();

  el.innerHTML = `
    <div class="page-head">
      <div><h1>Calendar</h1><div class="page-sub">Tap a date to see that day's detail</div></div>
      ${monthNavHTML('calCursor','calHeading')}
    </div>
    <div class="card card-pad">
      <div class="cal-grid" style="margin-bottom:8px;">
        ${DOW_NAMES.map(d=>`<div class="cal-dow">${d}</div>`).join('')}
      </div>
      <div class="cal-grid" id="calGrid"></div>
      <div class="legend-row">
        <div class="legend-item"><span class="legend-dot" style="background:var(--green-700);"></span> Excellent (80%+)</div>
        <div class="legend-item"><span class="legend-dot" style="background:var(--amber);"></span> Average (40–79%)</div>
        <div class="legend-item"><span class="legend-dot" style="background:var(--clay);"></span> Poor (&lt;40%)</div>
        <div class="legend-item"><span class="legend-dot" style="background:var(--border);"></span> No data</div>
      </div>
    </div>
  `;

  const grid = el.querySelector('#calGrid');
  let cells = '';
  for(let i=0;i<firstDow;i++) cells += `<div class="cal-cell empty"></div>`;
  for(let d=1; d<=dim; d++){
    const dateStr = y+'-'+pad2(m+1)+'-'+pad2(d);
    const future = isFuture(dateStr);
    const s = dailyStats(dateStr);
    const pct = (!future && s.total>0) ? s.percent : null;
    const cls = future ? 'cal-nodata' : calStatusClass(pct);
    cells += `<div class="cal-cell ${cls} ${isToday(dateStr)?'cal-today':''}" data-date="${dateStr}" style="${future?'opacity:.4;cursor:default;':''}">
      <div class="cal-date">${d}</div>
      <div class="cal-dot"></div>
    </div>`;
  }
  grid.innerHTML += cells;
  grid.querySelectorAll('[data-date]').forEach(c=>{
    c.addEventListener('click', ()=>{
      if(isFuture(c.dataset.date)) return;
      openDayModal(c.dataset.date);
    });
  });
}

function openDayModal(dateStr){
  const d = parseDate(dateStr);
  const s = dailyStats(dateStr);
  const root = document.getElementById('modalRoot');
  root.innerHTML = `
    <div class="modal-overlay" id="dayModalOverlay">
      <div class="modal">
        <div class="modal-head">
          <h2>${DOW_NAMES[dowOf(dateStr)]}, ${MONTH_NAMES[d.getMonth()]} ${d.getDate()}</h2>
          <button class="icon-btn" onclick="closeModal()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>
        <div class="day-detail-stats">
          <div class="dd-stat"><b>${s.total?s.percent+'%':'—'}</b><span>Daily score</span></div>
          <div class="dd-stat"><b>${s.completed}</b><span>Completed</span></div>
          <div class="dd-stat"><b>${s.missed}</b><span>Missed</span></div>
        </div>
        <div>
          ${s.habits.map(h=>{
            const val = getValue(h.id, dateStr);
            const ok = isComplete(h,val);
            return `<div class="dd-habit">
              <div class="dd-status ${ok?'yes':'no'}">${checkIcon()}</div>
              <div style="flex:1;">${h.icon} ${esc(h.name)}</div>
              <div class="muted">${h.type==='boolean' ? (ok?'Done':'Missed') : `${val||0}/${h.target} ${h.unit||''}`}</div>
            </div>`;
          }).join('') || '<div class="muted">No habits were active this day.</div>'}
        </div>
        <div class="form-field full" style="margin-top:16px;">
          <label>Note</label>
          <textarea id="ddNote" placeholder="Add a note for this day">${esc(DATA.notes[dateStr]||'')}</textarea>
        </div>
        <div class="modal-actions">
          <button class="btn btn-ghost" onclick="closeModal()">Close</button>
          <button class="btn btn-primary" onclick="saveDayNote('${dateStr}')">Save Note</button>
        </div>
      </div>
    </div>
  `;
  root.querySelector('#dayModalOverlay').addEventListener('click', (e)=>{ if(e.target.id==='dayModalOverlay') closeModal(); });
}
function saveDayNote(dateStr){
  const val = document.getElementById('ddNote').value.trim();
  if(val) DATA.notes[dateStr] = val; else delete DATA.notes[dateStr];
  save();
  closeModal();
  showToast('Note saved');
}

/* ---------------------------------------------------------------
   19. VIEW: GOALS
--------------------------------------------------------------- */
function renderGoals(){
  const el = document.getElementById('view-goals');
  const {y,m} = UI.monthCursor;
  const habits = activeHabits();

  el.innerHTML = `
    <div class="page-head">
      <div><h1>Goals</h1><div class="page-sub">Monthly targets for each habit</div></div>
      ${monthNavHTML('monthCursor','goalsHeading')}
    </div>
    <div id="goalsList"></div>
  `;
  const list = el.querySelector('#goalsList');
  if(habits.length===0){
    list.innerHTML = `<div class="card card-pad"><div class="empty-state"><h3>No habits yet</h3><div class="muted">Add a habit to set a monthly goal.</div></div></div>`;
    return;
  }
  list.innerHTML = habits.map(h=>{
    const gp = habitGoalProgress(h,y,m);
    return `
      <div class="card goal-card">
        <div class="goal-top">
          <div class="goal-name">${h.icon} ${esc(h.name)}</div>
          <div class="goal-nums">${gp.done}/${gp.goal} days</div>
        </div>
        <div class="pbar"><div style="width:${gp.pct}%; background:${h.color};"></div></div>
        <div class="goal-remain">${gp.pct}% of goal · ${gp.remaining} day${gp.remaining===1?'':'s'} remaining to hit target</div>
      </div>
    `;
  }).join('');
}

/* ---------------------------------------------------------------
   20. VIEW: SETTINGS
--------------------------------------------------------------- */
function renderSettings(){
  const el = document.getElementById('view-settings');
  const habitCount = DATA.habits.length;
  const logDays = Object.keys(DATA.logs).length;

  el.innerHTML = `
    <div class="page-head"><div><h1>Settings</h1><div class="page-sub">Your data, your device</div></div></div>

    <div class="card card-pad settings-block">
      <div class="settings-row">
        <div><div class="settings-label">About your data</div><div class="settings-desc">${habitCount} habit${habitCount===1?'':'s'} · ${logDays} day${logDays===1?'':'s'} logged. Everything is stored locally in this browser via localStorage — nothing is sent to a server.</div></div>
      </div>
      <div class="settings-row">
        <div><div class="settings-label">Export data</div><div class="settings-desc">Download a JSON backup of all your habits, logs, and notes.</div></div>
        <button class="btn btn-ghost btn-sm" onclick="exportData()">Export</button>
      </div>
      <div class="settings-row">
        <div><div class="settings-label">Import data</div><div class="settings-desc">Restore from a previously exported JSON backup.</div></div>
        <label class="btn btn-ghost btn-sm" style="cursor:pointer;">Import<input type="file" accept="application/json" style="display:none;" onchange="importData(event)"></label>
      </div>
      <div class="settings-row">
        <div><div class="settings-label">Reset all data</div><div class="settings-desc">Permanently delete every habit, log, and note, and restore the default starter habits.</div></div>
        <button class="btn btn-danger btn-sm" onclick="resetAllData()">Reset</button>
      </div>
    </div>

    <div class="card card-pad">
      <div class="section-title">Tips</div>
      <div class="muted" style="line-height:1.7;">
        • Use <b>Today</b> for your daily 10-second check-in.<br>
        • Use the <b>Monthly Grid</b> to fill in or correct past days.<br>
        • <b>Weekly</b> and <b>Analytics</b> update automatically — nothing to recalculate by hand.<br>
        • Data lives in this browser only. Use Export regularly if you'd like a backup, or before clearing browser data.
      </div>
    </div>
  `;
}

function exportData(){
  const blob = new Blob([JSON.stringify(DATA, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `grove-habit-backup-${todayStr()}.json`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('Backup downloaded');
}
function importData(event){
  const file = event.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = ()=>{
    try{
      const parsed = JSON.parse(reader.result);
      if(!parsed.habits || !parsed.logs) throw new Error('invalid file');
      DATA = parsed;
      save();
      showToast('Data imported');
      renderView(UI.view);
    }catch(e){
      alert('That file could not be read as a Grove backup.');
    }
  };
  reader.readAsText(file);
  event.target.value = '';
}
function resetAllData(){
  if(!confirm('This will permanently delete all habits, logs, and notes on this device. Continue?')) return;
  DATA = freshData();
  save();
  showToast('All data reset');
  renderView(UI.view);
}

/* ---------------------------------------------------------------
   21. NAVIGATION / BOOTSTRAP
--------------------------------------------------------------- */
const RENDERERS = {
  dashboard: renderDashboard,
  today: renderToday,
  habits: renderHabits,
  calendar: renderCalendar,
  weekly: renderWeekly,
  monthly: renderMonthly,
  analytics: renderAnalytics,
  goals: renderGoals,
  settings: renderSettings,
};

function switchView(view){
  UI.view = view;
  document.querySelectorAll('.nav-item').forEach(n=> n.classList.toggle('active', n.dataset.view===view));
  document.querySelectorAll('.bn-item').forEach(n=> n.classList.toggle('active', n.dataset.view===view));
  document.querySelectorAll('.view').forEach(v=> v.classList.remove('active'));
  document.getElementById('view-'+view).classList.add('active');
  renderView(view);
  window.scrollTo(0,0);
}
function renderView(view){
  (RENDERERS[view] || renderDashboard)();
}

function wireNav(){
  document.querySelectorAll('.nav-item, .bn-item').forEach(btn=>{
    btn.addEventListener('click', ()=> switchView(btn.dataset.view));
  });
}

function boot(){
  load();
  initCursors();
  wireNav();
  switchView('dashboard');
}

document.addEventListener('DOMContentLoaded', boot);
