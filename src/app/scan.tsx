import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { Flashlight, FlashlightOff, ScanQrCode, X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useSession } from '@/features/auth/session-provider';
import { useDisplayLink } from '@/features/displays/use-display-link';
import {
  Button,
  EmptyState,
  Notice,
  PressableScale,
  Text,
  makeStyles,
  radius,
  spacing,
  useTheme,
} from '@/ui';

export default function ScanScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const { state, handle, reset } = useDisplayLink();
  const { status: authStatus } = useSession();
  const locked = useRef(false);

  // Accès au QR du présentoir de démonstration (compte connecté : le catalogue est réservé).
  const demoLink =
    authStatus === 'signedIn' ? (
      <Button
        label="Pas de présentoir ? QR de démonstration"
        variant="ghost"
        size="md"
        onPress={() => router.push('/demo')}
        testID="scan-demo-qr"
      />
    ) : null;

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  function onScanned(data: string) {
    if (locked.current || state.status === 'resolving') return;
    locked.current = true;
    void handle(data);
  }

  function retry() {
    locked.current = false;
    reset();
  }

  const header = (
    <View style={styles.topBar}>
      <Text variant="title3">Scanner le présentoir</Text>
      <PressableScale onPress={close} accessibilityLabel="Fermer" style={styles.iconButton}>
        <X size={22} color={colors.text} />
      </PressableScale>
    </View>
  );

  if (!permission) {
    return <SafeAreaView style={styles.root}>{header}</SafeAreaView>;
  }

  if (!permission.granted || Platform.OS === 'web') {
    return (
      <SafeAreaView style={styles.root}>
        {header}
        <EmptyState
          icon={ScanQrCode}
          title="Accès à l’appareil photo"
          message={
            Platform.OS === 'web'
              ? 'Le scan de QR code est disponible dans l’application iPhone.'
              : 'GlassHub Pro utilise l’appareil photo uniquement pour lire le QR code de votre présentoir.'
          }
          action={
            Platform.OS === 'web' ? null : (
              <Button
                label={
                  permission.canAskAgain ? 'Autoriser l’appareil photo' : 'Ouvrir les réglages'
                }
                onPress={requestPermission}
              />
            )
          }
        />
        <View style={styles.footer}>{demoLink}</View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      {header}
      <View style={styles.cameraWrap}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={state.status === 'idle' ? ({ data }) => onScanned(data) : undefined}
        />
        <View style={styles.frame} pointerEvents="none" />
        {state.status === 'resolving' ? (
          <View style={styles.overlay}>
            <ActivityIndicator color={colors.accent} size="large" />
            <Text variant="subhead">Vérification du présentoir…</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.footer}>
        {state.status === 'message' ? (
          <>
            <Notice tone={state.tone} message={state.message} />
            <Button label="Scanner à nouveau" variant="secondary" onPress={retry} />
          </>
        ) : (
          <Text variant="footnote" color="textSecondary" align="center">
            Visez le QR code « GH-… » collé sur votre présentoir GlassHub 76.
          </Text>
        )}
        <Button
          label={torch ? 'Éteindre la lampe' : 'Allumer la lampe'}
          variant="ghost"
          icon={torch ? FlashlightOff : Flashlight}
          onPress={() => setTorch((value) => !value)}
        />
        {demoLink}
      </View>
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors, shadows }) => ({
  root: { flex: 1, backgroundColor: colors.background },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  cameraWrap: {
    flex: 1,
    marginHorizontal: spacing.xl,
    borderRadius: radius.xxl,
    overflow: 'hidden',
    backgroundColor: '#07080A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    width: 230,
    height: 230,
    borderRadius: radius.xxl,
    borderWidth: 3,
    borderColor: colors.accent,
    boxShadow: `0px 0px 0px 6px ${colors.accentSoft}`,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  footer: { padding: spacing.xl, gap: spacing.md },
}));
