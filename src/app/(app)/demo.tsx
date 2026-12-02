import { router } from 'expo-router';
import { Monitor, ScanQrCode, Smartphone, X } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { DEMO_DISPLAY_QR, DEMO_DISPLAY_TOKEN, isDemoDisplay } from '@/features/demo/demo-display';
import { useDemoControls } from '@/features/demo/use-demo';
import {
  Button,
  Card,
  HeroCard,
  NavBar,
  Notice,
  QrCode,
  Screen,
  ScreenHeader,
  Text,
  makeStyles,
  radius,
  spacing,
  useTheme,
} from '@/ui';

/**
 * QR code du présentoir de démonstration GH-001, au même format que les étiquettes réelles.
 * À afficher sur un autre écran (ordinateur, tablette, second téléphone) puis à scanner avec cet
 * iPhone : le scan suit exactement le parcours d'un vrai présentoir.
 */
export default function DemoQrScreen() {
  const { display } = useSession();
  const styles = useStyles();
  const demo = useDemoControls();
  const active = isDemoDisplay(display?.id);

  return (
    <Screen>
      <NavBar fallbackHref="/account" />
      <ScreenHeader
        eyebrow="Démonstration"
        title="Présentoir de démonstration"
        subtitle="GH-001 · stock fictif, aucune donnée réelle modifiée"
      />

      <HeroCard style={layout.qrCard}>
        <View style={styles.qrFrame}>
          <QrCode
            value={DEMO_DISPLAY_QR}
            size={232}
            accessibilityLabel="QR code du présentoir de démonstration GH-001"
          />
        </View>
        <Text variant="codeLarge" align="center">
          GH-001
        </Text>
        <Text variant="footnote" color="textSecondary" align="center">
          Présentoir de démonstration · même format que les étiquettes réelles
        </Text>
      </HeroCard>

      <Card>
        <Text variant="title3">Tester le scan</Text>
        <View style={layout.steps}>
          <Step
            icon={Monitor}
            text="Affichez ce QR sur un autre écran : ordinateur, tablette ou second téléphone (voir docs/demo dans le dépôt)."
          />
          <Step
            icon={ScanQrCode}
            text="Sur cet iPhone : Accueil ou Compte → « Scanner », puis visez le QR."
          />
          <Step
            icon={Smartphone}
            text="L’appareil photo de l’iPhone fonctionne aussi : touchez « Ouvrir dans GlassHub Pro »."
          />
        </View>
        <Text variant="footnote" color="textTertiary">
          {`Contenu du QR : ${DEMO_DISPLAY_QR}`}
        </Text>
      </Card>

      <Button
        label="Scanner un présentoir"
        icon={ScanQrCode}
        onPress={() => router.push('/scan')}
        testID="demo-scan"
      />
      <Button
        label="Ouvrir la démo sans scanner"
        variant="secondary"
        onPress={() =>
          router.push({ pathname: '/d/[token]', params: { token: DEMO_DISPLAY_TOKEN } })
        }
        accessibilityHint="Même parcours qu’un scan, sur cet iPhone"
        testID="demo-open"
      />
      {active ? (
        <>
          <Notice tone="warning" message="La démonstration est en cours sur cet iPhone." />
          <Button
            label="Quitter la démonstration"
            variant="ghost"
            icon={X}
            onPress={() => {
              demo.stop();
              router.replace('/');
            }}
          />
        </>
      ) : null}
      <Text variant="footnote" color="textTertiary" align="center">
        Les ventes de démonstration restent sur cet iPhone et disparaissent en quittant la démo.
      </Text>
    </Screen>
  );
}

function Step({ icon: Icon, text }: { icon: typeof Monitor; text: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={layout.step}>
      <View style={styles.stepIcon}>
        <Icon size={17} color={colors.accentText} />
      </View>
      <Text variant="callout" color="textSecondary" style={layout.stepText}>
        {text}
      </Text>
    </View>
  );
}

const layout = StyleSheet.create({
  qrCard: { alignItems: 'center', gap: spacing.md },
  steps: { gap: spacing.md, marginTop: spacing.md, marginBottom: spacing.md },
  step: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  stepText: { flex: 1 },
});

const useStyles = makeStyles(({ colors, shadows }) => ({
  qrFrame: {
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.qrBackground,
    ...shadows.card,
  },
  stepIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.md - 2,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
