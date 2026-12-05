import { useCallback, useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

// Keeping the screen awake is a nicety: it must never break a session, e.g. when the app is closing
// and Android has already destroyed the activity ("The current activity is no longer available").
const stayAwake = () => activateKeepAwakeAsync('kamsathi').catch(() => {});
const allowSleep = () => { Promise.resolve().then(() => deactivateKeepAwake('kamsathi')).catch(() => {}); };
import { VoiceEngine } from '../audio/VoiceEngine';
import { speakBusy } from '../audio/busyVoice';
import { releaseWakeMic } from './useWakeWord';
import { AGENT_WS_URL } from '../config';
import type { Lang, Message, Receipt, ServerEvent, TimelineItem } from '../types';

export type Phase = 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'error';

let seq = 0;
const uid = () => `${Date.now().toString(36)}-${(seq++).toString(36)}`;

export function useLiveSession(token: string, initialLang: Lang, sessionOpts: { mode?: 'tutorial' } = {}) {
  const mode = sessionOpts.mode;
  const [phase, setPhase] = useState<Phase>('idle');
  const [messages, setMessages] = useState<Message[]>([]);
  const [timeline, setTimeline] = useState<TimelineItem[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [language, setLanguage] = useState<Lang>(initialLang);
  const langRef = useRef<Lang>(initialLang);
  langRef.current = language;
  const [emergency, setEmergency] = useState<{ steps: string[]; call: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [muted, setMutedState] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const engine = useRef<VoiceEngine | null>(null);
  const speaking = useRef(false);
  const busy = useRef(false);
  const pendingText = useRef<string[]>([]);
  // The worker said "bye": end the session once KamSathi has finished saying goodbye.
  const ending = useRef(false);
  const stopRef = useRef<() => Promise<void>>(async () => {});
  const [endedByVoice, setEndedByVoice] = useState(0);
  const finishByVoice = useCallback(async () => {
    const until = Date.now() + 8000;
    // Let the goodbye play out (audio can trail the turn_complete event).
    await new Promise((r) => setTimeout(r, 600));
    while (speaking.current && Date.now() < until) await new Promise((r) => setTimeout(r, 200));
    ending.current = false;
    await stopRef.current();
    setEndedByVoice((n) => n + 1);
  }, []);

  const upsertTranscript = useCallback((role: 'user' | 'agent', raw: string, final: boolean) => {
    // Gemini's internal markers (<no speech>, {pause}) never belong in a caption.
    const clean = (t: string) => t.replace(/<[^<>]{0,40}>|\{[^{}]{0,40}\}/g, '');
    const text = clean(raw);
    setMessages((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role && !last.final) {
        // Partial events carry deltas; the final event carries the full utterance.
        const next = { ...last, text: final ? text : clean(last.text + raw), final };
        return [...prev.slice(0, -1), next];
      }
      // A typed message can come back twice (server echo + live transcript); keep one bubble.
      if (role === 'user' && final) {
        const lastUser = [...prev].reverse().find((m) => m.role === 'user');
        const norm = (s: string) => s.trim().toLowerCase();
        if (lastUser?.final && norm(lastUser.text) === norm(text) && prev.indexOf(lastUser) >= prev.length - 2) return prev;
      }
      return [...prev, { id: uid(), role, text, final }];
    });
  }, []);

  const onEvent = useCallback((e: ServerEvent) => {
    switch (e.type) {
      case 'ready':
        setPhase('listening');
        // Messages typed before the session was ready.
        for (const t of pendingText.current.splice(0)) engine.current?.sendText(t);
        break;
      case 'transcript':
        upsertTranscript(e.role, e.text, e.final);
        if (e.role === 'user' && e.final && !speaking.current) setPhase('thinking');
        break;
      case 'tool_call':
        busy.current = true;
        setPhase('thinking');
        setTimeline((t) => [...t, { id: e.id ?? uid(), name: e.name, state: 'running', at: Date.now() }]);
        break;
      case 'tool_result':
        busy.current = false;
        setTimeline((t) => {
          const idx = [...t].reverse().findIndex((i) => (e.id ? i.id === e.id : i.name === e.name && i.state === 'running'));
          if (idx === -1) return [...t, { id: e.id ?? uid(), name: e.name, state: e.ok ? 'ok' : 'failed', error: e.error, at: Date.now() }];
          const real = t.length - 1 - idx;
          const copy = t.slice();
          copy[real] = { ...copy[real], state: e.ok ? 'ok' : 'failed', error: e.error };
          return copy;
        });
        if (e.ok && e.name === 'end_conversation') ending.current = true;
        if (!e.ok && e.error !== 'confirmation_required') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
        break;
      case 'receipt':
        setReceipts((r) => [e.receipt, ...r]);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        break;
      case 'language':
        // The agent already replies in whatever language the worker speaks. The app keeps the language
        // the worker chose, so the screen never switches by itself after a mixed-language "Hi KamSathi".
        break;
      case 'emergency':
        setEmergency({ steps: e.steps, call: e.call });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        break;
      case 'interrupted':
        // Close any half-spoken agent bubble so the next reply starts fresh.
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          return last && last.role === 'agent' && !last.final ? [...prev.slice(0, -1), { ...last, final: true }] : prev;
        });
        setPhase('listening');
        break;
      case 'turn_complete':
        if (ending.current) { finishByVoice(); break; }
        if (!speaking.current) setPhase('listening');
        break;
      case 'error':
        setError(e.message);
        // Gemini overloaded or out of quota: the phone says it out loud, so the worker is not left in silence.
        if (e.code === 'busy' || /quota|exhausted|429|overload|high demand|unavailable/i.test(`${e.code} ${e.message}`)) speakBusy(langRef.current);
        break;
    }
  }, [upsertTranscript, finishByVoice]);

  const start = useCallback(async (opts: { muted?: boolean } = {}) => {
    if (engine.current) return;
    setError(null);
    setPhase('connecting');
    const url = `${AGENT_WS_URL}/ws/live?token=${encodeURIComponent(token)}&lang=${language}${mode ? `&mode=${mode}` : ''}`;
    const e = new VoiceEngine(url, {
      onEvent,
      onSpeaking: (s) => {
        speaking.current = s;
        setPhase((p) => (s ? 'speaking' : p === 'speaking' ? (busy.current ? 'thinking' : 'listening') : p));
      },
      onLevel: setMicLevel,
      onClose: ({ unexpected }) => {
        engine.current = null;
        allowSleep();
        setPhase(unexpected ? 'error' : 'idle');
        if (unexpected) setError('reconnect');
      },
    });
    engine.current = e;
    e.setMuted(!!opts.muted);
    setMutedState(!!opts.muted);
    try {
      await stayAwake();
      await releaseWakeMic();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      await e.start();
    } catch (err) {
      engine.current = null;
      await e.stop();
      allowSleep();
      pendingText.current = [];
      setPhase('error');
      setError(err instanceof Error && err.message === 'mic_permission_denied' ? 'mic' : 'reconnect');
    }
  }, [token, language, onEvent, mode]);

  const stop = useCallback(async () => {
    const e = engine.current;
    engine.current = null;
    await e?.stop();
    allowSleep();
    setPhase('idle');
    setMicLevel(0);
  }, []);
  stopRef.current = stop;

  /** Ends the live session and clears the on-screen conversation. Tickets stay in My Requests. */
  const clearChat = useCallback(async () => {
    await stop();
    pendingText.current = [];
    setMessages([]);
    setTimeline([]);
    setReceipts([]);
    setEmergency(null);
    setError(null);
  }, [stop]);

  const setMuted = useCallback((m: boolean) => {
    engine.current?.setMuted(m);
    setMutedState(m);
  }, []);

  /** Typed input: same agent, tools and receipts. Starts a session with the mic paused if none is open. */
  const sendText = useCallback((text: string) => {
    const t = text.trim();
    if (!t) return;
    if (engine.current && phase !== 'connecting') {
      engine.current.sendText(t);
      setPhase('thinking');
      return;
    }
    pendingText.current.push(t);
    if (!engine.current) start({ muted: true });
  }, [phase, start]);

  /** Opens a voice session (mic on) and sends `text` as the first turn once the agent is ready. */
  const startWith = useCallback((text: string) => {
    const t = text.trim();
    if (!t) return;
    if (engine.current) { sendText(t); return; }
    pendingText.current.push(t);
    start();
  }, [sendText, start]);

  // If Gemini decides there was nothing to answer (noise, a cough), don't stay on "thinking" forever.
  useEffect(() => {
    if (phase !== 'thinking') return;
    const t = setTimeout(() => setPhase((p) => (p === 'thinking' && !busy.current && !speaking.current ? 'listening' : p)), 9000);
    return () => clearTimeout(t);
  }, [phase, messages.length]);

  useEffect(() => () => { engine.current?.stop(); }, []);

  return {
    phase, messages, timeline, receipts, language, setLanguage, emergency, dismissEmergency: () => setEmergency(null),
    error, muted, micLevel, start: () => start(), startWith, stop, clearChat, setMuted, sendText, active: phase !== 'idle' && phase !== 'error',
    /** Increments each time the worker ended the conversation by voice ("bye KamSathi"). */
    endedByVoice,
  };
}
