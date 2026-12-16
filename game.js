// 晴雨保险行 —— 用概率给天气保险定价
(function () {
  "use strict";

  // ---------------- 规则与数据 ----------------
  const DAYS = 15;
  const START_CASH = 1000;
  const TARGET = 1400;
  const HINT_DAYS = 3;          // 前几天显示“期望赔付”刻度
  const BIG_DAYS = [5, 11];     // 庙会：小概率、大赔付

  const CUSTOMERS = [
    { face: "🧑‍🌾", name: "稻农老周", need: "明天要晒稻谷", P: [180, 240] },
    { face: "👰", name: "新娘小美", need: "明天在院子里办婚礼", P: [260, 340] },
    { face: "🧺", name: "洗衣铺阿珍", need: "明天要晾一整院子衣服", P: [100, 150] },
    { face: "🍉", name: "瓜摊阿福", need: "明天出摊卖西瓜", P: [120, 180] },
    { face: "🎭", name: "戏班班主", need: "明天搭台唱露天戏", P: [220, 300] },
    { face: "🪁", name: "风筝铺小林", need: "明天办风筝比赛", P: [140, 200] },
    { face: "🧱", name: "泥瓦匠大刘", need: "明天要晒新砖坯", P: [160, 220] },
    { face: "📚", name: "书生阿文", need: "明天要晒一屋子旧书", P: [90, 130] },
  ];
  const BIG = { face: "🏮", name: "庙会会首", need: "明天办全村庙会，搭了几十个摊", P: [800, 900] };

  const BOSSES = {
    gambler: {
      face: "🎲", name: "赌徒谬误先生",
      motto: "“连晴好几天了，明天肯定下雨！”",
      lesson: "每天下不下雨，和前几天<b>没有关系</b>。连晴五天，明天的降雨概率还是天气站说的那个数。按“该轮到了”去调价，只会把生意赶跑，或者把价卖亏。",
    },
    tiny: {
      face: "🙈", name: "“轮不到我”小姐",
      motto: "“才百分之十，不可能轮到我们！”",
      lesson: "概率小 ≠ 不会发生。10% 的雨，十个庙会里就有一个会被淋。<b>期望赔付 = 概率 × 赔付</b>，大单的期望赔付一点也不小。",
    },
    allin: {
      face: "🤑", name: "全押先生",
      motto: "“多卖一单多赚一单，来者不拒！”",
      lesson: "同一天的保单<b>会一起下雨、一起赔</b>，风险不会互相抵消。卖之前看看：如果明天下雨，总赔付会不会超过金库？",
    },
  };

  // ---------------- 随机数 ----------------
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const ri = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];

  // 每天的降雨概率（10% 一档）
  function dayForecast(rng, day) {
    if (BIG_DAYS.includes(day)) return 0.1;
    return ri(rng, 1, 8) / 10;
  }
  function makeCustomers(rng, day) {
    const list = [];
    const n = day <= 2 ? 2 : ri(rng, 2, 3);
    const pool = CUSTOMERS.slice();
    for (let i = 0; i < n; i++) {
      const c = pool.splice(Math.floor(rng() * pool.length), 1)[0];
      list.push(makeCustomer(rng, c));
    }
    if (BIG_DAYS.includes(day)) list.push(makeCustomer(rng, BIG, true));
    return list;
  }
  function makeCustomer(rng, tpl, big) {
    const P = Math.round(ri(rng, tpl.P[0], tpl.P[1]) / 10) * 10;
    return {
      face: tpl.face, name: tpl.name, need: tpl.need, P, big: !!big,
      // 顾客愿意比“期望赔付”多付多少（怕风险的人愿意多付）
      aversion: 0.25 + rng() * 0.5,
    };
  }
  // 顾客是否接受：报价不超过他心里的价
  function willBuy(c, p, premium) {
    const maxPay = Math.min(c.P * 0.95, p * c.P * (1 + c.aversion));
    return premium <= maxPay;
  }

  // ---------------- 存档 ----------------
  const SAVE_KEY = "qingyu-save-v1";
  const save = (() => {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; }
  })();
  save.dex = save.dex || {};
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }

  // ---------------- DOM ----------------
  const $ = (id) => document.getElementById(id);
  const screens = ["screen-start", "screen-game", "screen-end", "screen-branch"];
  function show(id) {
    screens.forEach((s) => $(s).classList.toggle("active", s === id));
    window.scrollTo(0, 0);
  }
  function toast(msg) {
    const t = $("toast");
    t.innerHTML = msg;
    t.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove("show"), 2200);
  }

  // ---------------- 一局的状态 ----------------
  let S = null;

  function newSeason() {
    const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;
    S = {
      rng: mulberry32(seed),
      day: 0, cash: START_CASH,
      weather: [],            // true=下雨
      decisions: [],          // 每天：{p, sold:[{premium,P}]}，给平行宇宙用
      paused: false,
    };
    $("hud-days").textContent = DAYS;
    $("hud-target").textContent = TARGET;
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
    S.bossToday = null;
    S.bossFollowed = false;
    S.bossResisted = 0;
    S.bossQuotes = 0;

    const st = streak();
    if (st.len >= 3) S.bossToday = "gambler";
    S.streakKind = st.kind;

    renderHud();
    renderSky();
    $("policies").innerHTML = "";
    nextCustomer();
  }

  function renderHud(delta) {
    const el = $("hud-cash");
    el.textContent = Math.round(S.cash);
    el.classList.remove("flash-up", "flash-down");
    if (delta) { void el.offsetWidth; el.classList.add(delta > 0 ? "flash-up" : "flash-down"); }
    $("hud-day").textContent = S.day;
  }

  function renderSky() {
    const pct = Math.round(S.p * 100);
    $("forecast").textContent = pct + "%";
    $("sky-art").textContent = S.p >= 0.7 ? "🌧️" : S.p >= 0.5 ? "🌦️" : S.p >= 0.3 ? "⛅" : "🌤️";
    $("sky").classList.toggle("gloomy", S.p >= 0.6);
    const h = $("history");
    h.innerHTML = "";
    const last = S.weather.slice(-8);
    const st = streak();
    last.forEach((r, i) => {
      const s = document.createElement("span");
      s.textContent = r ? "🌧️" : "☀️";
      if (st.len >= 3 && i >= last.length - st.len) s.className = "streak";
      h.appendChild(s);
    });
    if (!last.length) h.innerHTML = '<span class="small">还没有天气记录</span>';
  }

  function exposure() { return S.sold.reduce((a, x) => a + x.P, 0); }

  function nextCustomer() {
    S.cur = S.queue.shift();
    if (!S.cur) return endOfDay();
    const c = S.cur;
    const cust = $("customer");
    cust.className = "customer";
    void cust.offsetWidth;
    cust.classList.add("enter");
    $("cust-face").textContent = c.face;
    $("cust-bubble").innerHTML = `我是<b>${c.name}</b>，${c.need}。<br>要是下雨，请赔我 <b>${c.P}</b>。保费多少？`;
    const slider = $("premium");
    slider.max = c.P;
    slider.value = Math.round(c.P * 0.5);
    $("payout").textContent = c.P;
    setButtons(true);

    // 误区 Boss 登场
    let boss = null;
    if (c.big) boss = "tiny";
    else if (S.bossToday === "gambler") boss = "gambler";
    else if (exposure() + c.P > S.cash && S.day >= 3) boss = "allin";
    S.curBoss = boss;
    if (boss) bossAppear(boss, c);
    else $("boss").hidden = true;

    updateDesk();
  }

  function bossAppear(key, c) {
    const b = BOSSES[key];
    const fair = S.p * c.P;
    let push, line;
    if (key === "gambler") {
      const st = streak();
      if (st.kind === "sun") {
        push = Math.min(c.P, Math.round(fair * 2.4));
        line = `连晴 <b>${st.len}</b> 天了！明天<b>肯定</b>下雨，价钱给我翻倍！`;
      } else {
        push = Math.round(fair * 0.35);
        line = `连下 <b>${st.len}</b> 天了，明天<b>总该</b>晴了，便宜卖！`;
      }
    } else if (key === "tiny") {
      push = Math.round(c.P * 0.03);
      line = `才 <b>${Math.round(S.p * 100)}%</b>，不可能轮到我们！收 <b>${push}</b> 意思一下，白赚！`;
    } else {
      push = Math.max(1, Math.round(fair * 0.8));
      line = `金库才 ${Math.round(S.cash)}？管他呢，<b>来者不拒</b>，便宜点也要卖！`;
    }
    S.bossPush = push;
    $("boss-face").textContent = b.face;
    $("boss-bubble").innerHTML = `<b>${b.name}</b>：${line}<br><small>（他把你的报价拨到了 ${push}，点一下他让他闭嘴）</small>`;
    $("boss").hidden = false;
    // 他伸手拨动报价
    animateSlider(push);
  }

  function animateSlider(target) {
    const s = $("premium");
    const from = +s.value;
    const t0 = performance.now();
    function step(t) {
      const k = Math.min(1, (t - t0) / 600);
      s.value = Math.round(from + (target - from) * k);
      updateDesk();
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function updateDesk() {
    const c = S.cur;
    if (!c) return;
    const premium = +$("premium").value;
    $("premium-val").textContent = premium;
    const ev = S.p * c.P;
    const gm = $("ghost-mark");
    if (S.day <= HINT_DAYS) {
      gm.hidden = false;
      gm.style.left = `calc(${(ev / c.P) * 100}% )`;
      $("ev-hint").innerHTML = `期望赔付 = ${Math.round(S.p * 100)}% × ${c.P} = <b>${Math.round(ev)}</b>。报价高于它才赚，太高没人买。`;
    } else {
      gm.hidden = true;
      $("ev-hint").textContent = S.day === HINT_DAYS + 1 ? "从今天起，期望赔付要你自己算了。" : "";
    }
    const exp = exposure();
    const withThis = exp + c.P;
    $("exposure").textContent = `${exp} (+${c.P})`;
    $("exposure-cash").textContent = Math.round(S.cash);
    const ratio = withThis / Math.max(1, S.cash);
    const bar = $("exposure-bar");
    bar.style.width = Math.min(100, ratio * 100) + "%";
    bar.className = "bar-fill" + (ratio > 1 ? " danger" : ratio > 0.7 ? " warn" : "");
  }

  function setButtons(on) {
    $("btn-quote").disabled = !on;
    $("btn-decline").disabled = !on;
  }

  function judgeBoss(premium, declined) {
    const key = S.curBoss;
    if (!key) return;
    const c = S.cur;
    const fair = S.p * c.P;
    let followed;
    if (key === "gambler") {
      followed = streak().kind === "sun" ? premium >= fair * 1.9 : premium <= fair * 0.6;
      if (declined) followed = false;
    } else if (key === "tiny") {
      followed = !declined && premium < fair;
    } else {
      // 全押：卖了之后下雨就赔不起
      followed = !declined && exposure() + c.P > S.cash + premium;
    }
    S.bossQuotes++;
    if (followed) S.bossFollowed = key;
    else S.bossResisted++;
    S.lastBossKey = key;
  }

  function quote() {
    const c = S.cur;
    const premium = +$("premium").value;
    judgeBoss(premium, false);
    $("boss").hidden = true;
    setButtons(false);
    const buys = willBuy(c, S.p, premium);
    const ev = S.p * c.P;
    const cust = $("customer");
    if (buys) {
      const cheap = premium < ev;
      $("cust-bubble").innerHTML = cheap ? "这么便宜？<b>成交！</b>😄（他偷笑着走了）" : "嗯，价钱公道，<b>成交</b>。";
      S.sold.push({ premium, P: c.P, face: c.face, name: c.name });
      S.cash += premium;
      renderHud(premium);
      const tag = document.createElement("div");
      tag.className = "policy";
      tag.textContent = `${c.face} 收${premium} · 赔${c.P}`;
      $("policies").appendChild(tag);
      setTimeout(() => { cust.classList.add("leave-happy"); }, 650);
    } else {
      $("cust-bubble").innerHTML = "太贵了，<b>不买了</b>。😤";
      cust.classList.add("shake");
      setTimeout(() => { cust.classList.add("leave-angry"); }, 650);
    }
    S.lastQuote = { premium, P: c.P, bought: buys };
    setTimeout(nextCustomer, 1150);
  }

  function decline() {
    const c = S.cur;
    judgeBoss(0, true);
    $("boss").hidden = true;
    setButtons(false);
    $("cust-bubble").innerHTML = "唉，那我找别家吧。";
    $("customer").classList.add("leave-angry");
    setTimeout(nextCustomer, 900);
  }

  // ---------------- 夜晚 ----------------
  function endOfDay() {
    $("boss").hidden = true;
    const rain = S.rng() < S.p;
    S.weather.push(rain);
    S.decisions.push({ p: S.p, sold: S.sold.map((x) => ({ premium: x.premium, P: x.P })) });
    const pay = rain ? exposure() : 0;
    const income = S.sold.reduce((a, x) => a + x.premium, 0);
    S.cash -= pay;

    // 雨的动画
    const layer = $("rain-layer");
    layer.innerHTML = "";
    if (rain) {
      for (let i = 0; i < 40; i++) {
        const d = document.createElement("div");
        d.className = "drop";
        d.style.left = Math.random() * 100 + "%";
        d.style.animationDelay = Math.random() * 0.7 + "s";
        layer.appendChild(d);
      }
      $("sky").classList.add("gloomy");
      $("sky-art").textContent = "🌧️";
    } else {
      $("sky").classList.remove("gloomy");
      $("sky-art").textContent = "☀️";
    }

    setTimeout(() => {
      layer.innerHTML = "";
      $("night-art").textContent = rain ? "🌧️" : "☀️";
      $("night-title").textContent = rain ? `第 ${S.day} 天：下雨了！` : `第 ${S.day} 天：大晴天`;
      let html = `<div>天气站说降雨概率 <b>${Math.round(S.p * 100)}%</b></div>`;
      html += `<div>今天收保费 <span class="plus">+${income}</span></div>`;
      if (rain && S.sold.length) {
        S.sold.forEach((x) => { html += `<div>${x.face} ${x.name} 理赔 <span class="minus">-${x.P}</span></div>`; });
      } else if (!rain && S.sold.length) {
        html += `<div>没人来理赔，保费全进了金库 🎉</div>`;
      } else {
        html += `<div>今天一单没卖。</div>`;
      }
      html += `<div>金库：<b>${Math.round(S.cash)}</b></div>`;
      $("night-ledger").innerHTML = html;
      renderHud(rain ? -pay : income);

      // Boss 结局
      const lesson = $("night-lesson");
      lesson.hidden = true;
      const key = S.lastBossKey;
      S.lastBossKey = null;
      if (key) {
        const b = BOSSES[key];
        if (!S.bossFollowed) {
          const first = !save.dex[key];
          save.dex[key] = true; persist();
          lesson.innerHTML = `<b>识破 ${b.face} ${b.name}！</b>${first ? "（收入图鉴）" : ""}<br>${b.lesson}`;
        } else {
          lesson.innerHTML = `<b>你听了 ${b.face} ${b.name} 的话……</b><br>${b.lesson}`;
        }
        lesson.hidden = false;
      }

      const btn = $("btn-next-day");
      if (S.cash < 0) {
        btn.textContent = "金库空了……";
      } else if (S.day >= DAYS) {
        btn.textContent = "雨季结束，看结果";
      } else {
        btn.textContent = "下一天";
      }
      $("screen-night").hidden = false;
    }, rain ? 1400 : 700);
  }

  function afterNight() {
    $("screen-night").hidden = true;
    if (S.cash < 0 || S.day >= DAYS) return endSeason();
    startDay();
  }

  // ---------------- 结算与平行宇宙 ----------------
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
    const bust = S.cash < 0;
    const win = !bust && S.cash >= TARGET;
    $("end-art").textContent = bust ? "💸" : win ? "🏆" : "🌂";
    $("end-title").textContent = bust ? "金库被赔空了" : win ? "撑过雨季，赚到了！" : "撑过雨季，但没赚够";
    $("end-sub").innerHTML = bust
      ? `第 ${S.day} 天的一场雨让你破产。`
      : `最后金库 <b>${Math.round(S.cash)}</b>，目标 ${TARGET}。`;

    const sim = simulateWorlds(S.decisions, 1000);
    const alive = sim.results.filter((x) => x >= 0).sort((a, b) => a - b);
    const median = alive.length ? alive[Math.floor(alive.length / 2)] : 0;
    const reach = sim.results.filter((x) => x >= TARGET).length / sim.results.length;
    $("multi").innerHTML =
      `<div class="stat"><b style="color:var(--red)">${Math.round(sim.bust * 100)}%</b><span>平行宇宙里破产</span></div>` +
      `<div class="stat"><b style="color:var(--teal)">${Math.round(reach * 100)}%</b><span>平行宇宙里达标</span></div>`;

    // 直方图
    const bins = 12, lo = 0, hi = 2400;
    const counts = new Array(bins + 1).fill(0);
    sim.results.forEach((x) => {
      if (x < 0) counts[0]++;
      else counts[Math.min(bins, 1 + Math.floor(((x - lo) / (hi - lo)) * (bins - 1)))]++;
    });
    const max = Math.max(...counts);
    const youBin = bust ? 0 : Math.min(bins, 1 + Math.floor(((S.cash - lo) / (hi - lo)) * (bins - 1)));
    $("hist").innerHTML = counts.map((c, i) =>
      `<div class="${i === 0 ? "bust" : i === youBin ? "you" : ""}" style="height:${(c / max) * 100}%" title="${c}"></div>`).join("");
    const better = bust ? sim.results.filter((x) => x >= 0).length : sim.results.filter((x) => x > S.cash).length;
    let luck;
    if (bust) luck = `红柱是破产的宇宙。你的报价在 ${Math.round((1 - sim.bust) * 100)}% 的宇宙里能活下来——${sim.bust < 0.3 ? "这次是运气差，但风险也不小" : "这套报价本身就很危险"}。`;
    else luck = `橙柱是你这一季。${Math.round((better / sim.results.length) * 100)}% 的平行宇宙比你赚得多——${better / sim.results.length > 0.6 ? "这次你运气不太好" : better / sim.results.length < 0.3 ? "这次你运气不错" : "运气平平"}。看懂这张图，比一季的输赢更重要。`;
    $("luck").textContent = luck;

    save.seasons = (save.seasons || 0) + 1;
    if (win) save.wins = (save.wins || 0) + 1;
    persist();
    $("btn-branch-start").hidden = false;
    show("screen-end");
  }

  // ---------------- 开分店：教学徒 ----------------
  function apprenticePrice(rule, c, p, st, cash, exp) {
    let price = 1;
    if (rule.P) price *= c.P; else price *= 100;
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
        const p = dayForecast(rng, ((d - 1) % DAYS) + 1);
        const custs = makeCustomers(rng, ((d - 1) % DAYS) + 1);
        let last = weather.length ? weather[weather.length - 1] : null, len = 0;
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
      profitSum += (dead ? -START_CASH : cash - START_CASH);
    }
    return { bust: bust / worlds, avg: profitSum / worlds, rate: sold / offered };
  }

  function readRule() {
    return {
      p: $("r-p").checked, P: $("r-P").checked, m: +$("r-m").value / 100,
      cap: $("r-cap").checked, sun: $("r-sun").checked, rain: $("r-rain").checked, big: $("r-big").checked,
    };
  }
  function renderFormula() {
    const r = readRule();
    $("r-m-val").textContent = Math.round(r.m * 100) + "%";
    const parts = [];
    parts.push(r.P ? "赔付金额" : "100");
    if (r.p) parts.push("降雨概率");
    parts.push(`(1 + ${Math.round(r.m * 100)}%)`);
    let txt = `学徒的报价 = <b>${parts.join(" × ")}</b>`;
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
    // 逐条检查：去掉这条规则，分店会不会更好？
    const harmful = [];
    Object.keys(TRAPS).forEach((k) => {
      if (!r[k]) return;
      const alt = runApprentice(Object.assign({}, r, { [k]: false }), 300, 30);
      if (alt.avg - res.avg > 20 && alt.bust <= res.bust) harmful.push({ k, gain: Math.round(alt.avg - res.avg) });
    });
    const pass = res.bust <= 0.02 && res.avg >= 600 && harmful.length === 0;
    const box = $("train-result");
    const tips = [];
    if (!r.P) tips.push("报价里没有<b>赔付金额</b>：赔 100 和赔 800 的单子收一样的钱。");
    if (!r.p) tips.push("报价里没有<b>降雨概率</b>：晴天多的日子也收一样的钱，客人都跑了。");
    if (r.p && r.P && r.m < 0.2) tips.push("加价太少：收的保费只比期望赔付多一点，赚不到钱。");
    if (r.m > 0.55) tips.push("加价太多：客人嫌贵，没几个人买。");
    if (!r.cap) tips.push("没让学徒看<b>金库够不够赔</b>：同一天的保单会一起下雨，一场雨就能赔光。");
    harmful.forEach((h) => tips.push(`“${TRAPS[h.k]}”这条去掉，分店平均能多赚 <b>${h.gain}</b>。${h.k === "big" ? "小概率大赔付的单子最不能贱卖。" : "前几天的天气不影响明天——这是<b>赌徒谬误</b>。"}`));
    box.innerHTML = `<h3>${pass ? "🎉 教会了！学徒把分店打理得很好" : "🧒 学徒还没出师"}</h3>` +
      `<div class="multi">` +
      `<div class="stat"><b style="color:${res.bust <= 0.02 ? "var(--teal)" : "var(--red)"}">${(res.bust * 100).toFixed(1)}%</b><span>破产率（要 ≤ 2%）</span></div>` +
      `<div class="stat"><b style="color:${res.avg >= 600 ? "var(--teal)" : "var(--red)"}">${Math.round(res.avg)}</b><span>30 天平均赚（要 ≥ 600）</span></div>` +
      `</div><p class="small">成交率 ${Math.round(res.rate * 100)}%</p>` +
      (pass ? `<p class="small">能把规则讲清楚、让别人照着做也不出错，才是真的学会了。</p>` : tips.map((t) => `<p class="small">• ${t}</p>`).join(""));
    box.hidden = false;
    if (pass) { save.dex.teacher = true; save.branch = true; persist(); }
  }

  // ---------------- 图鉴 ----------------
  function openDex() {
    const items = Object.entries(BOSSES).map(([k, b]) => {
      const got = !!save.dex[k];
      return `<div class="dex-item ${got ? "" : "locked"}"><div class="face">${b.face}</div><div>` +
        `<b>${got ? b.name : "？？？"}</b><p>${got ? b.motto : "在雨季里识破它才能收录"}</p>` +
        (got ? `<p>${b.lesson}</p>` : "") + `</div></div>`;
    });
    const t = !!save.dex.teacher;
    items.push(`<div class="dex-item ${t ? "" : "locked"}"><div class="face">🧒</div><div><b>${t ? "出师的学徒" : "？？？"}</b>` +
      `<p>${t ? "你把定价规则教会了学徒：报价 = 概率 × 赔付 × (1 + 加价)，再加一条“赔不起就拒保”。" : "在分店教会学徒才能收录"}</p></div></div>`);
    $("dex-list").innerHTML = items.join("");
    $("screen-dex").hidden = false;
  }

  // ---------------- 事件 ----------------
  $("btn-start").onclick = newSeason;
  $("btn-again").onclick = newSeason;
  $("premium").addEventListener("input", updateDesk);
  $("btn-quote").onclick = quote;
  $("btn-decline").onclick = decline;
  $("boss").onclick = () => { $("boss").hidden = true; };
  $("btn-next-day").onclick = afterNight;
  $("btn-dex-start").onclick = openDex;
  $("btn-dex-end").onclick = openDex;
  $("btn-dex-close").onclick = () => { $("screen-dex").hidden = true; };
  const openBranch = () => { renderFormula(); $("train-result").hidden = true; show("screen-branch"); };
  $("btn-branch").onclick = openBranch;
  $("btn-branch-start").onclick = openBranch;
  $("btn-branch-back").onclick = () => show("screen-start");
  ["r-p", "r-P", "r-m", "r-cap", "r-sun", "r-rain", "r-big"].forEach((id) => $(id).addEventListener("input", () => { renderFormula(); }));
  $("btn-train").onclick = train;
  $("btn-pause").onclick = () => { $("screen-pause").hidden = false; };
  $("btn-resume").onclick = () => { $("screen-pause").hidden = true; };
  $("btn-quit").onclick = () => { $("screen-pause").hidden = true; show("screen-start"); };

  $("start-days").textContent = DAYS;
  $("start-target").textContent = TARGET;
  if (save.seasons) $("btn-branch-start").hidden = false;

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }

  // 给测试用
  window.__qingyu = { runApprentice, simulateWorlds, willBuy, get state() { return S; } };
})();
