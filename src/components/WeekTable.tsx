// Wochentabelle: Montag bis Freitag in den Spalten. Jede Spalte ist eine Liste ohne Luecken: Faellt ein Hund
// an einem Tag raus, ruecken die anderen nach. Unter jeder Spalte steht ein "+" zum Hinzufuegen.
// Farben nur fuer: unveroeffentlichte Aenderung, abgesagt (grau) und das blaue U bei Urlaub.
import { useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { shortDate, shortDay, longDay, parseIso } from '@/lib/dates';
import { isPresent, type PlanRow } from '@/lib/plan';
import { useTheme } from '@/lib/theme';

export type Cell = { dogId: string; day: string };

export function WeekTable({
  days,
  today,
  dogs,
  rows,
  closed,
  onVacation,
  onPress,
  onAdd,
}: {
  days: string[];
  today: string;
  dogs: { id: string; name: string }[];
  rows: PlanRow[];
  closed: (day: string) => boolean;
  onVacation: (dogId: string, day: string) => boolean;
  onPress: (cell: Cell) => void;
  onAdd: (day: string) => void;
}) {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const [width, setWidth] = useState(0);
  // Groessere Schrift braucht breitere Spalten, dann laesst sich die Tabelle seitlich schieben
  const column = Math.max(width / 5, 62 * Math.max(1, fontScale));

  const byKey = new Map(rows.map((r) => [`${r.dog_id}|${r.day}`, r]));
  const count = (day: string) => rows.filter((r) => r.day === day && r.w_status === 'registered').length;

  const cellStyle = {
    minHeight: 42,
    paddingHorizontal: 2,
    paddingVertical: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  } as const;

  return (
    <View
      style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 10, overflow: 'hidden', backgroundColor: colors.card }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width - 2)}
    >
      {width > 0 && (
        <ScrollView horizontal scrollEnabled={column * 5 > width + 1} bounces={false}>
          <View style={{ flexDirection: 'row', width: column * 5 }}>
            {days.map((day, n) => (
              <View key={day} style={{ width: column, borderLeftWidth: n ? 1 : 0, borderLeftColor: colors.line }}>
                <View style={{ alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.line }}>
                  <Text style={{ color: colors.text, fontWeight: day === today ? '800' : '600', fontSize: 13, textDecorationLine: day === today ? 'underline' : 'none' }}>
                    {shortDay(parseIso(day))} {shortDate(parseIso(day))}
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>{closed(day) && count(day) === 0 ? 'geschlossen' : `${count(day)} ${count(day) === 1 ? 'Hund' : 'Hunde'}`}</Text>
                </View>
                {dogs.map((dog) => {
                  const r = byKey.get(`${dog.id}|${day}`);
                  if (!isPresent(r)) return null;
                  const draft = !!r?.draft;
                  const cancelled = r?.w_status === 'cancelled_billed';
                  const vacation = onVacation(dog.id, day);
                  const changed = !!(r?.w_station_id || r?.w_station_id_afternoon || r?.w_handover_morning || r?.w_handover_afternoon);
                  const color = draft ? colors.draftText : cancelled ? colors.cancelledText : colors.text;
                  const label = [
                    dog.name,
                    shortDay(parseIso(day)),
                    cancelled ? 'abgesagt' : 'dabei',
                    vacation ? 'Urlaub eingetragen' : '',
                    draft ? 'noch nicht veröffentlicht' : '',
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
                        ...cellStyle,
                        backgroundColor: draft ? colors.draftBg : cancelled ? colors.cancelledBg : 'transparent',
                        opacity: pressed ? 0.6 : 1,
                      })}
                    >
                      <Text numberOfLines={1} style={{ color, fontSize: 13, fontWeight: cancelled ? '400' : '600' }}>
                        {dog.name}
                        {changed ? '*' : ''}
                        {vacation ? <Text style={{ color: colors.vacation, fontWeight: '900' }}> U</Text> : null}
                      </Text>
                      {cancelled && <Text style={{ color, fontSize: 11 }}>abgesagt</Text>}
                    </Pressable>
                  );
                })}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Hund hinzufügen am ${longDay(parseIso(day))}`}
                  onPress={() => onAdd(day)}
                  style={({ pressed }) => ({ minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
                >
                  <Text style={{ color: colors.primary, fontSize: 22, fontWeight: '700' }}>+</Text>
                </Pressable>
              </View>
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
}
