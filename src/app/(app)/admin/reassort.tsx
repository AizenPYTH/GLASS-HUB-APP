import { router } from 'expo-router';
import { Boxes, CheckCircle2 } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AdminHeader } from '@/features/admin/admin-header';
import { useRestockPriorities, type RestockPriority } from '@/features/admin/api';
import { toUserMessage } from '@/lib/errors';
import { formatRelative, plural } from '@/lib/format';
import {
  Badge,
  Card,
  EmptyState,
  Enter,
  ErrorState,
  Screen,
  SectionHeader,
  SkeletonList,
  Text,
  spacing,
} from '@/ui';

/**
 * Présentoirs à réassortir en priorité : cases vides, cases sous le seuil et vitres à
 * recommander (même calcul que le bouton « Recommander ce qui manque » des boutiques).
 */
export default function AdminRestockScreen() {
  const priorities = useRestockPriorities();
  const all = priorities.data ?? [];
  const urgent = all.filter((d) => d.to_order_refs > 0);
  const fine = all.length - urgent.length;

  return (
    <Screen
      maxWidth={900}
      refreshing={priorities.isRefetching}
      onRefresh={() => void priorities.refetch()}>
      <AdminHeader
        title="Réassort prioritaire"
        subtitle={
          priorities.data
            ? `${plural(urgent.length, 'présentoir')} à réassortir · ${fine} à jour`
            : 'Présentoirs des boutiques clientes'
        }
      />

      {priorities.error ? (
        <ErrorState
          message={toUserMessage(priorities.error)}
          onRetry={() => void priorities.refetch()}
        />
      ) : !priorities.data ? (
        <SkeletonList rows={4} />
      ) : urgent.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="Tout est à jour"
          message="Aucun présentoir client n’a de case vide ou sous le seuil."
        />
      ) : (
        <>
          <SectionHeader title="Le plus urgent d’abord" count={urgent.length} />
          {urgent.map((display, index) => (
            <Enter key={display.display_id} index={index}>
              <PriorityCard display={display} />
            </Enter>
          ))}
        </>
      )}
    </Screen>
  );
}

function PriorityCard({ display }: { display: RestockPriority }) {
  return (
    <Card
      onPress={() => router.push(`/admin/display/${display.display_id}`)}
      accessibilityLabel={`${display.shop_name}, présentoir ${display.code} : ${plural(display.to_order_units, 'vitre')} à recommander`}
      testID={`restock-${display.code}`}>
      <View style={styles.body}>
        <View style={styles.top}>
          <Boxes size={20} />
          <View style={styles.flex}>
            <Text variant="title3" numberOfLines={1}>
              {display.shop_name}
            </Text>
            <Text variant="footnote" color="textSecondary" numberOfLines={1}>
              {[`Présentoir ${display.code}`, display.city].filter(Boolean).join(' · ')}
            </Text>
          </View>
          <Text variant="title3">{`${display.to_order_units}`}</Text>
        </View>
        <View style={styles.badges}>
          {display.empty ? (
            <Badge label={plural(display.empty, 'case vide', 'cases vides')} tone="danger" />
          ) : null}
          {display.low ? <Badge label={`${display.low} sous le seuil`} tone="warning" /> : null}
          <Badge
            label={`${plural(display.to_order_refs, 'référence')} · ${plural(display.to_order_units, 'vitre')}`}
            tone="neutral"
          />
          {display.open_order ? <Badge label="Commande en cours" tone="accent" /> : null}
        </View>
        <Text variant="footnote" color="textSecondary">
          {[
            `${plural(display.sold_7d, 'vitre vendue', 'vitres vendues')} sur 7 jours`,
            display.last_order_at
              ? `dernière commande ${formatRelative(display.last_order_at)}`
              : 'jamais commandé',
          ].join(' · ')}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.sm },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1, minWidth: 0 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
