import { Card, H2, Screen, T } from '@/components/ui';
import { LEGAL_DATE, PRIVACY_TEXT } from '@/lib/legal';

export default function Privacy() {
  return (
    <Screen>
      <T small muted>
        {LEGAL_DATE}
      </T>
      {PRIVACY_TEXT.map((p) => (
        <Card key={p.title}>
          <H2>{p.title}</H2>
          <T>{p.body}</T>
        </Card>
      ))}
    </Screen>
  );
}
