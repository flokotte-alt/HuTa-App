// Eigene Adresse waehlen oder neu eingeben. Neue Adressen werden gemerkt (Station mit is_custom).
import { useState } from 'react';
import { Btn, Field, H2, Sheet, SwitchRow } from './ui';
import { notify } from '@/lib/dialog';
import { geocode } from '@/lib/geo';
import { supabase } from '@/lib/supabase';
import type { Pt } from '@/lib/trip';

export type Place = Pt & { id: string; label: string; address: string };

export function AddressSheet({
  visible,
  title,
  saved,
  askNext,
  onClose,
  onPick,
}: {
  visible: boolean;
  title: string;
  saved: Place[];
  // Waehrend der Fahrt: als naechstes anfahren oder erst nach dem letzten Stopp
  askNext?: boolean;
  onClose: () => void;
  onPick: (place: Place, next: boolean) => void;
}) {
  const [address, setAddress] = useState('');
  const [name, setName] = useState('');
  const [next, setNext] = useState(true);
  const [busy, setBusy] = useState(false);

  function pick(place: Place) {
    setAddress('');
    setName('');
    onPick(place, next);
  }

  async function add() {
    const text = address.trim();
    const known = saved.find((p) => p.address.toLowerCase() === text.toLowerCase());
    if (known) return pick(known);
    setBusy(true);
    try {
      const found = await geocode(text);
      if (!found) return notify('Nicht gefunden', 'Bitte die Adresse genauer eingeben, mit Hausnummer und Ort.');
      const { data, error } = await supabase
        .from('stations')
        .insert({ label: name.trim() || text, address: text, lat: found.lat, lng: found.lng, is_custom: true })
        .select('id, label, address, lat, lng')
        .single();
      if (error) return notify('Fehler', error.message);
      pick(data as Place);
    } catch {
      notify('Kein Netz', 'Die Suche hat nicht geklappt.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      {askNext && <SwitchRow label="Als Nächstes anfahren" hint="Aus: erst nach dem letzten Stopp." value={next} onChange={setNext} />}
      <Field label="Neue Adresse" value={address} onChangeText={setAddress} placeholder="Straße und Nummer, Dresden" />
      <Field label="Name (freiwillig)" value={name} onChangeText={setName} placeholder="z. B. Tierarzt" />
      <Btn title="Suchen und übernehmen" icon="search" onPress={add} disabled={!address.trim()} busy={busy} />
      {saved.length > 0 && <H2>Gemerkt</H2>}
      {saved.map((p) => (
        <Btn key={p.id} kind="ghost" title={p.label} onPress={() => pick(p)} />
      ))}
    </Sheet>
  );
}
