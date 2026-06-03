import React, { useState, useRef, useEffect, useCallback } from 'react';
import '../assets/Chatbot.css';
import { sendChatMessage } from '../services/api';

const SUGGESTIONS = [
  'Apa saja tanda gejala Bersihan Jalan Napas Tidak Efektif?',
  'Jelaskan intervensi untuk Nyeri Akut menurut SIKI',
  'Apa kriteria hasil SLKI untuk Defisit Nutrisi?',
  'Bagaimana format penulisan diagnosis keperawatan SDKI?',
  'Sebutkan faktor risiko infeksi menurut SDKI',
];

const Chatbot = () => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const buildHistory = () => {
    return messages
      .filter(m => m.role === 'user' || m.role === 'assistant')
      .map(m => ({ role: m.role, content: m.content }));
  };

  const sendMessage = async (text) => {
    const userMsg = text || input.trim();
    if (!userMsg || isStreaming) return;

    setInput('');
    setIsStreaming(true);

    const history = buildHistory();

    // Tambah pesan user
    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);

    // Tambah placeholder untuk assistant
    const assistantId = Date.now();
    setMessages(prev => [...prev, {
      role: 'assistant',
      content: '',
      id: assistantId,
      sources: [],
      isStreaming: true,
    }]);

    try {
      await sendChatMessage(
        userMsg,
        history,
        // onChunk
        (chunk) => {
          setMessages(prev => prev.map(m =>
            m.id === assistantId
              ? { ...m, content: m.content + chunk }
              : m
          ));
        },
        // onSources
        (sources) => {
          setMessages(prev => prev.map(m =>
            m.id === assistantId
              ? { ...m, sources }
              : m
          ));
        },
        // onDone
        () => {
          setMessages(prev => prev.map(m =>
            m.id === assistantId
              ? { ...m, isStreaming: false }
              : m
          ));
          setIsStreaming(false);
        },
        // onError
        (error) => {
          setMessages(prev => prev.map(m =>
            m.id === assistantId
              ? { ...m, content: `⚠️ ${error}`, isStreaming: false }
              : m
          ));
          setIsStreaming(false);
        }
      );
    } catch (err) {
      setMessages(prev => prev.map(m =>
        m.id === assistantId
          ? { ...m, content: `⚠️ ${err.message}`, isStreaming: false }
          : m
      ));
      setIsStreaming(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const clearChat = () => {
    setMessages([]);
    inputRef.current?.focus();
  };

  return (
    <div className="cb-page">
      <div className="cb-header-row">
        <div>
          <h2 className="cb-title">NurseCare AI Chatbot</h2>
          <p className="cb-subtitle">Tanya jawab seputar SDKI, SLKI, SIKI & Asuhan Keperawatan</p>
        </div>
        {messages.length > 0 && (
          <button className="cb-btn cb-btn--outline" onClick={clearChat}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
            </svg>
            Hapus Chat
          </button>
        )}
      </div>

      <div className="cb-container">
        <div className="cb-messages">
          {messages.length === 0 && (
            <div className="cb-empty">
              <div className="cb-empty-icon">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
                </svg>
              </div>
              <h3>Ada yang bisa saya bantu?</h3>
              <p>Tanyakan apa saja seputar standar keperawatan Indonesia (SDKI/SLKI/SIKI) dan asuhan keperawatan.</p>
              <div className="cb-suggestions">
                {SUGGESTIONS.map((s, i) => (
                  <button key={i} className="cb-suggestion" onClick={() => sendMessage(s)}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg, i) => (
            <div key={i} className={`cb-message cb-message--${msg.role}`}>
              <div className="cb-avatar">
                {msg.role === 'user' ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 4-6 8-6s8 2 8 6"/></svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a4 4 0 014 4v2a4 4 0 01-8 0V6a4 4 0 014-4z"/><path d="M18 14h.5a2.5 2.5 0 010 5H18"/><path d="M6 14h-.5a2.5 2.5 0 000 5H6"/><rect x="7" y="12" width="10" height="8" rx="2"/></svg>
                )}
              </div>
              <div className="cb-bubble">
                <div className="cb-name">{msg.role === 'user' ? 'Anda' : 'NurseCare AI'}</div>
                <div className="cb-text">
                  {msg.content || (msg.isStreaming ? <span className="cb-typing">Mengetik...</span> : '')}
                </div>
                {msg.sources && msg.sources.length > 0 && (
                  <div className="cb-sources">
                    <span className="cb-sources-label">📚 Referensi:</span>
                    {msg.sources.map((s, j) => (
                      <span key={j} className="cb-source-tag">
                        {s.diagnosis_code ? `${s.diagnosis_code} ${s.diagnosis_name}` : s.id}
                        <span className="cb-source-score">{Math.round(s.score * 100)}%</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        <div className="cb-input-area">
          <textarea
            ref={inputRef}
            className="cb-input"
            placeholder="Ketik pertanyaan Anda tentang keperawatan..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            disabled={isStreaming}
          />
          <button
            className="cb-send"
            onClick={() => sendMessage()}
            disabled={!input.trim() || isStreaming}
          >
            {isStreaming ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="cb-spin">
                <circle cx="12" cy="12" r="10" strokeDasharray="32" strokeDashoffset="12" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Chatbot;
