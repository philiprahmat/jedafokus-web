(() => {
  "use strict";

  const STORAGE_KEY = "jedafokus_state_v1";
  const DEFAULT_TITLE = "JedaFokus — Fokus Terukur & Jeda Pemulihan";
  const VALID_MODES = new Set(["25", "45", "60", "free"]);
  const VALID_RECOVERY_MINS = new Set([1, 2, 3]);
  const VALID_FILTERS = new Set(["all", "clean", "distracted"]);

  // Safe DOM Helpers
  function byId(id) {
    return document.getElementById(id) || null;
  }

  function queryAll(selector) {
    try {
      return Array.from(document.querySelectorAll(selector));
    } catch (_) {
      return [];
    }
  }

  function setText(node, text) {
    if (node) {
      node.textContent = text == null ? "" : String(text);
    }
  }

  function setHidden(node, hidden) {
    if (node) {
      node.hidden = Boolean(hidden);
    }
  }

  function setDisabled(node, disabled) {
    if (node) {
      node.disabled = Boolean(disabled);
    }
  }

  function toggleClass(node, className, force) {
    if (node && node.classList) {
      node.classList.toggle(className, Boolean(force));
    }
  }

  function setDataset(node, key, value) {
    if (node && node.dataset) {
      node.dataset[key] = value;
    }
  }

  function on(node, eventName, handler) {
    if (node && typeof node.addEventListener === "function") {
      node.addEventListener(eventName, handler);
    }
  }

  // DOM Elements
  const el = {
    todayDateLabel: byId("todayDateLabel"),
    sessionStatusBadge: byId("sessionStatusBadge"),
    activityInput: byId("activityInput"),
    topicChips: queryAll(".topic-chip"),
    presetButtons: queryAll(".preset-btn"),
    timerModeHint: byId("timerModeHint"),
    timerDisplay: byId("timerDisplay"),
    activeSessionMeta: byId("activeSessionMeta"),
    activeDistractionCount: byId("activeDistractionCount"),
    recoveryPanel: byId("recoveryPanel"),
    recoveryReasonText: byId("recoveryReasonText"),
    recoveryDisplay: byId("recoveryDisplay"),
    recoveryOptButtons: queryAll(".recovery-opt-btn"),
    skipRecoveryBtn: byId("skipRecoveryBtn"),
    timerControls: byId("timerControls"),
    startBtn: byId("startBtn"),
    pauseResumeBtn: byId("pauseResumeBtn"),
    finishBtn: byId("finishBtn"),
    resetBtn: byId("resetBtn"),
    distractionPanel: byId("distractionPanel"),
    quickDistractionButtons: queryAll(".distraction-btn"),
    customDistractionForm: byId("customDistractionForm"),
    customDistractionInput: byId("customDistractionInput"),
    statTotalMinutes: byId("statTotalMinutes"),
    statTotalSessions: byId("statTotalSessions"),
    statTotalDistractions: byId("statTotalDistractions"),
    statTopCategory: byId("statTopCategory"),
    insightText: byId("insightText"),
    copySummaryBtn: byId("copySummaryBtn"),
    copyLinkBtn: byId("copyLinkBtn"),
    resetAllBtn: byId("resetAllBtn"),
    historyCountLabel: byId("historyCountLabel"),
    filterChips: queryAll(".filter-chip"),
    historySummaryLine: byId("historySummaryLine"),
    historyList: byId("historyList"),
    toastNotification: byId("toastNotification")
  };

  // Persistent State
  let persisted = {
    settings: {
      mode: "25",
      recoveryMinutes: 2,
      activity: ""
    },
    sessions: []
  };

  // Runtime Session State
  const runtime = {
    status: "idle", // "idle" | "running" | "paused" | "recovery"
    elapsedMs: 0,
    lastTickMs: 0,
    intervalId: null,
    distractions: [],
    recoveryRemainingMs: 0,
    recoveryTotalMs: 0,
    recoveryLastTickMs: 0,
    recoveryReason: "",
    historyFilter: "all",
    toastTimeoutId: null
  };

  // State Validation & Formatting Helpers
  function ensureValidSettings() {
    if (!persisted || typeof persisted !== "object") {
      persisted = { settings: {}, sessions: [] };
    }
    if (!persisted.settings || typeof persisted.settings !== "object") {
      persisted.settings = {};
    }
    const mode = String(persisted.settings.mode || "25");
    persisted.settings.mode = VALID_MODES.has(mode) ? mode : "25";

    const recMin = Number(persisted.settings.recoveryMinutes);
    persisted.settings.recoveryMinutes = VALID_RECOVERY_MINS.has(recMin) ? recMin : 2;

    if (typeof persisted.settings.activity !== "string") {
      persisted.settings.activity = "";
    } else {
      persisted.settings.activity = persisted.settings.activity.slice(0, 80);
    }

    if (!Array.isArray(persisted.sessions)) {
      persisted.sessions = [];
    }
  }

  function getTodayKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function formatTodayDisplay() {
    try {
      return new Intl.DateTimeFormat("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
      }).format(new Date());
    } catch (_) {
      return getTodayKey();
    }
  }

  function formatClock(totalSeconds) {
    const safeSec = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
    const hours = Math.floor(safeSec / 3600);
    const mins = Math.floor((safeSec % 3600) / 60);
    const secs = safeSec % 60;
    const mm = String(mins).padStart(2, "0");
    const ss = String(secs).padStart(2, "0");
    if (hours > 0) {
      return `${String(hours).padStart(2, "0")}:${mm}:${ss}`;
    }
    return `${mm}:${ss}`;
  }

  function formatDurationLabel(totalSeconds) {
    const safeSec = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
    const mins = Math.floor(safeSec / 60);
    const secs = safeSec % 60;
    if (mins === 0) {
      return `${secs} dtk`;
    }
    if (secs === 0) {
      return `${mins} mnt`;
    }
    return `${mins} mnt ${secs} dtk`;
  }

  function getTargetSeconds(mode) {
    if (mode === "free") {
      return 0;
    }
    const mins = Number(mode);
    return Number.isFinite(mins) && mins > 0 ? mins * 60 : 25 * 60;
  }

  function generateId() {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function showToast(message) {
    if (!message || !el.toastNotification) return;
    if (runtime.toastTimeoutId) {
      clearTimeout(runtime.toastTimeoutId);
    }
    setText(el.toastNotification, message);
    setHidden(el.toastNotification, false);
    runtime.toastTimeoutId = setTimeout(() => {
      setHidden(el.toastNotification, true);
      runtime.toastTimeoutId = null;
    }, 3000);
  }

  function flashButtonCopied(btn, successText) {
    if (!btn) return;
    if (!btn.dataset.originalLabel) {
      btn.dataset.originalLabel = btn.textContent || "";
    }
    if (btn._copyTimer) {
      clearTimeout(btn._copyTimer);
    }
    setText(btn, successText || "Tersalin!");
    toggleClass(btn, "btn-copied", true);
    btn._copyTimer = setTimeout(() => {
      setText(btn, btn.dataset.originalLabel || "");
      toggleClass(btn, "btn-copied", false);
      btn._copyTimer = null;
    }, 1800);
  }

  function playGentleChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.45);
      osc.onended = () => {
        if (typeof ctx.close === "function") {
          ctx.close().catch(() => {});
        }
      };
    } catch (_) {
      // Abaikan jika audio diblokir browser
    }
  }

  // Storage & Hash Encoding
  function sanitizeSession(item) {
    if (!item || typeof item !== "object") return null;
    const focusSeconds = Number(item.focusSeconds);
    if (!Number.isFinite(focusSeconds) || focusSeconds < 0) return null;

    const mode = VALID_MODES.has(String(item.mode)) ? String(item.mode) : "25";
    const dateKey = typeof item.dateKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item.dateKey)
      ? item.dateKey
      : getTodayKey();
    const activity = typeof item.activity === "string" ? item.activity.trim().slice(0, 80) : "";
    const id = typeof item.id === "string" && item.id.trim() ? item.id.trim() : generateId();
    const createdAt = typeof item.createdAt === "string" ? item.createdAt : new Date().toISOString();

    const distractions = Array.isArray(item.distractions)
      ? item.distractions
          .filter((d) => d && typeof d === "object" && typeof d.category === "string")
          .map((d) => ({
            category: d.category.trim().slice(0, 60) || "Alasan Lain",
            timestamp: typeof d.timestamp === "string" ? d.timestamp : new Date().toISOString()
          }))
      : [];

    return {
      id,
      dateKey,
      activity,
      mode,
      focusSeconds: Math.floor(focusSeconds),
      distractions,
      createdAt
    };
  }

  function saveState() {
    ensureValidSettings();
    try {
      if (typeof window.localStorage !== "undefined" && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
      }
    } catch (_) {
      // Abaikan jika kuota penuh atau localStorage diblokir
    }
  }

  function loadState() {
    try {
      if (typeof window.localStorage === "undefined" || !window.localStorage) return;
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return;

      if (parsed.settings && typeof parsed.settings === "object") {
        if (VALID_MODES.has(String(parsed.settings.mode))) {
          persisted.settings.mode = String(parsed.settings.mode);
        }
        const recMin = Number(parsed.settings.recoveryMinutes);
        if (VALID_RECOVERY_MINS.has(recMin)) {
          persisted.settings.recoveryMinutes = recMin;
        }
        if (typeof parsed.settings.activity === "string") {
          persisted.settings.activity = parsed.settings.activity.slice(0, 80);
        }
      }

      if (Array.isArray(parsed.sessions)) {
        persisted.sessions = parsed.sessions.map(sanitizeSession).filter(Boolean);
      }
    } catch (_) {
      // Abaikan data rusak
    } finally {
      ensureValidSettings();
    }
  }

  function encodeBase64Utf8(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  function decodeBase64Utf8(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }

  function loadFromUrlHash() {
    try {
      const hash = window.location.hash || "";
      if (!hash.startsWith("#data=")) return false;
      const encoded = hash.slice(6);
      if (!encoded) return false;

      const jsonStr = decodeBase64Utf8(decodeURIComponent(encoded));
      const payload = JSON.parse(jsonStr);
      if (!payload || typeof payload !== "object") return false;

      ensureValidSettings();
      let importedCount = 0;
      if (Array.isArray(payload.sessions)) {
        const existingIds = new Set(persisted.sessions.map((s) => s.id));
        payload.sessions.forEach((rawSession) => {
          const clean = sanitizeSession(rawSession);
          if (clean && !existingIds.has(clean.id)) {
            persisted.sessions.push(clean);
            existingIds.add(clean.id);
            importedCount += 1;
          }
        });
      }

      if (payload.settings && typeof payload.settings === "object") {
        if (VALID_MODES.has(String(payload.settings.mode))) {
          persisted.settings.mode = String(payload.settings.mode);
        }
        const recMin = Number(payload.settings.recoveryMinutes);
        if (VALID_RECOVERY_MINS.has(recMin)) {
          persisted.settings.recoveryMinutes = recMin;
        }
      }

      saveState();
      if (importedCount > 0) {
        showToast(`${importedCount} sesi dari link berhasil dimuat.`);
      } else {
        showToast("Data dari link berhasil dimuat.");
      }
      return true;
    } catch (_) {
      // Tangani error diam-diam jika hash tidak valid atau rusak
      return false;
    }
  }

  // Timer Engine
  function clearTicker() {
    if (runtime.intervalId !== null) {
      clearInterval(runtime.intervalId);
      runtime.intervalId = null;
    }
  }

  function startTicker() {
    clearTicker();
    runtime.intervalId = setInterval(onTick, 250);
  }

  function onTick() {
    const now = Date.now();

    if (runtime.status === "running") {
      const last = Number.isFinite(runtime.lastTickMs) && runtime.lastTickMs > 0 ? runtime.lastTickMs : now;
      const delta = Math.max(0, now - last);
      runtime.elapsedMs = Math.max(0, (Number.isFinite(runtime.elapsedMs) ? runtime.elapsedMs : 0) + delta);
      runtime.lastTickMs = now;

      ensureValidSettings();
      const mode = persisted.settings.mode;
      if (mode !== "free") {
        const targetMs = getTargetSeconds(mode) * 1000;
        if (runtime.elapsedMs >= targetMs) {
          runtime.elapsedMs = targetMs;
          completeFocusSession(true);
          return;
        }
      }
      renderTimer();
      return;
    }

    if (runtime.status === "recovery") {
      const last = Number.isFinite(runtime.recoveryLastTickMs) && runtime.recoveryLastTickMs > 0
        ? runtime.recoveryLastTickMs
        : now;
      const delta = Math.max(0, now - last);
      const prevRemaining = Number.isFinite(runtime.recoveryRemainingMs) ? runtime.recoveryRemainingMs : 0;
      runtime.recoveryRemainingMs = Math.max(0, prevRemaining - delta);
      runtime.recoveryLastTickMs = now;

      if (runtime.recoveryRemainingMs <= 0) {
        finishRecoveryMode(false);
        return;
      }
      renderRecoveryTimer();
    }
  }

  function startFocus() {
    ensureValidSettings();
    if (runtime.status === "running") return;
    if (runtime.status === "recovery") {
      finishRecoveryMode(true);
      return;
    }
    runtime.status = "running";
    runtime.lastTickMs = Date.now();
    startTicker();
    renderAll();
  }

  function togglePauseResume() {
    if (runtime.status === "running") {
      const now = Date.now();
      const last = Number.isFinite(runtime.lastTickMs) && runtime.lastTickMs > 0 ? runtime.lastTickMs : now;
      runtime.elapsedMs = Math.max(0, (Number.isFinite(runtime.elapsedMs) ? runtime.elapsedMs : 0) + Math.max(0, now - last));
      runtime.status = "paused";
      clearTicker();
      renderAll();
    } else if (runtime.status === "paused") {
      runtime.status = "running";
      runtime.lastTickMs = Date.now();
      startTicker();
      renderAll();
    }
  }

  function resetFocusSession() {
    clearTicker();
    ensureValidSettings();
    runtime.status = "idle";
    runtime.elapsedMs = 0;
    runtime.lastTickMs = 0;
    runtime.distractions = [];
    runtime.recoveryRemainingMs = 0;
    runtime.recoveryTotalMs = 0;
    runtime.recoveryLastTickMs = 0;
    runtime.recoveryReason = "";
    renderAll();
  }

  function completeFocusSession(isAutoComplete) {
    ensureValidSettings();
    if (runtime.status === "running") {
      const now = Date.now();
      const last = Number.isFinite(runtime.lastTickMs) && runtime.lastTickMs > 0 ? runtime.lastTickMs : now;
      runtime.elapsedMs = Math.max(0, (Number.isFinite(runtime.elapsedMs) ? runtime.elapsedMs : 0) + Math.max(0, now - last));
    }

    const safeElapsedMs = Number.isFinite(runtime.elapsedMs) ? runtime.elapsedMs : 0;
    const focusSeconds = Math.floor(safeElapsedMs / 1000);
    if (focusSeconds < 1) {
      showToast("Timer belum berjalan. Mulai sesi terlebih dahulu.");
      return;
    }

    const rawActivity = el.activityInput && typeof el.activityInput.value === "string"
      ? el.activityInput.value
      : persisted.settings.activity;
    const activity = String(rawActivity || "").trim().slice(0, 80);

    const sessionRecord = {
      id: generateId(),
      dateKey: getTodayKey(),
      activity,
      mode: persisted.settings.mode,
      focusSeconds,
      distractions: Array.isArray(runtime.distractions) ? runtime.distractions.slice() : [],
      createdAt: new Date().toISOString()
    };

    persisted.sessions.push(sessionRecord);
    saveState();

    if (isAutoComplete) {
      playGentleChime();
      showToast("Target fokus tercapai! Sesi disimpan ke riwayat.");
    } else {
      showToast("Sesi fokus selesai dan disimpan.");
    }

    resetFocusSession();
  }

  // Distraction & Recovery
  function recordDistraction(rawCategory) {
    if (runtime.status !== "running" && runtime.status !== "paused") return;

    ensureValidSettings();
    if (runtime.status === "running") {
      const now = Date.now();
      const last = Number.isFinite(runtime.lastTickMs) && runtime.lastTickMs > 0 ? runtime.lastTickMs : now;
      runtime.elapsedMs = Math.max(0, (Number.isFinite(runtime.elapsedMs) ? runtime.elapsedMs : 0) + Math.max(0, now - last));
    }

    const category = String(rawCategory || "").trim().slice(0, 60) || "Alasan Lain";
    if (!Array.isArray(runtime.distractions)) {
      runtime.distractions = [];
    }
    runtime.distractions.push({
      category,
      timestamp: new Date().toISOString()
    });

    const recSecs = persisted.settings.recoveryMinutes * 60;
    runtime.status = "recovery";
    runtime.recoveryTotalMs = recSecs * 1000;
    runtime.recoveryRemainingMs = recSecs * 1000;
    runtime.recoveryLastTickMs = Date.now();
    runtime.recoveryReason = category;

    startTicker();
    renderAll();
  }

  function changeRecoveryMinutes(minutes) {
    const mins = Number(minutes);
    if (!VALID_RECOVERY_MINS.has(mins)) return;
    ensureValidSettings();
    persisted.settings.recoveryMinutes = mins;
    saveState();

    if (runtime.status === "recovery") {
      const newTotalMs = mins * 60 * 1000;
      runtime.recoveryTotalMs = newTotalMs;
      runtime.recoveryRemainingMs = newTotalMs;
      runtime.recoveryLastTickMs = Date.now();
    }
    renderRecoveryPanel();
  }

  function finishRecoveryMode(resumeImmediately) {
    if (runtime.status !== "recovery") return;
    runtime.recoveryRemainingMs = 0;
    runtime.recoveryReason = "";

    if (resumeImmediately) {
      runtime.status = "running";
      runtime.lastTickMs = Date.now();
      startTicker();
      showToast("Kembali fokus!");
    } else {
      clearTicker();
      runtime.status = "paused";
      playGentleChime();
      showToast("Jeda pemulihan selesai. Tekan Lanjut untuk fokus.");
    }
    renderAll();
  }

  // Daily Summary & Insights
  function getTodaySessions() {
    ensureValidSettings();
    const today = getTodayKey();
    return persisted.sessions.filter((s) => s && s.dateKey === today);
  }

  function computeTodayStats(todaySessions) {
    const list = Array.isArray(todaySessions) ? todaySessions : [];
    let totalSeconds = 0;
    let totalDistractions = 0;
    const categoryCounts = Object.create(null);

    list.forEach((session) => {
      const sec = Number(session && session.focusSeconds);
      totalSeconds += Number.isFinite(sec) && sec > 0 ? sec : 0;
      const distList = Array.isArray(session && session.distractions) ? session.distractions : [];
      totalDistractions += distList.length;
      distList.forEach((d) => {
        const cat = (d && typeof d.category === "string" && d.category.trim()) ? d.category.trim() : "Alasan Lain";
        categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
      });
    });

    let topCategory = "-";
    let topCount = 0;
    Object.keys(categoryCounts).forEach((cat) => {
      if (categoryCounts[cat] > topCount) {
        topCount = categoryCounts[cat];
        topCategory = cat;
      }
    });

    const totalSessions = list.length;
    const totalMinutes = totalSeconds > 0 ? Math.max(1, Math.round(totalSeconds / 60)) : 0;
    const avgDistractions = totalSessions > 0 ? totalDistractions / totalSessions : 0;

    return {
      totalSeconds,
      totalMinutes,
      totalSessions,
      totalDistractions,
      topCategory,
      avgDistractions
    };
  }

  function generateInsight(stats) {
    if (!stats || stats.totalSessions === 0) {
      return "Belum ada sesi hari ini. Mulai sesi pertamamu untuk melihat pola fokus dan distraksi.";
    }
    if (stats.totalDistractions === 0) {
      return "Mantap! Belum ada gangguan tercatat hari ini. Pertahankan ritme fokusmu.";
    }
    const safeAvg = Number.isFinite(stats.avgDistractions) ? stats.avgDistractions : 0;
    const avgFormatted = safeAvg.toFixed(1);
    if (safeAvg >= 2) {
      return `Rata-rata gangguan cukup tinggi (${avgFormatted} per sesi, terbanyak: ${stats.topCategory}). Coba blok fokus lebih pendek (25 menit) dan kurangi pemicu utamanya.`;
    }
    return `Pola fokusmu cukup stabil (${avgFormatted} gangguan/sesi). Distraksi terbanyak berasal dari ${stats.topCategory} — antisipasi sebelum sesi berikutnya.`;
  }

  // Rendering
  function updateDocumentTitle(clockText) {
    if (runtime.status === "running") {
      document.title = `${clockText} • Fokus — JedaFokus`;
    } else if (runtime.status === "recovery") {
      document.title = `${clockText} • Jeda — JedaFokus`;
    } else {
      document.title = DEFAULT_TITLE;
    }
  }

  function renderTopicChips() {
    const current = el.activityInput ? el.activityInput.value.trim().toLowerCase() : "";
    el.topicChips.forEach((chip) => {
      const topic = (chip.dataset && chip.dataset.topic ? chip.dataset.topic : "").trim().toLowerCase();
      toggleClass(chip, "is-active", Boolean(current && topic && current === topic));
    });
  }

  function renderTimer() {
    ensureValidSettings();
    const mode = persisted.settings.mode;
    const safeElapsedMs = Number.isFinite(runtime.elapsedMs) ? runtime.elapsedMs : 0;
    const elapsedSec = Math.floor(Math.max(0, safeElapsedMs) / 1000);

    let clockStr = "00:00";
    if (mode === "free") {
      setText(el.timerModeHint, "Mode Bebas (Stopwatch)");
      clockStr = formatClock(elapsedSec);
    } else {
      const targetSec = getTargetSeconds(mode);
      const remainingSec = Math.max(0, targetSec - elapsedSec);
      setText(el.timerModeHint, `Target ${mode} menit`);
      clockStr = formatClock(remainingSec);
    }

    setText(el.timerDisplay, clockStr);
    if (runtime.status === "running" || runtime.status === "idle") {
      updateDocumentTitle(clockStr);
    }

    const isSessionActive = runtime.status !== "idle";
    setHidden(el.activeSessionMeta, !isSessionActive);
    setText(el.activeDistractionCount, String(Array.isArray(runtime.distractions) ? runtime.distractions.length : 0));
  }

  function renderRecoveryTimer() {
    const safeRem = Number.isFinite(runtime.recoveryRemainingMs) ? runtime.recoveryRemainingMs : 0;
    const secs = Math.ceil(Math.max(0, safeRem) / 1000);
    const clockStr = formatClock(secs);
    setText(el.recoveryDisplay, clockStr);
    if (runtime.status === "recovery") {
      updateDocumentTitle(clockStr);
    }
  }

  function renderRecoveryPanel() {
    ensureValidSettings();
    const inRecovery = runtime.status === "recovery";
    setHidden(el.recoveryPanel, !inRecovery);

    el.recoveryOptButtons.forEach((btn) => {
      const val = Number(btn.dataset ? btn.dataset.recoveryMin : 0);
      toggleClass(btn, "is-active", val === persisted.settings.recoveryMinutes);
    });

    if (inRecovery) {
      setText(el.recoveryReasonText, `Gangguan: ${runtime.recoveryReason || "Alasan Lain"}`);
      renderRecoveryTimer();
    }
  }

  function renderControlsAndStatus() {
    ensureValidSettings();
    const st = runtime.status || "idle";
    setDataset(el.sessionStatusBadge, "state", st);

    const statusLabels = {
      idle: "Siap Mulai",
      running: "Sedang Fokus",
      paused: "Dijeda",
      recovery: "Jeda Pemulihan"
    };
    setText(el.sessionStatusBadge, statusLabels[st] || "Siap Mulai");

    const lockModeSelection = st !== "idle";
    el.presetButtons.forEach((btn) => {
      setDisabled(btn, lockModeSelection);
      const btnMode = btn.dataset ? btn.dataset.mode : "";
      toggleClass(btn, "is-active", btnMode === persisted.settings.mode);
    });

    setHidden(el.startBtn, st !== "idle");
    setHidden(el.pauseResumeBtn, st !== "running" && st !== "paused");
    setText(el.pauseResumeBtn, st === "running" ? "Jeda" : "Lanjut");
    setHidden(el.finishBtn, st === "idle");
    setHidden(el.resetBtn, false);
    setHidden(el.timerControls, st === "recovery");

    setHidden(el.distractionPanel, st !== "running" && st !== "paused");
  }

  function filterSessions(sessions, filterKey) {
    if (filterKey === "clean") {
      return sessions.filter((s) => !Array.isArray(s.distractions) || s.distractions.length === 0);
    }
    if (filterKey === "distracted") {
      return sessions.filter((s) => Array.isArray(s.distractions) && s.distractions.length > 0);
    }
    return sessions;
  }

  function renderSummaryAndHistory() {
    const todaySessions = getTodaySessions();
    const stats = computeTodayStats(todaySessions);

    setText(el.statTotalMinutes, `${stats.totalMinutes} mnt`);
    setText(el.statTotalSessions, String(stats.totalSessions));
    setText(el.statTotalDistractions, String(stats.totalDistractions));
    setText(el.statTopCategory, stats.topCategory);
    setText(el.insightText, generateInsight(stats));
    setText(el.historyCountLabel, `${stats.totalSessions} sesi`);

    el.filterChips.forEach((chip) => {
      const key = chip.dataset ? chip.dataset.filter : "all";
      toggleClass(chip, "is-active", key === runtime.historyFilter);
    });

    const filtered = filterSessions(todaySessions, runtime.historyFilter);
    if (todaySessions.length === 0) {
      setText(el.historySummaryLine, "Belum ada sesi tercatat hari ini.");
    } else {
      const filteredSec = filtered.reduce((acc, s) => acc + (Number.isFinite(s.focusSeconds) ? s.focusSeconds : 0), 0);
      setText(
        el.historySummaryLine,
        `Menampilkan ${filtered.length} dari ${todaySessions.length} sesi • ${formatDurationLabel(filteredSec)} total`
      );
    }

    if (!el.historyList) return;
    el.historyList.innerHTML = "";

    if (filtered.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = todaySessions.length === 0
        ? "Belum ada sesi tercatat hari ini."
        : "Tidak ada sesi yang cocok dengan filter ini.";
      el.historyList.appendChild(empty);
      return;
    }

    const reversed = filtered.slice().reverse();
    reversed.forEach((session) => {
      const item = document.createElement("article");
      item.className = "history-item";

      const topRow = document.createElement("div");
      topRow.className = "history-item-top";

      const title = document.createElement("h3");
      title.className = "history-title";
      title.textContent = session.activity || "Sesi Fokus";

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "delete-session-btn";
      delBtn.textContent = "Hapus";
      delBtn.setAttribute("aria-label", `Hapus sesi ${title.textContent}`);
      delBtn.addEventListener("click", () => deleteSession(session.id));

      topRow.appendChild(title);
      topRow.appendChild(delBtn);

      const meta = document.createElement("div");
      meta.className = "history-meta";
      const durSpan = document.createElement("span");
      durSpan.textContent = `Durasi: ${formatDurationLabel(session.focusSeconds)}`;
      const distSpan = document.createElement("span");
      const distCount = Array.isArray(session.distractions) ? session.distractions.length : 0;
      distSpan.textContent = `Gangguan: ${distCount}`;
      meta.appendChild(durSpan);
      meta.appendChild(distSpan);

      item.appendChild(topRow);
      item.appendChild(meta);

      if (distCount > 0) {
        const tags = document.createElement("div");
        tags.className = "history-tags";

        const grouped = Object.create(null);
        session.distractions.forEach((d) => {
          const cat = (d && d.category) ? d.category : "Alasan Lain";
          grouped[cat] = (grouped[cat] || 0) + 1;
        });

        Object.keys(grouped).forEach((cat) => {
          const tag = document.createElement("span");
          tag.className = "history-tag";
          tag.textContent = grouped[cat] > 1 ? `${cat} (${grouped[cat]}x)` : cat;
          tags.appendChild(tag);
        });
        item.appendChild(tags);
      }

      el.historyList.appendChild(item);
    });
  }

  function renderAll() {
    setText(el.todayDateLabel, formatTodayDisplay());
    renderTopicChips();
    renderControlsAndStatus();
    renderTimer();
    renderRecoveryPanel();
    renderSummaryAndHistory();
  }

  // Actions: Delete, Copy, Share, Reset All
  function deleteSession(sessionId) {
    ensureValidSettings();
    persisted.sessions = persisted.sessions.filter((s) => s && s.id !== sessionId);
    saveState();
    renderSummaryAndHistory();
    showToast("Sesi dihapus.");
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {
        // Fallback di bawah
      }
    }
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(textarea);
      return ok;
    } catch (_) {
      return false;
    }
  }

  async function handleCopySummary() {
    const todaySessions = getTodaySessions();
    const stats = computeTodayStats(todaySessions);
    const lines = [
      `Ringkasan JedaFokus — ${formatTodayDisplay()}`,
      `• Total Fokus: ${stats.totalMinutes} menit`,
      `• Total Sesi: ${stats.totalSessions}`,
      `• Total Gangguan: ${stats.totalDistractions}`,
      `• Distraksi Terbanyak: ${stats.topCategory}`
    ];

    if (todaySessions.length > 0) {
      lines.push("", "Daftar Sesi:");
      todaySessions.forEach((s, idx) => {
        const name = s.activity || "Sesi Fokus";
        const distCount = Array.isArray(s.distractions) ? s.distractions.length : 0;
        lines.push(`${idx + 1}. ${name} (${formatDurationLabel(s.focusSeconds)}, ${distCount} gangguan)`);
      });
    }

    lines.push("", `Insight: ${generateInsight(stats)}`);
    const ok = await copyTextToClipboard(lines.join("\n"));
    if (ok) {
      flashButtonCopied(el.copySummaryBtn, "Ringkasan Tersalin!");
      showToast("Ringkasan disalin ke clipboard!");
    } else {
      showToast("Gagal menyalin ringkasan.");
    }
  }

  async function handleCopyLink() {
    try {
      ensureValidSettings();
      const payload = {
        settings: {
          mode: persisted.settings.mode,
          recoveryMinutes: persisted.settings.recoveryMinutes
        },
        sessions: getTodaySessions()
      };
      const encoded = encodeURIComponent(encodeBase64Utf8(JSON.stringify(payload)));
      const baseUrl = window.location.href.split("#")[0];
      const shareUrl = `${baseUrl}#data=${encoded}`;
      const ok = await copyTextToClipboard(shareUrl);
      if (ok) {
        flashButtonCopied(el.copyLinkBtn, "Link Tersalin!");
        showToast("Link data berhasil disalin!");
      } else {
        showToast("Gagal menyalin link.");
      }
    } catch (_) {
      showToast("Gagal membuat link data.");
    }
  }

  function handleResetAllData() {
    const confirmed = window.confirm(
      "Hapus semua riwayat sesi dan pengaturan JedaFokus? Tindakan ini tidak bisa dibatalkan."
    );
    if (!confirmed) return;

    clearTicker();
    persisted = {
      settings: {
        mode: "25",
        recoveryMinutes: 2,
        activity: ""
      },
      sessions: []
    };
    runtime.historyFilter = "all";

    try {
      if (typeof window.localStorage !== "undefined" && window.localStorage) {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch (_) {
      // Abaikan
    }

    if (window.location.hash) {
      try {
        history.replaceState(null, "", window.location.href.split("#")[0]);
      } catch (_) {
        window.location.hash = "";
      }
    }

    if (el.activityInput) {
      el.activityInput.value = "";
    }
    resetFocusSession();
    showToast("Semua data telah direset.");
  }

  // Event Listeners
  function bindEvents() {
    on(el.activityInput, "input", () => {
      ensureValidSettings();
      persisted.settings.activity = el.activityInput.value.slice(0, 80);
      saveState();
      renderTopicChips();
    });

    el.topicChips.forEach((chip) => {
      on(chip, "click", () => {
        const topic = chip.dataset ? chip.dataset.topic : "";
        if (!topic) return;
        ensureValidSettings();
        persisted.settings.activity = topic;
        if (el.activityInput) {
          el.activityInput.value = topic;
        }
        saveState();
        renderTopicChips();
      });
    });

    el.presetButtons.forEach((btn) => {
      on(btn, "click", () => {
        if (runtime.status !== "idle") return;
        const mode = btn.dataset ? btn.dataset.mode : "";
        if (!VALID_MODES.has(mode)) return;
        ensureValidSettings();
        persisted.settings.mode = mode;
        saveState();
        renderAll();
      });
    });

    on(el.startBtn, "click", startFocus);
    on(el.pauseResumeBtn, "click", togglePauseResume);
    on(el.finishBtn, "click", () => completeFocusSession(false));
    on(el.resetBtn, "click", () => {
      resetFocusSession();
      showToast("Timer direset.");
    });

    el.quickDistractionButtons.forEach((btn) => {
      on(btn, "click", () => {
        recordDistraction(btn.dataset ? btn.dataset.category : "");
      });
    });

    on(el.customDistractionForm, "submit", (event) => {
      event.preventDefault();
      const reason = el.customDistractionInput ? el.customDistractionInput.value.trim() : "";
      if (el.customDistractionInput) {
        el.customDistractionInput.value = "";
      }
      recordDistraction(reason || "Alasan Lain");
    });

    el.recoveryOptButtons.forEach((btn) => {
      on(btn, "click", () => {
        changeRecoveryMinutes(Number(btn.dataset ? btn.dataset.recoveryMin : 2));
      });
    });

    on(el.skipRecoveryBtn, "click", () => finishRecoveryMode(true));
    on(el.copySummaryBtn, "click", handleCopySummary);
    on(el.copyLinkBtn, "click", handleCopyLink);
    on(el.resetAllBtn, "click", handleResetAllData);

    el.filterChips.forEach((chip) => {
      on(chip, "click", () => {
        const key = chip.dataset ? chip.dataset.filter : "all";
        if (!VALID_FILTERS.has(key)) return;
        runtime.historyFilter = key;
        renderSummaryAndHistory();
      });
    });

    window.addEventListener("hashchange", () => {
      if (loadFromUrlHash()) {
        if (el.activityInput) {
          el.activityInput.value = persisted.settings.activity || "";
        }
        renderAll();
      }
    });
  }

  // Init
  function init() {
    loadState();
    loadFromUrlHash();
    ensureValidSettings();
    if (el.activityInput) {
      el.activityInput.value = persisted.settings.activity || "";
    }
    bindEvents();
    renderAll();
  }

  init();
})();
