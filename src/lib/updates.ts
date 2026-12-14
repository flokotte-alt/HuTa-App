// Updates ohne neuen Build: beim Start und beim Zurueckkehren in die App laden. Angewendet wird nur direkt beim
// Oeffnen oder nach laengerer Pause, damit niemand mitten beim Tippen neu gestartet wird (sonst beim naechsten
// Start). Waehrend einer laufenden Fahrt wird nie neu gestartet.
import { useCallback, useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import { ACTIVE_KEY } from './tracking';

const enabled = !__DEV__ && Platform.OS !== 'web' && Updates.isEnabled;
// So lange nach dem Oeffnen darf ein Update sofort angewendet werden
const FRESH_MS = 10_000;
// So lange muss die App weg gewesen sein, damit ein Neustart nichts Angefangenes verwirft
const PAUSE_MS = 10 * 60_000;

export function useAutoUpdates() {
  const { isUpdatePending } = Updates.useUpdates();

  const reloadIfIdle = useCallback(async () => {
    if (await AsyncStorage.getItem(ACTIVE_KEY)) return;
    await Updates.reloadAsync();
  }, []);

  const pending = useRef(isUpdatePending);
  pending.current = isUpdatePending;
  const openedAt = useRef(Date.now());
  const leftAt = useRef<number | null>(null);

  useEffect(() => {
    if (enabled && isUpdatePending && Date.now() - openedAt.current < FRESH_MS) reloadIfIdle().catch(() => {});
  }, [isUpdatePending, reloadIfIdle]);

  useEffect(() => {
    if (!enabled) return;
    const check = async () => {
      try {
        const found = await Updates.checkForUpdateAsync();
        if (found.isAvailable) await Updates.fetchUpdateAsync();
      } catch {
        /* ohne Netz einfach spaeter */
      }
    };
    check();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') leftAt.current = Date.now();
      if (state !== 'active') return;
      const away = leftAt.current === null ? 0 : Date.now() - leftAt.current;
      leftAt.current = null;
      if (away >= PAUSE_MS) {
        // wie frisch geoeffnet
        openedAt.current = Date.now();
        if (pending.current) reloadIfIdle().catch(() => {});
      }
      check();
    });
    return () => sub.remove();
  }, [reloadIfIdle]);
}
