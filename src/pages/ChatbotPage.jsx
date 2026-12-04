import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useFarmData } from "../context/useFarmData";
import { useLanguage } from "../i18n/LanguageContext";
import { speakFarmIntro } from "../utils/farmVoiceScript";
import "./AppPages.css";

export default function ChatbotPage() {
  const { user } = useAuth();
  const { apiHealth, weather, plots } = useFarmData();
  const { lang, t } = useLanguage();
  const c = t.chatbot;

  const [messages, setMessages] = useState([{ sender: "bot", text: c.greeting }]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);

  const sendMessage = async (text) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const nextHistory = [...messages, { sender: "user", text: trimmed }];
    setMessages(nextHistory);
    setInput("");
    setSending(true);

    try {
      const cropsSummary = plots.map((p) => `${p.name}: ${p.crop} (${p.moisture}% moisture)`).join(", ");
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          history: messages,
          lang: lang || "en",
          farmContext: {
            location: user?.location,
            temp: weather?.current?.temp,
            humidity: weather?.current?.humidity,
            rainProb: weather?.current?.rainProb,
            cropsSummary,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || `Error ${res.status}`);
      }
      setMessages((prev) => [...prev, { sender: "bot", text: data.reply }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { sender: "bot", text: `⚠️ ${err.message}` },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleVoiceInput = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return;
    const recognition = new SpeechRec();
    recognition.lang = lang === "hi" ? "hi-IN" : "en-IN";
    recognition.interimResults = false;
    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognition.onresult = (evt) => {
      const transcript = evt.results?.[0]?.[0]?.transcript || "";
      if (transcript) setInput(transcript);
    };
    recognition.start();
  };

  const speakText = (text) => {
    speakFarmIntro({ script: text, lang: lang || "hi" });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  const voiceSupported = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const samples = [c.sampleQ1, c.sampleQ2, c.sampleQ3];

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">{c.title}</h1>
          <p className="page-subtitle">{c.subtitle}</p>
        </div>
        <span className="badge badge-green">🏛️ {c.schemes}</span>
      </div>

      {!apiHealth.aiConfigured && (
        <div className="alert-banner warn setup-banner">
          <span>⚠️ {c.noKeyNotice}</span>
          <Link to="/app/settings" className="btn btn-outline btn-compact">
            {t.sidebar.configureApi}
          </Link>
        </div>
      )}

      <div className="card chat-shell">
        <div className="sample-chips">
          {samples.map((q) => (
            <button key={q} type="button" className="btn btn-outline" onClick={() => sendMessage(q)}>
              {q}
            </button>
          ))}
        </div>

        <div className="chat-messages">
          {messages.map((msg, i) => (
            <div key={i} className={`chat-bubble ${msg.sender}`}>
              <p>{msg.text}</p>
              {msg.sender === "bot" && (
                <button
                  type="button"
                  className="speak-btn"
                  onClick={() => speakText(msg.text)}
                  title={c.speakReply}
                >
                  🔊 {c.speakReply}
                </button>
              )}
            </div>
          ))}
        </div>

        <form className="chat-input-row" onSubmit={handleSubmit}>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={c.placeholder}
          />
          {voiceSupported && (
            <button type="button" className="btn btn-outline" onClick={handleVoiceInput}>
              {listening ? `🎙️ ${c.voiceListening}` : `🎤 ${c.voiceStart}`}
            </button>
          )}
          <button type="submit" className="btn btn-primary" disabled={sending}>
            {sending ? "..." : c.send}
          </button>
        </form>
      </div>
    </div>
  );
}
