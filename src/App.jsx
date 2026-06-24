import { useState, useMemo, useRef, useCallback, useEffect } from "react";
import {
  Plus, Flame, X, ChevronLeft, ChevronRight, Search,
  Moon, Sun, Download, Upload, Pencil, Trash2, ArrowLeft, GripVertical,
  Share2, Trophy,
} from "lucide-react";
import {
  LineChart, Line, BarChart, Bar, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";

/* ---------- design tokens ----------
  display font : "Fraunces" (warm serif — titles, streak numbers, quote)
  body font     : "Inter"
  category colors double as the app's accent system instead of one single accent
------------------------------------- */

const FONT_IMPORT = `@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400..700&family=Inter:wght@400;500;600;700&display=swap');`;

const LIGHT = {
  bg: "linear-gradient(160deg, #FBF1E9 0%, #F3E3DD 45%, #ECD9DE 100%)",
  card: "#FFFCFA", cardAlt: "#FBF6F3", ink: "#3A2E2C",
  muted: "#9C8A85", mutedSoft: "#B4A39E",
  border: "rgba(58,46,44,0.08)", borderStrong: "rgba(58,46,44,0.16)",
  chip: "rgba(58,46,44,0.06)", overlay: "rgba(58,46,44,0.4)",
};
const DARK = {
  bg: "linear-gradient(160deg, #241B19 0%, #2B2020 45%, #2F2228 100%)",
  card: "#332726", cardAlt: "#3B2E2C", ink: "#F3E9E4",
  muted: "#B8A39C", mutedSoft: "#8C7972",
  border: "rgba(255,245,240,0.08)", borderStrong: "rgba(255,245,240,0.16)",
  chip: "rgba(255,245,240,0.07)", overlay: "rgba(10,6,5,0.55)",
};
const CLAY = "#C1644B", CLAY_DEEP = "#9C4A35";
const SAGE = "#6E8763", SAGE_LIGHT = "#8AA37E";
const GOLD = "#C99A3E", AMETHYST = "#8B6A9E";

const CATEGORIES = [
  { key: "health", label: "健康", emoji: "🏃", color: SAGE },
  { key: "study", label: "學習", emoji: "📚", color: AMETHYST },
  { key: "work", label: "工作", emoji: "💼", color: "#5C7A93" },
  { key: "finance", label: "財務", emoji: "💰", color: GOLD },
  { key: "growth", label: "個人成長", emoji: "🎯", color: CLAY },
];
const categoryOf = (key) => CATEGORIES.find((c) => c.key === key) || CATEGORIES[4];

const EMOJI_CHOICES = [
  "💧", "🏃", "📖", "🧘", "🍎", "😴", "✍️", "🎨",
  "💪", "🦷", "🌞", "🎯", "🧹", "🥗", "🚴", "🛏️",
  "📵", "🙏", "🎵", "🐶", "🧺", "☕", "🚭", "🌱",
];

const QUOTES = [
  "小小的一步，今天也算數。", "你不需要完美，只需要出現。", "連續，是每一個今天累積出來的。",
  "今天的選擇，是明天的習慣。", "慢慢來也可以，只要別停下。", "做一點點，也是在前進。",
  "今天，為未來的你按下一個讚。", "習慣不會說謊，它記得你的每一次。",
];

const WEEKDAY_LABELS = ["一", "二", "三", "四", "五", "六", "日"];

const BADGES = [
  { min: 365, icon: "👑", label: "傳奇", color: AMETHYST },
  { min: 100, icon: "🥇", label: "習慣大師", color: GOLD },
  { min: 30, icon: "🥈", label: "堅持者", color: "#9AA7AE" },
  { min: 7, icon: "🥉", label: "新手", color: "#C68A52" },
];
function badgeFor(streak) {
  return BADGES.find((b) => streak >= b.min) || null;
}

const BADGE_XP_BONUS = { 7: 50, 30: 200, 100: 500, 365: 2000 };
const XP_PER_COMPLETION = 10;
const LEVEL_STEP = 150;
const PLANT_STAGES = [
  { level: 15, emoji: "🌸", label: "盛開" },
  { level: 10, emoji: "🌳", label: "大樹" },
  { level: 6, emoji: "🪴", label: "小樹" },
  { level: 3, emoji: "🌿", label: "幼苗" },
  { level: 1, emoji: "🌱", label: "種子" },
];
function plantStage(level) {
  return PLANT_STAGES.find((p) => level >= p.level) || PLANT_STAGES[PLANT_STAGES.length - 1];
}
function computeXP(habits) {
  let xp = 0;
  habits.forEach((h) => {
    xp += h.completions.size * XP_PER_COMPLETION;
    const longest = computeLongestStreakLocal(h.completions);
    const b = badgeFor(longest);
    if (b) xp += BADGE_XP_BONUS[b.min] || 0;
  });
  return xp;
}
function computeLongestStreakLocal(doneSet) {
  if (doneSet.size === 0) return 0;
  const dates = Array.from(doneSet).map((k) => new Date(k + "T00:00:00")).sort((a, b) => a - b);
  let longest = 1, run = 1;
  for (let i = 1; i < dates.length; i++) {
    run = (dates[i] - dates[i - 1]) / 86400000 === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  return longest;
}
function levelInfo(xp) {
  const level = 1 + Math.floor(xp / LEVEL_STEP);
  const within = xp % LEVEL_STEP;
  return { level, within, pct: Math.round((within / LEVEL_STEP) * 100) };
}
function weekNumber(d) {
  const onejan = new Date(d.getFullYear(), 0, 1);
  return Math.ceil((((d - onejan) / 86400000) + onejan.getDay() + 1) / 7);
}

const STORAGE_KEY = "habit-tracker:habits";
const THEME_KEY = "habit-tracker:dark-mode";

function loadHabitsFromStorage(defaults) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return defaults;
    return parsed.map((h) => ({ ...h, completions: new Set(h.completions) }));
  } catch {
    return defaults;
  }
}
function loadThemeFromStorage() {
  try {
    return localStorage.getItem(THEME_KEY) === "dark";
  } catch {
    return false;
  }
}

function pad(n) { return String(n).padStart(2, "0"); }
function toKey(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function startOfWeek(d) {
  const date = new Date(d);
  const day = date.getDay();
  date.setDate(date.getDate() + ((day === 0 ? -6 : 1) - day));
  date.setHours(0, 0, 0, 0);
  return date;
}
function startOfMonth(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function addDays(d, n) { const r = new Date(d); r.setDate(r.getDate() + n); return r; }
function addMonths(d, n) { const r = new Date(d); r.setMonth(r.getMonth() + n); return r; }
function friendlyDate(d) { return d.toLocaleDateString("zh-TW", { month: "long", day: "numeric", weekday: "long" }); }
function startOfMonthGrid(d) { return startOfWeek(startOfMonth(d)); }

function computeStreak(doneSet, today) {
  let streak = 0;
  let cursor = new Date(today);
  if (!doneSet.has(toKey(today))) cursor = addDays(cursor, -1);
  while (doneSet.has(toKey(cursor))) { streak += 1; cursor = addDays(cursor, -1); }
  return streak;
}
function computeLongestStreak(doneSet) {
  if (doneSet.size === 0) return 0;
  const dates = Array.from(doneSet).map((k) => new Date(k + "T00:00:00")).sort((a, b) => a - b);
  let longest = 1, run = 1;
  for (let i = 1; i < dates.length; i++) {
    run = (dates[i] - dates[i - 1]) / 86400000 === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  return longest;
}
function countInRange(habit, start, end) {
  let count = 0, cursor = new Date(start);
  while (cursor <= end) { if (habit.completions.has(toKey(cursor))) count += 1; cursor = addDays(cursor, 1); }
  return count;
}
function completionRate(habit, today, days = 30) {
  const start = addDays(today, -(days - 1));
  const createdAt = habit.createdAt ? new Date(habit.createdAt) : start;
  const effectiveStart = createdAt > start ? createdAt : start;
  const spanDays = Math.max(1, Math.round((today - effectiveStart) / 86400000) + 1);
  return Math.round((countInRange(habit, effectiveStart, today) / spanDays) * 100);
}
function streakStyle(streak) {
  if (streak >= 100) return { color: AMETHYST };
  if (streak >= 30) return { color: GOLD };
  if (streak >= 7) return { color: CLAY };
  return { color: "#A38C84" };
}

let particleId = 0, toastId = 0;

function Confetti({ originRef }) {
  const [particles, setParticles] = useState([]);
  const burst = useCallback(() => {
    const items = Array.from({ length: 10 }).map(() => ({
      id: particleId++, x: (Math.random() - 0.5) * 90, rot: (Math.random() - 0.5) * 140,
      delay: Math.random() * 80, emoji: ["✨", "🎉", "💮", "🌸"][Math.floor(Math.random() * 4)],
    }));
    setParticles(items);
    setTimeout(() => setParticles([]), 900);
  }, []);
  originRef.current = burst;
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "visible" }}>
      {particles.map((p) => (
        <span key={p.id} style={{ position: "absolute", left: "50%", top: "50%", fontSize: 14, animation: `confetti-pop 0.85s ease-out ${p.delay}ms forwards`, "--tx": `${p.x}px`, "--rot": `${p.rot}deg` }}>{p.emoji}</span>
      ))}
    </div>
  );
}

function ToastStack({ toasts, onUndo }) {
  return (
    <div style={{ position: "fixed", top: 16, left: "50%", transform: "translateX(-50%)", zIndex: 80, display: "flex", flexDirection: "column", gap: 8, width: "calc(100% - 32px)", maxWidth: 420, alignItems: "center" }}>
      {toasts.map((t) => (
        <div key={t.id} style={{ background: "#3A2E2C", color: "#FFFCFA", padding: "11px 16px", borderRadius: 14, fontFamily: "Inter, sans-serif", fontSize: 13.5, fontWeight: 600, display: "flex", alignItems: "center", gap: 12, boxShadow: "0 10px 30px -8px rgba(0,0,0,0.4)", animation: "toast-in 0.25s ease", maxWidth: "100%" }}>
          <span>{t.message}</span>
          {t.undoable && <button onClick={() => onUndo(t.id)} style={{ background: "rgba(255,255,255,0.16)", border: "none", color: "#FFFCFA", borderRadius: 8, padding: "4px 10px", fontWeight: 700, fontSize: 12.5, cursor: "pointer", flexShrink: 0 }}>復原</button>}
        </div>
      ))}
    </div>
  );
}

function ProgressBar({ value, color, t, height = 10 }) {
  return (
    <div style={{ width: "100%", height, borderRadius: height, background: t.chip, overflow: "hidden" }}>
      <div style={{ width: `${Math.min(100, value)}%`, height: "100%", borderRadius: height, background: `linear-gradient(90deg, ${color}, ${color}cc)`, transition: "width 0.5s cubic-bezier(.22,1,.36,1)" }} />
    </div>
  );
}

/* ---------------- Habit row (today view, draggable) ---------------- */
function HabitRow({ habit, todayKey, onToggle, onOpenDetail, t, dragProps }) {
  const burstRef = useRef(null);
  const [pulsing, setPulsing] = useState(false);
  const done = habit.completions.has(todayKey);
  const streak = computeStreak(habit.completions, new Date());
  const s = streakStyle(streak);
  const cat = categoryOf(habit.category);

  const handleToggle = (e) => {
    e.stopPropagation();
    const willBeDone = !done;
    setPulsing(true);
    setTimeout(() => setPulsing(false), 320);
    if (willBeDone && burstRef.current) burstRef.current();
    onToggle(habit.id, todayKey);
  };

  return (
    <div
      onClick={() => onOpenDetail(habit.id)}
      onDragOver={dragProps.onDragOver}
      onDrop={dragProps.onDrop}
      style={{
        position: "relative", display: "flex", alignItems: "center", gap: 10,
        padding: "14px 16px 14px 10px", borderRadius: 20, cursor: "pointer",
        background: done ? `linear-gradient(135deg, ${SAGE}22, ${SAGE}10)` : t.card,
        border: done ? `1px solid ${SAGE}55` : `1px solid ${t.border}`,
        borderLeft: `4px solid ${cat.color}`,
        boxShadow: "0 1px 2px rgba(0,0,0,0.04), 0 8px 20px -12px rgba(0,0,0,0.18)",
        transition: "background 0.35s ease, border-color 0.35s ease, opacity 0.2s ease",
        opacity: dragProps.isDragging ? 0.4 : 1,
      }}
    >
      <span
        draggable
        onDragStart={dragProps.onDragStart}
        onDragEnd={dragProps.onDragEnd}
        onClick={(e) => e.stopPropagation()}
        style={{ cursor: "grab", display: "flex", color: t.mutedSoft, touchAction: "none", padding: 4 }}
        aria-label="拖曳排序"
      >
        <GripVertical size={16} />
      </span>
      <div style={{ fontSize: 28, lineHeight: 1, filter: done ? "none" : "saturate(0.9)" }}>{habit.emoji}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ fontFamily: "Inter, sans-serif", fontWeight: 600, fontSize: 15.5, color: t.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{habit.name}</span>
          <span style={{ fontSize: 10.5, fontWeight: 700, color: cat.color, background: `${cat.color}1a`, padding: "2px 7px", borderRadius: 8, flexShrink: 0 }}>{cat.label}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 3, color: s.color, fontFamily: "Fraunces, serif", fontWeight: 600, fontSize: 13 }}>
          {streak > 0 ? (<><Flame size={13} strokeWidth={2.4} fill={streak >= 7 ? s.color : "none"} /><span>{streak} 天連續</span></>) : (<span style={{ color: t.mutedSoft, fontFamily: "Inter, sans-serif", fontWeight: 500 }}>還沒開始連續</span>)}
        </div>
      </div>
      <button
        onClick={handleToggle}
        aria-pressed={done}
        aria-label={done ? `標記「${habit.name}」為未完成` : `標記「${habit.name}」為完成`}
        style={{
          position: "relative", width: 40, height: 40, flexShrink: 0, borderRadius: "50%",
          border: done ? "none" : `2px solid ${t.borderStrong}`,
          background: done ? `linear-gradient(135deg, ${SAGE_LIGHT}, ${SAGE})` : "transparent",
          display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
          transform: pulsing ? "scale(0.82)" : "scale(1)",
          transition: "transform 0.18s cubic-bezier(.34,1.56,.64,1), background 0.25s ease, border-color 0.25s ease",
          boxShadow: done ? `0 4px 12px -2px ${SAGE}88` : "none",
        }}
      >
        <svg width="19" height="19" viewBox="0 0 20 20" style={{ opacity: done ? 1 : 0, transition: "opacity 0.2s ease" }}>
          <path d="M4 10.5L8 14.5L16 5.5" fill="none" stroke="#FFFCFA" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <Confetti originRef={burstRef} />
      </button>
    </div>
  );
}

/* ---------------- Add / Edit modal ---------------- */
function HabitFormModal({ initial, onClose, onSave, t }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [emoji, setEmoji] = useState(initial?.emoji ?? EMOJI_CHOICES[0]);
  const [target, setTarget] = useState(initial?.target ?? 7);
  const [category, setCategory] = useState(initial?.category ?? CATEGORIES[0].key);

  const submit = () => {
    if (!name.trim()) return;
    onSave({ name: name.trim(), emoji, target, category });
    onClose();
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: t.overlay, backdropFilter: "blur(2px)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 60, animation: "fade-in 0.2s ease" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 440, background: t.card, borderRadius: "28px 28px 0 0", padding: "22px 22px 28px", animation: "sheet-up 0.32s cubic-bezier(.22,1,.36,1)", boxShadow: "0 -10px 40px rgba(0,0,0,0.25)", maxHeight: "88vh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <h2 style={{ fontFamily: "Fraunces, serif", fontSize: 21, fontWeight: 600, color: t.ink, margin: 0 }}>{initial ? "編輯習慣" : "新增習慣"}</h2>
          <button onClick={onClose} aria-label="關閉" style={{ border: "none", background: t.chip, borderRadius: "50%", width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><X size={16} color={t.ink} /></button>
        </div>

        <label style={{ fontFamily: "Inter, sans-serif", fontSize: 12.5, fontWeight: 600, color: t.muted, letterSpacing: 0.3 }}>分類</label>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "8px 0 18px" }}>
          {CATEGORIES.map((c) => (
            <button key={c.key} onClick={() => setCategory(c.key)} style={{ display: "flex", alignItems: "center", gap: 5, padding: "7px 12px", borderRadius: 11, border: "none", background: category === c.key ? `${c.color}22` : t.cardAlt, boxShadow: category === c.key ? `inset 0 0 0 1.6px ${c.color}` : "none", cursor: "pointer", fontFamily: "Inter, sans-serif", fontWeight: 600, fontSize: 12.5, color: category === c.key ? c.color : t.muted }}>
              <span>{c.emoji}</span>{c.label}
            </button>
          ))}
        </div>

        <label style={{ fontFamily: "Inter, sans-serif", fontSize: 12.5, fontWeight: 600, color: t.muted, letterSpacing: 0.3 }}>選一個圖示</label>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(8, 1fr)", gap: 8, margin: "8px 0 18px" }}>
          {EMOJI_CHOICES.map((e) => (
            <button key={e} onClick={() => setEmoji(e)} style={{ fontSize: 20, width: "100%", aspectRatio: "1", borderRadius: 12, border: "none", background: emoji === e ? `${CLAY}22` : "transparent", boxShadow: emoji === e ? `inset 0 0 0 2px ${CLAY}` : "none", cursor: "pointer", transform: emoji === e ? "scale(1.06)" : "scale(1)", transition: "transform 0.15s ease" }}>{e}</button>
          ))}
        </div>

        <label style={{ fontFamily: "Inter, sans-serif", fontSize: 12.5, fontWeight: 600, color: t.muted, letterSpacing: 0.3 }}>習慣名稱</label>
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} placeholder="例如：喝水、閱讀、伸展" style={{ width: "100%", marginTop: 8, padding: "13px 16px", borderRadius: 14, border: `1px solid ${t.borderStrong}`, fontSize: 15.5, fontFamily: "Inter, sans-serif", outline: "none", background: t.cardAlt, color: t.ink, boxSizing: "border-box" }} />

        <label style={{ fontFamily: "Inter, sans-serif", fontSize: 12.5, fontWeight: 600, color: t.muted, letterSpacing: 0.3, display: "block", marginTop: 18 }}>每週目標：{target} 天</label>
        <input type="range" min={1} max={7} value={target} onChange={(e) => setTarget(Number(e.target.value))} style={{ width: "100%", marginTop: 10, accentColor: categoryOf(category).color }} />

        <button onClick={submit} disabled={!name.trim()} style={{ width: "100%", marginTop: 22, padding: "15px 0", borderRadius: 16, border: "none", background: name.trim() ? `linear-gradient(135deg, ${categoryOf(category).color}, ${CLAY_DEEP})` : t.chip, color: "#FFFCFA", fontFamily: "Inter, sans-serif", fontWeight: 700, fontSize: 15.5, cursor: name.trim() ? "pointer" : "not-allowed", boxShadow: name.trim() ? `0 8px 20px -6px ${CLAY_DEEP}88` : "none", transition: "all 0.2s ease" }}>
          {initial ? "儲存變更" : "儲存習慣"}
        </button>
      </div>
    </div>
  );
}

/* ---------------- Habit detail sheet ---------------- */
function HabitDetailSheet({ habit, onClose, onEdit, onDelete, t }) {
  const today = new Date();
  const streak = computeStreak(habit.completions, today);
  const longest = computeLongestStreak(habit.completions);
  const rate = completionRate(habit, today, 30);
  const total = habit.completions.size;
  const cat = categoryOf(habit.category);
  const badge = badgeFor(longest);

  const weeks = 12;
  const gridStart = addDays(startOfWeek(today), -7 * (weeks - 1));
  const cells = Array.from({ length: weeks * 7 }).map((_, i) => {
    const date = addDays(gridStart, i);
    return { date, key: toKey(date), inFuture: date > today };
  });

  return (
    <div style={{ position: "fixed", inset: 0, background: t.overlay, backdropFilter: "blur(2px)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 55, animation: "fade-in 0.2s ease" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 440, background: t.card, borderRadius: "28px 28px 0 0", padding: "20px 22px 30px", animation: "sheet-up 0.32s cubic-bezier(.22,1,.36,1)", boxShadow: "0 -10px 40px rgba(0,0,0,0.25)", maxHeight: "88vh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <button onClick={onClose} style={{ border: "none", background: "transparent", display: "flex", alignItems: "center", gap: 4, color: t.muted, fontFamily: "Inter, sans-serif", fontWeight: 600, fontSize: 13, cursor: "pointer", padding: 0 }}><ArrowLeft size={15} /> 返回</button>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={onEdit} aria-label="編輯" style={{ border: "none", background: t.chip, borderRadius: 10, width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><Pencil size={15} color={t.ink} /></button>
            <button onClick={onDelete} aria-label="刪除" style={{ border: "none", background: `${CLAY_DEEP}18`, borderRadius: 10, width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><Trash2 size={15} color={CLAY_DEEP} /></button>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
          <div style={{ fontSize: 38 }}>{habit.emoji}</div>
          <div>
            <div style={{ fontFamily: "Fraunces, serif", fontSize: 20, fontWeight: 600, color: t.ink }}>{habit.name}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 3 }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: cat.color, background: `${cat.color}1a`, padding: "2px 8px", borderRadius: 8 }}>{cat.emoji} {cat.label}</span>
              <span style={{ fontSize: 12, color: t.muted, fontFamily: "Inter, sans-serif" }}>每週目標 {habit.target ?? 7} 天</span>
            </div>
          </div>
        </div>

        {badge && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "14px 0 4px", padding: "9px 12px", borderRadius: 12, background: `${badge.color}18` }}>
            <span style={{ fontSize: 20 }}>{badge.icon}</span>
            <span style={{ fontFamily: "Inter, sans-serif", fontWeight: 700, fontSize: 13, color: badge.color }}>已解鎖成就：{badge.label}（最長連續 {longest} 天）</span>
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, margin: "16px 0 20px" }}>
          {[
            { label: "目前連續", value: `${streak} 天`, color: streakStyle(streak).color },
            { label: "最長連續", value: `${longest} 天`, color: GOLD },
            { label: "近30天達成率", value: `${rate}%`, color: SAGE },
          ].map((stat) => (
            <div key={stat.label} style={{ background: t.cardAlt, borderRadius: 14, padding: "12px 10px", textAlign: "center" }}>
              <div style={{ fontFamily: "Fraunces, serif", fontWeight: 700, fontSize: 18, color: stat.color }}>{stat.value}</div>
              <div style={{ fontSize: 10.5, color: t.muted, marginTop: 3, fontFamily: "Inter, sans-serif" }}>{stat.label}</div>
            </div>
          ))}
        </div>

        <div style={{ fontSize: 12, fontWeight: 600, color: t.muted, fontFamily: "Inter, sans-serif", marginBottom: 8 }}>近 {weeks} 週紀錄 · 共完成 {total} 次</div>
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${weeks}, 1fr)`, gap: 3, background: t.cardAlt, padding: 10, borderRadius: 14 }}>
          {Array.from({ length: weeks }).map((_, w) => (
            <div key={w} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              {Array.from({ length: 7 }).map((_, d) => {
                const cell = cells[w * 7 + d];
                const done = habit.completions.has(cell.key);
                return <div key={d} title={cell.key} style={{ width: "100%", aspectRatio: "1", borderRadius: 3, background: cell.inFuture ? "transparent" : done ? cat.color : t.border, opacity: cell.inFuture ? 0 : 1 }} />;
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Share card ---------------- */
function ShareCardModal({ habits, level, xp, plant, onClose, t }) {
  const today = new Date();
  const totalCompletions = habits.reduce((sum, h) => sum + h.completions.size, 0);
  const bestStreak = habits.reduce((max, h) => Math.max(max, computeLongestStreakLocal(h.completions)), 0);
  const earnedBadges = habits.map((h) => badgeFor(computeLongestStreakLocal(h.completions))).filter(Boolean);
  const topBadge = earnedBadges.sort((a, b) => b.min - a.min)[0];

  return (
    <div style={{ position: "fixed", inset: 0, background: t.overlay, backdropFilter: "blur(2px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 70, padding: 20, animation: "fade-in 0.2s ease" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 360 }}>
        <div style={{ background: "linear-gradient(160deg, #2F2228 0%, #3A2A2E 50%, #4A2F36 100%)", borderRadius: 28, padding: "30px 26px", color: "#FFFCFA", boxShadow: "0 24px 60px rgba(0,0,0,0.4)", position: "relative", overflow: "hidden" }}>
          <div style={{ position: "absolute", top: -30, right: -30, fontSize: 140, opacity: 0.08 }}>{plant.emoji}</div>
          <div style={{ fontFamily: "Inter, sans-serif", fontSize: 11, letterSpacing: 1.5, opacity: 0.65, fontWeight: 700 }}>DAILY · 習慣養成紀錄</div>
          <div style={{ fontFamily: "Fraunces, serif", fontSize: 24, fontWeight: 700, marginTop: 8 }}>{today.toLocaleDateString("zh-TW", { year: "numeric", month: "long", day: "numeric" })}</div>

          <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 22 }}>
            <div style={{ fontSize: 46 }}>{plant.emoji}</div>
            <div>
              <div style={{ fontFamily: "Fraunces, serif", fontWeight: 700, fontSize: 20 }}>Lv.{level} · {plant.label}</div>
              <div style={{ fontSize: 12, opacity: 0.7, fontFamily: "Inter, sans-serif" }}>累積 {xp} XP</div>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginTop: 22 }}>
            {[
              { label: "總完成次數", value: totalCompletions },
              { label: "最佳連續", value: `${bestStreak} 天` },
              { label: "追蹤習慣數", value: habits.length },
            ].map((s) => (
              <div key={s.label} style={{ background: "rgba(255,255,255,0.08)", borderRadius: 14, padding: "10px 8px", textAlign: "center" }}>
                <div style={{ fontFamily: "Fraunces, serif", fontWeight: 700, fontSize: 17 }}>{s.value}</div>
                <div style={{ fontSize: 10, opacity: 0.65, marginTop: 3, fontFamily: "Inter, sans-serif" }}>{s.label}</div>
              </div>
            ))}
          </div>

          {topBadge && (
            <div style={{ marginTop: 18, display: "flex", alignItems: "center", gap: 8, background: "rgba(255,255,255,0.08)", borderRadius: 14, padding: "10px 14px" }}>
              <span style={{ fontSize: 22 }}>{topBadge.icon}</span>
              <span style={{ fontFamily: "Inter, sans-serif", fontWeight: 600, fontSize: 12.5 }}>目前最高成就：{topBadge.label}</span>
            </div>
          )}

          <div style={{ marginTop: 20, fontFamily: "Fraunces, serif", fontStyle: "italic", fontSize: 12.5, opacity: 0.7 }}>把這張卡截圖下來，紀錄你的養成旅程 ✨</div>
        </div>
        <button onClick={onClose} style={{ display: "block", margin: "14px auto 0", padding: "10px 24px", borderRadius: 14, border: "none", background: t.card, color: t.ink, fontFamily: "Inter, sans-serif", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}>關閉</button>
      </div>
    </div>
  );
}

/* ---------------- Week grid ---------------- */
function WeekGrid({ habits, weekStart, setWeekStart, t }) {
  const days = Array.from({ length: 7 }).map((_, i) => addDays(weekStart, i));
  const today = new Date();
  const todayKey = toKey(today);
  return (
    <div style={{ animation: "fade-in 0.35s ease" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <button onClick={() => setWeekStart(addDays(weekStart, -7))} aria-label="上一週" style={{ border: "none", background: t.chip, borderRadius: 10, width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><ChevronLeft size={16} color={t.ink} /></button>
        <div style={{ fontFamily: "Inter, sans-serif", fontWeight: 600, fontSize: 13.5, color: t.muted }}>{days[0].toLocaleDateString("zh-TW", { month: "short", day: "numeric" })} – {days[6].toLocaleDateString("zh-TW", { month: "short", day: "numeric" })}</div>
        <button onClick={() => setWeekStart(addDays(weekStart, 7))} aria-label="下一週" style={{ border: "none", background: t.chip, borderRadius: 10, width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><ChevronRight size={16} color={t.ink} /></button>
      </div>
      <div style={{ background: t.card, borderRadius: 20, border: `1px solid ${t.border}`, boxShadow: "0 1px 2px rgba(0,0,0,0.04), 0 8px 20px -12px rgba(0,0,0,0.18)", padding: "16px 14px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1.3fr repeat(7, 1fr)", gap: 4, marginBottom: 10 }}>
          <div />
          {days.map((d, i) => <div key={i} style={{ textAlign: "center", fontFamily: "Inter, sans-serif", fontSize: 11, fontWeight: 600, color: toKey(d) === todayKey ? CLAY : t.mutedSoft }}>{WEEKDAY_LABELS[i]}</div>)}
        </div>
        {habits.map((habit) => {
          const cat = categoryOf(habit.category);
          return (
            <div key={habit.id} style={{ display: "grid", gridTemplateColumns: "1.3fr repeat(7, 1fr)", gap: 4, alignItems: "center", padding: "8px 0" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                <span style={{ fontSize: 17 }}>{habit.emoji}</span>
                <span style={{ fontFamily: "Inter, sans-serif", fontSize: 12.5, fontWeight: 600, color: t.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{habit.name}</span>
              </div>
              {days.map((d, i) => {
                const key = toKey(d);
                const done = habit.completions.has(key);
                const isFuture = d > today && key !== todayKey;
                const isToday = key === todayKey;
                return (
                  <div key={i} style={{ display: "flex", justifyContent: "center" }}>
                    <div style={{ width: 20, height: 20, borderRadius: "50%", background: done ? cat.color : "transparent", border: done ? "none" : `1.6px solid ${isToday ? CLAY + "73" : t.borderStrong}`, opacity: isFuture ? 0.35 : 1, transition: "all 0.2s ease" }} />
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- Month heatmap ---------------- */
function MonthGrid({ habits, monthCursor, setMonthCursor, t }) {
  const today = new Date();
  const gridStart = startOfMonthGrid(monthCursor);
  const cells = Array.from({ length: 42 }).map((_, i) => addDays(gridStart, i));
  const totalHabits = habits.length || 1;
  return (
    <div style={{ animation: "fade-in 0.35s ease" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <button onClick={() => setMonthCursor(addMonths(monthCursor, -1))} aria-label="上個月" style={{ border: "none", background: t.chip, borderRadius: 10, width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><ChevronLeft size={16} color={t.ink} /></button>
        <div style={{ fontFamily: "Inter, sans-serif", fontWeight: 600, fontSize: 13.5, color: t.muted }}>{monthCursor.toLocaleDateString("zh-TW", { year: "numeric", month: "long" })}</div>
        <button onClick={() => setMonthCursor(addMonths(monthCursor, 1))} aria-label="下個月" style={{ border: "none", background: t.chip, borderRadius: 10, width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><ChevronRight size={16} color={t.ink} /></button>
      </div>
      <div style={{ background: t.card, borderRadius: 20, border: `1px solid ${t.border}`, boxShadow: "0 1px 2px rgba(0,0,0,0.04), 0 8px 20px -12px rgba(0,0,0,0.18)", padding: "16px 14px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6, marginBottom: 8 }}>
          {WEEKDAY_LABELS.map((l) => <div key={l} style={{ textAlign: "center", fontFamily: "Inter, sans-serif", fontSize: 11, fontWeight: 600, color: t.mutedSoft }}>{l}</div>)}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6 }}>
          {cells.map((d, i) => {
            const inMonth = d.getMonth() === monthCursor.getMonth();
            const isFuture = d > today;
            const key = toKey(d);
            const completed = habits.filter((h) => h.completions.has(key)).length;
            const ratio = completed / totalHabits;
            const isToday = key === toKey(today);
            return (
              <div key={i} title={`${d.getMonth() + 1}/${d.getDate()} · ${completed}/${habits.length}`} style={{ aspectRatio: "1", borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Inter, sans-serif", fontSize: 11, fontWeight: 600, opacity: inMonth ? 1 : 0.28, background: isFuture || ratio === 0 ? t.cardAlt : `${SAGE}${Math.round(ratio * 200 + 25).toString(16)}`, color: ratio > 0.5 ? "#FFFCFA" : t.muted, border: isToday ? `1.6px solid ${CLAY}` : "1px solid transparent" }}>
                {d.getDate()}
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 14, fontSize: 11, color: t.muted, fontFamily: "Inter, sans-serif" }}>
          <span>少</span>
          {[0.15, 0.4, 0.65, 0.9].map((o) => <div key={o} style={{ width: 14, height: 14, borderRadius: 4, background: `${SAGE}${Math.round(o * 200 + 25).toString(16)}` }} />)}
          <span>多</span>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Stats tab ---------------- */
function StatsView({ habits, t }) {
  const today = new Date();

  const summary = useMemo(() => {
    const totalCompletions = habits.reduce((sum, h) => sum + h.completions.size, 0);
    const ws = startOfWeek(today);
    const weekElapsed = Math.round((today - ws) / 86400000) + 1;
    const weekPossible = habits.length * weekElapsed;
    const weekDone = habits.reduce((sum, h) => sum + countInRange(h, ws, today), 0);
    const ms = startOfMonth(today);
    const monthElapsed = Math.round((today - ms) / 86400000) + 1;
    const monthPossible = habits.length * monthElapsed;
    const monthDone = habits.reduce((sum, h) => sum + countInRange(h, ms, today), 0);
    const bestStreak = habits.reduce((max, h) => Math.max(max, computeLongestStreak(h.completions)), 0);
    return {
      totalCompletions,
      weekRate: weekPossible ? Math.round((weekDone / weekPossible) * 100) : 0,
      monthRate: monthPossible ? Math.round((monthDone / monthPossible) * 100) : 0,
      bestStreak,
    };
  }, [habits]);

  const trend = useMemo(() => {
    return Array.from({ length: 14 }).map((_, i) => {
      const d = addDays(today, i - 13);
      const key = toKey(d);
      const count = habits.filter((h) => h.completions.has(key)).length;
      return { date: `${d.getMonth() + 1}/${d.getDate()}`, count };
    });
  }, [habits]);

  const byCategory = useMemo(() => {
    return CATEGORIES.map((c) => ({
      name: c.label,
      total: habits.filter((h) => h.category === c.key).reduce((sum, h) => sum + h.completions.size, 0),
      color: c.color,
    })).filter((c) => c.total > 0 || habits.some((h) => h.category === c.name));
  }, [habits]);

  const leaderboard = useMemo(() => {
    const ws = startOfWeek(today);
    const elapsed = Math.round((today - ws) / 86400000) + 1;
    return habits
      .map((h) => {
        const done = countInRange(h, ws, today);
        const rate = elapsed ? Math.round((done / elapsed) * 100) : 0;
        return { habit: h, rate, done, elapsed };
      })
      .sort((a, b) => b.rate - a.rate);
  }, [habits]);

  const achievements = useMemo(() => {
    return habits.map((h) => {
      const longest = computeLongestStreak(h.completions);
      const unlocked = badgeFor(longest);
      const nextTier = [...BADGES].reverse().find((b) => longest < b.min);
      return { habit: h, longest, unlocked, nextTier };
    });
  }, [habits]);

  return (
    <div style={{ animation: "fade-in 0.35s ease" }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 10, marginBottom: 16 }}>
        {[
          { label: "總完成次數", value: summary.totalCompletions, color: CLAY },
          { label: "最佳連續紀錄", value: `${summary.bestStreak} 天`, color: GOLD },
          { label: "本週完成率", value: `${summary.weekRate}%`, color: SAGE },
          { label: "本月完成率", value: `${summary.monthRate}%`, color: AMETHYST },
        ].map((s) => (
          <div key={s.label} style={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: 16, padding: "14px 14px" }}>
            <div style={{ fontFamily: "Fraunces, serif", fontWeight: 700, fontSize: 22, color: s.color }}>{s.value}</div>
            <div style={{ fontSize: 11.5, color: t.muted, marginTop: 3, fontFamily: "Inter, sans-serif", fontWeight: 600 }}>{s.label}</div>
          </div>
        ))}
      </div>

      <div style={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: 18, padding: "16px 12px 8px", marginBottom: 14 }}>
        <div style={{ fontFamily: "Inter, sans-serif", fontWeight: 700, fontSize: 13, color: t.ink, marginBottom: 6, paddingLeft: 6 }}>近 14 天完成趨勢</div>
        <ResponsiveContainer width="100%" height={150}>
          <LineChart data={trend} margin={{ top: 4, right: 10, left: -18, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={t.border} vertical={false} />
            <XAxis dataKey="date" tick={{ fontSize: 10, fill: t.mutedSoft }} axisLine={false} tickLine={false} interval={1} />
            <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: t.mutedSoft }} axisLine={false} tickLine={false} width={20} />
            <Tooltip contentStyle={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: 10, fontSize: 12, fontFamily: "Inter, sans-serif" }} labelStyle={{ color: t.ink }} />
            <Line type="monotone" dataKey="count" stroke={CLAY} strokeWidth={2.4} dot={{ r: 2.5, fill: CLAY }} activeDot={{ r: 4 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {byCategory.length > 0 && (
        <div style={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: 18, padding: "16px 12px 8px" }}>
          <div style={{ fontFamily: "Inter, sans-serif", fontWeight: 700, fontSize: 13, color: t.ink, marginBottom: 6, paddingLeft: 6 }}>各分類完成次數</div>
          <ResponsiveContainer width="100%" height={150}>
            <BarChart data={byCategory} margin={{ top: 4, right: 10, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={t.border} vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 10.5, fill: t.mutedSoft }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: t.mutedSoft }} axisLine={false} tickLine={false} width={20} />
              <Tooltip contentStyle={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: 10, fontSize: 12, fontFamily: "Inter, sans-serif" }} labelStyle={{ color: t.ink }} />
              <Bar dataKey="total" radius={[6, 6, 0, 0]}>
                {byCategory.map((c, i) => <Cell key={i} fill={c.color} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <div style={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: 18, padding: "16px 14px", marginTop: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontFamily: "Inter, sans-serif", fontWeight: 700, fontSize: 13, color: t.ink, marginBottom: 12 }}>
          <Trophy size={14} color={GOLD} /> 本週排行榜（自己跟自己比）
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {leaderboard.map(({ habit, rate, done, elapsed }, i) => {
            const cat = categoryOf(habit.category);
            const medal = ["🥇", "🥈", "🥉"][i] || `#${i + 1}`;
            return (
              <div key={habit.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ width: 24, textAlign: "center", fontSize: i < 3 ? 18 : 12, fontWeight: 700, color: t.muted, fontFamily: "Inter, sans-serif" }}>{medal}</span>
                <span style={{ fontSize: 18 }}>{habit.emoji}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                    <span style={{ fontFamily: "Inter, sans-serif", fontWeight: 600, fontSize: 12.5, color: t.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{habit.name}</span>
                    <span style={{ fontFamily: "Inter, sans-serif", fontSize: 11, color: t.muted, flexShrink: 0, marginLeft: 8 }}>{done}/{elapsed} 天 · {rate}%</span>
                  </div>
                  <ProgressBar value={rate} color={cat.color} t={t} height={6} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: 18, padding: "16px 14px", marginTop: 14 }}>
        <div style={{ fontFamily: "Inter, sans-serif", fontWeight: 700, fontSize: 13, color: t.ink, marginBottom: 12 }}>🏆 成就徽章</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {achievements.map(({ habit, longest, unlocked, nextTier }) => {
            const cat = categoryOf(habit.category);
            const prevMin = unlocked ? unlocked.min : 0;
            const span = nextTier ? nextTier.min - prevMin : 1;
            const progress = nextTier ? Math.min(100, Math.round(((longest - prevMin) / span) * 100)) : 100;
            return (
              <div key={habit.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 22, width: 28, textAlign: "center" }}>{unlocked ? unlocked.icon : habit.emoji}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                    <span style={{ fontFamily: "Inter, sans-serif", fontWeight: 600, fontSize: 12.5, color: t.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{habit.name}</span>
                    <span style={{ fontFamily: "Inter, sans-serif", fontSize: 11, color: t.muted, flexShrink: 0, marginLeft: 8 }}>
                      {unlocked ? `${unlocked.label}` : "尚未解鎖"}{nextTier ? ` · 距 ${nextTier.icon}${nextTier.label} 還差 ${nextTier.min - longest} 天` : "（已全部解鎖）"}
                    </span>
                  </div>
                  <ProgressBar value={progress} color={unlocked ? unlocked.color : cat.color} t={t} height={6} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
function EmptyState({ onAdd, t }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", padding: "64px 24px", animation: "fade-in 0.4s ease" }}>
      <div style={{ fontSize: 46, marginBottom: 14 }}>🌱</div>
      <div style={{ fontFamily: "Fraunces, serif", fontSize: 19, fontWeight: 600, color: t.ink, marginBottom: 6 }}>還沒有任何習慣</div>
      <div style={{ fontFamily: "Inter, sans-serif", fontSize: 14, color: t.muted, marginBottom: 22, maxWidth: 240 }}>從一件小事開始，今天就種下第一顆種子。</div>
      <button onClick={onAdd} style={{ padding: "12px 22px", borderRadius: 14, border: "none", background: `linear-gradient(135deg, ${CLAY}, ${CLAY_DEEP})`, color: "#FFFCFA", fontFamily: "Inter, sans-serif", fontWeight: 700, fontSize: 14.5, cursor: "pointer", boxShadow: `0 8px 20px -6px ${CLAY_DEEP}80` }}>新增第一個習慣</button>
    </div>
  );
}

/* ---------------- App ---------------- */
export default function HabitTracker() {
  const [darkMode, setDarkMode] = useState(loadThemeFromStorage);
  const t = darkMode ? DARK : LIGHT;

  const [habits, setHabits] = useState(() => loadHabitsFromStorage([
    { id: 1, name: "喝水", emoji: "💧", category: "health", target: 7, createdAt: addDays(new Date(), -10).toISOString(), completions: new Set([toKey(new Date()), toKey(addDays(new Date(), -1)), toKey(addDays(new Date(), -2))]) },
    { id: 2, name: "閱讀 10 分鐘", emoji: "📖", category: "study", target: 5, createdAt: addDays(new Date(), -10).toISOString(), completions: new Set([toKey(addDays(new Date(), -1))]) },
    { id: 3, name: "記帳", emoji: "💰", category: "finance", target: 7, createdAt: addDays(new Date(), -10).toISOString(), completions: new Set() },
  ]));
  const [view, setView] = useState("today");
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingHabit, setEditingHabit] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [weekStart, setWeekStart] = useState(startOfWeek(new Date()));
  const [monthCursor, setMonthCursor] = useState(new Date());
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [dragId, setDragId] = useState(null);
  const [showShareCard, setShowShareCard] = useState(false);
  const lastDeletedRef = useRef(null);
  const fileInputRef = useRef(null);

  const today = new Date();
  const todayKey = toKey(today);
  const quote = QUOTES[today.getDate() % QUOTES.length];

  useEffect(() => {
    try {
      const payload = habits.map((h) => ({ ...h, completions: Array.from(h.completions) }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {}
  }, [habits]);

  useEffect(() => {
    try { localStorage.setItem(THEME_KEY, darkMode ? "dark" : "light"); } catch {}
  }, [darkMode]);

  const pushToast = useCallback((message, opts = {}) => {
    const id = toastId++;
    setToasts((prev) => [...prev, { id, message, undoable: !!opts.undoable }]);
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), opts.duration ?? 3200);
    return id;
  }, []);

  const toggle = (id, key) => {
    const prevXP = computeXP(habits);
    let newStreak = 0;
    const nextHabits = habits.map((h) => {
      if (h.id !== id) return h;
      const next = new Set(h.completions);
      if (next.has(key)) next.delete(key); else next.add(key);
      if (key === todayKey) newStreak = computeStreak(next, today);
      return { ...h, completions: next };
    });
    setHabits(nextHabits);
    const newXP = computeXP(nextHabits);
    const prevLevel = levelInfo(prevXP).level;
    const newLevel = levelInfo(newXP).level;
    if (newLevel > prevLevel) {
      pushToast(`✨ 升級了！現在是 Lv.${newLevel} ${plantStage(newLevel).emoji}`);
    } else if (key === todayKey && [7, 30, 100, 365].includes(newStreak)) {
      const b = badgeFor(newStreak);
      pushToast(`${b.icon} 連續 ${newStreak} 天，解鎖成就「${b.label}」！`);
    }
  };

  const addHabit = (data) => {
    setHabits((prev) => [...prev, { id: Date.now(), createdAt: new Date().toISOString(), completions: new Set(), ...data }]);
    pushToast(`已新增「${data.name}」`);
  };
  const saveEdit = (id, data) => {
    setHabits((prev) => prev.map((h) => (h.id === id ? { ...h, ...data } : h)));
    pushToast("已儲存變更");
  };
  const deleteHabit = (id) => {
    const habit = habits.find((h) => h.id === id);
    lastDeletedRef.current = habit;
    setHabits((prev) => prev.filter((h) => h.id !== id));
    setDetailId(null);
    pushToast(`已刪除「${habit.name}」`, { undoable: true, duration: 4500 });
  };
  const undoDelete = (toastIdToRemove) => {
    if (lastDeletedRef.current) {
      setHabits((prev) => [...prev, lastDeletedRef.current]);
      lastDeletedRef.current = null;
    }
    setToasts((prev) => prev.filter((x) => x.id !== toastIdToRemove));
  };

  const exportData = () => {
    const payload = habits.map((h) => ({ ...h, completions: Array.from(h.completions) }));
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `habits-${toKey(today)}.json`; a.click();
    URL.revokeObjectURL(url);
    pushToast("已匯出資料");
  };
  const importData = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        setHabits(parsed.map((h) => ({ ...h, completions: new Set(h.completions) })));
        pushToast("已匯入資料");
      } catch { pushToast("檔案格式不正確，匯入失敗"); }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  // drag reorder (today view only)
  const reorder = (overId) => {
    if (dragId === null || dragId === overId) return;
    setHabits((prev) => {
      const arr = [...prev];
      const from = arr.findIndex((h) => h.id === dragId);
      const to = arr.findIndex((h) => h.id === overId);
      if (from === -1 || to === -1) return prev;
      const [moved] = arr.splice(from, 1);
      arr.splice(to, 0, moved);
      return arr;
    });
  };

  const filteredHabits = useMemo(() => habits.filter((h) =>
    h.name.toLowerCase().includes(query.trim().toLowerCase()) && (!activeCategory || h.category === activeCategory)
  ), [habits, query, activeCategory]);
  const completedToday = useMemo(() => habits.filter((h) => h.completions.has(todayKey)).length, [habits, todayKey]);
  const todayPct = habits.length ? Math.round((completedToday / habits.length) * 100) : 0;
  const detailHabit = habits.find((h) => h.id === detailId);

  const xp = useMemo(() => computeXP(habits), [habits]);
  const { level, pct: levelPct } = levelInfo(xp);
  const plant = plantStage(level);

  const challenge = useMemo(() => {
    if (habits.length === 0) return null;
    const habit = habits[weekNumber(today) % habits.length];
    const ws = startOfWeek(today);
    const days = Array.from({ length: 7 }).map((_, i) => addDays(ws, i));
    const doneDays = days.filter((d) => d <= today && habit.completions.has(toKey(d))).length;
    return { habit, days, doneDays, complete: doneDays === 7 };
  }, [habits]);

  return (
    <div style={{ minHeight: "100%", background: t.bg, display: "flex", justifyContent: "center", fontFamily: "Inter, sans-serif", transition: "background 0.4s ease" }}>
      <style>{`
        ${FONT_IMPORT}
        @keyframes fade-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes sheet-up { from { transform: translateY(100%); } to { transform: translateY(0); } }
        @keyframes toast-in { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes confetti-pop { 0% { opacity: 1; transform: translate(-50%, -50%) translate(0,0) scale(0.6) rotate(0deg); } 100% { opacity: 0; transform: translate(-50%, -50%) translate(var(--tx), -60px) scale(1) rotate(var(--rot)); } }
        * { box-sizing: border-box; }
        button:focus-visible, input:focus-visible { outline: 2px solid ${CLAY}; outline-offset: 2px; }
        @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: 0.001ms !important; transition-duration: 0.001ms !important; } }
      `}</style>

      <ToastStack toasts={toasts} onUndo={undoDelete} />

      <div style={{ width: "100%", maxWidth: 460, padding: "32px 18px 100px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 18 }}>
          <div>
            <h1 style={{ fontFamily: "Fraunces, serif", fontSize: 28, fontWeight: 600, color: t.ink, margin: 0 }}>Daily</h1>
            <div style={{ fontSize: 13.5, color: t.muted, fontWeight: 500, marginTop: 4 }}>{friendlyDate(today)}</div>
            <div style={{ fontFamily: "Fraunces, serif", fontStyle: "italic", fontSize: 14, color: CLAY, marginTop: 10 }}>{quote}</div>
          </div>
          <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
            <button onClick={() => setShowShareCard(true)} aria-label="分享成就卡" style={{ border: "none", background: t.chip, borderRadius: 10, width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
              <Share2 size={15} color={t.ink} />
            </button>
            <button onClick={() => setDarkMode((v) => !v)} aria-label="切換深色模式" style={{ border: "none", background: t.chip, borderRadius: 10, width: 36, height: 36, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
              {darkMode ? <Sun size={16} color={t.ink} /> : <Moon size={16} color={t.ink} />}
            </button>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10, background: t.card, border: `1px solid ${t.border}`, borderRadius: 16, padding: "10px 14px", marginBottom: 14 }}>
          <div style={{ fontSize: 26 }}>{plant.emoji}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
              <span style={{ fontFamily: "Fraunces, serif", fontWeight: 700, fontSize: 13, color: t.ink }}>Lv.{level} · {plant.label}</span>
              <span style={{ fontFamily: "Inter, sans-serif", fontSize: 11, color: t.muted }}>{xp} XP</span>
            </div>
            <ProgressBar value={levelPct} color={AMETHYST} t={t} height={6} />
          </div>
        </div>

        {challenge && (
          <div style={{ background: `${CLAY}14`, border: `1px solid ${CLAY}33`, borderRadius: 16, padding: "12px 14px", marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <span style={{ fontFamily: "Inter, sans-serif", fontWeight: 700, fontSize: 12.5, color: t.ink }}>🎯 本週挑戰：每天完成「{challenge.habit.emoji} {challenge.habit.name}」</span>
              <span style={{ fontFamily: "Inter, sans-serif", fontWeight: 700, fontSize: 12, color: CLAY }}>{challenge.doneDays}/7</span>
            </div>
            <div style={{ display: "flex", gap: 5 }}>
              {challenge.days.map((d, i) => {
                const isFuture = d > today;
                const done = habits.length && challenge.habit.completions.has(toKey(d));
                return <div key={i} style={{ flex: 1, height: 6, borderRadius: 4, background: isFuture ? t.chip : done ? CLAY : t.borderStrong }} />;
              })}
            </div>
            {challenge.complete && <div style={{ marginTop: 8, fontFamily: "Inter, sans-serif", fontWeight: 700, fontSize: 12, color: SAGE }}>🏅 本週挑戰已達成，太棒了！</div>}
          </div>
        )}

        {habits.length > 0 && (
          <div style={{ background: t.card, border: `1px solid ${t.border}`, borderRadius: 18, padding: "14px 16px", marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
              <span style={{ fontFamily: "Inter, sans-serif", fontWeight: 600, fontSize: 13.5, color: t.ink }}>今天完成 {completedToday} / {habits.length} 個習慣</span>
              <span style={{ fontFamily: "Fraunces, serif", fontWeight: 700, fontSize: 16, color: CLAY }}>{todayPct}%</span>
            </div>
            <ProgressBar value={todayPct} color={CLAY} t={t} />
          </div>
        )}

        <div style={{ display: "flex", background: t.chip, borderRadius: 14, padding: 4, marginBottom: 16 }}>
          {[["today", "今天"], ["week", "本週"], ["month", "本月"], ["stats", "統計"]].map(([key, label]) => (
            <button key={key} onClick={() => setView(key)} style={{ flex: 1, padding: "9px 0", borderRadius: 10, border: "none", background: view === key ? t.card : "transparent", boxShadow: view === key ? "0 2px 8px rgba(0,0,0,0.12)" : "none", color: view === key ? t.ink : t.muted, fontWeight: 700, fontSize: 13, cursor: "pointer", transition: "all 0.2s ease" }}>{label}</button>
          ))}
        </div>

        {habits.length > 0 && view !== "stats" && (
          <>
            <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
              <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 8, background: t.card, border: `1px solid ${t.border}`, borderRadius: 12, padding: "9px 12px" }}>
                <Search size={15} color={t.mutedSoft} />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜尋習慣" style={{ border: "none", outline: "none", background: "transparent", fontSize: 13.5, color: t.ink, width: "100%", fontFamily: "Inter, sans-serif" }} />
              </div>
              <button onClick={exportData} aria-label="匯出資料" style={{ border: `1px solid ${t.border}`, background: t.card, borderRadius: 12, width: 40, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><Download size={15} color={t.ink} /></button>
              <button onClick={() => fileInputRef.current?.click()} aria-label="匯入資料" style={{ border: `1px solid ${t.border}`, background: t.card, borderRadius: 12, width: 40, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><Upload size={15} color={t.ink} /></button>
              <input ref={fileInputRef} type="file" accept="application/json" onChange={importData} style={{ display: "none" }} />
            </div>
            <div style={{ display: "flex", gap: 6, marginBottom: 16, overflowX: "auto", paddingBottom: 2 }}>
              <button onClick={() => setActiveCategory(null)} style={{ flexShrink: 0, padding: "6px 12px", borderRadius: 10, border: "none", background: !activeCategory ? t.ink : t.chip, color: !activeCategory ? t.card : t.muted, fontFamily: "Inter, sans-serif", fontWeight: 700, fontSize: 12, cursor: "pointer" }}>全部</button>
              {CATEGORIES.map((c) => (
                <button key={c.key} onClick={() => setActiveCategory(activeCategory === c.key ? null : c.key)} style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: 4, padding: "6px 12px", borderRadius: 10, border: "none", background: activeCategory === c.key ? `${c.color}22` : t.chip, boxShadow: activeCategory === c.key ? `inset 0 0 0 1.4px ${c.color}` : "none", color: activeCategory === c.key ? c.color : t.muted, fontFamily: "Inter, sans-serif", fontWeight: 700, fontSize: 12, cursor: "pointer" }}>
                  <span>{c.emoji}</span>{c.label}
                </button>
              ))}
            </div>
          </>
        )}

        {habits.length === 0 ? (
          <EmptyState onAdd={() => setShowAddModal(true)} t={t} />
        ) : view === "today" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 9, animation: "fade-in 0.3s ease" }}>
            {filteredHabits.length === 0 ? (
              <div style={{ textAlign: "center", color: t.muted, fontSize: 13.5, padding: "30px 0" }}>找不到符合條件的習慣</div>
            ) : (
              filteredHabits.map((h) => (
                <HabitRow
                  key={h.id} habit={h} todayKey={todayKey} onToggle={toggle} onOpenDetail={setDetailId} t={t}
                  dragProps={{
                    isDragging: dragId === h.id,
                    onDragStart: () => setDragId(h.id),
                    onDragEnd: () => setDragId(null),
                    onDragOver: (e) => e.preventDefault(),
                    onDrop: (e) => { e.preventDefault(); reorder(h.id); setDragId(null); },
                  }}
                />
              ))
            )}
          </div>
        ) : view === "week" ? (
          <WeekGrid habits={filteredHabits} weekStart={weekStart} setWeekStart={setWeekStart} t={t} />
        ) : view === "month" ? (
          <MonthGrid habits={filteredHabits} monthCursor={monthCursor} setMonthCursor={setMonthCursor} t={t} />
        ) : (
          <StatsView habits={habits} t={t} />
        )}

        <button onClick={() => setShowAddModal(true)} style={{ position: "fixed", bottom: 28, left: "50%", transform: "translateX(-50%)", display: "flex", alignItems: "center", gap: 8, padding: "14px 22px", borderRadius: 30, border: "none", background: `linear-gradient(135deg, ${CLAY}, ${CLAY_DEEP})`, color: "#FFFCFA", fontWeight: 700, fontSize: 14.5, cursor: "pointer", boxShadow: `0 10px 28px -8px ${CLAY_DEEP}99`, zIndex: 30 }}>
          <Plus size={17} strokeWidth={2.6} />新增習慣
        </button>
      </div>

      {showAddModal && <HabitFormModal onClose={() => setShowAddModal(false)} onSave={addHabit} t={t} />}
      {editingHabit && <HabitFormModal initial={editingHabit} onClose={() => setEditingHabit(null)} onSave={(data) => saveEdit(editingHabit.id, data)} t={t} />}
      {detailHabit && !editingHabit && <HabitDetailSheet habit={detailHabit} onClose={() => setDetailId(null)} onEdit={() => setEditingHabit(detailHabit)} onDelete={() => deleteHabit(detailHabit.id)} t={t} />}
      {showShareCard && <ShareCardModal habits={habits} level={level} xp={xp} plant={plant} onClose={() => setShowShareCard(false)} t={t} />}
    </div>
  );
}
