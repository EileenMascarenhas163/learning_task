import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { API_ROOT, refreshAccessToken, state, updateState } from '../state.js';

const STARTER_PROMPTS = [
  'Where is my latest order?',
  'What is your return & refund policy?',
  'I need help with a shipment',
];

function createSessionId() {
  return `sess-${Math.random().toString(36).slice(2, 10)}`;
}

async function fetchSupportStream(bodyPayload, retried = false) {
  const response = await fetch(`${API_ROOT}/api/v1/support/chat/stream`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
    },
    body: JSON.stringify(bodyPayload),
  });

  if (response.status === 401 && !retried) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      return fetchSupportStream(bodyPayload, true);
    }
    updateState({ user: null, token: '', activeView: 'dashboard' });
    throw new Error('Session expired');
  }

  if (!response.ok || !response.body) {
    throw new Error(`Support request failed (${response.status})`);
  }
  return response;
}

export function SupportChatWidget() {
  const { appState, supportChatOpen, setSupportChatOpen } = useApp();
  const [sessionId, setSessionId] = useState(() => createSessionId());
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const listEndRef = useRef(null);

  const customerId = appState.user?.customer_id || '';

  useEffect(() => {
    if (supportChatOpen) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, sending, supportChatOpen]);

  const sendMessage = async (textOverride) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;

    const historyPayload = messages
      .filter((m) => !m.isError && m.message)
      .map((m) => ({
        role: m.role,
        message: m.message,
      }));

    const userEntry = { id: `${Date.now()}-u`, role: 'user', message: text };
    const assistantId = `${Date.now()}-a`;
    const assistantPlaceholder = { id: assistantId, role: 'assistant', message: '' };

    setMessages((prev) => [...prev, userEntry, assistantPlaceholder]);
    if (textOverride === undefined) setInput('');
    setErrorMsg('');
    setSending(true);

    try {
      const response = await fetchSupportStream({
        customer_id: customerId,
        session_id: sessionId,
        message: text,
        history: historyPayload,
      });

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let sseBuffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        sseBuffer += decoder.decode(value, { stream: true });
        const events = sseBuffer.split('\n\n');
        sseBuffer = events.pop() || '';

        for (const rawEvent of events) {
          const line = rawEvent
            .split('\n')
            .find((l) => l.startsWith('data:'));
          if (!line) continue;

          const parsed = JSON.parse(line.slice(5).trim());
          if (parsed.type === 'chunk' && parsed.content) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, message: m.message + parsed.content } : m
              )
            );
          } else if (parsed.type === 'done') {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      message: m.message || 'Your request has been processed.',
                      escalated: Boolean(parsed.escalated),
                      ticket_id: parsed.ticket_id || null,
                    }
                  : m
              )
            );
          }
        }
      }
    } catch (err) {
      setErrorMsg(err.message || 'Unable to reach the support assistant.');
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                message: 'Sorry, I could not connect to the support agent right now. Please try again in a moment.',
                isError: true,
              }
            : m
        )
      );
    } finally {
      setSending(false);
    }
  };

  const handleNewChat = () => {
    setSessionId(createSessionId());
    setMessages([]);
    setErrorMsg('');
  };

  return (
    <>
      {supportChatOpen && (
        <section
          aria-label="Customer Support AI Assistant"
          style={{
            position: 'fixed',
            bottom: '84px',
            right: '24px',
            zIndex: 9000,
            width: 'min(390px, calc(100vw - 32px))',
            height: 'min(520px, 75vh)',
            backgroundColor: '#ffffff',
            borderRadius: '16px',
            border: '1px solid #e2e8f0',
            boxShadow: '0 20px 45px -10px rgba(15, 23, 42, 0.25)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* Header */}
          <div
            style={{
              padding: '14px 16px',
              background: 'linear-gradient(135deg, #4f46e5 0%, #2563eb 100%)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '9999px',
                  backgroundColor: 'rgba(255,255,255,0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 8V4H8" />
                  <rect width="16" height="12" x="4" y="8" rx="2" />
                  <path d="M2 14h2M20 14h2M15 13v2M9 13v2" />
                </svg>
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '14px', fontWeight: 700, lineHeight: 1.2 }}>Customer Support AI</div>
                <div style={{ fontSize: '11px', color: '#e0e7ff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '9999px', backgroundColor: '#6ee7b7', display: 'inline-block' }} />
                  <span>Online &bull; RetailCo Assistant</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleNewChat}
                  style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    padding: '4px 8px',
                    borderRadius: '6px',
                    backgroundColor: 'rgba(255,255,255,0.18)',
                    color: '#ffffff',
                  }}
                >
                  New Chat
                </button>
              )}
              <button
                type="button"
                onClick={() => setSupportChatOpen(false)}
                aria-label="Close support chat"
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: 'rgba(255,255,255,0.15)',
                  color: '#ffffff',
                  fontSize: '18px',
                  lineHeight: 1,
                }}
              >
                &times;
              </button>
            </div>
          </div>

          {/* Messages */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '14px', backgroundColor: '#f8fafc', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {messages.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '16px 8px' }}>
                <p style={{ fontSize: '14px', fontWeight: 700, color: '#1e293b', margin: '0 0 4px 0' }}>
                  How can I help you today?
                </p>
                <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 14px 0' }}>
                  Ask about your orders, shipments, returns, or create a support ticket.
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      style={{
                        textAlign: 'left',
                        fontSize: '12px',
                        fontWeight: 600,
                        color: '#334155',
                        backgroundColor: '#ffffff',
                        border: '1px solid #e2e8f0',
                        borderRadius: '10px',
                        padding: '9px 12px',
                      }}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                const showThinking = !isUser && !msg.message && sending;
                return (
                  <div key={msg.id} style={{ display: 'flex', flexDirection: 'column', alignItems: isUser ? 'flex-end' : 'flex-start' }}>
                    <div
                      style={{
                        maxWidth: '85%',
                        borderRadius: '14px',
                        padding: '10px 13px',
                        fontSize: '13px',
                        lineHeight: 1.45,
                        whiteSpace: 'pre-wrap',
                        backgroundColor: isUser ? '#4f46e5' : msg.isError ? '#fef2f2' : '#ffffff',
                        color: isUser ? '#ffffff' : msg.isError ? '#b91c1c' : '#1e293b',
                        border: isUser ? 'none' : msg.isError ? '1px solid #fecaca' : '1px solid #e2e8f0',
                      }}
                    >
                      {showThinking ? 'Thinking...' : msg.message}
                    </div>

                    {!isUser && (msg.escalated || msg.ticket_id) && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '4px', maxWidth: '85%' }}>
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: 600,
                            padding: '2px 8px',
                            borderRadius: '9999px',
                            backgroundColor: '#fffbeb',
                            color: '#92400e',
                            border: '1px solid #fde68a',
                          }}
                        >
                          {msg.ticket_id ? `Ticket #${msg.ticket_id}` : 'Escalated to Support'}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
            <div ref={listEndRef} />
          </div>

          {errorMsg && (
            <div style={{ padding: '6px 12px', backgroundColor: '#fef2f2', borderTop: '1px solid #fee2e2', fontSize: '11px', color: '#dc2626' }}>
              {errorMsg}
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            style={{
              padding: '10px',
              backgroundColor: '#ffffff',
              borderTop: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about an order, refund, or policy..."
              disabled={sending}
              style={{
                flex: 1,
                fontSize: '13px',
                padding: '8px 12px',
                borderRadius: '10px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#f8fafc',
                color: '#0f172a',
                outline: 'none',
              }}
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              style={{
                padding: '8px 14px',
                borderRadius: '10px',
                backgroundColor: '#4f46e5',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: 700,
                opacity: sending || !input.trim() ? 0.5 : 1,
              }}
            >
              Send
            </button>
          </form>
        </section>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setSupportChatOpen((prev) => !prev)}
        aria-label={supportChatOpen ? 'Close Customer Support AI' : 'Open Customer Support AI'}
        style={{
          position: 'fixed',
          bottom: '20px',
          right: '24px',
          zIndex: 9000,
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '11px 18px',
          borderRadius: '9999px',
          background: 'linear-gradient(135deg, #4f46e5 0%, #2563eb 100%)',
          color: '#ffffff',
          fontWeight: 700,
          fontSize: '13px',
          boxShadow: '0 10px 25px -5px rgba(79, 70, 229, 0.5)',
        }}
      >
        {supportChatOpen ? (
          <>
            <span style={{ fontSize: '16px', lineHeight: 1 }}>&times;</span>
            <span>Close Support</span>
          </>
        ) : (
          <>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <span>Support AI</span>
          </>
        )}
      </button>
    </>
  );
}
