import { useFocusEffect } from 'expo-router';
import { BuildingIcon } from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';

import { alpha, COLORS } from '@/components/kit';
import { Badge } from '@/components/screen';
import { Section } from '@/components/section';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { shortDate } from '@/lib/dates';
import {
  gymPayments,
  gymStatusLabel,
  gymStatusTone,
  listGyms,
  requestStatusLabel,
  submitGymPayment,
  syncGyms,
  type Gym,
  type GymPaymentRequest,
  type GymPayments,
} from '@/lib/gyms';

function toneForRequest(status: string) {
  return status === 'approved'
    ? ('success' as const)
    : status === 'rejected'
      ? ('danger' as const)
      : status === 'submitted'
        ? ('warning' as const)
        : ('info' as const);
}

const TONE_COLOR = {
  success: COLORS.green,
  danger: COLORS.rose,
  warning: COLORS.amber,
  info: COLORS.sky,
} as const;

function RequestCard({
  gym,
  req,
  banks,
  onSubmitted,
}: {
  gym: Gym;
  req: GymPaymentRequest;
  banks: GymPayments['bank_accounts'];
  onSubmitted: () => void;
}) {
  const [method, setMethod] = React.useState<'telebirr' | 'cbe'>('telebirr');
  const [reference, setReference] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const canSubmit = req.status === 'due' || req.status === 'rejected';

  async function submit() {
    if (!reference.trim()) return setError('Enter the reference number of your transfer.');
    setBusy(true);
    setError(null);
    try {
      await submitGymPayment(gym.id, req.id, method, reference.trim());
      setReference('');
      onSubmitted();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not submit the reference.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View
      className="gap-2 rounded-2xl p-3.5"
      style={{
        backgroundColor: alpha(TONE_COLOR[toneForRequest(req.status)], 0.07),
        borderWidth: 1,
        borderColor: alpha(TONE_COLOR[toneForRequest(req.status)], 0.28),
      }}>
      <View className="flex-row items-center justify-between gap-2">
        <Text className="text-lg font-black tracking-tight">{req.amount_due} ETB</Text>
        <Badge tone={toneForRequest(req.status)} label={requestStatusLabel(req.status)} />
      </View>
      <Text variant="muted" className="text-xs">
        {req.period_start && req.period_end
          ? `${shortDate(req.period_start)} – ${shortDate(req.period_end)}`
          : 'Rent'}
        {req.due_date ? ` · due ${shortDate(req.due_date)}` : ''}
      </Text>
      {req.reference ? (
        <Text variant="muted" className="text-xs">
          Reference: {req.reference}{req.method ? ` (${req.method})` : ''}
        </Text>
      ) : null}
      {req.status === 'rejected' ? (
        <Text className="text-xs text-destructive">
          Rejected by the receptionist{req.decision_note ? `: ${req.decision_note}` : '.'} Send the correct
          reference below.
        </Text>
      ) : null}
      {req.status === 'approved' ? (
        <Text className="text-xs text-success">Approved by the receptionist.</Text>
      ) : null}
      {canSubmit ? (
        <View className="gap-2">
          {banks.map((b) => (
            <Text key={b.id} variant="muted" className="text-xs" selectable>
              {b.bank.toUpperCase()} · {b.account_name} · {b.account_number}
            </Text>
          ))}
          <View className="flex-row gap-2">
            {(['telebirr', 'cbe'] as const).map((m) => (
              <Button key={m} size="sm" variant={method === m ? 'default' : 'outline'} onPress={() => setMethod(m)}>
                <Text className="text-sm">{m === 'cbe' ? 'CBE' : 'Telebirr'}</Text>
              </Button>
            ))}
          </View>
          <Input
            placeholder="Reference number"
            autoCapitalize="characters"
            value={reference}
            onChangeText={setReference}
          />
          {error ? <Text className="text-xs text-destructive">{error}</Text> : null}
          <Button size="sm" disabled={busy} onPress={() => void submit()}>
            <Text>{busy ? 'Submitting…' : 'Submit reference'}</Text>
          </Button>
        </View>
      ) : null}
    </View>
  );
}

function GymPaymentsCard({ gym }: { gym: Gym }) {
  const [data, setData] = React.useState<GymPayments | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    try {
      setError(null);
      setData(await gymPayments(gym.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load gym payments.');
    }
  }, [gym.id]);

  React.useEffect(() => {
    if (gym.link_status === 'active') void load();
  }, [gym.link_status, load]);

  return (
    <Section
      title={gym.name}
      subtitle={`Gym rent · TIN ${gym.tin}`}
      icon={BuildingIcon}
      color={COLORS.sky}
      action={<Badge tone={gymStatusTone(gym)} label={gymStatusLabel(gym)} />}>
      {gym.link_status === 'pending' ? (
        <Text variant="muted" className="text-xs">
          Waiting for the gym receptionist to register you. Rent requests appear here after that.
        </Text>
      ) : null}
      {gym.link_status === 'unlinked' ? (
        <Text className="text-xs text-destructive">{gym.last_error || 'This gym is not linked yet.'}</Text>
      ) : null}
      {error ? <Text className="text-xs text-destructive">{error}</Text> : null}
      {gym.link_status === 'active' && data ? (
        data.requests.length === 0 ? (
          <Text variant="muted" className="text-xs">
            No rent requests yet.
          </Text>
        ) : (
          data.requests.map((r) => (
            <RequestCard key={r.id} gym={gym} req={r} banks={data.bank_accounts} onSubmitted={() => void load()} />
          ))
        )
      ) : null}
    </Section>
  );
}

/** Rent the trainer pays to the gym(s) they work at — only gyms in the gym system have payments. */
export function GymPaymentsSection() {
  const [gyms, setGyms] = React.useState<Gym[]>([]);

  useFocusEffect(
    React.useCallback(() => {
      let live = true;
      listGyms()
        .then((g) => live && setGyms(g))
        .catch(() => undefined);
      syncGyms()
        .then((r) => live && setGyms(r.gyms))
        .catch(() => undefined);
      return () => {
        live = false;
      };
    }, [])
  );

  const linked = gyms.filter((g) => g.in_gym_system);
  if (linked.length === 0) return null;
  return (
    <>
      {linked.map((g) => (
        <GymPaymentsCard key={`${g.id}:${g.link_status}`} gym={g} />
      ))}
    </>
  );
}
