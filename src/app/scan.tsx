import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { Flashlight, FlashlightOff, ScanQrCode, X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { isConnectionQr } from '@/features/auth/login';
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
  const [state, setState] = useState<{ status: 'idle' } | { status: 'message'; message: string }>({
    status: 'idle',
  });
  const locked = useRef(false);

  function close() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  function onScanned(data: string) {
    if (locked.current) return;
    locked.current = true;
    // Seul le QR commun GlassHub est accepté ; son contenu n'est jamais ouvert ni exécuté.
    if (isConnectionQr(data)) {
      router.replace('/boutique');
      return;
    }
    setState({
      status: 'message',
      message: 'Ce QR code n’est pas celui d’un présentoir GlassHub.',
    });
  }

  function retry() {
    locked.current = false;
    setState({ status: 'idle' });
  }

  const header = (
    <View style={styles.topBar}>
      <Text variant="title3">Scanner le QR code</Text>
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
              ? 'Le scan est disponible dans l’application iPhone.'
              : 'L’appareil photo sert uniquement à lire le QR code du présentoir.'
          }
          action={
            <View style={styles.permissionActions}>
              {Platform.OS === 'web' ? null : (
                <Button
                  label={
                    permission.canAskAgain ? 'Autoriser l’appareil photo' : 'Ouvrir les réglages'
                  }
                  onPress={requestPermission}
                />
              )}
              <Button
                label="Saisir le code boutique"
                variant="ghost"
                onPress={() => router.replace('/boutique')}
                testID="scan-sign-in"
              />
            </View>
          }
        />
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
      </View>
      <View style={styles.footer}>
        {state.status === 'message' ? (
          <>
            <Notice tone="warning" message={state.message} />
            <Button label="Scanner à nouveau" variant="secondary" onPress={retry} />
          </>
        ) : (
          <Text variant="footnote" color="textSecondary" align="center">
            Visez le QR code collé sur le présentoir.
          </Text>
        )}
        <Button
          label={torch ? 'Éteindre la lampe' : 'Allumer la lampe'}
          variant="ghost"
          icon={torch ? FlashlightOff : Flashlight}
          onPress={() => setTorch((value) => !value)}
        />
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
  permissionActions: { gap: spacing.sm, alignSelf: 'stretch' },
}));
