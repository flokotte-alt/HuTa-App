import { Linking } from 'react-native';
import { Btn, Card, H2, Screen, T } from '@/components/ui';
import { LEGAL_DATE, TERMS_TEXT, WEBSITE_AGB_URL } from '@/lib/legal';

export default function Terms() {
  return (
    <Screen>
      <T small muted>
        {LEGAL_DATE}
      </T>
      {TERMS_TEXT.map((p) => (
        <Card key={p.title}>
          <H2>{p.title}</H2>
          <T>{p.body}</T>
        </Card>
      ))}
      <Btn kind="secondary" title="Unsere vollständigen AGB (Website)" icon="open-outline" onPress={() => Linking.openURL(WEBSITE_AGB_URL)} />
    </Screen>
  );
}
