// Unbekannter Link (zum Beispiel dogworker-dresden.de/huta-app): einfach zur Startseite
import { Redirect } from 'expo-router';

export default function NotFound() {
  return <Redirect href="/" />;
}
