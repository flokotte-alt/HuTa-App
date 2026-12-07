// Wochentabelle: Montag bis Freitag in den Spalten. Jede Spalte ist eine Liste ohne Luecken: Faellt ein Hund
// an einem Tag raus, ruecken die anderen nach. Unter jeder Spalte steht ein "+" zum Hinzufuegen.
// Kompakt, damit Tagesliste und Woche zusammen auf einen Handybildschirm passen.
// Markierungen: gestrichelt = noch nicht gespeichert, gelb = noch nicht veroeffentlicht, grau = abgesagt,
// blaues U = Urlaub.
import { useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { shortDay, longDay, parseIso } from '@/lib/dates';
import { isPresent, keyOf, type ViewRow } from '@/lib/plan';
import { useTheme } from '@/lib/theme';

export type Cell = { dogId: string; day: string };

// Zeilenhoehe je Hund: so gross wie moeglich, ohne dass gescrollt werden muss
const PILL_MIN = 27;
const PILL_MAX = 36;
const HEAD = 44;
const GAP = 3;

export function WeekTable({
  days,
  today,
  driver,
  onDay,
  dogs,
  rows,
  closed,
  onVacation,
  onPress,
  onAdd,
  height,
}: {
  days: string[];
  // der oben angezeigte Tag
  today: string;
  driver: (day: string) => string;
  onDay: (day: string) => void;
  dogs: { id: string; name: string }[];
  rows: ViewRow[];
  closed: (day: string) => boolean;
  onVacation: (dogId: string, day: string) => boolean;
  onPress: (cell: Cell) => void;
  onAdd: (day: string) => void;
  // verfuegbare Hoehe fuer die ganze Tabelle
  height?: number;
}) {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const [width, setWidth] = useState(0);
  // Groessere Schrift braucht breitere Spalten, dann laesst sich die Tabelle seitlich schieben
  const column = Math.max(width / 5, 60 * Math.max(1, fontScale));

  const byKey = new Map(rows.map((r) => [keyOf(r.dog_id, r.day), r]));
  const count = (day: string) => dogs.filter((d) => byKey.get(keyOf(d.id, day))?.w_status === 'registered').length;

  // laengste Spalte samt "+"
  const lines = 1 + Math.max(0, ...days.map((day) => dogs.filter((d) => isPresent(byKey.get(keyOf(d.id, day)))).length));
  const fit = height ? Math.floor((height - HEAD - 10) / lines) - GAP : PILL_MIN;
  const size = Math.min(PILL_MAX, Math.max(PILL_MIN, fit));

  const pill = {
    minHeight: size,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 1,
  } as const;

  return (
    <View
      style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.card }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width - 2)}
    >
      {width > 0 && (
        <ScrollView horizontal scrollEnabled={column * 5 > width + 1} bounces={false}>
          <View style={{ flexDirection: 'row', width: column * 5 }}>
            {days.map((day) => {
              const isToday = day === today;
              const empty = closed(day) && count(day) === 0;
              return (
                <View key={day} style={{ width: column, backgroundColor: isToday ? colors.primarySoft : 'transparent', paddingBottom: 4 }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${longDay(parseIso(day))} oben anzeigen, es fährt ${driver(day)}`}
                    accessibilityState={{ selected: isToday }}
                    onPress={() => onDay(day)}
                    style={{ alignItems: 'center', minHeight: HEAD, justifyContent: 'center', backgroundColor: isToday ? colors.primary : 'transparent' }}
                  >
                    <Text style={{ color: isToday ? colors.onPrimary : colors.text, fontWeight: '700', fontSize: 14 }}>
                      {shortDay(parseIso(day))} {parseIso(day).getDate()}.
                    </Text>
                    <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: isToday ? colors.onPrimary : colors.muted, fontSize: 11.5 }}>
                      {empty ? 'zu' : `${driver(day)} · ${count(day)}`}
                    </Text>
                  </Pressable>
                  <View style={{ paddingHorizontal: 2, paddingTop: 4, gap: GAP }}>
                    {dogs.map((dog) => {
                      const r = byKey.get(keyOf(dog.id, day));
                      if (!r || !isPresent(r)) return null;
                      const cancelled = r.w_status === 'cancelled_billed';
                      const vacation = onVacation(dog.id, day);
                      const changed = !!(r.w_station_id || r.w_station_id_afternoon || r.w_handover_morning || r.w_handover_afternoon);
                      const color = r.unsaved ? colors.text : r.draft ? colors.draftText : cancelled ? colors.cancelledText : colors.text;
                      const label = [
                        dog.name,
                        shortDay(parseIso(day)),
                        cancelled ? 'abgesagt' : 'dabei',
                        vacation ? 'Urlaub eingetragen' : '',
                        r.unsaved ? 'noch nicht gespeichert' : r.draft ? 'noch nicht veröffentlicht' : '',
                      ]
                        .filter(Boolean)
                        .join(', ');
                      return (
                        <Pressable
                          key={dog.id}
                          accessibilityRole="button"
                          accessibilityLabel={label}
                          onPress={() => onPress({ dogId: dog.id, day })}
                          style={({ pressed }) => ({
                            ...pill,
                            backgroundColor: r.draft && !r.unsaved ? colors.draftBg : cancelled ? colors.cancelledBg : colors.field,
                            borderColor: r.unsaved ? colors.primary : colors.line,
                            borderStyle: r.unsaved ? 'dashed' : 'solid',
                            borderWidth: r.unsaved ? 2 : 1,
                            opacity: pressed ? 0.6 : 1,
                          })}
                        >
                          <Text numberOfLines={1} style={{ color, fontSize: size >= 32 ? 14 : 13, fontWeight: cancelled ? '400' : '600' }}>
                            {dog.name}
                            {changed ? '*' : ''}
                            {vacation ? <Text style={{ color: colors.vacation, fontWeight: '900' }}> U</Text> : null}
                          </Text>
                        </Pressable>
                      );
                    })}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Hund hinzufügen am ${longDay(parseIso(day))}`}
                      onPress={() => onAdd(day)}
                      hitSlop={4}
                      style={({ pressed }) => ({ ...pill, borderColor: colors.faint, borderStyle: 'dashed', opacity: pressed ? 0.6 : 1 })}
                    >
                      <Text style={{ color: colors.primary, fontSize: 17, lineHeight: 20, fontWeight: '700' }}>+</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        </ScrollView>
      )}
    </View>
  );
}
