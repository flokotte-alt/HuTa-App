// Wer faehrt. Die Wochenregel steht hier, Abweichungen einzelner Tage in der Tabelle day_drivers.
import { parseIso } from './dates';

export const DRIVERS = ['Flo', 'Sindy'];

// Montag bis Freitag
const WEEK = ['Sindy', 'Sindy', 'Flo', 'Flo', 'Flo'];

export const driverOf = (day: string) => WEEK[parseIso(day).getDay() - 1] ?? WEEK[0];
