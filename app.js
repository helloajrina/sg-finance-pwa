/* SG Finance Tracker PWA — Zero-build, offline-first, Supabase + Google Sheets sync */
(function () {
  "use strict";

  const STORAGE_KEY = "sg_finance_pwa_state_v1";
  const CFG_KEY = "sg_finance_pwa_sync_cfg_v1";
  const THEME_KEY = "sg_finance_pwa_theme_v1";

  const DEFAULT_STATE = {
    updated_at: new Date().toISOString(),
    profile: {
      name: "My SG Profile",
      age: 28,
      residency: "Singapore Citizen",
      monthly_salary_gross: 6200,
      annual_bonus_months: 2,
      other_annual_income: 0
    },
    cpf: { oa: 52400, sa: 19800, ma: 21600, ra: 0 },
    assets: [
      { id: "hysa", name: "High-Yield Savings (DBS/OCBC/UOB)", category: "Cash", value: 32000, yield_pct: 3.5 },
      { id: "tbill", name: "6-Month Singapore T-Bills", category: "Cash Equivalent", value: 20000, yield_pct: 2.9 },
      { id: "ssb", name: "Singapore Savings Bonds (SSB)", category: "Bonds", value: 15000, yield_pct: 2.8 },
      { id: "etf", name: "Global ETFs (CSPX / VWRA)", category: "Investments", value: 48000, yield_pct: 7.0 },
      { id: "srs", name: "SRS Investment Account", category: "SRS", value: 8500, yield_pct: 5.5 }
    ],
    liabilities: [
      { id: "cc", name: "Credit Card Statement", category: "Short-term", value: 1450 }
    ],
    monthly_budget: [
      { category: "Food & Hawker", budget: 650 },
      { category: "Transport", budget: 220 },
      { category: "Parents Allowance", budget: 500 },
      { category: "Insurance", budget: 280 },
      { category: "Telco & Bills", budget: 90 },
      { category: "Shopping & Lifestyle", budget: 400 },
      { category: "Travel Fund", budget: 250 },
      { category: "Investments (DCA)", budget: 1500 }
    ],
    goals: [
      { id: "emergency", name: "Emergency Fund (6 Months)", target: 15000, current: 15000, funding_source: "Cash (HYSA)", target_date: "2026-12" },
      { id: "bto_dp", name: "4-Room BTO Downpayment + BSD", target: 128000, current: 84400, funding_source: "CPF OA + Cash/T-Bills", target_date: "2028-06" },
      { id: "reno", name: "Renovation & Furnishings", target: 55000, current: 18000, funding_source: "SSB + Cash", target_date: "2029-03" },
      { id: "wedding", name: "Wedding / Milestone", target: 35000, current: 12000, funding_source: "Cash Savings", target_date: "2028-12" },
      { id: "fire_35", name: "Age-35 Net Worth Milestone", target: 500000, current: 215850, funding_source: "All Assets + CPF", target_date: "2033-12" }
    ],
    tax: {
      ya: 2027,
      srs_contribution: 0,
      rstu_self: 0,
      rstu_family: 0,
      other_reliefs: 0,
      donations_250_pct: 0
    },
    transactions: [
      { id: "tx-1", date: "2026-12-28", type: "expense", category: "Food & Hawker", amount: 7.50, method: "PayNow", note: "Chicken rice + kopi" },
      { id: "tx-2", date: "2026-12-29", type: "expense", category: "Transport", amount: 2.17, method: "Card", note: "MRT commute" },
      { id: "tx-3", date: "2026-12-30", type: "expense", category: "Telco & Bills", amount: 18.00, method: "Card", note: "SIM-only mobile plan" },
      { id: "tx-4", date: "2026-12-30", type: "expense", category: "Food & Hawker", amount: 32.00, method: "Card", note: "Dinner with friends" }
    ],
    recurring: [],
    cards: [
      {
        id: "card-dbs-wwmc",
        name: "DBS Woman's World",
        bank: "DBS",
        reward_unit: "DBS Points",
        points_balance: 8500,
        bonus_mpd: 4,
        base_mpd: 0.4,
        monthly_cap_sgd: 1000,
        fee_sgd: 27.25,
        min_block: 5000,
        ratios: { krisflyer: 2, asiamiles: 2, avios: 0, flyingblue: 0, eva: 0 },
        note: "4 mpd online (cap S$1k/mo). DBS Points expire in 1 yr."
      },
      {
        id: "card-citi-rewards",
        name: "Citi Rewards",
        bank: "Citi",
        reward_unit: "ThankYou Pts",
        points_balance: 25000,
        bonus_mpd: 4,
        base_mpd: 0.4,
        monthly_cap_sgd: 1000,
        fee_sgd: 27.25,
        min_block: 25000,
        ratios: { krisflyer: 0.4, asiamiles: 0.4, avios: 0.4, flyingblue: 0.4, eva: 0.4 },
        note: "4 mpd online/shopping (cap S$1k/mo). 5 pts = 2 miles."
      },
      {
        id: "card-uob-ladys",
        name: "UOB Lady's Card",
        bank: "UOB",
        reward_unit: "UNI$",
        points_balance: 6000,
        bonus_mpd: 4,
        base_mpd: 0.4,
        monthly_cap_sgd: 1000,
        fee_sgd: 27,
        min_block: 5000,
        ratios: { krisflyer: 2, asiamiles: 2, avios: 0, flyingblue: 0, eva: 0 },
        note: "4 mpd chosen category (cap S$1k/mo). 1 UNI$ = 2 miles."
      }
    ],
    btoSim: { price: 480000, loanType: "hdb", tenure: 25, bankRate: 2.9, grant: 0 }
  };

  const DEFAULT_CFG = {
    gsheetUrl: "",
    gsheetSecret: "",
    gsheetAutoPush: true,
    supabaseUrl: "",
    supabaseAnonKey: "",
    supabaseProfileId: "default",
    supabaseAutoSync: false,
    lastSyncedAt: ""
  };

  const OW_CAP = 8000;
  const ANNUAL_CAP = 102000;
  const SUMS = {
    2026: { brs: 110200, frs: 220400, ers: 440800, bhs: 79000 },
    2027: { brs: 114100, frs: 228200, ers: 456400, bhs: 83000 }
  };
  const CPF_BANDS = [
    [35, 0.20, 0.17, 0.23, 0.06, 0.08],
    [45, 0.20, 0.17, 0.21, 0.07, 0.09],
    [50, 0.20, 0.17, 0.19, 0.08, 0.10],
    [55, 0.20, 0.17, 0.15, 0.115, 0.105],
    [60, 0.18, 0.16, 0.12, 0.115, 0.105],
    [65, 0.125, 0.125, 0.035, 0.11, 0.105],
    [70, 0.075, 0.09, 0.01, 0.05, 0.105],
    [120, 0.05, 0.075, 0.01, 0.01, 0.105]
  ];
  const TAX_BRACKETS = [
    [20000, 0], [30000, 0.02], [40000, 0.035], [80000, 0.07],
    [120000, 0.115], [160000, 0.15], [200000, 0.18], [240000, 0.19],
    [280000, 0.195], [320000, 0.20], [500000, 0.22], [1000000, 0.23], [Infinity, 0.24]
  ];

  let state = loadJSON(STORAGE_KEY, DEFAULT_STATE);
  let cfg = loadJSON(CFG_KEY, DEFAULT_CFG);
  let activeTab = window.innerWidth < 768 ? "add" : "overview";
  const INCOME_CATS = ["Salary", "Bonus / AWS", "Dividends", "Side Income", "Cashback / Rebate", "Refund", "Other Income"];
  let selectedTxType = "expense"; // "expense" | "income" | "transfer"
  let selectedCat = state.monthly_budget[0]?.category || "Food & Hawker";
  let selectedIncomeCat = "Salary";
  let selectedMethod = "PayNow";
  let selectedFromAcct = state.assets[0]?.name || "Bank";
  let selectedToAcct = state.assets[3]?.name || state.assets[1]?.name || "Savings";
  let showNewCatForm = false;
  let isRecurring = false;
  let recFreq = "monthly";
  let adjustBalances = true;
  let syncStatus = { kind: "idle", label: "Local" };

  if (!Array.isArray(state.recurring)) state.recurring = [];
  if (!Array.isArray(state.cards) || !state.cards.length) state.cards = structuredClone(DEFAULT_STATE.cards);

  const AIRLINES = [
    { key: "krisflyer", name: "KrisFlyer", short: "SQ KrisFlyer" },
    { key: "asiamiles", name: "Asia Miles", short: "CX Asia Miles" },
    { key: "avios", name: "Avios", short: "BA/QR Avios" },
    { key: "flyingblue", name: "Flying Blue", short: "AF/KL Flying Blue" },
    { key: "eva", name: "EVA Air", short: "BR EVA Air" }
  ];

  const CARD_PRESETS = [
    // Miles Cards
    { card_type: "miles", name: "DBS Woman's World", bank: "DBS", reward_unit: "DBS Points", bonus_mpd: 4, base_mpd: 0.4, monthly_cap_sgd: 1000, fee_sgd: 27.25, min_block: 5000, ratios: { krisflyer: 2, asiamiles: 2, avios: 0, flyingblue: 0, eva: 0 }, note: "4 mpd online (cap S$1k/mo)" },
    { card_type: "miles", name: "DBS Altitude", bank: "DBS", reward_unit: "DBS Points", bonus_mpd: 2.2, base_mpd: 1.3, monthly_cap_sgd: 0, fee_sgd: 27.25, min_block: 5000, ratios: { krisflyer: 2, asiamiles: 2, avios: 0, flyingblue: 0, eva: 0 }, note: "1.3 mpd local / 2.2 mpd FCY" },
    { card_type: "miles", name: "UOB Lady's Card", bank: "UOB", reward_unit: "UNI$", bonus_mpd: 4, base_mpd: 0.4, monthly_cap_sgd: 1000, fee_sgd: 27, min_block: 5000, ratios: { krisflyer: 2, asiamiles: 2, avios: 0, flyingblue: 0, eva: 0 }, note: "4 mpd chosen category (cap S$1k/mo)" },
    { card_type: "miles", name: "UOB PRVI Miles", bank: "UOB", reward_unit: "UNI$", bonus_mpd: 2.4, base_mpd: 1.4, monthly_cap_sgd: 0, fee_sgd: 27, min_block: 5000, ratios: { krisflyer: 2, asiamiles: 2, avios: 0, flyingblue: 0, eva: 0 }, note: "1.4 mpd local / 2.4 mpd FCY" },
    { card_type: "miles", name: "Citi Rewards", bank: "Citi", reward_unit: "ThankYou Pts", bonus_mpd: 4, base_mpd: 0.4, monthly_cap_sgd: 1000, fee_sgd: 27.25, min_block: 25000, ratios: { krisflyer: 0.4, asiamiles: 0.4, avios: 0.4, flyingblue: 0.4, eva: 0.4 }, note: "4 mpd online/shopping (cap S$1k/mo)" },
    { card_type: "miles", name: "Citi PremierMiles", bank: "Citi", reward_unit: "Citi Miles", bonus_mpd: 2.2, base_mpd: 1.2, monthly_cap_sgd: 0, fee_sgd: 27.25, min_block: 10000, ratios: { krisflyer: 1, asiamiles: 1, avios: 1, flyingblue: 1, eva: 1 }, note: "1.2 mpd local / 2.2 mpd FCY, no expiry" },
    { card_type: "miles", name: "OCBC 90°N", bank: "OCBC", reward_unit: "90°N Miles", bonus_mpd: 2.1, base_mpd: 1.3, monthly_cap_sgd: 0, fee_sgd: 25, min_block: 1000, ratios: { krisflyer: 1, asiamiles: 0.75, avios: 0.9, flyingblue: 1, eva: 0 }, note: "KF 1:1, CX 0.75, Avios 0.9" },
    { card_type: "miles", name: "OCBC Rewards", bank: "OCBC", reward_unit: "OCBC$", bonus_mpd: 4, base_mpd: 0.4, monthly_cap_sgd: 1110, fee_sgd: 25, min_block: 25000, ratios: { krisflyer: 0.4, asiamiles: 0.29, avios: 0.36, flyingblue: 0.4, eva: 0 }, note: "4 mpd shopping (cap ~S$1,110/mo)" },
    { card_type: "miles", name: "HSBC Revolution", bank: "HSBC", reward_unit: "HSBC Pts", bonus_mpd: 4, base_mpd: 0.4, monthly_cap_sgd: 1000, fee_sgd: 0, min_block: 25000, ratios: { krisflyer: 0.3333, asiamiles: 0.4, avios: 0.4, flyingblue: 0.4, eva: 0.4 }, note: "Free transfers! KF 30k:10k (3.3 mpd eff.)" },
    { card_type: "miles", name: "HSBC TravelOne", bank: "HSBC", reward_unit: "HSBC Pts", bonus_mpd: 2.4, base_mpd: 1.2, monthly_cap_sgd: 0, fee_sgd: 0, min_block: 25000, ratios: { krisflyer: 0.3333, asiamiles: 0.4, avios: 0.4, flyingblue: 0.4, eva: 0.4 }, note: "Free instant transfers; KF 30k:10k" },
    { card_type: "miles", name: "Amex KrisFlyer Ascend", bank: "Amex", reward_unit: "KrisFlyer Miles", bonus_mpd: 2.0, base_mpd: 1.2, monthly_cap_sgd: 0, fee_sgd: 0, min_block: 1, ratios: { krisflyer: 1, asiamiles: 0, avios: 0, flyingblue: 0, eva: 0 }, note: "Direct KrisFlyer 1:1, no transfer fee" },
    { card_type: "miles", name: "Amex Platinum (MR)", bank: "Amex", reward_unit: "MR Points", bonus_mpd: 1.1, base_mpd: 0.78, monthly_cap_sgd: 0, fee_sgd: 0, min_block: 5000, ratios: { krisflyer: 0.5, asiamiles: 0.5, avios: 0.5, flyingblue: 0.5, eva: 0 }, note: "1,000 MR = 500 miles (Platinum tier, 2026)" },
    // Cashback Cards
    { card_type: "cashback", name: "UOB EVOL", bank: "UOB", cashback_pct: 10, base_cashback_pct: 0.3, min_spend_sgd: 800, monthly_cb_cap_sgd: 80, monthly_cap_sgd: 0, note: "10% online/mobile contactless (min spend)" },
    { card_type: "cashback", name: "DBS Live Fresh", bank: "DBS", cashback_pct: 6, base_cashback_pct: 0.3, min_spend_sgd: 800, monthly_cb_cap_sgd: 70, monthly_cap_sgd: 0, note: "6% shopping/transport (min spend)" },
    { card_type: "cashback", name: "OCBC FRANK", bank: "OCBC", cashback_pct: 8, base_cashback_pct: 0.3, min_spend_sgd: 800, monthly_cb_cap_sgd: 100, monthly_cap_sgd: 0, note: "8% online/contactless (min spend)" },
    { card_type: "cashback", name: "Citi Cash Back+", bank: "Citi", cashback_pct: 1.6, base_cashback_pct: 1.6, min_spend_sgd: 0, monthly_cb_cap_sgd: 0, monthly_cap_sgd: 0, note: "1.6% unlimited cashback, no min spend" },
    { card_type: "cashback", name: "Mari Credit Card", bank: "MariBank", cashback_pct: 1.7, base_cashback_pct: 1.7, min_spend_sgd: 0, monthly_cb_cap_sgd: 0, monthly_cap_sgd: 0, note: "1.7% unlimited local cashback" },
    { card_type: "cashback", name: "Amex True Cashback", bank: "Amex", cashback_pct: 1.5, base_cashback_pct: 1.5, min_spend_sgd: 0, monthly_cb_cap_sgd: 0, monthly_cap_sgd: 0, note: "1.5% unlimited cashback" },
    { card_type: "cashback", name: "SC Simply Cash", bank: "StanChart", cashback_pct: 1.5, base_cashback_pct: 1.5, min_spend_sgd: 0, monthly_cb_cap_sgd: 0, monthly_cap_sgd: 0, note: "1.5% unlimited cashback" },
    { card_type: "cashback", name: "Trust Cashback", bank: "Trust", cashback_pct: 1.0, base_cashback_pct: 1.0, min_spend_sgd: 0, monthly_cb_cap_sgd: 0, monthly_cap_sgd: 0, note: "Up to 15% bonus category / 1% unlimited" },
    // Debit & Savings Cards
    { card_type: "debit", name: "DBS / POSB Debit", bank: "DBS", linked_account: "", bonus_spend_req: 500, cashback_pct: 0, note: "Linked to DBS Multiplier / savings account" },
    { card_type: "debit", name: "OCBC 360 Debit", bank: "OCBC", linked_account: "", bonus_spend_req: 500, cashback_pct: 0, note: "S$500/mo spend unlocks 360 bonus interest" },
    { card_type: "debit", name: "UOB One Debit", bank: "UOB", linked_account: "", bonus_spend_req: 500, cashback_pct: 0, note: "S$500/mo spend unlocks UOB One interest" },
    { card_type: "debit", name: "MariBank Debit", bank: "MariBank", linked_account: "", bonus_spend_req: 0, cashback_pct: 0, note: "Direct savings account debit card" },
    { card_type: "debit", name: "GXS Debit Card", bank: "GXS", linked_account: "", bonus_spend_req: 0, cashback_pct: 0, note: "Instant cashback / savings debit card" },
    { card_type: "debit", name: "Trust Debit Card", bank: "Trust", linked_account: "", bonus_spend_req: 0, cashback_pct: 0, note: "Zero FX fee debit card" },
    { card_type: "debit", name: "YouTrip / Revolut", bank: "Multi-CCY", linked_account: "", bonus_spend_req: 0, cashback_pct: 0, note: "Multi-currency travel wallet & debit card" }
  ];

  let selectedCardId = state.cards[0]?.id || "";
  let selectedAirline = "krisflyer";
  let cardFilter = "all"; // "all" | "miles" | "cashback" | "debit"
  let calcPresetIdx = 0;
  let calcPtsInput = 10000;
  let newCardPresetIdx = 0;
  let newCardMode = "preset"; // "preset" | "custom"
  let newCustomCardType = "cashback";

  const getCardType = (c) => c?.card_type || "miles";
  const cardTypeBadge = (c) => {
    const t = getCardType(c);
    if (t === "cashback") return "%";
    if (t === "debit") return "▤";
    return "✈";
  };

  function getCardById(id) {
    return state.cards.find(c => c.id === id) || null;
  }

  function getMonthCardSpend(cardId, ym = monthISO()) {
    return state.transactions
      .filter(t => t.date?.startsWith(ym) && (t.type || "expense") === "expense" && t.card_id === cardId)
      .reduce((s, t) => s + Number(t.amount || 0), 0);
  }

  function getEstCardCashback(card, spend) {
    if (getCardType(card) !== "cashback") return 0;
    const minSpend = Number(card.min_spend_sgd || 0);
    const rate = spend >= minSpend ? Number(card.cashback_pct || 0) : Number(card.base_cashback_pct || 0);
    let cb = spend * (rate / 100);
    const cap = Number(card.monthly_cb_cap_sgd || 0);
    if (cap > 0) cb = Math.min(cb, cap);
    return Math.round(cb * 100) / 100;
  }

  function getCardAirlineMiles(card, airlineKey) {
    if (getCardType(card) !== "miles") return 0;
    const ratio = Number(card?.ratios?.[airlineKey] || 0);
    return Math.floor((Number(card?.points_balance || 0)) * ratio);
  }

  function getCardPrimaryRatio(card) {
    const kf = Number(card?.ratios?.krisflyer || 0);
    if (kf > 0) return kf;
    for (const a of AIRLINES) {
      const r = Number(card?.ratios?.[a.key] || 0);
      if (r > 0) return r;
    }
    return 1;
  }

  const escHtml = (s) => String(s ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));

  function getAccountOptions() {
    const names = state.assets.map(a => a.name);
    const extras = ["CPF OA", "CPF SA", "CPF MA", "Cash Wallet", "Credit Card"];
    extras.forEach(e => { if (!names.includes(e)) names.push(e); });
    return names;
  }

  function applyTransferBalances(fromName, toName, amount) {
    const amt = Number(amount) || 0;
    if (amt <= 0 || fromName === toName) return;
    const dec = (name) => {
      const a = state.assets.find(x => x.name === name);
      if (a) { a.value = Math.max(0, Math.round((a.value - amt) * 100) / 100); return; }
      if (name === "CPF OA") state.cpf.oa = Math.max(0, Math.round((state.cpf.oa - amt) * 100) / 100);
      if (name === "CPF SA") state.cpf.sa = Math.max(0, Math.round((state.cpf.sa - amt) * 100) / 100);
      if (name === "CPF MA") state.cpf.ma = Math.max(0, Math.round((state.cpf.ma - amt) * 100) / 100);
    };
    const inc = (name) => {
      const a = state.assets.find(x => x.name === name);
      if (a) { a.value = Math.round((a.value + amt) * 100) / 100; return; }
      if (name === "CPF OA") state.cpf.oa = Math.round((state.cpf.oa + amt) * 100) / 100;
      if (name === "CPF SA") state.cpf.sa = Math.round((state.cpf.sa + amt) * 100) / 100;
      if (name === "CPF MA") state.cpf.ma = Math.round((state.cpf.ma + amt) * 100) / 100;
    };
    dec(fromName);
    inc(toName);
  }

  function advanceDate(dateStr, freq) {
    const d = new Date((dateStr || todayISO()) + "T00:00:00");
    if (isNaN(d.getTime())) return todayISO();
    if (freq === "weekly") d.setDate(d.getDate() + 7);
    else if (freq === "biweekly") d.setDate(d.getDate() + 14);
    else if (freq === "yearly") d.setFullYear(d.getFullYear() + 1);
    else d.setMonth(d.getMonth() + 1);
    return d.toISOString().slice(0, 10);
  }

  function postRecurringRule(rule, useDate) {
    const tx = {
      id: "tx-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      date: useDate || rule.next_date || todayISO(),
      type: rule.type,
      category: rule.category,
      amount: Math.round(Number(rule.amount) * 100) / 100,
      method: rule.method || "PayNow",
      from_account: rule.from_account || "",
      to_account: rule.to_account || "",
      note: (rule.note ? rule.note + " " : "") + "(Recurring)"
    };
    state.transactions.push(tx);
    if (tx.type === "transfer" && rule.adjust_balances) {
      applyTransferBalances(tx.from_account, tx.to_account, tx.amount);
    }
    rule.next_date = advanceDate(tx.date, rule.frequency);
    appendTxToGoogleSheet(tx);
    return tx;
  }

  function runDueRecurringRules() {
    if (!Array.isArray(state.recurring) || !state.recurring.length) return 0;
    const today = todayISO();
    let posted = 0;
    for (const rule of state.recurring) {
      if (!rule.active) continue;
      let guard = 0;
      while (rule.next_date && rule.next_date <= today && guard < 12) {
        postRecurringRule(rule, rule.next_date);
        posted++;
        guard++;
      }
    }
    if (posted > 0) saveState(true);
    return posted;
  }

  function addCategory(rawName, rawBudget) {
    const name = String(rawName || "").trim();
    if (!name) { toast("Enter a category name."); return false; }
    const existing = state.monthly_budget.find(b => b.category.toLowerCase() === name.toLowerCase());
    if (existing) {
      selectedCat = existing.category;
      showNewCatForm = false;
      toast(`Category "${existing.category}" already exists — selected.`);
      render();
      return false;
    }
    const budget = Math.max(0, parseFloat(rawBudget) || 0);
    state.monthly_budget.push({ category: name, budget });
    selectedCat = name;
    showNewCatForm = false;
    saveState(true);
    toast(`Added category "${name}"`);
    render();
    return true;
  }

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return structuredClone(fallback);
      return { ...structuredClone(fallback), ...JSON.parse(raw) };
    } catch { return structuredClone(fallback); }
  }

  function saveState(touchTimestamp = true) {
    if (touchTimestamp) state.updated_at = new Date().toISOString();
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
    if (touchTimestamp && cfg.supabaseUrl && cfg.supabaseAnonKey && cfg.supabaseAutoSync) {
      pushSupabase(true);
    }
  }

  function saveCfg() {
    try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch {}
    updateSyncPill();
  }

  function toast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 2600);
  }

  function updateSyncPill() {
    const dot = document.getElementById("syncDot");
    const lbl = document.getElementById("syncLabel");
    if (!dot || !lbl) return;
    const hasCloud = !!(cfg.supabaseUrl && cfg.supabaseAnonKey) || !!cfg.gsheetUrl;
    if (syncStatus.kind === "err") {
      dot.className = "sync-dot err";
      lbl.textContent = syncStatus.label || "Sync err";
    } else if (syncStatus.kind === "ok") {
      dot.className = "sync-dot ok";
      lbl.textContent = syncStatus.label || "Synced";
    } else if (hasCloud) {
      dot.className = "sync-dot warn";
      lbl.textContent = "Ready";
    } else {
      dot.className = "sync-dot";
      lbl.textContent = "Local";
    }
  }

  // ---------- Calculators ----------
  const fmt = (n, d = 0) => (n < 0 ? "-" : "") + "S$" + Math.abs(n).toLocaleString("en-SG", { minimumFractionDigits: d, maximumFractionDigits: d });
  const todayISO = () => new Date().toISOString().slice(0, 10);
  const monthISO = () => todayISO().slice(0, 7);

  function calcCpf(age, sal, bonusM) {
    const [, empR, erR, oaR, saR, maR] = CPF_BANDS.find(b => age <= b[0]) || CPF_BANDS[CPF_BANDS.length - 1];
    const totR = empR + erR;
    const owM = Math.min(sal, OW_CAP);
    const awCap = Math.max(0, ANNUAL_CAP - owM * 12);
    const awY = Math.min(sal * bonusM, awCap);
    const subjY = owM * 12 + awY;
    const empM = Math.round(owM * empR);
    const erM = Math.round(owM * erR);
    const totM = empM + erM;
    return {
      owM, awCap, empM, erM, totM,
      takeHomeM: sal - empM,
      oaM: totM * (oaR / totR),
      saM: totM * (saR / totR),
      maM: totM * (maR / totR),
      empY: subjY * empR,
      totY: subjY * totR
    };
  }

  function calcExtraInterest(age, oa, sa, ma) {
    const capOa = Math.min(oa, 20000);
    if (age < 55) return Math.min(60000, capOa + sa + ma) * 0.01;
    const c = capOa + sa + ma;
    return Math.min(30000, c) * 0.02 + Math.min(30000, Math.max(0, c - 30000)) * 0.01;
  }

  function calcTax(override = {}) {
    const p = state.profile;
    const t = { ...state.tax, ...override };
    const c = calcCpf(p.age, p.monthly_salary_gross, p.annual_bonus_months);
    const gross = p.monthly_salary_gross * (12 + p.annual_bonus_months) + (p.other_annual_income || 0);
    const donDed = (t.donations_250_pct || 0) * 2.5;
    const assessable = Math.max(0, gross - donDed);
    const earned = p.age < 55 ? 1000 : (p.age < 60 ? 6000 : 8000);
    const srsCap = p.residency === "Foreigner" ? 35700 : 15300;
    const srs = Math.min(srsCap, Math.max(0, t.srs_contribution || 0));
    const rstuSelf = Math.min(8000, Math.max(0, t.rstu_self || 0));
    const rstuFam = Math.min(8000, Math.max(0, t.rstu_family || 0));
    const reliefs = Math.min(80000, earned + c.empY + srs + rstuSelf + rstuFam + (t.other_reliefs || 0));
    const ci = Math.max(0, assessable - reliefs);
    let tax = 0, prev = 0, marginal = 0;
    const rows = [];
    for (const [upper, rate] of TAX_BRACKETS) {
      if (ci > prev) {
        const slice = Math.min(ci, upper) - prev;
        tax += slice * rate;
        marginal = rate;
        rows.push({
          band: upper === Infinity ? `Above S$${prev.toLocaleString()}` : `S$${prev.toLocaleString()}–S$${upper.toLocaleString()}`,
          rate: (rate * 100).toFixed(1) + "%",
          tax: slice * rate
        });
        prev = upper;
      } else break;
    }
    return { gross, donDed, earned, cpfRelief: c.empY, srsCap, srs, rstuSelf, rstuFam, reliefs, ci, tax, marginal, rows, effRate: gross > 0 ? (tax / gross) * 100 : 0 };
  }

  function calcBsd(price) {
    const tiers = [[180000, 0.01], [180000, 0.02], [640000, 0.03], [500000, 0.04], [1500000, 0.05], [Infinity, 0.06]];
    let rem = price, duty = 0;
    for (const [cap, r] of tiers) {
      if (rem <= 0) break;
      const take = Math.min(rem, cap);
      duty += take * r;
      rem -= take;
    }
    return duty;
  }

  function calcMortgage(principal, ratePct, years) {
    const r = (ratePct / 100) / 12;
    const n = years * 12;
    if (principal <= 0) return 0;
    if (r === 0) return principal / n;
    return principal * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  }

  function getMonthSpendByCat(ym = monthISO()) {
    const map = {};
    for (const tx of state.transactions) {
      if (tx.date && tx.date.startsWith(ym) && (tx.type || "expense") === "expense") {
        map[tx.category] = (map[tx.category] || 0) + Number(tx.amount || 0);
      }
    }
    return map;
  }

  function getTotals() {
    const cashEquiv = state.assets.filter(a => a.category === "Cash" || a.category === "Cash Equivalent").reduce((s, a) => s + a.value, 0);
    const otherAssets = state.assets.filter(a => a.category !== "Cash" && a.category !== "Cash Equivalent").reduce((s, a) => s + a.value, 0);
    const assetsTotal = cashEquiv + otherAssets;
    const liabTotal = state.liabilities.reduce((s, l) => s + l.value, 0);
    const cpfTotal = state.cpf.oa + state.cpf.sa + state.cpf.ma + (state.cpf.ra || 0);
    return { cashEquiv, otherAssets, assetsTotal, liabTotal, cpfTotal, netWorth: assetsTotal + cpfTotal - liabTotal };
  }

  // ---------- CSV Export (Google Sheets Ready) ----------
  function csvEscape(val) {
    const s = String(val ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function downloadFile(filename, content, mime = "text/csv;charset=utf-8;") {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast(`Downloaded ${filename}`);
  }

  function exportTransactionsCsv() {
    const header = ["ID", "Date", "Type", "Category", "Amount_SGD", "Method", "Note"];
    const rows = state.transactions.map(t => [t.id, t.date, t.type || "expense", t.category, Number(t.amount).toFixed(2), t.method || "PayNow", t.note || ""]);
    const csv = [header, ...rows].map(r => r.map(csvEscape).join(",")).join("\n");
    downloadFile("sg_finance_transactions.csv", csv);
  }

  function exportFullSummaryCsv() {
    const lines = [];
    const t = getTotals();
    const c = calcCpf(state.profile.age, state.profile.monthly_salary_gross, state.profile.annual_bonus_months);
    const tx = calcTax();

    lines.push(["SECTION", "ITEM", "VALUE_OR_DETAIL", "EXTRA"].map(csvEscape).join(","));
    lines.push(["Summary", "Net Worth (SGD)", t.netWorth.toFixed(2), `Updated ${state.updated_at}`].map(csvEscape).join(","));
    lines.push(["Summary", "Total Assets (excl CPF)", t.assetsTotal.toFixed(2), ""].map(csvEscape).join(","));
    lines.push(["Summary", "Total CPF", t.cpfTotal.toFixed(2), `OA=${state.cpf.oa}, SA=${state.cpf.sa}, MA=${state.cpf.ma}`].map(csvEscape).join(","));
    lines.push(["Summary", "Total Liabilities", t.liabTotal.toFixed(2), ""].map(csvEscape).join(","));
    lines.push(["Summary", "Monthly Take-Home", c.takeHomeM.toFixed(2), `CPF Emp=${c.empM}, Er=${c.erM}`].map(csvEscape).join(","));
    lines.push(["Summary", "YA 2027 Est. Tax", tx.tax.toFixed(2), `Chargeable=${tx.ci.toFixed(2)}`].map(csvEscape).join(","));
    lines.push("");

    lines.push(["ASSETS", "NAME", "CATEGORY", "VALUE_SGD"].map(csvEscape).join(","));
    for (const a of state.assets) lines.push(["Asset", a.name, a.category, Number(a.value).toFixed(2)].map(csvEscape).join(","));
    for (const l of state.liabilities) lines.push(["Liability", l.name, l.category, (-Number(l.value)).toFixed(2)].map(csvEscape).join(","));
    lines.push("");

    lines.push(["GOALS", "NAME", "CURRENT_SGD", "TARGET_SGD", "TARGET_DATE"].map(csvEscape).join(","));
    for (const g of state.goals) lines.push(["Goal", g.name, g.current, g.target, g.target_date].map(csvEscape).join(","));
    lines.push("");

    lines.push(["TRANSACTIONS", "DATE", "CATEGORY", "AMOUNT_SGD", "METHOD", "NOTE"].map(csvEscape).join(","));
    for (const r of state.transactions) lines.push(["Tx", r.date, r.category, Number(r.amount).toFixed(2), r.method || "", r.note || ""].map(csvEscape).join(","));

    downloadFile("sg_finance_full_snapshot.csv", lines.join("\n"));
  }

  // ---------- Google Sheets Sync (via Apps Script Web App) ----------
  async function pushGoogleSheet(silent = false) {
    if (!cfg.gsheetUrl) { if (!silent) toast("Enter your Google Apps Script URL first."); return; }
    try {
      syncStatus = { kind: "warn", label: "Syncing..." };
      updateSyncPill();
      const res = await fetch(cfg.gsheetUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" }, // avoids CORS preflight on Apps Script
        body: JSON.stringify({
          action: "push_all",
          secret: cfg.gsheetSecret || "",
          payload: state
        })
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Apps Script rejected request");
      cfg.lastSyncedAt = new Date().toLocaleString("en-SG");
      syncStatus = { kind: "ok", label: "Sheet OK" };
      saveCfg();
      if (!silent) toast("Pushed all data to Google Sheet!");
    } catch (err) {
      syncStatus = { kind: "err", label: "Sheet err" };
      updateSyncPill();
      if (!silent) toast("Google Sheet sync failed: " + err.message);
    }
  }

  async function appendTxToGoogleSheet(tx) {
    if (!cfg.gsheetUrl || !cfg.gsheetAutoPush) return;
    try {
      await fetch(cfg.gsheetUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "append_tx",
          secret: cfg.gsheetSecret || "",
          tx
        })
      });
      cfg.lastSyncedAt = new Date().toLocaleString("en-SG");
      syncStatus = { kind: "ok", label: "Sheet OK" };
      saveCfg();
    } catch {
      syncStatus = { kind: "warn", label: "Offline" };
      updateSyncPill();
    }
  }

  async function pullGoogleSheet() {
    if (!cfg.gsheetUrl) { toast("Enter your Google Apps Script URL first."); return; }
    try {
      syncStatus = { kind: "warn", label: "Pulling..." };
      updateSyncPill();
      const url = new URL(cfg.gsheetUrl);
      url.searchParams.set("action", "pull_all");
      if (cfg.gsheetSecret) url.searchParams.set("secret", cfg.gsheetSecret);
      const res = await fetch(url.toString());
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || "Pull failed");
      if (data.payload) {
        state = { ...structuredClone(DEFAULT_STATE), ...data.payload };
        saveState(false);
      }
      cfg.lastSyncedAt = new Date().toLocaleString("en-SG");
      syncStatus = { kind: "ok", label: "Pulled" };
      saveCfg();
      render();
      toast("Synced from Google Sheet!");
    } catch (err) {
      syncStatus = { kind: "err", label: "Pull err" };
      updateSyncPill();
      toast("Pull failed: " + err.message);
    }
  }

  // ---------- Supabase REST Sync (zero SDK needed) ----------
  async function pushSupabase(silent = false) {
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) {
      if (!silent) toast("Enter Supabase URL & Anon Key first.");
      return;
    }
    try {
      const base = cfg.supabaseUrl.replace(/\/+$/, "");
      const res = await fetch(`${base}/rest/v1/sg_finance_state`, {
        method: "POST",
        headers: {
          "apikey": cfg.supabaseAnonKey,
          "Authorization": `Bearer ${cfg.supabaseAnonKey}`,
          "Content-Type": "application/json",
          "Prefer": "resolution=merge-duplicates,return=minimal"
        },
        body: JSON.stringify({
          id: cfg.supabaseProfileId || "default",
          data: state,
          updated_at: new Date().toISOString()
        })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      cfg.lastSyncedAt = new Date().toLocaleString("en-SG");
      syncStatus = { kind: "ok", label: "Cloud OK" };
      saveCfg();
      if (!silent) toast("Saved to Supabase cloud!");
    } catch (err) {
      syncStatus = { kind: "err", label: "Cloud err" };
      updateSyncPill();
      if (!silent) toast("Supabase push failed: " + err.message);
    }
  }

  async function pullSupabase() {
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) {
      toast("Enter Supabase URL & Anon Key first.");
      return;
    }
    try {
      const base = cfg.supabaseUrl.replace(/\/+$/, "");
      const id = encodeURIComponent(cfg.supabaseProfileId || "default");
      const res = await fetch(`${base}/rest/v1/sg_finance_state?id=eq.${id}&select=data,updated_at`, {
        headers: {
          "apikey": cfg.supabaseAnonKey,
          "Authorization": `Bearer ${cfg.supabaseAnonKey}`
        }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const rows = await res.json();
      if (!rows.length) { toast("No cloud record yet for this Profile ID."); return; }
      state = { ...structuredClone(DEFAULT_STATE), ...rows[0].data };
      saveState(false);
      cfg.lastSyncedAt = new Date().toLocaleString("en-SG");
      syncStatus = { kind: "ok", label: "Cloud OK" };
      saveCfg();
      render();
      toast("Loaded latest data from Supabase!");
    } catch (err) {
      syncStatus = { kind: "err", label: "Cloud err" };
      updateSyncPill();
      toast("Supabase pull failed: " + err.message);
    }
  }

  // ---------- Views ----------
  function viewAdd() {
    const today = todayISO();
    const ym = monthISO();
    const todayTotal = state.transactions.filter(t => t.date === today && (t.type || "expense") === "expense").reduce((s, t) => s + Number(t.amount), 0);
    const monthExp = state.transactions.filter(t => t.date?.startsWith(ym) && (t.type || "expense") === "expense").reduce((s, t) => s + Number(t.amount), 0);
    const monthInc = state.transactions.filter(t => t.date?.startsWith(ym) && t.type === "income").reduce((s, t) => s + Number(t.amount), 0);
    const presets = selectedTxType === "expense" ? [4.5, 6.5, 10, 18, 30] : [500, 1000, 1500, 3000];
    const accts = getAccountOptions();
    if (!accts.includes(selectedFromAcct)) selectedFromAcct = accts[0];
    if (!accts.includes(selectedToAcct)) selectedToAcct = accts[1] || accts[0];

    const typeTitle = selectedTxType === "income" ? "Quick Income Entry" : (selectedTxType === "transfer" ? "Quick Transfer Entry" : "Quick Expense Entry");
    const submitLabel = isRecurring
      ? `Save & Schedule ${selectedTxType.charAt(0).toUpperCase() + selectedTxType.slice(1)}`
      : `Save ${selectedTxType.charAt(0).toUpperCase() + selectedTxType.slice(1)}`;

    return `
      <div class="grid-2">
        <section class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;">
            <h2 style="margin:0;">${typeTitle}</h2>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:12px;background:var(--bg);padding:4px;border-radius:10px;border:1px solid var(--border);">
            ${[
              ["expense", "Expense"],
              ["income", "Income"],
              ["transfer", "Transfer"]
            ].map(([val, lbl]) => `
              <button type="button" class="btn btn-sm qa-type ${selectedTxType === val ? "btn-primary" : ""}" data-type="${val}" style="border:none;">${lbl}</button>
            `).join("")}
          </div>
          <form id="quickAddForm" class="stack" style="gap:12px;">
            <div class="amount-hero">
              <span>S$</span>
              <input id="qaAmount" type="number" inputmode="decimal" step="0.01" min="0.01" placeholder="0.00" required />
            </div>
            <div class="chips">
              ${presets.map(p => `<button type="button" class="chip qa-preset" data-val="${p}">+${fmt(p, p % 1 ? 2 : 0)}</button>`).join("")}
            </div>

            ${selectedTxType === "expense" ? `
              <div>
                <div class="kpi-label" style="margin-bottom:6px;">Category</div>
                <div class="chips">
                  ${state.monthly_budget.map(b => `<button type="button" class="chip qa-cat ${b.category === selectedCat ? "active" : ""}" data-cat="${escHtml(b.category)}">${escHtml(b.category)}</button>`).join("")}
                  <button type="button" class="chip" id="btnToggleNewCat" style="border-style:dashed;">${showNewCatForm ? "Cancel" : "+ Category"}</button>
                </div>
                ${showNewCatForm ? `
                  <div style="display:grid;grid-template-columns:1fr 110px auto;gap:6px;margin-top:8px;">
                    <input id="qaNewCatName" type="text" placeholder="e.g. Pets, Gym, Coffee" />
                    <input id="qaNewCatBudget" type="number" min="0" step="10" placeholder="Budget S$" />
                    <button type="button" id="btnSaveNewCat" class="btn btn-primary btn-sm">Add</button>
                  </div>
                ` : ""}
              </div>
              <div>
                <div class="kpi-label" style="margin-bottom:6px;">Payment Method</div>
                <div class="chips">
                  ${["PayNow", "Card", "Cash", "CPF"].map(m => `<button type="button" class="chip qa-method ${m === selectedMethod ? "active" : ""}" data-method="${m}">${m}</button>`).join("")}
                </div>
              </div>
              ${selectedMethod === "Card" ? `
                <div>
                  <div class="kpi-label" style="margin-bottom:6px;">Which Card?</div>
                  <div class="chips">
                    ${state.cards.map(c => `<button type="button" class="chip qa-card ${c.id === selectedCardId ? "active" : ""}" data-card-id="${escHtml(c.id)}">${cardTypeBadge(c)} ${escHtml(c.name)}</button>`).join("")}
                    <button type="button" class="chip" id="btnJumpCards" style="border-style:dashed;">+ Manage</button>
                  </div>
                </div>
              ` : ""}
            ` : ""}

            ${selectedTxType === "income" ? `
              <div>
                <div class="kpi-label" style="margin-bottom:6px;">Income Source</div>
                <div class="chips">
                  ${INCOME_CATS.map(c => `<button type="button" class="chip qa-inc-cat ${c === selectedIncomeCat ? "active" : ""}" data-cat="${escHtml(c)}">${escHtml(c)}</button>`).join("")}
                </div>
              </div>
              <div>
                <div class="kpi-label" style="margin-bottom:6px;">Received Into</div>
                <div class="chips">
                  ${["Bank", "PayNow", "Cash", "CPF"].map(m => `<button type="button" class="chip qa-method ${m === selectedMethod ? "active" : ""}" data-method="${m}">${m}</button>`).join("")}
                </div>
              </div>
            ` : ""}

            ${selectedTxType === "transfer" ? `
              <div class="grid-2" style="gap:10px;">
                <label class="field">From Account
                  <select id="qaFromAcct">
                    ${accts.map(a => `<option value="${escHtml(a)}" ${a === selectedFromAcct ? "selected" : ""}>${escHtml(a)}</option>`).join("")}
                  </select>
                </label>
                <label class="field">To Account
                  <select id="qaToAcct">
                    ${accts.map(a => `<option value="${escHtml(a)}" ${a === selectedToAcct ? "selected" : ""}>${escHtml(a)}</option>`).join("")}
                  </select>
                </label>
              </div>
              <label style="display:flex;align-items:center;gap:8px;font-size:12px;">
                <input id="qaAdjustBal" type="checkbox" ${adjustBalances ? "checked" : ""} />
                Auto-update matching asset / CPF balances
              </label>
            ` : ""}

            <div class="grid-2" style="gap:10px;">
              <label class="field">Date<input id="qaDate" type="date" value="${today}" required /></label>
              <label class="field">Note<input id="qaNote" type="text" placeholder="${selectedTxType === "income" ? "e.g. Monthly salary" : selectedTxType === "transfer" ? "e.g. Monthly ETF DCA" : "e.g. Kopi & kaya toast"}" /></label>
            </div>

            <div style="padding:10px 12px;border-radius:10px;background:var(--bg);border:1px solid var(--border);" class="stack">
              <label style="display:flex;align-items:center;gap:8px;font-size:12px;font-weight:600;cursor:pointer;">
                <input id="qaRecurring" type="checkbox" ${isRecurring ? "checked" : ""} />
                Make recurring
              </label>
              ${isRecurring ? `
                <div class="grid-2" style="gap:8px;">
                  <label class="field">Frequency
                    <select id="qaRecFreq">
                      <option value="weekly" ${recFreq === "weekly" ? "selected" : ""}>Weekly</option>
                      <option value="biweekly" ${recFreq === "biweekly" ? "selected" : ""}>Bi-weekly</option>
                      <option value="monthly" ${recFreq === "monthly" ? "selected" : ""}>Monthly</option>
                      <option value="yearly" ${recFreq === "yearly" ? "selected" : ""}>Yearly</option>
                    </select>
                  </label>
                  <div class="kpi-label" style="align-self:end;padding-bottom:8px;">
                    Posts now &amp; auto-repeats from next cycle.
                  </div>
                </div>
              ` : ""}
            </div>

            <button type="submit" class="btn btn-primary btn-block">${submitLabel}</button>
          </form>
        </section>

        <div class="stack">
          <section class="card stack" style="gap:12px;">
            <div class="grid-3" style="gap:8px;">
              <div style="background:var(--bg);padding:10px;border-radius:10px;border:1px solid var(--border);">
                <div class="kpi-label">Today</div>
                <div class="kpi-val" style="font-size:16px;">${fmt(todayTotal, 2)}</div>
              </div>
              <div style="background:var(--bg);padding:10px;border-radius:10px;border:1px solid var(--border);">
                <div class="kpi-label">Month Spend</div>
                <div class="kpi-val" style="font-size:16px;">${fmt(monthExp, 2)}</div>
              </div>
              <div style="background:var(--bg);padding:10px;border-radius:10px;border:1px solid var(--border);">
                <div class="kpi-label">Month Income</div>
                <div class="kpi-val text-success" style="font-size:16px;">${fmt(monthInc, 2)}</div>
              </div>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <h2 style="margin:0;">Recent Transactions</h2>
              <button class="btn btn-sm" id="btnQuickCsv">Export CSV</button>
            </div>
            <div>
              ${state.transactions.slice(-8).reverse().map(tx => {
                const tp = tx.type || "expense";
                const prefix = tp === "income" ? "+" : (tp === "transfer" ? "⇄ " : "-");
                const cls = tp === "income" ? "text-success" : (tp === "transfer" ? "muted" : "");
                const subtitle = tp === "transfer"
                  ? `${tx.date} · Transfer · ${escHtml(tx.from_account || "")} → ${escHtml(tx.to_account || "")}`
                  : `${tx.date} · ${escHtml(tx.category)} · ${escHtml(tx.method || "PayNow")}${tx.card_name ? ` (${escHtml(tx.card_name)})` : ""}`;
                return `
                  <div class="row">
                    <div style="min-width:0;">
                      <div style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(tx.note || tx.category)}</div>
                      <div class="kpi-label">${subtitle}</div>
                    </div>
                    <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
                      <span class="mono ${cls}" style="font-weight:600;">${prefix}${fmt(tx.amount, 2)}</span>
                      <button class="btn btn-sm btn-danger qa-del" data-id="${escHtml(tx.id)}" title="Delete">×</button>
                    </div>
                  </div>
                `;
              }).join("") || `<div class="muted" style="font-size:12px;">No transactions yet.</div>`}
            </div>
          </section>

          <section class="card stack" style="gap:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <h2 style="margin:0;">Recurring Rules (${state.recurring.length})</h2>
              <span class="kpi-label">Auto-posts when due</span>
            </div>
            ${state.recurring.map((r, i) => {
              const tp = r.type || "expense";
              const prefix = tp === "income" ? "+" : (tp === "transfer" ? "⇄ " : "-");
              const cls = tp === "income" ? "text-success" : "";
              const label = tp === "transfer"
                ? `${escHtml(r.from_account)} → ${escHtml(r.to_account)}`
                : escHtml(r.note || r.category);
              return `
                <div class="row" style="opacity:${r.active ? 1 : 0.55};">
                  <div style="min-width:0;">
                    <div style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${label}</div>
                    <div class="kpi-label">${tp.toUpperCase()} · ${escHtml(r.frequency)} · Next: ${escHtml(r.next_date)}</div>
                  </div>
                  <div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">
                    <span class="mono ${cls}" style="font-weight:600;font-size:12px;">${prefix}${fmt(r.amount, 0)}</span>
                    <button class="btn btn-sm rec-post" data-i="${i}" title="Log now">▶</button>
                    <button class="btn btn-sm rec-toggle" data-i="${i}" title="${r.active ? "Pause" : "Resume"}">${r.active ? "⏸" : "↺"}</button>
                    <button class="btn btn-sm btn-danger rec-del" data-i="${i}" title="Delete">×</button>
                  </div>
                </div>
              `;
            }).join("") || `<div class="muted" style="font-size:12px;">No recurring rules yet. Toggle <strong>Make recurring</strong> above to add rent, salary, telco, or monthly ETF DCA.</div>`}
          </section>
        </div>
      </div>
    `;
  }

  function viewOverview() {
    const t = getTotals();
    const c = calcCpf(state.profile.age, state.profile.monthly_salary_gross, state.profile.annual_bonus_months);
    const monthMap = getMonthSpendByCat();
    const spend = state.monthly_budget.filter(b => !b.category.includes("DCA")).reduce((s, b) => s + (monthMap[b.category] || 0), 0);
    const surplus = c.takeHomeM - spend;
    const tx = calcTax();

    return `
      <div class="grid-4">
        <div class="card"><div class="kpi-label">Total Net Worth</div><div class="kpi-val">${fmt(t.netWorth)}</div><div class="kpi-sub">Liab: -${fmt(t.liabTotal)}</div></div>
        <div class="card"><div class="kpi-label">Liquid + Invest</div><div class="kpi-val">${fmt(t.assetsTotal)}</div><div class="kpi-sub">Cash/T-Bills: ${fmt(t.cashEquiv)}</div></div>
        <div class="card"><div class="kpi-label">CPF Total</div><div class="kpi-val">${fmt(t.cpfTotal)}</div><div class="kpi-sub">OA ${fmt(state.cpf.oa)}</div></div>
        <div class="card"><div class="kpi-label">Monthly Surplus</div><div class="kpi-val">${fmt(surplus)}</div><div class="kpi-sub">Take-home ${fmt(c.takeHomeM)}</div></div>
      </div>

      <div class="grid-2">
        <section class="card">
          <h2>Monthly Budget (${monthISO()})</h2>
          <div class="stack" style="gap:10px;">
            ${state.monthly_budget.map((b, i) => {
              const act = monthMap[b.category] || 0;
              const pct = Math.min(100, b.budget > 0 ? (act / b.budget) * 100 : (act > 0 ? 100 : 0));
              const over = b.budget > 0 && act > b.budget;
              return `
                <div>
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:12px;margin-bottom:4px;">
                    <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(b.category)}</span>
                    <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                      <span class="mono ${over ? "text-danger" : "muted"}">${fmt(act, 0)} /</span>
                      <input class="budget-edit mono" data-i="${i}" type="number" min="0" step="10" value="${b.budget}" style="width:76px;text-align:right;padding:3px 6px;font-size:12px;" title="Edit monthly budget" />
                      <button type="button" class="btn btn-sm btn-danger cat-del" data-i="${i}" style="padding:2px 7px;" title="Remove category">×</button>
                    </div>
                  </div>
                  <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${over ? "var(--danger)" : "var(--primary)"};"></div></div>
                </div>
              `;
            }).join("")}
          </div>
          <form id="ovNewCatForm" style="display:grid;grid-template-columns:1fr 100px auto;gap:6px;margin-top:14px;padding-top:12px;border-top:1px solid var(--border);">
            <input id="ovNewCatName" type="text" placeholder="New category (e.g. Gym)" required style="font-size:13px;padding:7px 9px;" />
            <input id="ovNewCatBudget" type="number" min="0" step="10" placeholder="Budget S$" style="font-size:13px;padding:7px 9px;" />
            <button type="submit" class="btn btn-primary btn-sm">+ Add</button>
          </form>
        </section>

        <section class="card stack" style="gap:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <h2 style="margin:0;">Accounts &amp; Net Worth</h2>
            <span class="kpi-label">Feeds Transfers &amp; Debit links</span>
          </div>
          <div class="stack" style="gap:8px;">
            ${state.assets.map((a, i) => `
              <div style="display:grid;grid-template-columns:1fr 98px auto;gap:6px;align-items:center;font-size:12px;">
                <div style="min-width:0;display:flex;flex-direction:column;gap:2px;">
                  <input class="asset-name-edit" data-i="${i}" type="text" value="${escHtml(a.name)}" style="padding:4px 7px;font-size:12px;font-weight:600;" />
                  <div class="kpi-label" style="display:flex;gap:6px;align-items:center;">
                    <select class="asset-cat-edit" data-i="${i}" style="padding:2px 4px;font-size:11px;width:auto;">
                      ${["Cash", "Cash Equivalent", "Bonds", "Investments", "SRS", "Crypto", "Property", "Other"].map(cat => `<option value="${cat}" ${a.category === cat ? "selected" : ""}>${cat}</option>`).join("")}
                    </select>
                    <input class="asset-yield-edit mono" data-i="${i}" type="number" step="0.1" value="${Number(a.yield_pct || 0)}" style="width:52px;padding:2px 4px;font-size:11px;" title="Est. % yield p.a." />%
                  </div>
                </div>
                <input class="asset-edit mono" data-i="${i}" type="number" step="100" value="${a.value}" style="text-align:right;padding:5px 7px;font-size:12px;" />
                <button type="button" class="btn btn-sm btn-danger asset-del" data-i="${i}" style="padding:3px 7px;" title="Delete account">×</button>
              </div>
            `).join("")}
          </div>

          <form id="addAssetForm" style="display:grid;grid-template-columns:1fr 110px 88px auto;gap:6px;padding-top:10px;border-top:1px solid var(--border);">
            <input id="newAssetName" type="text" placeholder="Add account (e.g. OCBC 360)" required style="font-size:12px;padding:6px 8px;" />
            <select id="newAssetCat" style="font-size:12px;padding:6px 4px;">
              ${["Cash", "Cash Equivalent", "Bonds", "Investments", "SRS", "Crypto", "Property", "Other"].map(cat => `<option value="${cat}">${cat}</option>`).join("")}
            </select>
            <input id="newAssetVal" type="number" step="100" placeholder="S$ 0" style="font-size:12px;padding:6px 7px;" class="mono" />
            <button type="submit" class="btn btn-primary btn-sm">+ Add</button>
          </form>

          <div style="padding-top:10px;border-top:1px solid var(--border);" class="stack">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:12px;">Liabilities</strong>
              <span class="kpi-label mono text-danger">-${fmt(t.liabTotal)}</span>
            </div>
            ${state.liabilities.map((l, i) => `
              <div style="display:grid;grid-template-columns:1fr 98px auto;gap:6px;align-items:center;font-size:12px;">
                <input class="liab-name-edit" data-i="${i}" type="text" value="${escHtml(l.name)}" style="padding:4px 7px;font-size:12px;" />
                <input class="liab-edit mono" data-i="${i}" type="number" step="50" value="${l.value}" style="text-align:right;padding:5px 7px;font-size:12px;" />
                <button type="button" class="btn btn-sm btn-danger liab-del" data-i="${i}" style="padding:3px 7px;" title="Delete liability">×</button>
              </div>
            `).join("")}
            <form id="addLiabForm" style="display:grid;grid-template-columns:1fr 98px auto;gap:6px;">
              <input id="newLiabName" type="text" placeholder="Add liability (e.g. Car Loan)" required style="font-size:12px;padding:6px 8px;" />
              <input id="newLiabVal" type="number" step="50" placeholder="S$ 0" style="font-size:12px;padding:6px 7px;" class="mono" />
              <button type="submit" class="btn btn-sm">+ Add</button>
            </form>
          </div>

          <div style="padding-top:10px;border-top:1px solid var(--border);font-size:12px;" class="muted">
            YA 2027 est. tax: <strong style="color:var(--fg);">${fmt(tx.tax)}</strong> (marginal ${(tx.marginal * 100).toFixed(1)}%).
            Maxing S$15.3k SRS + S$8k RSTU saves <strong class="text-success">${fmt(Math.max(0, tx.tax - calcTax({ srs_contribution: 15300, rstu_self: 8000 }).tax))}</strong>.
          </div>
        </section>
      </div>
    `;
  }

  function viewCards() {
    const airlineObj = AIRLINES.find(a => a.key === selectedAirline) || AIRLINES[0];
    const milesCards = state.cards.filter(c => getCardType(c) === "miles");
    const cbCards = state.cards.filter(c => getCardType(c) === "cashback");
    const debitCards = state.cards.filter(c => getCardType(c) === "debit");
    const totalsByAirline = AIRLINES.map(a => ({
      ...a,
      total: milesCards.reduce((sum, c) => sum + getCardAirlineMiles(c, a.key), 0)
    }));
    const selectedTotal = totalsByAirline.find(a => a.key === selectedAirline)?.total || 0;
    const ym = monthISO();
    const totalCardSpend = state.cards.reduce((s, c) => s + getMonthCardSpend(c.id, ym), 0);
    const totalCashbackEst = cbCards.reduce((s, c) => s + getEstCardCashback(c, getMonthCardSpend(c.id, ym)), 0);
    const milesPresets = CARD_PRESETS.filter(p => p.card_type === "miles");
    const calcPreset = milesPresets[calcPresetIdx] || milesPresets[0];
    const accts = state.assets.map(a => a.name);

    const visibleCards = state.cards
      .map((c, i) => ({ c, i }))
      .filter(({ c }) => cardFilter === "all" || getCardType(c) === cardFilter);

    return `
      <div class="grid-3">
        <div class="card">
          <div class="kpi-label">Convertible → ${escHtml(airlineObj.name)}</div>
          <div class="kpi-val">${selectedTotal.toLocaleString("en-SG")} <span class="muted" style="font-size:13px;font-weight:500;">mi</span></div>
          <div class="kpi-sub">${milesCards.length} miles card(s) · ~${fmt(selectedTotal * 0.018)} value</div>
        </div>
        <div class="card">
          <div class="kpi-label">Est. Cashback (${ym})</div>
          <div class="kpi-val text-success">${fmt(totalCashbackEst, 2)}</div>
          <div class="kpi-sub">${cbCards.length} cashback card(s)</div>
        </div>
        <div class="card">
          <div class="kpi-label">Total Card Spend (${ym})</div>
          <div class="kpi-val">${fmt(totalCardSpend, 2)}</div>
          <div class="kpi-sub">${debitCards.length} debit / savings card(s)</div>
        </div>
      </div>

      <section class="card stack" style="gap:12px;">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
          <h2 style="margin:0;">My Cards</h2>
          <div class="chips">
            ${[
              ["all", `All (${state.cards.length})`],
              ["miles", `✈ Miles (${milesCards.length})`],
              ["cashback", `% Cashback (${cbCards.length})`],
              ["debit", `▤ Debit (${debitCards.length})`]
            ].map(([val, lbl]) => `<button type="button" class="chip card-filter ${cardFilter === val ? "active" : ""}" data-filter="${val}">${lbl}</button>`).join("")}
          </div>
        </div>

        ${visibleCards.map(({ c, i }) => {
          const tp = getCardType(c);
          const spend = getMonthCardSpend(c.id, ym);

          if (tp === "cashback") {
            const minSpend = Number(c.min_spend_sgd || 0);
            const pctMin = minSpend > 0 ? Math.min(100, (spend / minSpend) * 100) : 100;
            const cbEst = getEstCardCashback(c, spend);
            const cbCap = Number(c.monthly_cb_cap_sgd || 0);
            const metMin = minSpend === 0 || spend >= minSpend;
            return `
              <div style="padding:12px;border-radius:12px;background:var(--bg);border:1px solid var(--border);" class="stack">
                <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:8px;">
                  <div>
                    <div style="font-weight:700;font-size:14px;">% ${escHtml(c.name)} <span class="muted" style="font-weight:500;font-size:12px;">· ${escHtml(c.bank)} · Cashback</span></div>
                    <div class="kpi-label">${escHtml(c.cashback_pct)}% bonus${minSpend > 0 ? ` (min ${fmt(minSpend, 0)}/mo)` : " (no min spend)"}${cbCap > 0 ? ` · cap ${fmt(cbCap, 0)}/mo` : " · uncapped"}</div>
                    ${c.note ? `<div class="kpi-label" style="margin-top:2px;">${escHtml(c.note)}</div>` : ""}
                  </div>
                  <div style="display:flex;align-items:center;gap:8px;">
                    <div style="text-align:right;">
                      <div class="kpi-label">Est. Cashback</div>
                      <div class="mono text-success" style="font-weight:700;font-size:15px;">+${fmt(cbEst, 2)}</div>
                    </div>
                    <button type="button" class="btn btn-sm btn-danger card-del" data-i="${i}" title="Remove card">×</button>
                  </div>
                </div>
                <div>
                  <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;">
                    <span class="muted">Monthly Spend${minSpend > 0 ? " vs Min Spend" : ""}</span>
                    <span class="mono ${metMin ? "text-success" : "muted"}">${fmt(spend, 0)}${minSpend > 0 ? ` / ${fmt(minSpend, 0)}${metMin ? " ✓" : ""}` : ""}</span>
                  </div>
                  ${minSpend > 0 ? `<div class="bar-track"><div class="bar-fill" style="width:${pctMin}%;background:${metMin ? "var(--success)" : "var(--warning)"};"></div></div>` : ""}
                </div>
              </div>
            `;
          }

          if (tp === "debit") {
            const req = Number(c.bonus_spend_req || 0);
            const pctReq = req > 0 ? Math.min(100, (spend / req) * 100) : 0;
            const metReq = req === 0 || spend >= req;
            return `
              <div style="padding:12px;border-radius:12px;background:var(--bg);border:1px solid var(--border);" class="stack">
                <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:8px;">
                  <div>
                    <div style="font-weight:700;font-size:14px;">▤ ${escHtml(c.name)} <span class="muted" style="font-weight:500;font-size:12px;">· ${escHtml(c.bank)} · Debit / Savings</span></div>
                    ${c.note ? `<div class="kpi-label" style="margin-top:2px;">${escHtml(c.note)}</div>` : ""}
                  </div>
                  <div style="display:flex;align-items:center;gap:8px;">
                    <div style="text-align:right;">
                      <div class="kpi-label">Spend (${ym})</div>
                      <div class="mono" style="font-weight:700;font-size:15px;">${fmt(spend, 2)}</div>
                    </div>
                    <button type="button" class="btn btn-sm btn-danger card-del" data-i="${i}" title="Remove card">×</button>
                  </div>
                </div>
                <div class="grid-2" style="gap:10px;align-items:end;">
                  <label class="field">Linked Savings Account
                    <select class="card-link-edit" data-i="${i}">
                      <option value="">Not linked</option>
                      ${accts.map(a => `<option value="${escHtml(a)}" ${c.linked_account === a ? "selected" : ""}>${escHtml(a)}</option>`).join("")}
                    </select>
                  </label>
                  ${req > 0 ? `
                    <div>
                      <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;">
                        <span class="muted">Bonus Interest Req.</span>
                        <span class="mono ${metReq ? "text-success" : "muted"}">${fmt(spend, 0)} / ${fmt(req, 0)}${metReq ? " ✓" : ""}</span>
                      </div>
                      <div class="bar-track"><div class="bar-fill" style="width:${pctReq}%;background:${metReq ? "var(--success)" : "var(--warning)"};"></div></div>
                    </div>
                  ` : `<div class="kpi-label">Customise linked accounts in the <strong>Overview</strong> tab.</div>`}
                </div>
              </div>
            `;
          }

          // Miles Card
          const cap = Number(c.monthly_cap_sgd || 0);
          const pct = cap > 0 ? Math.min(100, (spend / cap) * 100) : 0;
          const over = cap > 0 && spend > cap;
          const ratio = Number(c.ratios?.[selectedAirline] || 0);
          const miles = getCardAirlineMiles(c, selectedAirline);
          return `
            <div style="padding:12px;border-radius:12px;background:var(--bg);border:1px solid var(--border);" class="stack">
              <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:8px;">
                <div>
                  <div style="font-weight:700;font-size:14px;">✈ ${escHtml(c.name)} <span class="muted" style="font-weight:500;font-size:12px;">· ${escHtml(c.bank)} · Miles</span></div>
                  <div class="kpi-label">${escHtml(c.bonus_mpd)} mpd bonus / ${escHtml(c.base_mpd)} mpd base · Fee: ${c.fee_sgd > 0 ? fmt(c.fee_sgd, 2) : "Free"} · Min block: ${Number(c.min_block || 0).toLocaleString()}</div>
                  ${c.note ? `<div class="kpi-label" style="margin-top:2px;">${escHtml(c.note)}</div>` : ""}
                </div>
                <div style="display:flex;align-items:center;gap:8px;">
                  <div style="text-align:right;">
                    <div class="kpi-label">${escHtml(airlineObj.name)}</div>
                    <div class="mono" style="font-weight:700;font-size:15px;color:${ratio > 0 ? "var(--primary)" : "var(--muted)"};">${ratio > 0 ? miles.toLocaleString("en-SG") + " mi" : "N/A"}</div>
                  </div>
                  <button type="button" class="btn btn-sm btn-danger card-del" data-i="${i}" title="Remove card">×</button>
                </div>
              </div>
              <div class="grid-2" style="gap:10px;align-items:end;">
                <label class="field">${escHtml(c.reward_unit)} Balance
                  <input class="card-pts-edit mono" data-i="${i}" type="number" min="0" step="100" value="${Number(c.points_balance || 0)}" />
                </label>
                <div>
                  <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px;">
                    <span class="muted">Monthly Spend${cap > 0 ? " vs Cap" : ""}</span>
                    <span class="mono ${over ? "text-danger" : "muted"}">${fmt(spend, 0)}${cap > 0 ? ` / ${fmt(cap, 0)}` : " (uncapped)"}</span>
                  </div>
                  ${cap > 0 ? `<div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${over ? "var(--danger)" : "var(--primary)"};"></div></div>` : `<div class="kpi-label">Ratio to ${escHtml(airlineObj.name)}: ${ratio > 0 ? `1 pt = ${ratio} mi` : "Not a transfer partner"}</div>`}
                </div>
              </div>
            </div>
          `;
        }).join("") || `<div class="muted" style="font-size:12px;">No cards in this category yet. Add one below!</div>`}
      </section>

      ${(cardFilter === "all" || cardFilter === "miles") ? `
        <section class="card stack" style="gap:12px;">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
            <h2 style="margin:0;">Miles Translation by Airline</h2>
            <span class="kpi-label">2026 SG bank ratios</span>
          </div>
          <div class="chips">
            ${AIRLINES.map(a => `<button type="button" class="chip airline-pick ${a.key === selectedAirline ? "active" : ""}" data-airline="${a.key}">${escHtml(a.short)}</button>`).join("")}
          </div>
          <div class="grid-3" style="gap:8px;">
            ${totalsByAirline.map(a => `
              <div style="background:var(--bg);padding:10px 12px;border-radius:10px;border:1px solid ${a.key === selectedAirline ? "var(--primary)" : "var(--border)"};display:flex;justify-content:space-between;align-items:center;font-size:12px;">
                <span>${escHtml(a.name)}</span>
                <strong class="mono">${a.total.toLocaleString("en-SG")} mi</strong>
              </div>
            `).join("")}
          </div>
        </section>
      ` : ""}

      <div class="grid-2">
        <section class="card stack" style="gap:12px;">
          <h2 style="margin:0;">Add Card (Miles, Cashback or Debit)</h2>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;background:var(--bg);padding:4px;border-radius:10px;border:1px solid var(--border);">
            <button type="button" class="btn btn-sm new-card-mode ${newCardMode === "preset" ? "btn-primary" : ""}" data-mode="preset" style="border:none;">SG Preset</button>
            <button type="button" class="btn btn-sm new-card-mode ${newCardMode === "custom" ? "btn-primary" : ""}" data-mode="custom" style="border:none;">Custom Card</button>
          </div>
          ${newCardMode === "preset" ? `
            <form id="addCardForm" class="stack" style="gap:10px;">
              <label class="field">Choose Card Preset
                <select id="newCardPreset">
                  <optgroup label="Miles Cards (2026 ratios)">
                    ${CARD_PRESETS.map((p, idx) => p.card_type === "miles" ? `<option value="${idx}" ${idx === newCardPresetIdx ? "selected" : ""}>✈ ${escHtml(p.name)} (${escHtml(p.bank)} · ${escHtml(p.reward_unit)})</option>` : "").join("")}
                  </optgroup>
                  <optgroup label="Cashback Cards">
                    ${CARD_PRESETS.map((p, idx) => p.card_type === "cashback" ? `<option value="${idx}" ${idx === newCardPresetIdx ? "selected" : ""}>% ${escHtml(p.name)} (${escHtml(p.bank)} · ${p.cashback_pct}%)</option>` : "").join("")}
                  </optgroup>
                  <optgroup label="Debit &amp; Savings Cards">
                    ${CARD_PRESETS.map((p, idx) => p.card_type === "debit" ? `<option value="${idx}" ${idx === newCardPresetIdx ? "selected" : ""}>▤ ${escHtml(p.name)} (${escHtml(p.bank)})</option>` : "").join("")}
                  </optgroup>
                </select>
              </label>
              <div class="grid-2" style="gap:10px;">
                <label class="field">Nickname (optional)<input id="newCardName" type="text" placeholder="Leave blank for preset" /></label>
                <label class="field">Starting Points (Miles cards)<input id="newCardPts" type="number" min="0" step="100" value="0" class="mono" /></label>
              </div>
              <button type="submit" class="btn btn-primary btn-block">+ Add Preset Card</button>
            </form>
          ` : `
            <form id="addCustomCardForm" class="stack" style="gap:10px;">
              <div class="grid-2" style="gap:10px;">
                <label class="field">Card Type
                  <select id="custCardType">
                    <option value="cashback" ${newCustomCardType === "cashback" ? "selected" : ""}>Cashback Card</option>
                    <option value="debit" ${newCustomCardType === "debit" ? "selected" : ""}>Debit / Savings Card</option>
                    <option value="miles" ${newCustomCardType === "miles" ? "selected" : ""}>Miles Card</option>
                  </select>
                </label>
                <label class="field">Bank / Issuer<input id="custCardBank" type="text" placeholder="e.g. DBS, OCBC, MariBank" required /></label>
              </div>
              <label class="field">Card Name<input id="custCardName" type="text" placeholder="e.g. My OCBC 360 Debit" required /></label>
              ${newCustomCardType === "cashback" ? `
                <div class="grid-3" style="gap:8px;">
                  <label class="field">Cashback %<input id="custCbPct" type="number" step="0.1" value="1.5" class="mono" /></label>
                  <label class="field">Min Spend S$<input id="custCbMin" type="number" step="50" value="0" class="mono" /></label>
                  <label class="field">Cap S$/mo<input id="custCbCap" type="number" step="10" value="0" class="mono" /></label>
                </div>
              ` : ""}
              ${newCustomCardType === "debit" ? `
                <div class="grid-2" style="gap:10px;">
                  <label class="field">Linked Account
                    <select id="custLinkAcct">
                      <option value="">Not linked</option>
                      ${accts.map(a => `<option value="${escHtml(a)}">${escHtml(a)}</option>`).join("")}
                    </select>
                  </label>
                  <label class="field">Bonus Spend Req. (S$/mo)<input id="custSpendReq" type="number" step="50" value="500" class="mono" /></label>
                </div>
              ` : ""}
              ${newCustomCardType === "miles" ? `
                <div class="grid-3" style="gap:8px;">
                  <label class="field">Bonus mpd<input id="custMpd" type="number" step="0.1" value="4" class="mono" /></label>
                  <label class="field">Cap S$/mo<input id="custCap" type="number" step="100" value="1000" class="mono" /></label>
                  <label class="field">Starting Pts<input id="custPts" type="number" step="100" value="0" class="mono" /></label>
                </div>
              ` : ""}
              <button type="submit" class="btn btn-primary btn-block">+ Add Custom Card</button>
            </form>
          `}
        </section>

        <section class="card stack" style="gap:12px;">
          <h2 style="margin:0;">Quick Points → Miles Calculator</h2>
          <div class="grid-2" style="gap:10px;">
            <label class="field">Miles Card / Currency
              <select id="calcPresetSel">
                ${milesPresets.map((p, idx) => `<option value="${idx}" ${idx === calcPresetIdx ? "selected" : ""}>${escHtml(p.name)} (${escHtml(p.reward_unit)})</option>`).join("")}
              </select>
            </label>
            <label class="field">Points Amount
              <input id="calcPtsAmt" type="number" min="0" step="500" value="${calcPtsInput}" class="mono" />
            </label>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Airline Program</th><th class="num">Ratio</th><th class="num">Translated Miles</th></tr></thead>
              <tbody>
                ${AIRLINES.map(a => {
                  const r = Number(calcPreset.ratios?.[a.key] || 0);
                  const m = Math.floor((Number(calcPtsInput) || 0) * r);
                  return `<tr><td>${escHtml(a.short)}</td><td class="num mono">${r > 0 ? r : "—"}</td><td class="num mono"><strong>${r > 0 ? m.toLocaleString("en-SG") + " mi" : "N/A"}</strong></td></tr>`;
                }).join("")}
              </tbody>
            </table>
          </div>
          <div class="kpi-label">Transfer fee: ${calcPreset.fee_sgd > 0 ? fmt(calcPreset.fee_sgd, 2) : "Free"} · Min block: ${calcPreset.min_block.toLocaleString()} ${escHtml(calcPreset.reward_unit)}. Always verify in your bank app.</div>
        </section>
      </div>
    `;
  }

  function viewCpf() {
    const p = state.profile;
    const c = calcCpf(p.age, p.monthly_salary_gross, p.annual_bonus_months);
    const baseInt = state.cpf.oa * 0.025 + state.cpf.sa * 0.04 + state.cpf.ma * 0.04;
    const extraInt = calcExtraInterest(p.age, state.cpf.oa, state.cpf.sa, state.cpf.ma);
    const s26 = SUMS[2026], s27 = SUMS[2027];
    const frsPct = Math.min(100, (state.cpf.sa / s26.frs) * 100);
    const bhsPct = Math.min(100, (state.cpf.ma / s26.bhs) * 100);

    return `
      <section class="card">
        <h2>Salary &amp; CPF Balances (2026 OW cap S$8,000/mo · Annual S$102,000)</h2>
        <div class="grid-3">
          <label class="field">Age<input id="cpfAge" type="number" value="${p.age}" /></label>
          <label class="field">Monthly Gross Salary (S$)<input id="cpfSal" type="number" step="100" value="${p.monthly_salary_gross}" /></label>
          <label class="field">Annual Bonus (months)<input id="cpfBonus" type="number" step="0.5" value="${p.annual_bonus_months}" /></label>
          <label class="field">OA Balance (S$)<input id="cpfOa" type="number" step="100" value="${state.cpf.oa}" /></label>
          <label class="field">SA Balance (S$)<input id="cpfSa" type="number" step="100" value="${state.cpf.sa}" /></label>
          <label class="field">MA Balance (S$)<input id="cpfMa" type="number" step="100" value="${state.cpf.ma}" /></label>
        </div>
      </section>

      <div class="grid-4">
        <div class="card"><div class="kpi-label">Monthly Take-Home</div><div class="kpi-val">${fmt(c.takeHomeM)}</div><div class="kpi-sub">Emp CPF -${fmt(c.empM)}</div></div>
        <div class="card"><div class="kpi-label">Monthly CPF Inflow</div><div class="kpi-val">${fmt(c.totM)}</div><div class="kpi-sub">OA ${fmt(c.oaM)} · SA ${fmt(c.saM)}</div></div>
        <div class="card"><div class="kpi-label">Base Interest / yr</div><div class="kpi-val">${fmt(baseInt)}</div><div class="kpi-sub">OA 2.5% · SA/MA 4.0%</div></div>
        <div class="card"><div class="kpi-label">Extra Interest / yr</div><div class="kpi-val text-success">+${fmt(extraInt)}</div><div class="kpi-sub">+1% first S$60k</div></div>
      </div>

      <div class="grid-2">
        <section class="card stack" style="gap:8px;">
          <h2>SA vs FRS</h2>
          <div style="display:flex;justify-content:space-between;font-size:12px;"><span>${fmt(state.cpf.sa)}</span><span class="mono">${frsPct.toFixed(1)}% of ${fmt(s26.frs)}</span></div>
          <div class="bar-track"><div class="bar-fill" style="width:${frsPct}%;background:var(--c2);"></div></div>
          <div class="kpi-label">2027 FRS rises to ${fmt(s27.frs)} (BRS ${fmt(s27.brs)} · ERS ${fmt(s27.ers)})</div>
        </section>
        <section class="card stack" style="gap:8px;">
          <h2>MA vs BHS</h2>
          <div style="display:flex;justify-content:space-between;font-size:12px;"><span>${fmt(state.cpf.ma)}</span><span class="mono">${bhsPct.toFixed(1)}% of ${fmt(s26.bhs)}</span></div>
          <div class="bar-track"><div class="bar-fill" style="width:${bhsPct}%;background:var(--c3);"></div></div>
          <div class="kpi-label">2027 BHS rises to ${fmt(s27.bhs)} (excess overflows to SA)</div>
        </section>
      </div>
    `;
  }

  function viewBto() {
    const s = state.btoSim;
    const effPrice = Math.max(0, s.price - (s.grant || 0));
    const dp = effPrice * 0.25;
    const minCash = s.loanType === "bank" ? effPrice * 0.05 : 0;
    const bsd = calcBsd(s.price);
    const totalUpfront = dp + bsd + 2500;
    const rate = s.loanType === "hdb" ? 2.6 : s.bankRate;
    const mortgage = calcMortgage(effPrice * 0.75, rate, s.tenure);
    const cashEquiv = getTotals().cashEquiv;
    const diff = state.cpf.oa + cashEquiv - totalUpfront;

    return `
      <div class="grid-2">
        <section class="card stack" style="gap:12px;">
          <h2>Under-35 BTO / Resale Simulator</h2>
          <label class="field">
            <span style="display:flex;justify-content:space-between;"><span>Flat Price</span><strong class="mono">${fmt(s.price)}</strong></span>
            <input id="btoPrice" type="range" min="250000" max="1000000" step="10000" value="${s.price}" />
          </label>
          <div class="grid-2" style="gap:10px;">
            <label class="field">Loan Type
              <select id="btoLoanType">
                <option value="hdb" ${s.loanType === "hdb" ? "selected" : ""}>HDB Loan (2.6%)</option>
                <option value="bank" ${s.loanType === "bank" ? "selected" : ""}>Bank Loan (5% cash)</option>
              </select>
            </label>
            <label class="field">Tenure (yrs)<input id="btoTenure" type="number" min="5" max="30" value="${s.tenure}" /></label>
            <label class="field">EHG / Grants (S$)<input id="btoGrant" type="number" step="5000" value="${s.grant || 0}" /></label>
            <label class="field">Bank Rate (%)<input id="btoBankRate" type="number" step="0.1" value="${s.bankRate}" ${s.loanType === "hdb" ? "disabled" : ""} /></label>
          </div>
          <div class="grid-2" style="gap:10px;padding-top:8px;border-top:1px solid var(--border);font-size:13px;">
            <div><div class="kpi-label">25% Downpayment</div><strong>${fmt(dp)}</strong>${minCash ? `<div class="kpi-label">Min cash ${fmt(minCash)}</div>` : ""}</div>
            <div><div class="kpi-label">BSD + Est. Fees</div><strong>${fmt(bsd + 2500)}</strong></div>
            <div><div class="kpi-label">Total Upfront</div><strong>${fmt(totalUpfront)}</strong></div>
            <div><div class="kpi-label">Est. Mortgage</div><strong>${fmt(mortgage)}/mo</strong></div>
          </div>
          <div class="notice ${diff >= 0 ? "notice-ok" : ""}">
            <strong class="${diff >= 0 ? "text-success" : "text-warning"}">${diff >= 0 ? `Ready: ${fmt(diff)} surplus` : `Shortfall: ${fmt(-diff)}`}</strong>
            <div class="muted" style="margin-top:2px;">CPF OA (${fmt(state.cpf.oa)}) + Cash/T-Bills (${fmt(cashEquiv)})</div>
          </div>
        </section>

        <section class="card stack" style="gap:12px;">
          <h2>Financial Goals</h2>
          ${state.goals.map((g, i) => {
            const pct = Math.min(100, g.target > 0 ? (g.current / g.target) * 100 : 0);
            return `
              <div style="display:flex;flex-direction:column;gap:6px;padding-bottom:10px;border-bottom:1px solid var(--border);">
                <div style="display:flex;justify-content:space-between;font-size:13px;"><strong>${g.name}</strong><span class="mono">${pct.toFixed(0)}%</span></div>
                <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:var(--c${(i % 5) + 1});"></div></div>
                <div class="grid-2" style="gap:8px;">
                  <input class="goal-edit mono" data-i="${i}" data-f="current" type="number" step="500" value="${g.current}" />
                  <input class="goal-edit mono" data-i="${i}" data-f="target" type="number" step="500" value="${g.target}" />
                </div>
              </div>
            `;
          }).join("")}
        </section>
      </div>
    `;
  }

  function viewTax() {
    const base = calcTax({ srs_contribution: 0, rstu_self: 0, rstu_family: 0 });
    const cur = calcTax();
    const saved = Math.max(0, base.tax - cur.tax);
    return `
      <div class="notice"><strong>31 Dec 2026 Cutoff:</strong> Complete SRS &amp; CPF RSTU/MA top-ups today to qualify for YA 2027 tax relief (overall cap S$80,000).</div>
      <div class="grid-2">
        <section class="card stack" style="gap:12px;">
          <h2>YA 2027 Tax Optimizer</h2>
          <label class="field">
            <span style="display:flex;justify-content:space-between;"><span>SRS Contribution (cap ${fmt(cur.srsCap)})</span><strong class="mono">${fmt(cur.srs)}</strong></span>
            <input id="taxSrs" type="range" min="0" max="${cur.srsCap}" step="100" value="${cur.srs}" />
          </label>
          <label class="field">
            <span style="display:flex;justify-content:space-between;"><span>RSTU / MA Self (cap S$8,000)</span><strong class="mono">${fmt(cur.rstuSelf)}</strong></span>
            <input id="taxRstuSelf" type="range" min="0" max="8000" step="100" value="${cur.rstuSelf}" />
          </label>
          <label class="field">
            <span style="display:flex;justify-content:space-between;"><span>RSTU Loved Ones (cap S$8,000)</span><strong class="mono">${fmt(cur.rstuFam)}</strong></span>
            <input id="taxRstuFam" type="range" min="0" max="8000" step="100" value="${cur.rstuFam}" />
          </label>
          <div class="grid-2" style="gap:10px;">
            <label class="field">Other Reliefs (NSman/Parent)<input id="taxOther" type="number" step="500" value="${state.tax.other_reliefs || 0}" /></label>
            <label class="field">IPC Donations (250%)<input id="taxDon" type="number" step="100" value="${state.tax.donations_250_pct || 0}" /></label>
          </div>
          <div class="grid-3" style="gap:8px;padding-top:8px;border-top:1px solid var(--border);">
            <div><div class="kpi-label">Tax Payable</div><strong>${fmt(cur.tax)}</strong></div>
            <div><div class="kpi-label">Tax Saved</div><strong class="text-success">${fmt(saved)}</strong></div>
            <div><div class="kpi-label">Effective Rate</div><strong>${cur.effRate.toFixed(2)}%</strong></div>
          </div>
        </section>

        <section class="card">
          <h2>Chargeable Income Breakdown</h2>
          <div class="table-wrap">
            <table>
              <tbody>
                <tr><td>Gross Annual Income</td><td class="num mono">${fmt(cur.gross)}</td></tr>
                <tr><td>IPC Donation Deduction (2.5×)</td><td class="num mono">-${fmt(cur.donDed)}</td></tr>
                <tr><td>Employee CPF + Earned Income</td><td class="num mono">-${fmt(cur.cpfRelief + cur.earned)}</td></tr>
                <tr><td>SRS + RSTU + Other Reliefs</td><td class="num mono">-${fmt(cur.srs + cur.rstuSelf + cur.rstuFam + (state.tax.other_reliefs || 0))}</td></tr>
                <tr><th>Chargeable Income</th><th class="num mono">${fmt(cur.ci)}</th></tr>
              </tbody>
            </table>
          </div>
          <div class="table-wrap" style="margin-top:12px;">
            <table>
              <thead><tr><th>Band</th><th class="num">Rate</th><th class="num">Tax</th></tr></thead>
              <tbody>
                ${cur.rows.map(r => `<tr><td>${r.band}</td><td class="num mono">${r.rate}</td><td class="num mono">${fmt(r.tax, 2)}</td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    `;
  }

  function viewSync() {
    return `
      <div class="grid-2">
        <section class="card stack" style="gap:12px;">
          <h2>1. Google Sheets Export &amp; Live Sync</h2>
          <p class="muted" style="font-size:12px;margin:0;">
            Export CSV files directly for Google Sheets (<em>File → Import</em>), or connect the free <strong>Apps Script Web App</strong> (<code>google-apps-script/Code.gs</code>) for two-way live sync.
          </p>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button id="btnExportTxCsv" class="btn btn-primary btn-sm">Export Transactions CSV</button>
            <button id="btnExportFullCsv" class="btn btn-sm">Export Full Sheet CSV</button>
          </div>
          <div style="border-top:1px solid var(--border);padding-top:12px;" class="stack">
            <label class="field">Google Apps Script Web App URL
              <input id="cfgGsheetUrl" type="url" placeholder="https://script.google.com/macros/s/.../exec" value="${cfg.gsheetUrl}" />
            </label>
            <label class="field">Optional Shared Secret (matches Code.gs)
              <input id="cfgGsheetSecret" type="password" placeholder="Optional secret token" value="${cfg.gsheetSecret}" />
            </label>
            <label style="display:flex;align-items:center;gap:8px;font-size:12px;">
              <input id="cfgGsheetAuto" type="checkbox" ${cfg.gsheetAutoPush ? "checked" : ""} />
              Auto-append every new expense to Google Sheet
            </label>
            <div style="display:flex;flex-wrap:wrap;gap:8px;">
              <button id="btnPushSheet" class="btn btn-primary btn-sm">Push All → Sheet</button>
              <button id="btnPullSheet" class="btn btn-sm">Pull Sheet → App</button>
            </div>
          </div>
        </section>

        <section class="card stack" style="gap:12px;">
          <h2>2. Supabase Cloud Sync (Mobile ↔ Web)</h2>
          <p class="muted" style="font-size:12px;margin:0;">
            Use a free Supabase project (table defined in <code>supabase/schema.sql</code>) for instant cross-device sync between your phone PWA and desktop browser.
          </p>
          <label class="field">Supabase Project URL
            <input id="cfgSbUrl" type="url" placeholder="https://xyzcompany.supabase.co" value="${cfg.supabaseUrl}" />
          </label>
          <label class="field">Supabase Anon Public Key
            <input id="cfgSbKey" type="password" placeholder="eyJhbGciOi..." value="${cfg.supabaseAnonKey}" />
          </label>
          <label class="field">Profile Sync ID (same on phone &amp; desktop)
            <input id="cfgSbId" type="text" value="${cfg.supabaseProfileId}" />
          </label>
          <label style="display:flex;align-items:center;gap:8px;font-size:12px;">
            <input id="cfgSbAuto" type="checkbox" ${cfg.supabaseAutoSync ? "checked" : ""} />
            Auto-sync to Supabase on every change
          </label>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button id="btnPushSb" class="btn btn-primary btn-sm">Push → Cloud</button>
            <button id="btnPullSb" class="btn btn-sm">Pull Cloud → App</button>
          </div>
        </section>
      </div>

      <section class="card">
        <h2>3. Local Backup &amp; Reset</h2>
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
          <button id="btnExportJson" class="btn btn-sm">Export JSON Backup</button>
          <label class="btn btn-sm" style="cursor:pointer;">
            Import JSON
            <input id="inputImportJson" type="file" accept="application/json" style="display:none;" />
          </label>
          <button id="btnResetData" class="btn btn-sm btn-danger">Reset Sample Data</button>
          <span class="muted" style="font-size:12px;margin-left:auto;">${cfg.lastSyncedAt ? `Last synced: ${cfg.lastSyncedAt}` : "Not yet synced to cloud"}</span>
        </div>
      </section>
    `;
  }

  // ---------- Render & Events ----------
  function switchTab(tab) {
    activeTab = tab;
    render();
  }

  function render() {
    document.querySelectorAll(".tab-btn, .bnav-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.tab === activeTab);
    });
    const app = document.getElementById("app");
    if (activeTab === "add") app.innerHTML = viewAdd();
    else if (activeTab === "overview") app.innerHTML = viewOverview();
    else if (activeTab === "cards") app.innerHTML = viewCards();
    else if (activeTab === "cpf") app.innerHTML = viewCpf();
    else if (activeTab === "bto") app.innerHTML = viewBto();
    else if (activeTab === "tax") app.innerHTML = viewTax();
    else if (activeTab === "sync") app.innerHTML = viewSync();
    bindEvents();
    updateSyncPill();
  }

  function bindEvents() {
    // Quick Add type toggle
    document.querySelectorAll(".qa-type").forEach(b => b.addEventListener("click", () => {
      selectedTxType = b.dataset.type;
      if (selectedTxType === "income" && selectedMethod === "Card") selectedMethod = "Bank";
      if (selectedTxType === "expense" && selectedMethod === "Bank") selectedMethod = "PayNow";
      render();
    }));
    // Quick Add presets & chips
    document.querySelectorAll(".qa-preset").forEach(b => b.addEventListener("click", () => {
      const inp = document.getElementById("qaAmount");
      inp.value = ((parseFloat(inp.value) || 0) + parseFloat(b.dataset.val)).toFixed(2);
    }));
    document.querySelectorAll(".qa-cat").forEach(b => b.addEventListener("click", () => {
      selectedCat = b.dataset.cat;
      document.querySelectorAll(".qa-cat").forEach(x => x.classList.toggle("active", x === b));
    }));
    document.querySelectorAll(".qa-inc-cat").forEach(b => b.addEventListener("click", () => {
      selectedIncomeCat = b.dataset.cat;
      document.querySelectorAll(".qa-inc-cat").forEach(x => x.classList.toggle("active", x === b));
    }));
    document.querySelectorAll(".qa-method").forEach(b => b.addEventListener("click", () => {
      const prev = selectedMethod;
      selectedMethod = b.dataset.method;
      if (prev === "Card" || selectedMethod === "Card") {
        render();
      } else {
        document.querySelectorAll(".qa-method").forEach(x => x.classList.toggle("active", x === b));
      }
    }));
    document.querySelectorAll(".qa-card").forEach(b => b.addEventListener("click", () => {
      selectedCardId = b.dataset.cardId;
      document.querySelectorAll(".qa-card").forEach(x => x.classList.toggle("active", x === b));
    }));
    document.getElementById("btnJumpCards")?.addEventListener("click", () => switchTab("cards"));

    // Cards tab events
    document.querySelectorAll(".card-filter").forEach(b => b.addEventListener("click", () => {
      cardFilter = b.dataset.filter;
      render();
    }));
    document.querySelectorAll(".airline-pick").forEach(b => b.addEventListener("click", () => {
      selectedAirline = b.dataset.airline;
      render();
    }));
    document.querySelectorAll(".card-pts-edit").forEach(el => el.addEventListener("change", () => {
      state.cards[Number(el.dataset.i)].points_balance = Math.max(0, parseFloat(el.value) || 0);
      saveState(true);
      render();
    }));
    document.querySelectorAll(".card-link-edit").forEach(el => el.addEventListener("change", () => {
      state.cards[Number(el.dataset.i)].linked_account = el.value;
      saveState(true);
      toast("Updated linked account.");
    }));
    document.querySelectorAll(".card-del").forEach(el => el.addEventListener("click", () => {
      const idx = Number(el.dataset.i);
      const removed = state.cards.splice(idx, 1)[0];
      if (selectedCardId === removed?.id) selectedCardId = state.cards[0]?.id || "";
      saveState(true);
      toast(`Removed card "${removed?.name || ""}"`);
      render();
    }));
    document.getElementById("calcPresetSel")?.addEventListener("change", e => {
      calcPresetIdx = Number(e.target.value) || 0;
      render();
    });
    document.getElementById("calcPtsAmt")?.addEventListener("input", e => {
      calcPtsInput = Math.max(0, parseFloat(e.target.value) || 0);
      render();
    });
    document.querySelectorAll(".new-card-mode").forEach(b => b.addEventListener("click", () => {
      newCardMode = b.dataset.mode;
      render();
    }));
    document.getElementById("custCardType")?.addEventListener("change", e => {
      newCustomCardType = e.target.value;
      render();
    });
    document.getElementById("newCardPreset")?.addEventListener("change", e => {
      newCardPresetIdx = Number(e.target.value) || 0;
    });
    document.getElementById("addCardForm")?.addEventListener("submit", e => {
      e.preventDefault();
      const preset = CARD_PRESETS[newCardPresetIdx] || CARD_PRESETS[0];
      const customName = document.getElementById("newCardName")?.value.trim();
      const pts = Math.max(0, parseFloat(document.getElementById("newCardPts")?.value) || 0);
      const card = {
        id: "card-" + Date.now(),
        ...structuredClone(preset),
        name: customName || preset.name,
        points_balance: preset.card_type === "miles" ? pts : 0
      };
      state.cards.push(card);
      selectedCardId = card.id;
      saveState(true);
      toast(`Added card "${card.name}"`);
      render();
    });
    document.getElementById("addCustomCardForm")?.addEventListener("submit", e => {
      e.preventDefault();
      const name = document.getElementById("custCardName")?.value.trim();
      const bank = document.getElementById("custCardBank")?.value.trim() || "Bank";
      if (!name) return;
      let card = { id: "card-" + Date.now(), card_type: newCustomCardType, name, bank, note: "Custom card" };
      if (newCustomCardType === "cashback") {
        const pct = Math.max(0, parseFloat(document.getElementById("custCbPct")?.value) || 0);
        card = {
          ...card,
          cashback_pct: pct,
          base_cashback_pct: pct,
          min_spend_sgd: Math.max(0, parseFloat(document.getElementById("custCbMin")?.value) || 0),
          monthly_cb_cap_sgd: Math.max(0, parseFloat(document.getElementById("custCbCap")?.value) || 0)
        };
      } else if (newCustomCardType === "debit") {
        card = {
          ...card,
          linked_account: document.getElementById("custLinkAcct")?.value || "",
          bonus_spend_req: Math.max(0, parseFloat(document.getElementById("custSpendReq")?.value) || 0)
        };
      } else {
        card = {
          ...card,
          reward_unit: "Points",
          bonus_mpd: Math.max(0, parseFloat(document.getElementById("custMpd")?.value) || 0),
          base_mpd: 0.4,
          monthly_cap_sgd: Math.max(0, parseFloat(document.getElementById("custCap")?.value) || 0),
          points_balance: Math.max(0, parseFloat(document.getElementById("custPts")?.value) || 0),
          fee_sgd: 0,
          min_block: 1000,
          ratios: { krisflyer: 1, asiamiles: 1, avios: 0, flyingblue: 0, eva: 0 }
        };
      }
      state.cards.push(card);
      selectedCardId = card.id;
      saveState(true);
      toast(`Added custom ${newCustomCardType} card "${name}"`);
      render();
    });

    document.getElementById("qaFromAcct")?.addEventListener("change", e => { selectedFromAcct = e.target.value; });
    document.getElementById("qaToAcct")?.addEventListener("change", e => { selectedToAcct = e.target.value; });
    document.getElementById("qaAdjustBal")?.addEventListener("change", e => { adjustBalances = e.target.checked; });
    document.getElementById("qaRecurring")?.addEventListener("change", e => { isRecurring = e.target.checked; render(); });
    document.getElementById("qaRecFreq")?.addEventListener("change", e => { recFreq = e.target.value; });

    const qaForm = document.getElementById("quickAddForm");
    if (qaForm) {
      qaForm.addEventListener("submit", e => {
        e.preventDefault();
        const amount = parseFloat(document.getElementById("qaAmount").value);
        if (!amount || amount <= 0) return;
        const date = document.getElementById("qaDate").value || todayISO();
        const note = document.getElementById("qaNote").value.trim();

        if (selectedTxType === "transfer" && selectedFromAcct === selectedToAcct) {
          toast("Choose two different accounts for a transfer.");
          return;
        }

        const cat = selectedTxType === "income"
          ? selectedIncomeCat
          : (selectedTxType === "transfer" ? "Transfer" : selectedCat);

        const usedCard = (selectedTxType === "expense" && selectedMethod === "Card") ? getCardById(selectedCardId) : null;
        const tx = {
          id: "tx-" + Date.now(),
          date,
          type: selectedTxType,
          category: cat,
          amount: Math.round(amount * 100) / 100,
          method: selectedTxType === "transfer" ? "Transfer" : selectedMethod,
          card_id: usedCard ? usedCard.id : "",
          card_name: usedCard ? usedCard.name : "",
          from_account: selectedTxType === "transfer" ? selectedFromAcct : "",
          to_account: selectedTxType === "transfer" ? selectedToAcct : "",
          note
        };
        state.transactions.push(tx);
        if (selectedTxType === "transfer" && adjustBalances) {
          applyTransferBalances(selectedFromAcct, selectedToAcct, tx.amount);
        }

        let milesNote = "";
        if (usedCard) {
          const tp = getCardType(usedCard);
          if (tp === "miles") {
            const spentBefore = getMonthCardSpend(usedCard.id, date.slice(0, 7)) - tx.amount;
            const cap = Number(usedCard.monthly_cap_sgd || 0);
            const mpd = (cap === 0 || spentBefore < cap) ? Number(usedCard.bonus_mpd || 0) : Number(usedCard.base_mpd || 0);
            const estMiles = Math.round(tx.amount * mpd);
            const ratio = getCardPrimaryRatio(usedCard);
            const estPts = ratio > 0 ? Math.round(estMiles / ratio) : 0;
            if (estPts > 0) {
              usedCard.points_balance = Number(usedCard.points_balance || 0) + estPts;
              milesNote = ` (+${estMiles.toLocaleString()} mi est.)`;
            }
          } else if (tp === "cashback") {
            const cb = tx.amount * (Number(usedCard.cashback_pct || 0) / 100);
            milesNote = ` (+${fmt(cb, 2)} cashback est.)`;
          } else if (tp === "debit" && usedCard.linked_account) {
            milesNote = ` (${usedCard.linked_account})`;
          }
        }

        if (isRecurring) {
          state.recurring.push({
            id: "rec-" + Date.now(),
            type: selectedTxType,
            category: cat,
            amount: tx.amount,
            method: tx.method,
            from_account: tx.from_account,
            to_account: tx.to_account,
            adjust_balances: selectedTxType === "transfer" ? adjustBalances : false,
            note,
            frequency: recFreq,
            next_date: advanceDate(date, recFreq),
            active: true
          });
          isRecurring = false;
        }

        saveState(true);
        appendTxToGoogleSheet(tx);
        const msg = selectedTxType === "transfer"
          ? `Transferred ${fmt(tx.amount, 2)} (${selectedFromAcct} → ${selectedToAcct})`
          : `Saved ${selectedTxType === "income" ? "+" : "-"}${fmt(tx.amount, 2)} → ${cat}${milesNote}`;
        toast(msg);
        render();
      });
    }
    document.querySelectorAll(".qa-del").forEach(b => b.addEventListener("click", () => {
      state.transactions = state.transactions.filter(t => String(t.id) !== String(b.dataset.id));
      saveState(true);
      render();
    }));

    // Recurring rule actions
    document.querySelectorAll(".rec-post").forEach(b => b.addEventListener("click", () => {
      const rule = state.recurring[Number(b.dataset.i)];
      if (!rule) return;
      postRecurringRule(rule, todayISO());
      saveState(true);
      toast(`Logged ${fmt(rule.amount, 2)} (${rule.note || rule.category})`);
      render();
    }));
    document.querySelectorAll(".rec-toggle").forEach(b => b.addEventListener("click", () => {
      const rule = state.recurring[Number(b.dataset.i)];
      if (!rule) return;
      rule.active = !rule.active;
      saveState(true);
      toast(rule.active ? "Recurring rule resumed." : "Recurring rule paused.");
      render();
    }));
    document.querySelectorAll(".rec-del").forEach(b => b.addEventListener("click", () => {
      const idx = Number(b.dataset.i);
      const removed = state.recurring.splice(idx, 1)[0];
      saveState(true);
      toast(`Deleted recurring rule "${removed?.note || removed?.category || ""}"`);
      render();
    }));
    document.getElementById("btnToggleNewCat")?.addEventListener("click", () => {
      showNewCatForm = !showNewCatForm;
      render();
      if (showNewCatForm) document.getElementById("qaNewCatName")?.focus();
    });
    document.getElementById("btnSaveNewCat")?.addEventListener("click", () => {
      const name = document.getElementById("qaNewCatName")?.value;
      const budget = document.getElementById("qaNewCatBudget")?.value;
      addCategory(name, budget);
    });
    document.getElementById("qaNewCatName")?.addEventListener("keydown", e => {
      if (e.key === "Enter") {
        e.preventDefault();
        addCategory(e.target.value, document.getElementById("qaNewCatBudget")?.value);
      }
    });
    document.getElementById("btnQuickCsv")?.addEventListener("click", exportTransactionsCsv);

    // Overview category & budget management
    document.getElementById("ovNewCatForm")?.addEventListener("submit", e => {
      e.preventDefault();
      addCategory(document.getElementById("ovNewCatName")?.value, document.getElementById("ovNewCatBudget")?.value);
    });
    document.querySelectorAll(".budget-edit").forEach(el => el.addEventListener("change", () => {
      state.monthly_budget[Number(el.dataset.i)].budget = Math.max(0, parseFloat(el.value) || 0);
      saveState(true);
      render();
    }));
    document.querySelectorAll(".cat-del").forEach(el => el.addEventListener("click", () => {
      if (state.monthly_budget.length <= 1) {
        toast("Keep at least one category.");
        return;
      }
      const idx = Number(el.dataset.i);
      const removed = state.monthly_budget.splice(idx, 1)[0];
      if (selectedCat === removed.category) {
        selectedCat = state.monthly_budget[0].category;
      }
      saveState(true);
      toast(`Removed "${removed.category}"`);
      render();
    }));

    // Overview customisable accounts & liabilities
    document.querySelectorAll(".asset-name-edit").forEach(el => el.addEventListener("change", () => {
      const i = Number(el.dataset.i);
      const oldName = state.assets[i].name;
      const newName = el.value.trim() || oldName;
      state.assets[i].name = newName;
      // Keep debit card linked_account in sync if renamed
      state.cards.forEach(c => { if (c.linked_account === oldName) c.linked_account = newName; });
      saveState(true);
      toast(`Renamed account to "${newName}"`);
    }));
    document.querySelectorAll(".asset-cat-edit").forEach(el => el.addEventListener("change", () => {
      state.assets[Number(el.dataset.i)].category = el.value;
      saveState(true);
      render();
    }));
    document.querySelectorAll(".asset-yield-edit").forEach(el => el.addEventListener("change", () => {
      state.assets[Number(el.dataset.i)].yield_pct = Math.max(0, parseFloat(el.value) || 0);
      saveState(true);
    }));
    document.querySelectorAll(".asset-edit").forEach(el => el.addEventListener("change", () => {
      state.assets[Number(el.dataset.i)].value = Math.max(0, parseFloat(el.value) || 0);
      saveState(true);
      render();
    }));
    document.querySelectorAll(".asset-del").forEach(el => el.addEventListener("click", () => {
      const idx = Number(el.dataset.i);
      const removed = state.assets.splice(idx, 1)[0];
      state.cards.forEach(c => { if (c.linked_account === removed?.name) c.linked_account = ""; });
      saveState(true);
      toast(`Removed account "${removed?.name || ""}"`);
      render();
    }));
    document.getElementById("addAssetForm")?.addEventListener("submit", e => {
      e.preventDefault();
      const name = document.getElementById("newAssetName")?.value.trim();
      if (!name) return;
      state.assets.push({
        id: "acct-" + Date.now(),
        name,
        category: document.getElementById("newAssetCat")?.value || "Cash",
        value: Math.max(0, parseFloat(document.getElementById("newAssetVal")?.value) || 0),
        yield_pct: 0
      });
      saveState(true);
      toast(`Added account "${name}"`);
      render();
    });
    document.querySelectorAll(".liab-name-edit").forEach(el => el.addEventListener("change", () => {
      state.liabilities[Number(el.dataset.i)].name = el.value.trim() || "Liability";
      saveState(true);
    }));
    document.querySelectorAll(".liab-edit").forEach(el => el.addEventListener("change", () => {
      state.liabilities[Number(el.dataset.i)].value = Math.max(0, parseFloat(el.value) || 0);
      saveState(true);
      render();
    }));
    document.querySelectorAll(".liab-del").forEach(el => el.addEventListener("click", () => {
      const removed = state.liabilities.splice(Number(el.dataset.i), 1)[0];
      saveState(true);
      toast(`Removed liability "${removed?.name || ""}"`);
      render();
    }));
    document.getElementById("addLiabForm")?.addEventListener("submit", e => {
      e.preventDefault();
      const name = document.getElementById("newLiabName")?.value.trim();
      if (!name) return;
      state.liabilities.push({
        id: "liab-" + Date.now(),
        name,
        category: "Liability",
        value: Math.max(0, parseFloat(document.getElementById("newLiabVal")?.value) || 0)
      });
      saveState(true);
      toast(`Added liability "${name}"`);
      render();
    });

    // CPF edits
    const bindNum = (id, fn, evt = "change") => {
      const el = document.getElementById(id);
      if (el) el.addEventListener(evt, () => { fn(parseFloat(el.value) || 0); saveState(true); render(); });
    };
    bindNum("cpfAge", v => state.profile.age = Math.max(18, Math.min(75, Math.round(v))));
    bindNum("cpfSal", v => state.profile.monthly_salary_gross = Math.max(0, v));
    bindNum("cpfBonus", v => state.profile.annual_bonus_months = Math.max(0, v));
    bindNum("cpfOa", v => state.cpf.oa = Math.max(0, v));
    bindNum("cpfSa", v => state.cpf.sa = Math.max(0, v));
    bindNum("cpfMa", v => state.cpf.ma = Math.max(0, v));

    // BTO
    bindNum("btoPrice", v => state.btoSim.price = v, "input");
    document.getElementById("btoLoanType")?.addEventListener("change", e => { state.btoSim.loanType = e.target.value; saveState(true); render(); });
    bindNum("btoTenure", v => state.btoSim.tenure = Math.max(5, Math.min(30, Math.round(v))));
    bindNum("btoGrant", v => state.btoSim.grant = Math.max(0, v));
    bindNum("btoBankRate", v => state.btoSim.bankRate = Math.max(1, Math.min(6, v)));

    document.querySelectorAll(".goal-edit").forEach(el => el.addEventListener("change", () => {
      state.goals[Number(el.dataset.i)][el.dataset.f] = Math.max(0, parseFloat(el.value) || 0);
      saveState(true);
      render();
    }));

    // Tax
    bindNum("taxSrs", v => state.tax.srs_contribution = v, "input");
    bindNum("taxRstuSelf", v => state.tax.rstu_self = v, "input");
    bindNum("taxRstuFam", v => state.tax.rstu_family = v, "input");
    bindNum("taxOther", v => state.tax.other_reliefs = Math.max(0, v));
    bindNum("taxDon", v => state.tax.donations_250_pct = Math.max(0, v));

    // Sync & Sheets
    document.getElementById("btnExportTxCsv")?.addEventListener("click", exportTransactionsCsv);
    document.getElementById("btnExportFullCsv")?.addEventListener("click", exportFullSummaryCsv);

    const bindCfg = (id, key, isCheck = false) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("change", () => {
        cfg[key] = isCheck ? el.checked : el.value.trim();
        saveCfg();
      });
    };
    bindCfg("cfgGsheetUrl", "gsheetUrl");
    bindCfg("cfgGsheetSecret", "gsheetSecret");
    bindCfg("cfgGsheetAuto", "gsheetAutoPush", true);
    bindCfg("cfgSbUrl", "supabaseUrl");
    bindCfg("cfgSbKey", "supabaseAnonKey");
    bindCfg("cfgSbId", "supabaseProfileId");
    bindCfg("cfgSbAuto", "supabaseAutoSync", true);

    document.getElementById("btnPushSheet")?.addEventListener("click", () => pushGoogleSheet(false));
    document.getElementById("btnPullSheet")?.addEventListener("click", pullGoogleSheet);
    document.getElementById("btnPushSb")?.addEventListener("click", () => pushSupabase(false));
    document.getElementById("btnPullSb")?.addEventListener("click", pullSupabase);

    document.getElementById("btnExportJson")?.addEventListener("click", () => {
      downloadFile("sg-finance-backup.json", JSON.stringify(state, null, 2), "application/json");
    });
    document.getElementById("inputImportJson")?.addEventListener("change", e => {
      const f = e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          state = { ...structuredClone(DEFAULT_STATE), ...JSON.parse(r.result) };
          saveState(true);
          render();
          toast("Imported JSON backup!");
        } catch { toast("Invalid JSON file."); }
      };
      r.readAsText(f);
    });
    document.getElementById("btnResetData")?.addEventListener("click", () => {
      state = structuredClone(DEFAULT_STATE);
      saveState(true);
      render();
      toast("Reset to sample profile.");
    });
  }

  // Shell events
  document.querySelectorAll(".tab-btn, .bnav-btn").forEach(b => b.addEventListener("click", () => switchTab(b.dataset.tab)));
  document.getElementById("btnSyncPill")?.addEventListener("click", () => switchTab("sync"));
  document.getElementById("btnTheme")?.addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme");
    const next = cur === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(THEME_KEY, next);
  });

  const savedTheme = localStorage.getItem(THEME_KEY);
  if (savedTheme) document.documentElement.setAttribute("data-theme", savedTheme);

  // Register Service Worker
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  const autoPostedCount = runDueRecurringRules();
  render();
  if (autoPostedCount > 0) {
    toast(`Auto-logged ${autoPostedCount} recurring entr${autoPostedCount === 1 ? "y" : "ies"}.`);
  }
})();
