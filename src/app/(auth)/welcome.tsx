import { router } from 'expo-router';
import { LogIn, ScanQrCode } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Button, Logo, Screen, Text, colors, radius, spacing } from '@/ui';

const highlights = [
  { title: 'Trouvez la bonne protection', text: 'Marque, modèle : la référence AI et sa case en un instant.' },
  { title: 'Pilotez votre stock', text: 'Ventes, entrées et alertes de stock faible en temps réel.' },
  { title: 'Réapprovisionnez simplement', text: 'Commandes centralisées par SNOWOLF, suivies jusqu’à réception.' },
];

export default function WelcomeScreen() {
  return (
    <Screen edges={['top', 'bottom']} contentStyle={styles.content}>
      <Animated.View entering={FadeInDown.duration(400)} style={styles.hero}>
        <Logo size={44} />
        <Text variant="display" style={styles.title}>
          Le présentoir intelligent des pros de la réparation.
        </Text>
        <Text variant="callout" color="textSecondary">
          GlassHub Pro relie votre présentoir GlassHub 76 à votre stock, votre équipe et SNOWOLF.
        </Text>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(120).duration(400)} style={styles.highlights}>
        {highlights.map((item, index) => (
          <View key={item.title} style={styles.highlight}>
            <View style={styles.index}>
              <Text variant="code" color="accentText">
                {String(index + 1).padStart(2, '0')}
              </Text>
            </View>
            <View style={styles.highlightTexts}>
              <Text variant="bodyStrong">{item.title}</Text>
              <Text variant="footnote" color="textSecondary">
                {item.text}
              </Text>
            </View>
          </View>
        ))}
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(240).duration(400)} style={styles.actions}>
        <Button label="Se connecter" icon={LogIn} onPress={() => router.push('/sign-in')} testID="welcome-sign-in" />
        <Button
          label="Scanner mon présentoir"
          variant="secondary"
          icon={ScanQrCode}
          onPress={() => router.push('/scan')}
        />
        <Text variant="footnote" color="textTertiary" align="center">
          Les comptes sont créés par SNOWOLF ou par l’administrateur de votre boutique. Utilisez le lien
          d’activation reçu par e-mail pour définir votre mot de passe.
        </Text>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'space-between', paddingTop: spacing.xxl, gap: spacing.xxxl },
  hero: { gap: spacing.lg },
  title: { marginTop: spacing.lg },
  highlights: { gap: spacing.md },
  highlight: {
    flexDirection: 'row',
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  index: {
    width: 40,
    height: 40,
    borderRadius: radius.sm + 2,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  highlightTexts: { flex: 1, gap: spacing.xxs },
  actions: { gap: spacing.md },
});
