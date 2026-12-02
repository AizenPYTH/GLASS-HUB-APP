import { router } from 'expo-router';
import { Boxes, LogIn, ScanQrCode, Search, Truck, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import {
  Button,
  Halo,
  Logo,
  Screen,
  Text,
  Enter,
  makeStyles,
  radius,
  spacing,
  useTheme,
} from '@/ui';

const highlights: { title: string; text: string; icon: LucideIcon }[] = [
  {
    title: 'Trouvez la bonne protection',
    text: 'Marque, modèle : la référence AI et sa case en un instant.',
    icon: Search,
  },
  {
    title: 'Pilotez votre stock',
    text: 'Ventes, entrées et alertes de stock faible en temps réel.',
    icon: Boxes,
  },
  {
    title: 'Réapprovisionnez simplement',
    text: 'Commandes centralisées par SNOWOLF, suivies jusqu’à réception.',
    icon: Truck,
  },
];

export default function WelcomeScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Screen
      entrance={false}
      edges={['top', 'bottom']}
      contentStyle={layout.content}
      backdrop={<Halo height={520} />}>
      <Enter index={0} style={layout.hero}>
        <Logo size={44} />
        <Text variant="display" style={layout.title}>
          Le présentoir intelligent des pros de la réparation.
        </Text>
        <Text variant="callout" color="textSecondary">
          GlassHub Pro relie votre présentoir GlassHub 76 à votre stock, votre équipe et SNOWOLF.
        </Text>
      </Enter>

      <View style={layout.highlights}>
        {highlights.map((item, index) => {
          const Icon = item.icon;
          return (
            <Enter key={item.title} index={index + 1} style={styles.highlight}>
              <View style={styles.icon}>
                <Icon size={20} color={colors.accentText} strokeWidth={2.1} />
              </View>
              <View style={layout.highlightTexts}>
                <Text variant="bodyStrong">{item.title}</Text>
                <Text variant="footnote" color="textSecondary">
                  {item.text}
                </Text>
              </View>
            </Enter>
          );
        })}
      </View>

      <Enter index={4} style={layout.actions}>
        <Button
          label="Se connecter"
          icon={LogIn}
          onPress={() => router.push('/sign-in')}
          testID="welcome-sign-in"
        />
        <Button
          label="Scanner mon présentoir"
          variant="secondary"
          icon={ScanQrCode}
          onPress={() => router.push('/scan')}
        />
        <Text variant="footnote" color="textTertiary" align="center">
          Les comptes sont créés par SNOWOLF ou par l’administrateur de votre boutique. Utilisez le
          lien d’activation reçu par e-mail pour définir votre mot de passe.
        </Text>
      </Enter>
    </Screen>
  );
}

const layout = StyleSheet.create({
  content: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingTop: spacing.xxl,
    gap: spacing.xxxl,
  },
  hero: { gap: spacing.lg },
  title: { marginTop: spacing.lg },
  highlights: { gap: spacing.md },
  highlightTexts: { flex: 1, gap: spacing.xxs },
  actions: { gap: spacing.md },
});

const useStyles = makeStyles(({ colors, shadows, isDark }) => ({
  highlight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    borderWidth: isDark ? StyleSheet.hairlineWidth : 0,
    borderColor: colors.border,
    ...shadows.card,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.md + 2,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
