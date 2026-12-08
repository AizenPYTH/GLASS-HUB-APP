import { Clock3, RefreshCw, Search, Smartphone } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  isLookupFinished,
  modelPageLink,
  useCreateModelLookup,
  useModelLookup,
  type ModelLookupTicket,
} from '@/features/model-finder/api';
import { displayName } from '@/features/model-finder/detect';
import { QrHalo, ResultPop, WaitingDot } from '@/features/model-finder/qr-motion';
import { toUserMessage } from '@/lib/errors';
import {
  Button,
  Card,
  Chip,
  Enter,
  ErrorState,
  LoadingState,
  Notice,
  QrCode,
  Text,
  spacing,
  useTheme,
} from '@/ui';

const STEPS = [
  'Le client ouvre l’appareil photo de son téléphone et vise ce code.',
  'Il touche le lien qui apparaît : une page s’ouvre, sans rien installer.',
  'Son modèle s’affiche ici et sur son téléphone.',
];

function timeOf(iso: string) {
  return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

/**
 * « Quel est votre modèle ? — Je ne sais pas. » Le vendeur montre un QR code à usage unique ; le
 * client le scanne avec l'appareil photo de son téléphone (sans application) et son modèle
 * s'affiche ici. ADR 0020. Contenu commun à l'écran iPhone (route /modele-client) et à la boîte
 * de dialogue du site. Un QR est créé à l'ouverture ; la relecture (polling) est inchangée.
 */
export function CustomerModelPanel({
  shopId,
  onShowResults,
  wide = false,
}: {
  shopId: string;
  /** Recherche pré-remplie avec le modèle trouvé. */
  onShowResults: (query: string) => void;
  /**
   * Site (boîte de dialogue) : QR à gauche, explications à droite, pour que tout tienne à l'écran
   * sans faire défiler. Sur iPhone : contenu en colonne.
   */
  wide?: boolean;
}) {
  const { colors } = useTheme();
  const create = useCreateModelLookup();
  const ticket: ModelLookupTicket | null = create.data ?? null;
  const createError = create.error ? toUserMessage(create.error) : null;
  const lookup = useModelLookup(ticket?.id);
  const [now, setNow] = useState(() => Date.now());
  const { mutate } = create;

  const newCode = useCallback(() => {
    if (shopId) mutate(shopId);
  }, [shopId, mutate]);

  // Un seul QR à l'ouverture (le double montage du mode strict de React ne doit pas en créer deux).
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    newCode();
  }, [newCode]);

  // Horloge pour l'expiration du QR (la relecture du serveur ne redessine que si le résultat change).
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, []);

  const data = lookup.data;
  const expired = !!ticket && !data?.confirmedAt && new Date(ticket.expiresAt).getTime() <= now;
  const confirmed = !!data?.confirmedAt && !!data.modelName;
  const finished = isLookupFinished(data, now);

  const showResults = onShowResults;

  const title = confirmed ? 'Modèle trouvé' : 'Le client ne connaît pas son modèle ?';
  const steps = (
    <View style={styles.steps}>
      {STEPS.map((step, index) => (
        <View key={index} style={styles.step}>
          <View style={[styles.stepNumber, { backgroundColor: colors.accentSoft }]}>
            <Text variant="footnote" color="accentText">
              {index + 1}
            </Text>
          </View>
          <Text variant="callout" style={styles.stepText}>
            {step}
          </Text>
        </View>
      ))}
    </View>
  );

  const qrCard = ticket ? (
    <Card>
      <View style={styles.qrBlock}>
        <QrHalo
          waiting={!expired && !data?.detectedAt}
          detectedKey={data?.detectedAt ?? null}
          size={240}>
          <View style={expired ? styles.qrExpired : undefined}>
            <QrCode
              value={modelPageLink(ticket.token)}
              size={240}
              accessibilityLabel="QR code à scanner par le client pour trouver son modèle"
            />
          </View>
        </QrHalo>
        {expired ? (
          <Notice tone="warning" message="Ce QR code a expiré." />
        ) : data?.detectedAt ? (
          <DetectedState
            platform={data.platform}
            modelCode={data.modelCode}
            candidates={data.candidates}
            onPick={showResults}
          />
        ) : (
          <View style={styles.waiting} testID="model-waiting">
            <WaitingDot />
            <Clock3 size={16} color={colors.textSecondary} />
            <Text variant="footnote" color="textSecondary">
              En attente du scan · valable jusqu’à {timeOf(ticket.expiresAt)}
            </Text>
          </View>
        )}
        {expired || finished ? (
          <Button
            label="Nouveau QR code"
            icon={RefreshCw}
            onPress={newCode}
            loading={create.isPending}
            testID="model-new"
          />
        ) : null}
      </View>
    </Card>
  ) : null;

  const resultCard =
    confirmed && data ? (
      <ResultPop>
        <Card testID="model-result">
          <View style={styles.result}>
            <Text variant="caption" color="accentText">
              Modèle du client
            </Text>
            <Text variant="display" testID="model-result-name">
              {displayName(data.brand, data.modelName!)}
            </Text>
            {data.modelCode ? (
              <Text variant="footnote" color="textSecondary">
                Référence fabricant : {data.modelCode}
              </Text>
            ) : null}
            <Button
              label="Voir les vitres pour ce modèle"
              icon={Search}
              onPress={() => showResults(data.searchQuery ?? data.modelName!)}
              testID="model-see-results"
            />
            <Button
              label="Nouveau client"
              variant="secondary"
              icon={RefreshCw}
              onPress={newCode}
              loading={create.isPending}
              testID="model-new"
            />
          </View>
        </Card>
      </ResultPop>
    ) : null;

  const main = createError ? (
    <ErrorState message={createError} onRetry={newCode} retrying={create.isPending} />
  ) : !ticket ? (
    <LoadingState label="Préparation du QR code…" />
  ) : (
    (resultCard ?? qrCard)
  );

  if (wide) {
    return (
      <View style={styles.wide}>
        <Enter index={0} style={styles.wideMain}>
          {main}
        </Enter>
        <Enter index={1} style={styles.wideSide}>
          <Text variant="title2" accessibilityRole="header" testID="model-title">
            {title}
          </Text>
          {!confirmed ? (
            <Text variant="callout" color="textSecondary">
              Il scanne ce QR code avec son téléphone : aucune application à installer.
            </Text>
          ) : null}
          {!confirmed ? steps : null}
        </Enter>
      </View>
    );
  }

  return (
    <>
      <Enter index={0} style={styles.header}>
        <View style={[styles.badge, { backgroundColor: colors.accentSoft }]}>
          <Smartphone size={26} color={colors.accentText} />
        </View>
        <Text variant="title1" accessibilityRole="header" testID="model-title">
          {title}
        </Text>
        {!confirmed ? (
          <Text variant="callout" color="textSecondary">
            Il scanne ce QR code avec son téléphone : aucune application à installer.
          </Text>
        ) : null}
      </Enter>

      {resultCard || createError || !ticket ? (
        main
      ) : (
        <>
          <Enter index={1}>{qrCard}</Enter>
          <Enter index={2}>
            <Card>{steps}</Card>
          </Enter>
        </>
      )}
    </>
  );
}

/** Scanné : en attente du choix du client (iPhone) ou de la saisie du nom (Android inconnu). */
function DetectedState({
  platform,
  modelCode,
  candidates,
  onPick,
}: {
  platform: 'ios' | 'android' | 'other' | null;
  modelCode: string | null;
  candidates: string[];
  onPick: (query: string) => void;
}) {
  if (platform === 'ios' && candidates.length > 0) {
    return (
      <View style={styles.detected} testID="model-detected">
        <Text variant="bodyStrong">iPhone scanné</Text>
        <Text variant="footnote" color="textSecondary">
          Le client choisit son modèle parmi ceux de même taille d’écran. Vous pouvez aussi chercher
          directement :
        </Text>
        <View style={styles.candidates}>
          {candidates.map((name) => (
            <Chip key={name} label={name} onPress={() => onPick(name.replace(/\s*\(.*\)$/, ''))} />
          ))}
        </View>
      </View>
    );
  }
  return (
    <View style={styles.detected} testID="model-detected">
      <Text variant="bodyStrong">
        {platform === 'android' ? 'Téléphone Android scanné' : 'Code scanné'}
      </Text>
      <Text variant="footnote" color="textSecondary">
        {modelCode ? `Référence fabricant : ${modelCode}. ` : ''}
        Le client tape le nom de son modèle (affiché dans les réglages de son téléphone).
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm, marginBottom: spacing.xl },
  badge: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  qrBlock: { alignItems: 'center', gap: spacing.lg },
  qrExpired: { opacity: 0.25 },
  waiting: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  detected: { alignSelf: 'stretch', gap: spacing.sm },
  candidates: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  result: { gap: spacing.md },
  wide: { flexDirection: 'row', gap: spacing.xl, alignItems: 'flex-start' },
  wideMain: { width: 340 },
  wideSide: { flex: 1, gap: spacing.md, paddingTop: spacing.sm },
  steps: { gap: spacing.md },
  step: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  stepNumber: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { flex: 1 },
});
