import { router } from 'expo-router';
import { ChevronLeft, KeyRound, LayoutGrid, MapPin, ShieldCheck, Store } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type TextInputInstance } from 'react-native';

import { activateWithCode, findShop, type FoundShop } from '@/features/auth/api';
import { formatCodeInput, normalizeShopCode } from '@/features/auth/login';
import { readRemembered, remember } from '@/features/auth/remembered';
import { toUserMessage } from '@/lib/errors';
import {
  Button,
  Card,
  Enter,
  Halo,
  IconButton,
  Notice,
  Screen,
  Text,
  TextField,
  spacing,
  useTheme,
} from '@/ui';

/**
 * Après « Commencer » : « Code boutique » (imprimé sur la fiche de livraison, le même pour toute
 * l'équipe) → boutique reconnue → première connexion (code d'activation) ou « J'ai déjà un
 * compte ». Le code boutique n'ouvre rien à lui seul : il faut un code d'activation ou un mot de
 * passe, et les essais sont limités côté serveur.
 */
export default function ShopCodeScreen() {
  const { colors } = useTheme();
  const [shopCode, setShopCode] = useState('');
  const [shop, setShop] = useState<FoundShop | null>(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const codeRef = useRef<TextInputInstance>(null);

  // Appareil déjà utilisé : le code boutique est déjà rempli.
  useEffect(() => {
    void readRemembered().then((value) => {
      if (value.shopCode) setShopCode((current) => current || value.shopCode!);
    });
  }, []);

  async function lookUp() {
    setError(null);
    const normalized = normalizeShopCode(shopCode);
    if (!normalized) {
      setError('Le code boutique a 8 caractères, par exemple K7P4-M2QX.');
      return;
    }
    setLoading(true);
    try {
      const found = await findShop(normalized);
      if (!found) {
        setError('Code boutique inconnu. Vérifiez la fiche remise avec le présentoir.');
        return;
      }
      setShop(found);
      void remember({ shopCode: found.shopCode, shopName: found.name });
      setTimeout(() => codeRef.current?.focus(), 250);
    } catch (e) {
      setError(toUserMessage(e, 'Vérification impossible. Réessayez.'));
    } finally {
      setLoading(false);
    }
  }

  async function activate() {
    if (!shop) return;
    setError(null);
    if (code.replace(/[\s-]/g, '').length !== 8) {
      setError('Le code d’activation a 8 caractères (ex. 7KQ2-9XMB).');
      return;
    }
    setLoading(true);
    try {
      const loginId = await activateWithCode(shop.shopCode, code);
      await remember({ loginId });
      // La session est ouverte : l'écran « Première connexion » s'affiche (routes protégées).
    } catch (e) {
      setError(toUserMessage(e, 'Activation impossible. Réessayez.'));
      setLoading(false);
    }
  }

  function changeShop() {
    setShop(null);
    setCode('');
    setError(null);
  }

  return (
    <Screen
      entrance={false}
      maxWidth={400}
      desktopCentered
      keyboardAware
      edges={['top', 'bottom']}
      backdrop={<Halo />}>
      <IconButton
        icon={ChevronLeft}
        accessibilityLabel="Retour"
        onPress={() =>
          shop ? changeShop() : router.canGoBack() ? router.back() : router.replace('/welcome')
        }
        style={styles.back}
      />

      <Enter index={0} style={styles.titles}>
        <Text variant="caption" color="accentText">
          GlassHub Pro
        </Text>
        <Text variant="hero" accessibilityRole="header">
          {shop ? 'Première connexion' : 'Code boutique'}
        </Text>
        <Text variant="callout" color="textSecondary">
          {shop
            ? 'Saisissez le code d’activation reçu avec le présentoir ou envoyé par un collègue.'
            : 'Il figure sur la fiche remise avec le présentoir. Il est le même pour toute l’équipe.'}
        </Text>
      </Enter>

      {shop ? (
        <Enter index={1} style={styles.form}>
          <Card testID="shop-found">
            <View style={styles.shopRow}>
              <View style={[styles.shopIcon, { backgroundColor: colors.accentSoft }]}>
                <Store size={20} color={colors.accentText} />
              </View>
              <Text variant="bodyStrong" numberOfLines={2} style={styles.shopName}>
                {shop.name}
              </Text>
              <Button label="Changer" variant="ghost" onPress={changeShop} testID="shop-change" />
            </View>
            <View style={styles.shopDetails}>
              {shopAddress(shop) ? (
                <View style={styles.shopMeta}>
                  <MapPin size={14} color={colors.textTertiary} />
                  <Text
                    variant="callout"
                    color="textSecondary"
                    style={styles.shopMetaText}
                    testID="shop-found-address">
                    {shopAddress(shop)}
                  </Text>
                </View>
              ) : null}
              <View style={styles.shopMeta}>
                <LayoutGrid size={14} color={colors.textTertiary} />
                <Text variant="callout" color="textSecondary" testID="shop-found-displays">
                  {displayLabel(shop.displayCount)}
                </Text>
              </View>
              <View style={styles.shopMeta}>
                <KeyRound size={14} color={colors.textTertiary} />
                <Text variant="callout" color="textSecondary">
                  Code boutique{' '}
                  <Text variant="code" color="text">
                    {shop.shopCode}
                  </Text>
                </Text>
              </View>
            </View>
          </Card>
          <TextField
            ref={codeRef}
            label="Code d’activation"
            icon={KeyRound}
            value={code}
            onChangeText={(value) => setCode((previous) => formatCodeInput(value, previous))}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            returnKeyType="go"
            onSubmitEditing={activate}
            placeholder="7KQ2-9XMB"
            testID="activation-code"
          />
          {error ? <Notice tone="danger" message={error} /> : null}
          <View style={styles.actions}>
            <Button
              label="Activer mon compte"
              onPress={activate}
              loading={loading}
              testID="activation-submit"
            />
            <Button
              label="J’ai déjà un compte"
              variant="ghost"
              onPress={() => router.push({ pathname: '/sign-in', params: { shop: shop.name } })}
              testID="shop-sign-in"
            />
          </View>
        </Enter>
      ) : (
        <Enter index={1} style={styles.form}>
          <TextField
            label="Code boutique"
            icon={Store}
            value={shopCode}
            onChangeText={(value) => setShopCode((previous) => formatCodeInput(value, previous))}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            returnKeyType="go"
            onSubmitEditing={lookUp}
            placeholder="K7P4-M2QX"
            testID="shop-code-input"
          />
          {error ? <Notice tone="danger" message={error} /> : null}
          <View style={styles.actions}>
            <Button
              label="Continuer"
              onPress={lookUp}
              loading={loading}
              testID="shop-code-submit"
            />
            <Button
              label="J’ai déjà un compte"
              variant="ghost"
              onPress={() => router.push('/sign-in')}
              testID="shop-code-sign-in"
            />
          </View>
        </Enter>
      )}

      <Enter index={2} style={styles.trust}>
        <ShieldCheck size={14} color={colors.textTertiary} />
        <Text variant="footnote" color="textTertiary">
          Chaque personne a son propre compte · même boutique, même stock
        </Text>
      </Enter>
    </Screen>
  );
}

/** « 18 rue Honnorat, 13003 Marseille » (parties absentes ignorées). */
function shopAddress(shop: FoundShop) {
  const town = [shop.postalCode, shop.city].filter(Boolean).join(' ');
  return [shop.address, town].filter(Boolean).join(', ');
}

function displayLabel(count: number) {
  if (count === 0) return 'Aucun présentoir';
  return count === 1 ? '1 présentoir' : `${count} présentoirs`;
}

const styles = StyleSheet.create({
  back: { marginTop: spacing.sm },
  titles: { gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.sm },
  form: { gap: spacing.md },
  shopRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  shopIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopName: { flex: 1 },
  shopDetails: { gap: spacing.xs + 2, marginTop: spacing.md },
  shopMeta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  shopMetaText: { flexShrink: 1 },
  actions: { gap: spacing.xs, marginTop: spacing.sm },
  trust: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
    marginTop: spacing.lg,
  },
});
