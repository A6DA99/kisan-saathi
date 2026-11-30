import React, { useEffect, useMemo, useRef, useState } from "react";
import { beginRecording } from "./audio.js";
import { chooseBestVoice, speechReady } from "./speech.js";

const API = "";

const COPY = {
  hi: {
    title: "किसान साथी",
    subtitle: "बोलिए, खेती का जवाब सुनिए",
    demo: "डेमो डेटा",
    tap: "बोलने के लिए दबाएँ",
    listening: "सुन रहा हूँ…",
    thinking: "जानकारी देख रहा हूँ…",
    schemes: "सरकारी योजनाएँ",
    crops: "फसल सलाह",
    mandi: "मंडी भाव",
    welcome: "नमस्ते राम जी। योजना, फसल सलाह या मंडी भाव—क्या जानना चाहते हैं?",
    retry: "आवाज़ साफ नहीं आई। कृपया फिर बोलें।",
    fallback: "दो बार आवाज़ समझ नहीं आई। नीचे से एक विकल्प चुनें।",
    profile: "मेरी जानकारी",
    human: "व्यक्ति से बात करें",
    save: "सहमति देकर सहेजें",
    delete: "मेरा डेटा मिटाएँ",
    cancel: "बंद करें",
    name: "नाम",
    district: "जिला",
    crop: "फसल",
    land: "जमीन, एकड़",
    consent: "मैं इस डेमो सत्र में यह जानकारी सहेजने की सहमति देता हूँ।",
    keyboard: "टाइप करके पूछें",
    send: "भेजें",
    offline: "ऑफलाइन",
    online: "ऑनलाइन",
    source: "स्रोत",
    alertSaved: "सहेजा गया भाव अलर्ट",
  },
  en: {
    title: "Kisan Saathi",
    subtitle: "Speak a question, hear clear guidance",
    demo: "Demo data",
    tap: "Tap to speak",
    listening: "Listening…",
    thinking: "Checking information…",
    schemes: "Government schemes",
    crops: "Crop advice",
    mandi: "Mandi prices",
    welcome: "Hello Ram. Do you need scheme eligibility, crop advice, or mandi prices?",
    retry: "I could not hear that clearly. Please try again.",
    fallback: "I could not understand twice. Choose one of the options below.",
    profile: "My profile",
    human: "Talk to a person",
    save: "Consent and save",
    delete: "Delete my data",
    cancel: "Close",
    name: "Name",
    district: "District",
    crop: "Crop",
    land: "Land, acres",
    consent: "I consent to saving this information for this demo session.",
    keyboard: "Type a question",
    send: "Send",
    offline: "Offline",
    online: "Online",
    source: "Source",
    alertSaved: "Saved price alert",
  },
};
COPY.bho = { ...COPY.hi, subtitle: "बोलीं, खेती के जवाब सुनीं", welcome: "राम जी प्रणाम। योजना, फसल सलाह भा मंडी भाव—का जाने के बा?", tap: "बोले खातिर दबाईं", listening: "सुनत बानी…" };
const localized = (value, language) => value[language === "bho" ? "hi" : language];

const FEATURES = [
  { intent: "scheme_eligibility", icon: "◈", key: "schemes", text: { hi: "मेरे लिए कौन सी योजना है?", en: "Which schemes fit me?" } },
  { intent: "crop_advice", icon: "⌁", key: "crops", text: { hi: "आज फसल की क्या सलाह है?", en: "What crop advice applies today?" } },
  { intent: "mandi_price", icon: "₹", key: "mandi", text: { hi: "गेहूँ का मंडी भाव बताएं", en: "Tell me the wheat mandi price" } },
];

function makeSessionId() {
  const stored = localStorage.getItem("kisan-session");
  if (stored) return stored;
  const id = "demo-ram-" + Math.random().toString(36).slice(2, 8);
  localStorage.setItem("kisan-session", id);
  return id;
}

function SourceChips({ sources = [], label }) {
  if (!sources.length) return null;
  return (
    <div className="sources" aria-label={label}>
      {sources.map((source, index) => (
        <a key={`${source.url}-${index}`} href={source.url} target="_blank" rel="noreferrer" className="source-chip">
          <span className="source-dot" />{source.label}{source.mock ? " · demo" : ""}
        </a>
      ))}
    </div>
  );
}

function ProfileSheet({ language, profile, onClose, onSave, onDelete }) {
  const c = COPY[language];
  const [draft, setDraft] = useState({ name: "राम", district: "Hardoi", crop: "wheat", land_acres: 2.5, ...profile });
  const [consent, setConsent] = useState(Boolean(profile.consent));
  const update = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  return (
    <div className="sheet-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="profile-sheet" role="dialog" aria-modal="true" aria-label={c.profile}>
        <div className="sheet-grip" />
        <div className="sheet-title-row"><div><span className="eyebrow">PROFILE</span><h2>{c.profile}</h2></div><button className="icon-button" onClick={onClose} aria-label={c.cancel}>×</button></div>
        <div className="profile-grid">
          <label><span>{c.name}</span><input value={draft.name || ""} onChange={(e) => update("name", e.target.value)} /></label>
          <label><span>{c.district}</span><input value={draft.district || ""} onChange={(e) => update("district", e.target.value)} /></label>
          <label><span>{c.crop}</span><select value={draft.crop || "wheat"} onChange={(e) => update("crop", e.target.value)}><option value="wheat">Wheat / गेहूँ</option><option value="mustard">Mustard / सरसों</option><option value="chickpea">Chickpea / चना</option><option value="potato">Potato / आलू</option></select></label>
          <label><span>{c.land}</span><input type="number" min="0" step="0.1" value={draft.land_acres || ""} onChange={(e) => update("land_acres", Number(e.target.value))} /></label>
        </div>
        <label className="consent-row"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /><span>{c.consent}</span></label>
        <button className="primary-button" disabled={!consent} onClick={() => onSave({ ...draft, consent: true })}>{c.save}</button>
        <button className="danger-link" onClick={onDelete}>{c.delete}</button>
      </section>
    </div>
  );
}

function Admin() {
  const [tickets, setTickets] = useState([]);
  useEffect(() => { fetch("/api/admin/tickets").then((r) => r.json()).then((data) => setTickets(data.tickets || [])).catch(() => {}); }, []);
  return (
    <main className="admin-page">
      <a className="back-link" href="/">← Kisan Saathi</a>
      <span className="eyebrow">HELP DESK</span><h1>Farmer support queue</h1>
      <p>Demo tickets created when a farmer asks to speak with a person.</p>
      <div className="ticket-list">
        {tickets.length ? tickets.map((ticket) => <article className="ticket" key={ticket.id}><div><strong>{ticket.id}</strong><span className="ticket-status">{ticket.status}</span></div><h2>{ticket.name}</h2><p>{ticket.district} · {ticket.crop}</p><time>{new Date(ticket.created_at).toLocaleString()}</time></article>) : <div className="empty-state">No help tickets yet. Create one from the main voice assistant.</div>}
      </div>
    </main>
  );
}

export default function App() {
  if (window.location.pathname === "/admin") return <Admin />;
  const [language, setLanguage] = useState("hi");
  const [sessionId, setSessionId] = useState(makeSessionId);
  const [profile, setProfile] = useState({ name: "राम", district: "Hardoi", crop: "wheat", land_acres: 2.5, consent: true });
  const [messages, setMessages] = useState([]);
  const [state, setState] = useState("idle");
  const [failures, setFailures] = useState(0);
  const [profileOpen, setProfileOpen] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const [typed, setTyped] = useState("");
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [notifications, setNotifications] = useState(() => { try { return JSON.parse(localStorage.getItem("kisan-notifications") || "[]"); } catch { return []; } });
  const recognitionRef = useRef(null);
  const recorderRef = useRef(null);
  const transcriptRef = useRef(null);
  const voicesRef = useRef([]);
  const c = COPY[language];

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/session/${encodeURIComponent(sessionId)}`)
      .then((response) => response.json())
      .then((session) => {
        if (cancelled) return;
        setProfile(session.profile || profile);
        const restored = (session.history || []).flatMap((turn) => [
          { id: `history-user-${turn.id}`, role: "user", text: turn.user },
          { id: `history-assistant-${turn.id}`, role: "assistant", text: turn.assistant, sources: turn.sources || [], intent: turn.intent },
        ]);
        setMessages(restored.length ? restored : [{ id: "welcome", role: "assistant", text: COPY[language].welcome, sources: [] }]);
        setSessionLoaded(true);
      })
      .catch(() => {
        if (!cancelled) {
          setMessages([{ id: "welcome", role: "assistant", text: COPY[language].welcome, sources: [] }]);
          setSessionLoaded(true);
        }
      });
    return () => { cancelled = true; };
  }, [sessionId]);
  useEffect(() => {
    if (!sessionLoaded) return;
    setMessages((current) => current.length === 1 && current[0].id === "welcome"
      ? [{ id: "welcome", role: "assistant", text: c.welcome, sources: [] }]
      : current);
  }, [language, sessionLoaded]);
  useEffect(() => {
    const panel = transcriptRef.current;
    if (panel) panel.scrollTo({ top: panel.scrollHeight, behavior: "smooth" });
  }, [messages, state]);
  useEffect(() => {
    const on = () => setOnline(true); const off = () => setOnline(false);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);
  useEffect(() => {
    if (!("speechSynthesis" in window)) return undefined;
    const loadVoices = () => { voicesRef.current = window.speechSynthesis.getVoices(); };
    loadVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", loadVoices);
    return () => window.speechSynthesis.removeEventListener?.("voiceschanged", loadVoices);
  }, []);

  const speechSupported = useMemo(() => Boolean(window.SpeechRecognition || window.webkitSpeechRecognition), []);
  const speak = (text, audioUrl) => {
    if (!("speechSynthesis" in window)) { if(audioUrl) new Audio(audioUrl).play().catch(()=>{}); return; }
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(speechReady(text, language));
    utterance.lang = language === "en" ? "en-IN" : "hi-IN";
    const selectedVoice = chooseBestVoice(voicesRef.current, language);
    if (selectedVoice) utterance.voice = selectedVoice;
    utterance.rate = language === "en" ? 0.94 : language === "bho" ? 0.84 : 0.87;
    utterance.pitch = language === "en" ? 1 : 1.03;
    utterance.volume = 1;
    speechSynthesis.speak(utterance);
  };

  async function sendMessage(text, intent, audio) {
    if (!text && !intent) return;
    const userText = text || localized(FEATURES.find((item) => item.intent === intent)?.text || {}, language) || intent;
    setMessages((current) => [...current, { id: crypto.randomUUID(), role: "user", text: userText }]);
    setState("thinking");
    try {
      const response = await fetch(`${API}/converse`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session_id: sessionId, text: userText, intent, language, profile, audio }) });
      if (!response.ok) throw new Error("Request failed");
      const result = await response.json();
      setProfile(result.profile || profile);
      setMessages((current) => [...current, { id: crypto.randomUUID(), role: "assistant", text: result.reply_text, sources: result.sources || [], intent: result.intent }]);
      if(profile.consent) localStorage.setItem(`kisan-recent-${result.intent}`, JSON.stringify({text:result.reply_text,sources:result.sources||[],at:Date.now()}));
      if(result.intent === "price_alert") { const next=[{id:crypto.randomUUID(),text:result.reply_text,at:Date.now()},...notifications].slice(0,5); setNotifications(next); localStorage.setItem("kisan-notifications",JSON.stringify(next)); }
      if(result.intent === "price_alert" && "Notification" in window && Notification.permission === "granted") new Notification(c.title,{body:result.reply_text});
      setFailures(0);
      speak(result.reply_text, result.reply_audio);
    } catch {
      const cached = intent && localStorage.getItem(`kisan-recent-${intent}`); const saved = cached ? JSON.parse(cached) : null;
      const reply = saved?.text || (language === "en" ? "The connection is unavailable. Please try again when the network returns." : "अभी कनेक्शन नहीं है। नेटवर्क आने पर फिर कोशिश करें।");
      setMessages((current) => [...current, { id: crypto.randomUUID(), role: "assistant", text: reply, sources: [] }]);
      speak(reply);
    } finally { setState("idle"); }
  }

  async function startListening() {
    if (state !== "idle") return;
    if (!speechSupported) { setFailures(2); return; }
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (window.MediaRecorder && navigator.mediaDevices?.getUserMedia) try { recorderRef.current = await beginRecording(); } catch { recorderRef.current = null; }
    const recognition = new Recognition();
    recognitionRef.current = recognition;
    recognition.lang = language === "en" ? "en-IN" : "hi-IN";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => setState("listening");
    recognition.onresult = async (event) => {
      const result = event.results[0][0];
      if (result.confidence > 0 && result.confidence < 0.55) {
        recognition.onerror();
        return;
      }
      const activeRecorder = recorderRef.current; recorderRef.current = null;
      const audio = activeRecorder ? await activeRecorder.stop().catch(()=>null) : null;
      sendMessage(result.transcript, undefined, audio);
    };
    recognition.onerror = () => {
      recorderRef.current?.cancel(); recorderRef.current=null;
      const next = failures + 1; setFailures(next); setState("idle");
      const reply = next >= 2 ? c.fallback : c.retry;
      setMessages((current) => [...current, { id: crypto.randomUUID(), role: "assistant", text: reply, sources: [] }]);
      speak(reply);
    };
    recognition.onend = () => { recorderRef.current?.cancel(); recorderRef.current = null; setState((current) => current === "listening" ? "idle" : current); };
    recognition.start();
  }

  async function saveProfile(next) {
    const response = await fetch(`/api/profile/${encodeURIComponent(sessionId)}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) });
    if (response.ok) setProfile(await response.json());
    setProfileOpen(false);
  }

  async function deleteProfile() {
    await fetch(`/api/profile/${encodeURIComponent(sessionId)}`, { method: "DELETE" });
    Object.keys(localStorage).filter((key) => key.startsWith("kisan-recent-") || key === "kisan-notifications").forEach((key) => localStorage.removeItem(key));
    setNotifications([]);
    localStorage.removeItem("kisan-session");
    const nextSessionId = "demo-ram-" + Math.random().toString(36).slice(2, 8);
    localStorage.setItem("kisan-session", nextSessionId);
    setSessionId(nextSessionId);
    setProfile({ consent: false }); setProfileOpen(false);
    const reply = language === "hi" ? "आपका डेमो प्रोफाइल और सत्र डेटा मिटा दिया गया है।" : "Your demo profile and session data have been deleted.";
    setMessages((current) => [...current, { id: crypto.randomUUID(), role: "assistant", text: reply, sources: [] }]);
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Kisan Saathi home"><span className="brand-mark">क</span><span><strong>{c.title}</strong><small>{c.subtitle}</small></span></a>
        <div className="header-actions">
          <span className={`network ${online ? "is-online" : ""}`}><i />{online ? c.online : c.offline}</span>
          <div className="language-toggle" aria-label="Language"><button className={language === "hi" ? "active" : ""} onClick={() => setLanguage("hi")}>हिं</button><button className={language === "bho" ? "active" : ""} onClick={() => setLanguage("bho")}>भो</button><button className={language === "en" ? "active" : ""} onClick={() => setLanguage("en")}>EN</button></div>
          <button className="profile-chip" onClick={() => setProfileOpen(true)}><span>{profile.name?.[0] || "क"}</span>{c.profile}</button>
        </div>
      </header>

      <main className="main-layout">
        <section className="conversation-panel">
          <div className="conversation-heading"><div><span className="live-dot" />VOICE ASSISTANT</div><span className="demo-badge">{c.demo} · 30 Nov</span></div>
          {notifications.length > 0 && <div className="alert-banner"><span><strong>{c.alertSaved}</strong>{notifications[0].text}</span><button onClick={() => { const next=notifications.slice(1); setNotifications(next); localStorage.setItem("kisan-notifications",JSON.stringify(next)); }} aria-label={c.cancel}>×</button></div>}
          <div className="transcript" aria-live="polite" ref={transcriptRef}>
            {messages.map((message) => (
              <article key={message.id} className={`message ${message.role}`}>
                {message.role === "assistant" && <div className="avatar">क</div>}
                <div className="message-content"><p>{message.text}</p><SourceChips sources={message.sources} label={c.source} /></div>
              </article>
            ))}
            {state === "thinking" && <article className="message assistant"><div className="avatar">क</div><div className="typing"><i /><i /><i /><span>{c.thinking}</span></div></article>}
          </div>
        </section>

        <aside className="control-panel">
          <div className="mic-zone">
            <div className={`voice-rings ${state === "listening" ? "active" : ""}`}>
              <button className={`mic-button ${state}`} onClick={startListening} disabled={state === "thinking"} aria-label={state === "listening" ? c.listening : c.tap}>
                <svg viewBox="0 0 40 40" aria-hidden="true"><rect x="14" y="4" width="12" height="21" rx="6"/><path d="M9 19a11 11 0 0 0 22 0M20 30v6M14 36h12"/></svg>
              </button>
            </div>
            <strong>{state === "listening" ? c.listening : c.tap}</strong>
            <span className="voice-hint">{speechSupported ? (language === "hi" ? "हिंदी या Hinglish में बोलें" : "Speak in English or Hinglish") : (language === "hi" ? "इस ब्राउज़र में आवाज़ उपलब्ध नहीं है" : "Voice is unavailable in this browser")}</span>
          </div>

          <div className="feature-grid">
            {FEATURES.map((feature) => <button key={feature.intent} onClick={async () => { if(feature.intent==="mandi_price" && "Notification" in window && Notification.permission==="default") await Notification.requestPermission(); sendMessage(localized(feature.text,language), feature.intent); }}><span className="feature-icon">{feature.icon}</span><strong>{c[feature.key]}</strong><small>{localized(feature.text,language)}</small></button>)}
          </div>

          <button className="human-button" onClick={() => sendMessage(language === "hi" ? "मुझे किसी व्यक्ति से बात करनी है" : "I want to talk to a person", "human_help")}><span>☎</span>{c.human}<i>→</i></button>
          <button className="keyboard-toggle" onClick={() => setShowKeyboard((value) => !value)}>{c.keyboard}</button>
          {showKeyboard && <form className="text-fallback" onSubmit={(event) => { event.preventDefault(); sendMessage(typed); setTyped(""); }}><input value={typed} onChange={(event) => setTyped(event.target.value)} placeholder={c.keyboard} /><button>{c.send}</button></form>}
          <a className="admin-link" href="/admin">Demo help desk ↗</a>
        </aside>
      </main>
      <footer><span>KISAN SAATHI · HACKATHON MVP</span><span>Sources: Government of India · ICAR · IMD · Agmarknet</span></footer>
      {profileOpen && <ProfileSheet language={language} profile={profile} onClose={() => setProfileOpen(false)} onSave={saveProfile} onDelete={deleteProfile} />}
    </div>
  );
}
