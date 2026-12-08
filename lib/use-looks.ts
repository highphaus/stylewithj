'use client';
// lib/use-looks.ts
// Client hook — manages looks via localStorage, seeded with static data

import { useState, useEffect, useCallback } from 'react';
import { Look, seedLooks } from './looks-data';

const STORAGE_KEY = 'swj_looks_v3';

function emitLooksSyncStatus(state: 'saving' | 'saved' | 'error', message: string) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent('swj-sync-status', { detail: { state, key: 'looks', message } })
  );
}

function syncLooksToServer(updated: Look[]) {
  if (typeof window === 'undefined') return;
  emitLooksSyncStatus('saving', 'Saving gallery changes to cloud database...');
  fetch('/api/site-data', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key: 'looks', data: updated }),
  })
    .then(async (res) => {
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        emitLooksSyncStatus('saved', 'Gallery & look edits synced to MongoDB Atlas');
      } else {
        emitLooksSyncStatus(
          'error',
          json?.error || 'Cloud sync failed for looks — saved in this browser only'
        );
      }
    })
    .catch((err) => {
      console.warn('[useLooks] Failed to sync looks to server:', err);
      emitLooksSyncStatus('error', 'Network error syncing gallery — saved locally only');
    });
}

export function useLooks() {
  const [looks, setLooks] = useState<Look[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    // 1. Initial local load
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed: Look[] = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setLooks(parsed);
        } else {
          setLooks(seedLooks);
        }
      } else {
        setLooks(seedLooks);
      }
    } catch {
      setLooks(seedLooks);
    }
    setIsLoaded(true);

    // 2. Fetch global synced looks
    fetch('/api/site-data')
      .then(res => res.json())
      .then(json => {
        if (json?.success && json?.data?.looks && Array.isArray(json.data.looks)) {
          setLooks(json.data.looks);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(json.data.looks));
          } catch { /* ignore quota */ }
        }
      })
      .catch(err => console.warn('[useLooks] Server sync fetch failed:', err));
  }, []);

  const save = useCallback((updated: Look[]) => {
    setLooks(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch { /* ignore quota errors */ }
    syncLooksToServer(updated);
  }, []);

  const addLook = useCallback((look: Omit<Look, 'id' | 'num'>) => {
    setLooks(prev => {
      const id = `look-${Date.now()}`;
      const num = String(prev.length + 1).padStart(2, '0');
      const updated = [...prev, { ...look, id, num }];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch { /* ignore quota */ }
      syncLooksToServer(updated);
      return updated;
    });
  }, []);

  const updateLook = useCallback((id: string, changes: Partial<Look>) => {
    setLooks(prev => {
      const updated = prev.map(l => l.id === id ? { ...l, ...changes } : l);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch { /* ignore quota */ }
      syncLooksToServer(updated);
      return updated;
    });
  }, []);

  const upsertLook = useCallback((lookObj: Look) => {
    setLooks(prev => {
      const exists = prev.some(l => l.id === lookObj.id);
      const updated = exists
        ? prev.map(l => l.id === lookObj.id ? { ...l, ...lookObj } : l)
        : [lookObj, ...prev];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch { /* ignore quota */ }
      syncLooksToServer(updated);
      return updated;
    });
  }, []);

  const deleteLook = useCallback((id: string) => {
    setLooks(prev => {
      const updated = prev.filter(l => l.id !== id);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch { /* ignore quota */ }
      syncLooksToServer(updated);
      return updated;
    });
  }, []);

  const getLook = useCallback((id: string): Look | undefined => {
    return looks.find(l => l.id === id);
  }, [looks]);

  const resetToSeed = useCallback(() => {
    save(seedLooks);
  }, [save]);

  return { looks, isLoaded, addLook, updateLook, upsertLook, deleteLook, getLook, resetToSeed };
}
