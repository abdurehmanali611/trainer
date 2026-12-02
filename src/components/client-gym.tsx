import { DoorOpenIcon } from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';

import { alpha, COLORS } from '@/components/kit';
import { Badge } from '@/components/screen';
import { Section } from '@/components/section';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { syncClientToGym, syncStatusLabel, type ClientGymLink } from '@/lib/gyms';

/** Machine ID and sync status of a client at the gym platform. Hidden when no gym is in the gym system. */
export function ClientGymSection({
  clientId,
  link,
  onChanged,
}: {
  clientId: number;
  link: ClientGymLink | null | undefined;
  onChanged: (link: ClientGymLink | null) => void;
}) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function sync() {
    setBusy(true);
    setError(null);
    try {
      onChanged(await syncClientToGym(clientId));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not sync with the gym.');
    } finally {
      setBusy(false);
    }
  }

  const tone = !link
    ? 'default'
    : link.sync_status === 'synced'
      ? 'success'
      : link.sync_status === 'error'
        ? 'danger'
        : 'warning';

  return (
    <Section
      title="Gym access"
      subtitle={link?.gym_name || 'Door machine ID from your gym'}
      icon={DoorOpenIcon}
      color={COLORS.sky}
      action={link ? <Badge tone={tone} label={syncStatusLabel(link)} /> : undefined}>
      <View
        className="flex-row items-center justify-between gap-3 rounded-2xl px-4 py-3.5"
        style={{ backgroundColor: alpha(COLORS.sky, 0.1), borderWidth: 1, borderColor: alpha(COLORS.sky, 0.3) }}>
        <View className="gap-0.5">
          <Text variant="muted" className="text-[11px] font-semibold uppercase tracking-wide">
            Machine ID
          </Text>
          <Text variant="muted" className="text-xs">
            Used at the gym door
          </Text>
        </View>
        <Text
          className="text-3xl font-black tracking-tight"
          style={{ color: link?.machine_id ? COLORS.sky : COLORS.muted, fontVariant: ['tabular-nums'] }}
          selectable>
          {link?.machine_id || '—'}
        </Text>
      </View>
      {!link ? (
        <Text variant="muted" className="text-xs">
          Not sent to the gym yet. Add a gym that uses the gym system on the Gyms screen, then sync.
        </Text>
      ) : null}
      {link?.sync_status === 'not_linked' ? (
        <Text variant="muted" className="text-xs">
          The gym receptionist has not registered you yet. The machine ID arrives once you are linked.
        </Text>
      ) : null}
      {error ? <Text className="text-xs text-destructive">{error}</Text> : null}
      <Button size="sm" variant="outline" disabled={busy} onPress={() => void sync()}>
        <Text className="text-sm">{busy ? 'Syncing…' : 'Sync with gym'}</Text>
      </Button>
    </Section>
  );
}
