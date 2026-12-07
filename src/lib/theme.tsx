// Farben und Dunkelmodus. Der Dunkelmodus haengt nicht am Handy, sondern an einem Schalter (Standard: aus).
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const APP_NAME = 'Huta';

// Farben nach dogworker-dresden.de: Orange und Anthrazit auf warmem Weiss. Das Orange ist etwas dunkler als auf
// der Website, damit weisse Schrift gut lesbar bleibt. Gruen ist nur fuer den eigenen Hund, Blau nur fuer Urlaub,
// Grau fuer "abgesagt", Gelb fuer "nicht veroeffentlicht".
const light = {
  bg: '#F6F5F3',
  card: '#FFFFFF',
  field: '#FFFFFF',
  text: '#2C2C2C',
  muted: '#6B6969',
  faint: '#A3A1A1',
  line: '#E4E1DD',
  primary: '#C25405',
  onPrimary: '#FFFFFF',
  primarySoft: '#FDEBDB',
  danger: '#A52A2A',
  onDanger: '#FFFFFF',
  header: '#FFFFFF',
  own: '#2E7D43',
  onOwn: '#FFFFFF',
  vacation: '#1D5FBF',
  cancelledBg: '#DAD9D8',
  cancelledText: '#646262',
  draftBg: '#F8EC8C',
  draftText: '#2E2A0C',
};

export type Colors = typeof light;

const dark: Colors = {
  bg: '#1A1A1A',
  card: '#242424',
  field: '#2C2C2C',
  text: '#EFEDEB',
  muted: '#ABA8A6',
  faint: '#767372',
  line: '#3B3A39',
  primary: '#FF9A3D',
  onPrimary: '#231304',
  primarySoft: '#42301F',
  danger: '#E8847F',
  onDanger: '#26100F',
  header: '#242424',
  own: '#6FC585',
  onOwn: '#0D2113',
  vacation: '#7FB0FF',
  cancelledBg: '#3F3E3D',
  cancelledText: '#ADAAA8',
  draftBg: '#5C5214',
  draftText: '#FFF4B8',
};

const KEY = 'huta:dark';

type Ctx = { colors: Colors; dark: boolean; setDark: (v: boolean) => void };
const ThemeContext = createContext<Ctx>({ colors: light, dark: false, setDark: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => setIsDark(v === '1'))
      .catch(() => {});
  }, []);

  // Auch Systemdialoge, Datumsauswahl und Karte folgen dem Schalter
  useEffect(() => {
    if (Platform.OS !== 'web') Appearance.setColorScheme(isDark ? 'dark' : 'light');
  }, [isDark]);

  const value = useMemo<Ctx>(
    () => ({
      colors: isDark ? dark : light,
      dark: isDark,
      setDark: (v) => {
        setIsDark(v);
        AsyncStorage.setItem(KEY, v ? '1' : '0').catch(() => {});
      },
    }),
    [isDark],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

export const HANDOVER_LABEL: Record<string, string> = {
  station: 'An der Station',
  apartment: 'In die Wohnung',
  self: 'Selbstabholung',
};

export const PERIOD_LABEL: Record<string, string> = {
  morning: 'Morgenfahrt',
  afternoon: 'Nachmittagsfahrt',
};
