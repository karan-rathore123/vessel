'use client';

import { useRef, useState, useCallback, useEffect } from 'react';

export type SessionState = 'idle' | 'connecting' | 'reconnecting' | 'booting' | 'active' | 'error';

export interface RemoteBrowserState {
  sessionState: SessionState;
  statusMsg:    string;
  fps:          number;
}

export interface RemoteBrowserActions {
  connect:    () => void;
  disconnect: () => void;
  send:       (msg: object) => void;
  setOnFrame: (cb: (data: string) => void) => void;
}

const WS_URL            = process.env.NEXT_PUBLIC_BACKEND_URL || 'ws://localhost:3000';
const SESSION_STORAGE_KEY = 'vessel_session_id';

export function useRemoteBrowser(): RemoteBrowserState & RemoteBrowserActions {
  const [sessionState, setSessionState] = useState<SessionState>('idle');
  const [statusMsg, setStatusMsg]       = useState('');
  const [fps, setFps]                   = useState(0);

  const wsRef         = useRef<WebSocket | null>(null);
  const frameCountRef = useRef(0);
  const onFrameRef    = useRef<((data: string) => void) | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setFps(frameCountRef.current);
      frameCountRef.current = 0;
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const connect = useCallback(() => {
    if (wsRef.current) return;

    const storedSessionId = localStorage.getItem(SESSION_STORAGE_KEY);
    const isReconnect     = !!storedSessionId;

    setSessionState(isReconnect ? 'reconnecting' : 'connecting');
    setStatusMsg(isReconnect ? 'Resuming your session...' : 'Connecting to backend...');

    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;
    let hadError = false;

    ws.onopen = () => {
      ws.send(JSON.stringify({
        type:      'hello',
        sessionId: storedSessionId ?? null,
      }));
      if (!isReconnect) {
        setSessionState('booting');
        setStatusMsg('Starting Docker container...');
      }
    };

    ws.onmessage = (e: MessageEvent) => {
      const msg = JSON.parse(e.data as string);
      switch (msg.type) {
        case 'frame':
          frameCountRef.current++;
          onFrameRef.current?.(msg.data as string);
          break;

        case 'status':
          if (msg.message === 'container_starting') {
            setSessionState('booting');
            setStatusMsg('Launching Chromium in container...');
          } else if (msg.message === 'session_ready') {
            localStorage.setItem(SESSION_STORAGE_KEY, msg.sessionId);
            setSessionState('active');
            setStatusMsg('');
          } else if (msg.message === 'session_resumed') {
            setSessionState('active');
            setStatusMsg('Session resumed');
            setTimeout(() => setStatusMsg(''), 2500);
          } else if (msg.message === 'session_expired') {
            localStorage.removeItem(SESSION_STORAGE_KEY);
            setSessionState('booting');
            setStatusMsg('Previous session expired. Starting fresh...');
          } else if (msg.message === 'container_closed') {
            // Only sent when the container stops on its own (crash, OOM, Docker restart).
            hadError = true;
            localStorage.removeItem(SESSION_STORAGE_KEY);
            setSessionState('error');
            setStatusMsg('The browser container stopped unexpectedly. Click End Session and try again.');
          }
          break;

        case 'error':
          hadError = true;
          localStorage.removeItem(SESSION_STORAGE_KEY);
          setSessionState('error');
          setStatusMsg(msg.message as string);
          break;
      }
    };

    ws.onclose = () => {
      if (wsRef.current === ws) wsRef.current = null;
      // Keep the error on screen; the user can dismiss it with "End Session".
      if (hadError) return;
      setSessionState('idle');
      setStatusMsg('');
    };

    ws.onerror = () => {
      hadError = true;
      setSessionState('error');
      setStatusMsg('Cannot connect to backend. Is `node server.js` running in backend/?');
      wsRef.current = null;
    };
  }, []);

  const disconnect = useCallback(() => {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    wsRef.current?.close();
    wsRef.current = null;
    setSessionState('idle');
    setStatusMsg('');
  }, []);

  const send = useCallback((msg: object) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const setOnFrame = useCallback((cb: (data: string) => void) => {
    onFrameRef.current = cb;
  }, []);

  return { sessionState, statusMsg, fps, connect, disconnect, send, setOnFrame };
}
