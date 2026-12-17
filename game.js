// 晴雨保险行 —— 用概率给天气保险定价
(function () {
  "use strict";
  const Sc = window.Scene, Snd = window.Sound;

  // ================= 规则（游戏的知识核心） =================
  const DAYS = 15;
  const START_CASH = 1000;
  const TARGET = 1400;
  const HINT_DAYS = 3;          // 前几天显示“期望赔付”刻度
  const BIG_DAYS = [5, 11];     // 庙会：小概率、大赔付

  const CUSTOMERS = [
    { art: "farmer", name: "稻农老周", need: "明天要晒稻谷", P: [180, 240] },
    { art: "bride", name: "新娘小梅", need: "明天在院子里办喜酒", P: [260, 340] },
    { art: "washer", name: "洗衣铺阿珍", need: "明天要晾一整院子衣服", P: [100, 150] },
    { art: "melon", name: "瓜摊阿福", need: "明天出摊卖西瓜", P: [120, 180] },
    { art: "opera", name: "戏班班主", need: "明天搭台唱露天戏", P: [220, 300] },
    { art: "kite", name: "风筝铺小林", need: "明天办风筝会", P: [140, 200] },
    { art: "mason", name: "泥瓦匠大刘", need: "明天要晒新砖坯", P: [160, 220] },
    { art: "scholar", name: "书生阿文", need: "明天要晒一屋子旧书", P: [90, 130] },
  ];
  const BIG = { art: "elder", name: "庙会会首", need: "明天办全村庙会，搭了几十个摊", P: [800, 900] };

  const BOSSES = {
    gambler: {
      art: "gambler", name: "赌徒谬误先生",
      motto: "“连晴好几天了，明天肯定下雨！”",
      lesson: "每天下不下雨，和前几天<b>没有关系</b>。连晴五天，明天的降雨概率还是天气站说的那个数。按“该轮到了”去调价，只会把生意赶跑，或者把价卖亏。",
    },
    tiny: {
      art: "tiny", name: "“轮不到我”小姐",
      motto: "“才百分之十，不可能轮到我们！”",
      lesson: "概率小 ≠ 不会发生。10% 的雨，十个庙会里就有一个会被淋。<b>期望赔付 = 概率 × 赔付</b>，大单的期望赔付一点也不小。",
    },
    allin: {
      art: "allin", name: "全押先生",
      motto: "“多卖一单多赚一单，来者不拒！”",
      lesson: "同一天的保单<b>会一起下雨、一起赔</b>，风险不会互相抵消。卖之前看看：如果明天下雨，总赔付会不会超过金库？",
    },
  };

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const ri = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));

  function dayForecast(rng, day) {
    if (BIG_DAYS.includes(day)) return 0.1;
    return ri(rng, 1, 8) / 10;
  }
  function makeCustomer(rng, tpl, big) {
    const P = Math.round(ri(rng, tpl.P[0], tpl.P[1]) / 10) * 10;
    return { art: tpl.art, name: tpl.name, need: tpl.need, P, big: !!big, aversion: 0.25 + rng() * 0.5 };
  }
  function makeCustomers(rng, day) {
    const list = [];
    const n = day <= 2 ? 2 : ri(rng, 2, 3);
    const pool = CUSTOMERS.slice();
    for (let i = 0; i < n; i++) list.push(makeCustomer(rng, pool.splice(Math.floor(rng() * pool.length), 1)[0]));
    if (BIG_DAYS.includes(day)) list.push(makeCustomer(rng, BIG, true));
    return list;
  }
  // 顾客心里的价：比期望赔付多一点（怕风险的人愿意多付）
  function willBuy(c, p, premium) {
    return premium <= Math.min(c.P * 0.95, p * c.P * (1 + c.aversion));
  }

  // ================= 存档 =================
  const SAVE_KEY = "qingyu-save-v1";
  const save = (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; } })();
  save.dex = save.dex || {};
  const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} };

  // ================= 舞台 =================
  const $ = (id) => document.getElementById(id);
  Sc.init($("scene"));
  Sc.sky("day", 0.3, { fast: true });
  Sc.coinStack(START_CASH);
  Snd.muted = !!save.muted;
  $("btn-mute").textContent = Snd.muted ? "×" : "♪";

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const SPOT = Sc.SPOT;
  const MOOD = { happy: "bow", angry: "shake", shock: "shock" };
  function mood(f, m) { return f.act(MOOD[m]); }
  // 角色离场：走出画面后自动移除，不阻塞流程
  function leave(f, side) { if (!f || f.dead) return; f.walkTo(side === "right" ? SPOT.right : SPOT.left).then(() => f.remove()); }

  // 对话框：文字 + 说话人头像，尾巴指向说话人
  const faceCache = {};
  const face = (art) => faceCache[art] || (faceCache[art] = Sc.portrait(art, 60, 60, true));
  function say(id, html, art, wx) {
    const e = $(id);
    e.hidden = !html;
    if (!html) return;
    e.querySelector(".say-text").innerHTML = html;
    if (art === undefined && id === "say-cust" && S && S.cur) art = S.cur.art;
    const img = e.querySelector(".say-face");
    if (art) img.src = face(art); else img.removeAttribute("src");
    e.dataset.art = art || "";
    const x = wx != null ? wx : id === "say-boss" ? SPOT.boss : SPOT.cust;
    const sx = Sc.toScreen(x, 0)[0];
    e.style.setProperty("--tail", Math.max(18, Math.min(e.offsetWidth - 18, sx - e.offsetLeft)) + "px");
    e.style.animation = "none"; void e.offsetWidth; e.style.animation = "";
  }
  const sayHtml = (id) => $(id).querySelector(".say-text").innerHTML;

  // ================= 特效（盖章、飞钱、揭晓、震屏） =================
  const fx = $("fx");
  const anim = (el, frames, opts) => (el.animate ? el.animate(frames, opts).finished.catch(() => {}) : sleep(opts.duration || 300));
  function cashTarget() {
    const r = $("hud-cash").getBoundingClientRect();
    return Sc.toWorld(r.left + r.width / 2, r.top + r.height / 2);
  }
  function pulse(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  async function stampSlip(text) {
    const slip = document.createElement("div");
    slip.className = "slip";
    slip.textContent = text;
    const chop = document.createElement("div");
    chop.className = "chop"; chop.textContent = "保";
    chop.style.opacity = "0";
    slip.appendChild(chop);
    fx.appendChild(slip);
    await anim(slip, [{ transform: "translateY(30px) rotate(-4deg)", opacity: 0 }, { transform: "translateY(0) rotate(-2deg)", opacity: 1 }], { duration: 220, easing: "ease-out", fill: "forwards" });
    chop.style.opacity = "1";
    anim(chop, [{ transform: "scale(2.6) rotate(-24deg)", opacity: 0 }, { transform: "scale(.92) rotate(-6deg)", opacity: 1, offset: 0.7 }, { transform: "scale(1) rotate(-8deg)", opacity: 1 }], { duration: 260, easing: "cubic-bezier(.5,0,.8,.5)", fill: "forwards" });
    await sleep(190);
    Snd.stamp();
    anim($("app"), [{ transform: "translateY(0)" }, { transform: "translateY(3px)" }, { transform: "translateY(0)" }], { duration: 140 });
    await sleep(520);
    const tgt = $("policies").getBoundingClientRect(), me = slip.getBoundingClientRect();
    const dx = tgt.left + 40 - (me.left + me.width / 2), dyy = (tgt.top || me.top + 300) - (me.top + me.height / 2);
    await anim(slip, [{ transform: "translateY(0) rotate(-2deg)", opacity: 1 }, { transform: `translate(${dx}px, ${dyy}px) rotate(8deg) scale(.25)`, opacity: 0 }], { duration: 420, easing: "cubic-bezier(.5,0,.9,.6)", fill: "forwards" });
    slip.remove();
  }
  async function reveal(rain, heavy) {
    const el = document.createElement("div");
    el.className = "reveal " + (rain ? "rain" : "sun");
    el.innerHTML = `<span>${rain ? "雨" : "晴"}</span>`;
    fx.appendChild(el);
    await anim(el, [{ transform: "scale(1.8)", opacity: 0, filter: "blur(14px)" }, { transform: "scale(.96)", opacity: 1, filter: "blur(0)", offset: 0.45 }, { transform: "scale(1)", opacity: 1, filter: "blur(0)" }],
      { duration: heavy ? 520 : 760, easing: "cubic-bezier(.2,.9,.3,1)", fill: "forwards" });
    return el;
  }
  function hideReveal(el) { if (!el) return; anim(el, [{ opacity: 1 }, { opacity: 0, transform: "translateY(-30px) scale(.9)" }], { duration: 500, fill: "forwards" }).then(() => el.remove()); }
  function shake(big) { Sc.shake(big ? 1.4 : 0.6); pulse($("app"), "shake"); }

  // ================= 画面切换 =================
  const screens = ["screen-start", "screen-game", "screen-end", "screen-branch"];
  function show(id) {
    screens.forEach((s) => $(s).classList.toggle("active", s === id));
    $("plaque").hidden = id !== "screen-start";
    $("hud").hidden = id !== "screen-game";
    $("hud-btns").hidden = id !== "screen-game";
    $("forecast-box").hidden = id !== "screen-game";
    $("app").dataset.mode = id;
    Sc.resize();
    frameScene();
  }
  // 取景：让街面（人物脚底）正好落在底部面板上沿之上
  let sheetObs = null;
  function frameScene() {
    const app = $("app"), ah = app.clientHeight || 1;
    const night = !$("screen-night").hidden;
    const el = night ? $("screen-night").querySelector(".sheet") : document.querySelector(".screen.active .sheet");
    if (!el) return;
    let top = el.offsetTop, p = el.offsetParent;          // 用布局位置（不受滑入动画的 transform 影响）
    while (p && p !== app) { top += p.offsetTop; p = p.offsetParent; }
    const tall = el.classList.contains("tall");
    Sc.setGround(tall ? 0.42 : Math.min(0.72, (top - 8) / ah));
    if (window.ResizeObserver && sheetObs !== el) {
      if (sheetObs && sheetObs._ro) sheetObs._ro.disconnect();
      el._ro = el._ro || new ResizeObserver(() => frameScene());
      el._ro.observe(el); sheetObs = el;
    }
  }
  window.addEventListener("resize", () => frameScene());

  // ================= 一季 =================
  let S = null;

  function newSeason() {
    Snd.ensure();
    const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;
    S = { rng: mulberry32(seed), day: 0, cash: START_CASH, weather: [], decisions: [], busy: false };
    $("hud-days").textContent = DAYS;
    $("hud-target").textContent = TARGET;
    Sc.clear();
    Sc.coinStack(S.cash);
    Sc.festival(false);
    show("screen-game");
    startDay();
  }

  function streak() {
    const w = S.weather;
    if (!w.length) return { kind: null, len: 0 };
    const last = w[w.length - 1];
    let n = 0;
    for (let i = w.length - 1; i >= 0 && w[i] === last; i--) n++;
    return { kind: last ? "rain" : "sun", len: n };
  }

  function startDay() {
    S.day++;
    S.p = dayForecast(S.rng, S.day);
    S.queue = makeCustomers(S.rng, S.day);
    S.sold = [];
    S.bossToday = streak().len >= 3 ? "gambler" : null;
    S.bossFollowed = false;
    S.lastBossKey = null;
    Sc.festival(BIG_DAYS.includes(S.day));
    Snd.rain(false);
    S.dayTotal = S.queue.length;
    // 清晨 → 白天（降雨概率越高越阴）
    Sc.sky("dawn", 0, { rate: 2.2 });
    const today = S, d = S.day;
    setTimeout(() => { if (S === today && S.day === d && $("screen-night").hidden) Sc.sky("day", S.p, { rate: 0.9 }); }, 1300);
    renderHud();
    $("forecast").textContent = Math.round(S.p * 100) + "%";
    pulse($("forecast-box"), "pulse");
    $("policies").innerHTML = "";
    nextCustomer();
  }

  function renderHud(delta) {
    const el = $("hud-cash");
    el.textContent = Math.round(S.cash);
    el.classList.remove("up", "down");
    if (delta) { void el.offsetWidth; el.classList.add(delta > 0 ? "up" : "down"); setTimeout(() => el.classList.remove("up", "down"), 600); }
    $("hud-day").textContent = S.day;
    const st = streak();
    const last = S.weather.slice(-7);
    $("history").innerHTML = last.map((r, i) => `<i class="${r ? "rain" : "sun"}${st.len >= 3 && i >= last.length - st.len ? " streak" : ""}"></i>`).join("");
    Sc.coinStack(S.cash);
  }

  const exposure = () => S.sold.reduce((a, x) => a + x.P, 0);

  async function nextCustomer() {
    setButtons(false);
    say("say-cust", ""); say("say-boss", "");
    S.cur = S.queue.shift();
    if (!S.cur) return endOfDay();
    const c = S.cur;
    const served = S.dayTotal - S.queue.length - 1;
    if (served > 0) Sc.sky("day", S.p, { rate: 0.6, late: served / S.dayTotal });   // 日头渐渐西斜
    $("payout").textContent = c.P;
    const slider = $("premium");
    slider.max = c.P;
    slider.value = Math.round(c.P * 0.5);
    updateDesk();
    const g = Sc.spawn(c.art, SPOT.left);
    S.custG = g;
    await g.walkTo(SPOT.cust);
    say("say-cust", `我是<b>${c.name}</b>，${c.need}。<br>要是下雨，请赔我 <b>${c.P}</b> 文。保费怎么算？`);

    let boss = null;
    if (c.big) boss = "tiny";
    else if (S.bossToday === "gambler") boss = "gambler";
    else if (exposure() + c.P > S.cash && S.day >= 3) boss = "allin";
    S.curBoss = boss;
    if (boss) await bossAppear(boss, c);
    setButtons(true);
  }

  async function bossAppear(key, c) {
    const b = BOSSES[key];
    const fair = S.p * c.P;
    let push, line;
    if (key === "gambler") {
      const st = streak();
      if (st.kind === "sun") { push = Math.min(c.P, Math.round(fair * 2.4)); line = `连晴 <b>${st.len}</b> 天了！明天<b>肯定</b>下雨，价钱给我翻倍！`; }
      else { push = Math.round(fair * 0.35); line = `连下 <b>${st.len}</b> 天了，明天<b>总该</b>晴了，便宜卖！`; }
    } else if (key === "tiny") {
      push = Math.round(c.P * 0.03);
      line = `才 <b>${Math.round(S.p * 100)}%</b>，不可能轮到我们！收 <b>${push}</b> 文意思一下，白赚！`;
    } else {
      push = Math.max(1, Math.round(fair * 0.8));
      line = `金库才 ${Math.round(S.cash)}？管他呢，<b>来者不拒</b>，便宜点也要卖！`;
    }
    const g = Sc.spawn(b.art, SPOT.right);
    S.bossG = g;
    S.custSay = sayHtml("say-cust");
    say("say-cust", "");
    Snd.boss();
    await g.walkTo(SPOT.boss);
    await g.face(1);
    g.act("point");
    g.emote("shock");
    say("say-boss", `<b>${b.name}</b>：${line}<small>他伸手把你的报价拨到了 ${push}。点他一下，让他走开。</small>`, b.art);
    animateSlider(push);
  }
  async function dismissBoss() {
    if ($("say-boss").hidden) return;
    say("say-boss", "");
    if (S.custSay && $("btn-quote").disabled === false) say("say-cust", S.custSay);
    S.custSay = null;
    if (S.bossG) { const g = S.bossG; S.bossG = null; g.release("point"); await sleep(250); leave(g, "right"); }
  }

  function animateSlider(target) {
    const s = $("premium"), from = +s.value, t0 = performance.now();
    const step = (t) => { const k = Math.min(1, (t - t0) / 700); s.value = Math.round(from + (target - from) * k); updateDesk(); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  function updateDesk() {
    const c = S && S.cur;
    if (!c) return;
    const premium = +$("premium").value;
    const pv = $("premium-val");
    if (pv.textContent !== String(premium)) { pv.textContent = premium; pulse(pv, "tick"); }
    $("abacus-fill").style.width = `calc(18px + (100% - 36px) * ${premium / Math.max(1, c.P)} - 4px)`;
    const ev = S.p * c.P;
    const gm = $("ghost-mark");
    if (S.day <= HINT_DAYS) {
      gm.hidden = false;
      gm.style.left = `calc(18px + (100% - 36px) * ${ev / c.P})`;
      $("ev-hint").innerHTML = `期望赔付 = ${Math.round(S.p * 100)}% × ${c.P} = <b>${Math.round(ev)}</b>。报价高过它才赚；太高，没人买。`;
    } else {
      gm.hidden = true;
      $("ev-hint").textContent = S.day === HINT_DAYS + 1 ? "从今天起，期望赔付要你自己心算了。" : "";
    }
    const exp = exposure();
    $("exposure").textContent = `${exp} + ${c.P}`;
    $("exposure-cash").textContent = Math.round(S.cash);
    const ratio = (exp + c.P) / Math.max(1, S.cash);
    const bar = $("exposure-bar");
    bar.style.width = Math.min(100, ratio * 100) + "%";
    bar.className = "bar-fill" + (ratio > 1 ? " danger" : ratio > 0.7 ? " warn" : "");
  }

  function setButtons(on) { $("btn-quote").disabled = !on; $("btn-decline").disabled = !on; }

  function judgeBoss(premium, declined) {
    const key = S.curBoss;
    if (!key) return;
    const c = S.cur, fair = S.p * c.P;
    let followed;
    if (key === "gambler") followed = !declined && (streak().kind === "sun" ? premium >= fair * 1.9 : premium <= fair * 0.6);
    else if (key === "tiny") followed = !declined && premium < fair;
    else followed = !declined && exposure() + c.P > S.cash + premium;
    if (followed) S.bossFollowed = key;
    S.lastBossKey = key;
  }

  async function quote() {
    const c = S.cur, g = S.custG;
    const premium = +$("premium").value;
    setButtons(false);
    judgeBoss(premium, false);
    dismissBoss();
    $("btn-quote").classList.add("pressed");
    setTimeout(() => $("btn-quote").classList.remove("pressed"), 160);
    Sc.stamp(() => Snd.stamp());
    await sleep(380);
    const buys = willBuy(c, S.p, premium);
    if (buys) {
      const cheap = premium < S.p * c.P;
      mood(g, "happy");
      g.emote("happy");
      say("say-cust", cheap ? "这么便宜？<b>成交！</b>（他偷偷笑了）" : "价钱公道，<b>成交</b>。");
      S.sold.push({ premium, P: c.P, art: c.art, name: c.name });
      S.cash += premium;
      const text = `${c.name} · 收${premium} · 赔${c.P}`;
      stampSlip(text).then(() => {
        const tag = document.createElement("div");
        tag.className = "policy";
        tag.textContent = text;
        $("policies").appendChild(tag);
        tag.scrollIntoView && $("policies").scrollTo({ left: 9999, behavior: "smooth" });
      });
      setTimeout(() => {
        Snd.coin();
        const n = Math.min(9, 3 + Math.round(premium / 30));
        let landed = 0;
        Sc.coins(n, [g.x + 8, SPOT.ground - 70], cashTarget(), () => { if (++landed === 1) renderHud(premium); pulse($("hud-cash"), "land"); });
        Sc.count();
      }, 450);
    } else {
      mood(g, "angry");
      g.emote("angry");
      Snd.no();
      say("say-cust", "太贵了，<b>不买了</b>。");
    }
    await sleep(1300);
    say("say-cust", "");
    leave(g, "left");
    await sleep(1100);
    nextCustomer();
  }

  async function decline() {
    const g = S.custG;
    setButtons(false);
    judgeBoss(0, true);
    dismissBoss();
    mood(g, "shock");
    g.emote("shock");
    say("say-cust", "唉，那我去别家问问。");
    await sleep(1000);
    say("say-cust", "");
    leave(g, "left");
    await sleep(1100);
    nextCustomer();
  }

  // ================= 夜晚与天亮 =================
  async function endOfDay() {
    setButtons(false);
    const rain = S.rng() < S.p;
    S.weather.push(rain);
    S.decisions.push({ p: S.p, sold: S.sold.map((x) => ({ premium: x.premium, P: x.P })) });
    const pay = rain ? exposure() : 0;
    const income = S.sold.reduce((a, x) => a + x.premium, 0);

    // 入夜：收摊 → 天黑 → 揭晓
    say("say-cust", ""); say("say-boss", "");
    $("app").classList.add("night");
    Sc.setGround(0.72);
    Sc.sky("dusk", 0, { rate: 2 });
    await sleep(1500);
    Sc.sky("night", 0, { rate: 2 });
    await sleep(1500);
    let rv = null;
    if (rain) {
      const heavy = S.p >= 0.5 || pay > 400;
      Sc.sky("rain", 0, { rain: S.p >= 0.6 ? 1.6 : 1, rate: 1.6 });
      Snd.rain(true);
      if (heavy) { Sc.flash(); Snd.thunder(); shake(false); }
      rv = await reveal(true, heavy);
      await sleep(700);
      if (pay) {
        Snd.pay();
        const from = cashTarget();
        Sc.coins(Math.min(14, 3 + Math.round(pay / 60)), from, [-30, 330]);
        S.cash -= pay;
        renderHud(-pay);
        if (pay >= 300 || S.cash < 0) { shake(true); Sc.splash(pay >= 600 ? 1.5 : 1.1); if (S.cash < 0) setTimeout(() => Sc.splash(1.3), 220); }
      }
    } else {
      Sc.sky("dawn", 0, { rate: 1.3 });
      rv = await reveal(false);
      await sleep(600);
      if (income) { Snd.win(); Sc.keeper.act("cheer"); Sc.keeper.emote("happy"); }
    }
    await sleep(1000);
    hideReveal(rv);

    $("night-title").textContent = rain ? `第 ${S.day} 天 · 下雨了` : `第 ${S.day} 天 · 大晴天`;
    let html = `<div class="line"><span>天气站报的降雨概率</span><b>${Math.round(S.p * 100)}%</b></div>`;
    html += `<div class="line"><span>今日收保费</span><span class="plus">+${income}</span></div>`;
    if (rain && S.sold.length) S.sold.forEach((x) => { html += `<div class="line"><span>${x.name} 理赔</span><span class="minus">-${x.P}</span></div>`; });
    else if (!rain && S.sold.length) html += `<div class="line"><span>无人理赔，保费全进金库</span><span></span></div>`;
    else html += `<div class="line"><span>今天一单没卖</span><span></span></div>`;
    html += `<div class="line"><span>金库</span><b>${Math.round(S.cash)}</b></div>`;
    $("night-ledger").innerHTML = html;

    const lesson = $("night-lesson");
    lesson.hidden = true;
    const key = S.lastBossKey;
    if (key) {
      const b = BOSSES[key];
      if (!S.bossFollowed) {
        const first = !save.dex[key];
        save.dex[key] = true; persist();
        lesson.innerHTML = `<b>识破${b.name}！</b>${first ? "（收入图鉴）" : ""}<br>${b.lesson}`;
      } else lesson.innerHTML = `<b>你听了${b.name}的话……</b><br>${b.lesson}`;
      lesson.hidden = false;
    }
    $("btn-next-day").textContent = S.cash < 0 ? "金库空了……" : S.day >= DAYS ? "雨季结束 · 看结果" : "下一天";
    $("screen-night").hidden = false;
    frameScene();
  }

  function afterNight() {
    $("screen-night").hidden = true;
    $("app").classList.remove("night");
    frameScene();
    if (S.cash < 0 || S.day >= DAYS) return endSeason();
    startDay();
  }

  // ================= 结算与平行雨季 =================
  function simulateWorlds(decisions, n) {
    const rng = mulberry32(12345);
    const results = [];
    let bust = 0;
    for (let k = 0; k < n; k++) {
      let cash = START_CASH, dead = false;
      for (const d of decisions) {
        const income = d.sold.reduce((a, x) => a + x.premium, 0);
        const pay = rng() < d.p ? d.sold.reduce((a, x) => a + x.P, 0) : 0;
        cash += income - pay;
        if (cash < 0) { dead = true; break; }
      }
      if (dead) bust++;
      results.push(dead ? -1 : cash);
    }
    return { results, bust: bust / n };
  }

  function endSeason() {
    Snd.rain(false);
    Sc.clear();
    const bust = S.cash < 0;
    const win = !bust && S.cash >= TARGET;
    if (win) { Snd.win(); Sc.sky("sun"); Sc.festival(true); }
    $("end-title").textContent = bust ? "金库被赔空了" : win ? "撑过雨季，赚到了" : "撑过雨季，没赚够";
    $("end-sub").innerHTML = bust ? `第 ${S.day} 天的一场雨让你破产。` : `最后金库 <b>${Math.round(S.cash)}</b>，目标 ${TARGET}。`;

    const sim = simulateWorlds(S.decisions, 1000);
    const reach = sim.results.filter((x) => x >= TARGET).length / sim.results.length;
    $("multi").innerHTML =
      `<div class="stat"><b style="color:var(--seal)">${Math.round(sim.bust * 100)}%</b><span>的平行雨季里破产</span></div>` +
      `<div class="stat"><b style="color:var(--jade)">${Math.round(reach * 100)}%</b><span>的平行雨季里达标</span></div>`;
    const bins = 12, hi = 2400;
    const counts = new Array(bins + 1).fill(0);
    const binOf = (x) => (x < 0 ? 0 : Math.min(bins, 1 + Math.floor((x / hi) * (bins - 1))));
    sim.results.forEach((x) => counts[binOf(x)]++);
    const max = Math.max(...counts);
    const youBin = bust ? 0 : binOf(S.cash);
    $("hist").innerHTML = counts.map((c, i) => `<div class="${i === 0 ? "bust" : i === youBin ? "you" : ""}" style="height:${(c / max) * 100}%"></div>`).join("");
    const better = sim.results.filter((x) => x > S.cash).length / sim.results.length;
    $("luck").textContent = bust
      ? `红柱是破产的雨季。你这套报价在 ${Math.round((1 - sim.bust) * 100)}% 的雨季里能活下来——${sim.bust < 0.3 ? "这次是运气差，但风险也不小" : "这套报价本身就很危险"}。`
      : `金柱是你这一季。${Math.round(better * 100)}% 的平行雨季比你赚得多——${better > 0.6 ? "这次运气不太好" : better < 0.3 ? "这次运气不错" : "运气平平"}。看懂这张图，比一季的输赢更重要。`;
    save.seasons = (save.seasons || 0) + 1;
    if (win) save.wins = (save.wins || 0) + 1;
    persist();
    $("btn-branch-start").hidden = false;
    show("screen-end");
  }

  // ================= 开分店：教学徒 =================
  function apprenticePrice(rule, c, p, st, cash, exp) {
    let price = rule.P ? c.P : 100;
    if (rule.p) price *= p;
    price *= 1 + rule.m;
    if (rule.sun && st.kind === "sun" && st.len >= 3) price *= 2;
    if (rule.rain && st.kind === "rain" && st.len >= 3) price *= 0.5;
    if (rule.big && c.P >= 500) price *= 0.3;
    if (rule.cap && exp + c.P > cash + price) return null;
    return Math.round(price);
  }
  function runApprentice(rule, worlds, days, finals) {
    let bust = 0, profitSum = 0, sold = 0, offered = 0;
    for (let w = 0; w < worlds; w++) {
      const rng = mulberry32(777 + w * 31);
      let cash = START_CASH, dead = false;
      const weather = [];
      for (let d = 1; d <= days; d++) {
        const day = ((d - 1) % DAYS) + 1;
        const p = dayForecast(rng, day);
        const custs = makeCustomers(rng, day);
        const last = weather.length ? weather[weather.length - 1] : null;
        let len = 0;
        for (let i = weather.length - 1; i >= 0 && weather[i] === last; i--) len++;
        const st = { kind: last === null ? null : last ? "rain" : "sun", len };
        let exp = 0, income = 0;
        for (const c of custs) {
          offered++;
          const price = apprenticePrice(rule, c, p, st, cash + income, exp);
          if (price === null) continue;
          if (willBuy(c, p, price)) { income += price; exp += c.P; sold++; }
        }
        const rain = rng() < p;
        weather.push(rain);
        cash += income - (rain ? exp : 0);
        if (cash < 0) { dead = true; break; }
      }
      if (dead) bust++;
      if (finals) finals.push(dead ? -1 : cash);
      profitSum += dead ? -START_CASH : cash - START_CASH;
    }
    return { bust: bust / worlds, avg: profitSum / worlds, rate: sold / offered };
  }

  const readRule = () => ({
    p: $("r-p").checked, P: $("r-P").checked, m: +$("r-m").value / 100,
    cap: $("r-cap").checked, sun: $("r-sun").checked, rain: $("r-rain").checked, big: $("r-big").checked,
  });
  function renderFormula() {
    const r = readRule();
    $("r-m-val").textContent = Math.round(r.m * 100) + "%";
    const parts = [r.P ? "赔付金额" : "100"];
    if (r.p) parts.push("降雨概率");
    parts.push(`(1 + ${Math.round(r.m * 100)}%)`);
    let txt = `学徒报价 = <b>${parts.join(" × ")}</b>`;
    const extra = [];
    if (r.cap) extra.push("赔不起就拒保");
    if (r.sun) extra.push("连晴翻倍");
    if (r.rain) extra.push("连雨减半");
    if (r.big) extra.push("大单三折");
    if (extra.length) txt += `<br>另外：${extra.join("、")}`;
    $("formula").innerHTML = txt;
  }
  const TRAPS = { sun: "连晴 3 天以上，报价翻倍", rain: "连雨 3 天以上，报价减半", big: "大单打三折" };
  function train() {
    const r = readRule();
    const res = runApprentice(r, 300, 30);
    const harmful = [];
    Object.keys(TRAPS).forEach((k) => {
      if (!r[k]) return;
      const alt = runApprentice(Object.assign({}, r, { [k]: false }), 300, 30);
      if (alt.avg - res.avg > 20 && alt.bust <= res.bust) harmful.push({ k, gain: Math.round(alt.avg - res.avg) });
    });
    const pass = res.bust <= 0.02 && res.avg >= 600 && harmful.length === 0;
    const tips = [];
    if (!r.P) tips.push("报价里没有<b>赔付金额</b>：赔 100 和赔 800 的单子收一样的钱。");
    if (!r.p) tips.push("报价里没有<b>降雨概率</b>：晴天多的日子也收一样的钱，客人都跑了。");
    if (r.p && r.P && r.m < 0.2) tips.push("加价太少：收的保费只比期望赔付多一点，赚不到钱。");
    if (r.m > 0.55) tips.push("加价太多：客人嫌贵，没几个人买。");
    if (!r.cap) tips.push("没让学徒看<b>金库够不够赔</b>：同一天的保单会一起下雨，一场雨就能赔光。");
    harmful.forEach((h) => tips.push(`“${TRAPS[h.k]}”这条去掉，分店平均能多赚 <b>${h.gain}</b>。${h.k === "big" ? "小概率大赔付的单子最不能贱卖。" : "前几天的天气不影响明天——这是<b>赌徒谬误</b>。"}`));
    const box = $("train-result");
    box.innerHTML = `<h3>${pass ? "教会了 · 学徒把分店打理得很好" : "学徒还没出师"}</h3>` +
      `<div class="multi"><div class="stat"><b style="color:${res.bust <= 0.02 ? "var(--jade)" : "var(--seal)"}">${(res.bust * 100).toFixed(1)}%</b><span>破产率（要 ≤ 2%）</span></div>` +
      `<div class="stat"><b style="color:${res.avg >= 600 ? "var(--jade)" : "var(--seal)"}">${Math.round(res.avg)}</b><span>30 天平均赚（要 ≥ 600）</span></div></div>` +
      `<p class="small">成交率 ${Math.round(res.rate * 100)}%</p>` +
      (pass ? `<p class="small">能把规则讲清楚、让别人照着做也不出错，才是真的学会了。</p>` : tips.map((t) => `<p class="small">· ${t}</p>`).join(""));
    box.hidden = false;
    if (pass) { save.dex.teacher = true; persist(); Snd.win(); }
  }

  // ================= 图鉴 =================
  const portraitCache = {};
  const portrait = (key) => `<img class="portrait" alt="" src="${portraitCache[key] || (portraitCache[key] = Sc.portrait(key))}">`;
  function openDex() {
    const items = Object.entries(BOSSES).map(([k, b]) => {
      const got = !!save.dex[k];
      return `<div class="dex-item ${got ? "" : "locked"}">${portrait(b.art)}<div>` +
        `<b>${got ? b.name : "？？？"}</b><p>${got ? b.motto : "在雨季里识破它才能收录"}</p>${got ? `<p>${b.lesson}</p>` : ""}</div></div>`;
    });
    const t = !!save.dex.teacher;
    items.push(`<div class="dex-item ${t ? "" : "locked"}">${portrait("apprentice")}<div><b>${t ? "出师的学徒" : "？？？"}</b>` +
      `<p>${t ? "你把定价规则教会了学徒：报价 = 概率 × 赔付 × (1 + 加价)，再加一条“赔不起就拒保”。" : "在分店教会学徒才能收录"}</p></div></div>`);
    $("dex-list").innerHTML = items.join("");
    $("screen-dex").hidden = false;
  }

  // ================= 事件 =================
  $("btn-start").onclick = newSeason;
  $("btn-again").onclick = newSeason;
  $("premium").addEventListener("input", updateDesk);
  $("btn-quote").onclick = quote;
  $("btn-decline").onclick = decline;
  $("say-boss").onclick = dismissBoss;
  $("btn-next-day").onclick = afterNight;
  $("btn-dex-start").onclick = openDex;
  $("btn-dex-end").onclick = openDex;
  $("btn-dex-close").onclick = () => { $("screen-dex").hidden = true; };
  const openBranch = () => {
    renderFormula();
    $("apprentice-art").src = portraitCache.apprentice || (portraitCache.apprentice = Sc.portrait("apprentice"));
    $("train-result").hidden = true;
    show("screen-branch");
  };
  $("btn-branch").onclick = openBranch;
  $("btn-branch-start").onclick = openBranch;
  $("btn-branch-back").onclick = () => show("screen-start");
  ["r-p", "r-P", "r-m", "r-cap", "r-sun", "r-rain", "r-big"].forEach((id) => $(id).addEventListener("input", renderFormula));
  $("btn-train").onclick = train;
  $("btn-pause").onclick = () => { $("screen-pause").hidden = false; };
  $("btn-resume").onclick = () => { $("screen-pause").hidden = true; };
  $("btn-quit").onclick = () => { $("screen-pause").hidden = true; $("app").classList.remove("night"); Snd.rain(false); Sc.clear(); Sc.festival(false); Sc.sky("day", 0.3); say("say-cust", ""); say("say-boss", ""); show("screen-start"); };
  $("btn-mute").onclick = () => { Snd.muted = !Snd.muted; save.muted = Snd.muted; persist(); $("btn-mute").textContent = Snd.muted ? "×" : "♪"; if (Snd.muted) Snd.rain(false); };
  // 所有按钮按下时都“落一下”
  document.addEventListener("pointerdown", (e) => { const b = e.target.closest && e.target.closest(".btn"); if (b && !b.disabled) { b.classList.add("pressed"); setTimeout(() => b.classList.remove("pressed"), 140); } });

  $("start-days").textContent = DAYS;
  $("start-target").textContent = TARGET;
  if (save.seasons) $("btn-branch-start").hidden = false;
  show("screen-start");

  // 开始界面：村民在村口走动
  (async function ambient() {
    const keys = ["farmer", "washer", "kite", "scholar", "melon", "bride", "mason", "opera"];
    let i = 0;
    while (true) {
      if (!$("screen-start").classList.contains("active")) { await sleep(800); continue; }
      const f = Sc.spawn(keys[i++ % keys.length], SPOT.left, { vmax: 62 });
      await f.walkTo(SPOT.right);
      f.remove();
      await sleep(400 + Math.random() * 1500);
    }
  })();

  if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
  window.__qingyu = { runApprentice, simulateWorlds, willBuy, get state() { return S; } };
})();
