import { useFocusEffect } from 'expo-router';
import { BuildingIcon, PlusIcon, RefreshCwIcon, StarIcon, Trash2Icon } from 'lucide-react-native';
import * as React from 'react';
import { View } from 'react-native';

import { alpha, COLORS, IconBubble, NEUTRAL } from '@/components/kit';
import { Badge, EmptyView, ErrorView, LoadingView, Screen, ScreenHeader } from '@/components/screen';
import { Section } from '@/components/section';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { ApiError } from '@/lib/api';
import { confirmAction } from '@/lib/confirm';
import {
  createGym,
  deleteGym,
  gymStatusLabel,
  gymStatusTone,
  listGyms,
  syncGyms,
  updateGym,
  type Gym,
  type GymForm,
} from '@/lib/gyms';

const EMPTY: GymForm = {
  name: '',
  tin: '',
  telebirr_number: '',
  bank_name: '',
  bank_account_name: '',
  bank_account_number: '',
  is_main: false,
};

function Field({ label, hint, ...props }: { label: string; hint?: string } & React.ComponentProps<typeof Input>) {
  return (
    <View className="gap-1.5">
      <Text className="text-xs font-semibold text-foreground/80">{label}</Text>
      <Input {...props} />
      {hint ? (
        <Text variant="muted" className="text-xs">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

function GymFormPanel({
  gym,
  onDone,
  onCancel,
}: {
  gym: Gym | null;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [form, setForm] = React.useState<GymForm>(
    gym
      ? {
          name: gym.name,
          tin: gym.tin,
          telebirr_number: gym.telebirr_number,
          bank_name: gym.bank_name,
          bank_account_name: gym.bank_account_name,
          bank_account_number: gym.bank_account_number,
          is_main: gym.is_main,
        }
      : EMPTY
  );
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const set = (patch: Partial<GymForm>) => setForm((f) => ({ ...f, ...patch }));

  async function save() {
    if (!form.name.trim()) return setError('Enter the gym name.');
    if (!/^\d{10}$/.test(form.tin.trim())) return setError('The TIN must be exactly 10 digits.');
    setSaving(true);
    setError(null);
    try {
      const body = { ...form, name: form.name.trim(), tin: form.tin.trim() };
      if (gym) await updateGym(gym.id, body);
      else await createGym(body);
      onDone();
    } catch (e) {
      setError(e instanceof ApiError || e instanceof Error ? e.message : 'Could not save the gym.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => (o ? undefined : onCancel())}>
      <DialogContent className="max-w-none sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{gym ? 'Edit gym' : 'Add a gym'}</DialogTitle>
          <DialogDescription>
            {gym ? 'Change the gym name, TIN or payment details.' : 'Add the gym you train clients at.'}
          </DialogDescription>
        </DialogHeader>
        <DialogBody contentContainerClassName="gap-3">
          <Field label="Gym name" value={form.name} onChangeText={(name) => set({ name })} placeholder="Iron Gym" />
          <Field
            label="TIN (10 digits)"
            value={form.tin}
            onChangeText={(tin) => set({ tin: tin.replace(/\D/g, '').slice(0, 10) })}
            keyboardType="number-pad"
            placeholder="1234567890"
            hint="If the gym uses our gym system, a matching TIN links you to it after the receptionist registers you."
          />
          <Field label="Bank name" value={form.bank_name} onChangeText={(bank_name) => set({ bank_name })} />
          <Field
            label="Account name"
            value={form.bank_account_name}
            onChangeText={(bank_account_name) => set({ bank_account_name })}
          />
          <Field
            label="Account number"
            value={form.bank_account_number}
            onChangeText={(bank_account_number) => set({ bank_account_number })}
          />
          <Field
            label="Telebirr number"
            value={form.telebirr_number}
            onChangeText={(telebirr_number) => set({ telebirr_number })}
          />
          <Button
            variant={form.is_main ? 'default' : 'outline'}
            size="sm"
            onPress={() => set({ is_main: !form.is_main })}
            disabled={gym?.is_main}>
            <Text className="text-sm">{form.is_main ? 'Main gym' : 'Make this my main gym'}</Text>
          </Button>
          <Text variant="muted" className="text-xs">
            Name and bank details of the main gym are also used as your profile and payment details.
          </Text>
          {error ? <Text className="text-xs text-destructive">{error}</Text> : null}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onPress={onCancel}>
            <Text>Cancel</Text>
          </Button>
          <Button disabled={saving} onPress={() => void save()}>
            <Text>{saving ? 'Saving…' : gym ? 'Save changes' : 'Save gym'}</Text>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function statusHint(g: Gym): string {
  if (g.link_status === 'pending') return 'Waiting for the gym receptionist to register you.';
  if (g.link_status === 'active') return 'Linked: gym rent and client access are on.';
  if (g.link_status === 'external') {
    return g.auto_generated
      ? 'Created from your name. Add your real gym to link it.'
      : 'This gym is not in the gym system, so it is shown for reference only.';
  }
  return g.last_error || 'Not checked yet. Pull down to retry.';
}

export default function GymsScreen() {
  const [gyms, setGyms] = React.useState<Gym[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [refreshing, setRefreshing] = React.useState(false);
  const [editing, setEditing] = React.useState<Gym | 'new' | null>(null);

  const load = React.useCallback(async () => {
    try {
      setError(null);
      setGyms(await listGyms());
      // Re-check pending gyms and pull receptionist events; the list above shows right away.
      const synced = await syncGyms();
      setGyms(synced.gyms);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load your gyms.');
    }
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      void load();
    }, [load])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  };

  async function remove(g: Gym) {
    const ok = await confirmAction({
      title: 'Delete gym?',
      message: g.is_main
        ? `${g.name} is your main gym. Another gym becomes the main one.`
        : `${g.name} will be removed from your list.`,
      confirmLabel: 'Delete',
    });
    if (!ok) return;
    try {
      await deleteGym(g.id);
      // Drop it from the list right away so a slow link re-check can't leave it showing.
      setGyms((list) => (list ? list.filter((x) => x.id !== g.id) : list));
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete the gym.');
    }
  }

  async function makeMain(g: Gym) {
    try {
      await updateGym(g.id, { is_main: true });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change the main gym.');
    }
  }

  if (!gyms && !error) {
    return (
      <Screen scroll={false}>
        <LoadingView label="Loading gyms…" />
      </Screen>
    );
  }

  return (
    <Screen refreshing={refreshing} onRefresh={onRefresh}>
      <ScreenHeader
        title="Gyms"
        subtitle="Where you train clients. One is your main gym."
        right={
          editing ? undefined : (
            <Button size="sm" onPress={() => setEditing('new')}>
              <PlusIcon size={16} color="#04110A" />
              <Text className="text-sm">Add gym</Text>
            </Button>
          )
        }
      />
      <View className="gap-4">
        {error ? <ErrorView error={error} onRetry={() => void load()} /> : null}
        {editing ? (
          <GymFormPanel
            key={editing === 'new' ? 'new' : editing.id}
            gym={editing === 'new' ? null : editing}
            onCancel={() => setEditing(null)}
            onDone={() => {
              setEditing(null);
              void load();
            }}
          />
        ) : null}
        {gyms && gyms.length === 0 ? (
          <EmptyView icon={BuildingIcon} color={COLORS.sky} title="No gyms yet" subtitle="Add the gym you work at." />
        ) : null}
        {gyms?.map((g) => (
          <Section key={g.id}>
            {/* The name sits on its own full-width row so a long status badge can never squeeze it out. */}
            <View className="flex-row items-center gap-3">
              <IconBubble icon={BuildingIcon} color={g.is_main ? COLORS.green : COLORS.sky} size={40} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text className="text-base font-bold" style={{ color: NEUTRAL.n5 }} numberOfLines={2}>
                  {g.name?.trim() || 'Unnamed gym'}
                </Text>
                <Text variant="muted" className="text-xs" numberOfLines={2}>
                  {[g.tin ? `TIN ${g.tin}` : 'No TIN yet', g.remote_name && g.remote_name !== g.name ? g.remote_name : '']
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
            </View>
            <View className="flex-row flex-wrap items-center gap-2">
              {g.is_main ? (
                <View
                  className="flex-row items-center gap-1.5 rounded-full px-2.5 py-1"
                  style={{ backgroundColor: alpha(COLORS.amber, 0.14), borderWidth: 1, borderColor: alpha(COLORS.amber, 0.32) }}>
                  <StarIcon size={12} color={COLORS.amber} />
                  <Text className="text-xs font-bold" style={{ color: COLORS.amber }}>
                    Main gym
                  </Text>
                </View>
              ) : null}
              <Badge tone={gymStatusTone(g)} label={gymStatusLabel(g)} />
            </View>
            <Text variant="muted" className="text-xs">
              {statusHint(g)}
            </Text>
            {g.bank_name || g.bank_account_number || g.telebirr_number ? (
              <Text variant="muted" className="text-xs">
                {[g.bank_name, g.bank_account_number, g.telebirr_number ? `Telebirr ${g.telebirr_number}` : '']
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            ) : null}
            <View className="flex-row flex-wrap gap-2">
              <Button size="sm" variant="outline" onPress={() => setEditing(g)}>
                <Text className="text-sm">Edit</Text>
              </Button>
              {!g.is_main ? (
                <Button size="sm" variant="outline" onPress={() => void makeMain(g)}>
                  <Text className="text-sm">Make main</Text>
                </Button>
              ) : null}
              <Button size="sm" variant="outline" onPress={() => void remove(g)}>
                <Trash2Icon size={14} color={COLORS.rose} />
                <Text className="text-sm">Delete</Text>
              </Button>
            </View>
          </Section>
        ))}
        <Button variant="ghost" size="sm" onPress={() => void onRefresh()}>
          <RefreshCwIcon size={14} color={COLORS.muted} />
          <Text className="text-sm">Check gym links again</Text>
        </Button>
      </View>
    </Screen>
  );
}
