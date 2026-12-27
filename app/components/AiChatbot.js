'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import ProductImage from './catalog/ProductImage';
import {
  buildWhatsAppUrl,
  formatINR,
  getPublicWhatsAppNumber,
  getUnitPrice,
} from '@/app/lib/commerce.mjs';

export default function AiChatbot({ isRetail = false }) {
  const mode = isRetail ? 'retail' : 'wholesale';
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [isThinking, setIsThinking] = useState(false);

  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);
  const nextMsgIdRef = useRef(0);

  const greeting = {
    id: 'greeting',
    sender: 'bot',
    text: isRetail
      ? 'Welcome to KTC Fashion Concierge. Ask about designs, fabrics, sizing, GST, or delivery in English or Hinglish.'
      : 'Welcome to Kamakhya Trading Co Trade Desk. Ask about wholesale rates, MOQs, Sep 2025 GST slabs, or dispatch in English or Hinglish.',
  };

  const displayMessages = messages.length ? messages : [greeting];

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [displayMessages.length, isOpen]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort?.();
    };
  }, []);

  const handleSendMessage = async (overrideText = null) => {
    const text = (overrideText ?? inputText).trim();
    if (!text || isThinking) return;

    nextMsgIdRef.current += 1;
    const userMsg = { id: `u_${nextMsgIdRef.current}`, sender: 'user', text };
    setMessages((prev) => [...prev, userMsg]);
    if (!overrideText) setInputText('');
    setIsThinking(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, mode }),
      });
      const data = await res.json();
      nextMsgIdRef.current += 1;
      const botId = `b_${nextMsgIdRef.current}`;
      setMessages((prev) => [
        ...prev,
        {
          id: botId,
          sender: 'bot',
          text: data.text || data.error || 'Please try again or message us on WhatsApp.',
          recommended: data.recommended || null,
          action: data.action || null,
        },
      ]);
    } catch {
      nextMsgIdRef.current += 1;
      const errId = `b_${nextMsgIdRef.current}`;
      setMessages((prev) => [
        ...prev,
        {
          id: errId,
          sender: 'bot',
          text: 'Connection issue. Please reach us directly on WhatsApp.',
          action: 'open_whatsapp',
        },
      ]);
    } finally {
      setIsThinking(false);
    }
  };

  const toggleVoiceInput = () => {
    setVoiceError('');
    if (isListening) {
      recognitionRef.current?.stop?.();
      setIsListening(false);
      return;
    }

    const SpeechRecognition =
      typeof window !== 'undefined'
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : null;
    if (!SpeechRecognition) {
      setVoiceError('Voice input is not supported in this browser.');
      return;
    }

    try {
      const rec = new SpeechRecognition();
      rec.lang = 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      recognitionRef.current = rec;
      setIsListening(true);

      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        setIsListening(false);
        if (transcript) handleSendMessage(transcript);
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  const chips = isRetail
    ? ['Show silk saree', 'Delivery timeline', 'GST details', 'WhatsApp contact']
    : ['MOQ details', 'Wholesale GST slabs', 'Dispatch timeline', 'WhatsApp contact'];

  return (
    <>
      <div className="fixed bottom-20 md:bottom-6 left-4 md:left-6 z-40">
        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          className="bg-neutral-900 hover:bg-black text-white px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2 border border-neutral-700 text-xs font-bold cursor-pointer"
          aria-label={isRetail ? 'Toggle Style Concierge' : 'Toggle Wholesale Assistant'}
        >
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <span>{isRetail ? 'Concierge' : 'Trade Desk'}</span>
        </button>
      </div>

      {isOpen && (
        <div
          role="dialog"
          aria-label={isRetail ? 'KTC Style Concierge' : 'KTC Trade Assistant'}
          className="fixed bottom-32 md:bottom-20 left-4 md:left-6 z-50 w-[92vw] sm:w-[380px] h-[500px] max-h-[80vh] bg-white rounded-2xl shadow-2xl border border-stone-200 flex flex-col overflow-hidden animate-fade-in"
        >
          <div className="p-3.5 bg-neutral-950 text-white flex items-center justify-between">
            <div>
              <h3 className="font-bold text-xs uppercase tracking-wider">
                {isRetail ? 'KTC Style Concierge' : 'KTC Trade Assistant'}
              </h3>
              <p className="text-[10px] text-stone-400">Live catalog &amp; policy help</p>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="w-7 h-7 rounded-md bg-neutral-900 hover:bg-neutral-800 text-stone-300 cursor-pointer"
              aria-label="Close chat"
            >
              ×
            </button>
          </div>

          <div className="p-2 bg-stone-50 border-b border-stone-200 flex gap-1.5 overflow-x-auto text-[11px] scrollbar-hide">
            {chips.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => handleSendMessage(c)}
                className="px-2.5 py-1 bg-white hover:bg-stone-100 rounded-md border border-stone-200 text-stone-800 whitespace-nowrap cursor-pointer"
              >
                {c}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-stone-50/50 text-xs">
            {displayMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'bot' ? 'items-start' : 'items-end'}`}
              >
                <div
                  className={`max-w-[85%] p-3 rounded-xl leading-relaxed ${
                    msg.sender === 'bot'
                      ? 'bg-white text-stone-900 border border-stone-200 shadow-2xs'
                      : 'bg-neutral-900 text-white'
                  }`}
                >
                  <p className="whitespace-pre-line">{msg.text}</p>

                  {msg.recommended?.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-stone-100 space-y-1.5">
                      {msg.recommended.map((item) => (
                        <Link
                          key={item.id}
                          href={`/products/${item.slug}`}
                          className="flex gap-2 items-center bg-stone-50 hover:bg-stone-100 p-1.5 rounded-lg border border-stone-200"
                        >
                          <div className="relative w-9 h-11 rounded overflow-hidden flex-shrink-0">
                            <ProductImage src={item.image} alt={item.title} fill sizes="36px" className="object-cover" />
                          </div>
                          <div className="min-w-0">
                            <span className="font-semibold text-[11px] block truncate text-stone-900">
                              {item.title}
                            </span>
                            <span className="text-[10px] font-bold text-stone-700">
                              {formatINR(getUnitPrice(item, mode))}
                              {isRetail ? '' : `/pc • MOQ ${item.moq}`}
                            </span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}

                  {msg.action === 'open_whatsapp' && (
                    <a
                      href={buildWhatsAppUrl(getPublicWhatsAppNumber(), 'Namaste! I have a question about your catalog.')}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 block text-center py-1.5 px-3 bg-[#25D366] text-white font-bold rounded-lg text-[11px]"
                    >
                      Open WhatsApp →
                    </a>
                  )}
                </div>
              </div>
            ))}
            {isThinking && <p className="text-[11px] text-stone-500">Checking live catalog...</p>}
            <div ref={messagesEndRef} />
          </div>

          {voiceError && (
            <p className="px-3 py-1 text-[10px] text-amber-800 bg-amber-50 border-t border-amber-200">
              {voiceError}
            </p>
          )}

          <div className="p-2.5 bg-white border-t border-stone-200 flex items-center gap-1.5">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSendMessage();
              }}
              placeholder="Ask about price, fabric, MOQ..."
              className="flex-1 px-3 py-2 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-stone-900"
            />
            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`p-2 rounded-lg text-xs cursor-pointer ${
                isListening ? 'bg-rose-600 text-white' : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
              }`}
              aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
            >
              Mic
            </button>
            <button
              type="button"
              onClick={() => handleSendMessage()}
              disabled={!inputText.trim() || isThinking}
              className="px-3 py-2 bg-neutral-900 hover:bg-black disabled:opacity-30 text-white rounded-lg text-xs font-bold cursor-pointer"
            >
              Send
            </button>
          </div>
        </div>
      )}
    </>
  );
}
