import { useCallback, useEffect, useState } from 'react';
import { Onboarding } from './screens/Onboarding';
import { DayView } from './screens/DayView';
import { WeekView } from './screens/WeekView';
import { CheckInScreen } from './screens/CheckInScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { ShopScreen } from './screens/ShopScreen';
import { storage } from './lib/storage';
import { ensureWeek, regenerableDays, syncBatches } from './lib/planner';
import { applyReminder, DEFAULT_REMINDER, onReminderTap } from './lib/reminder';
import { toISO } from './lib/dates';
import type { CheckIn, DayPlan, FrequentItem, Profile, ShopList, WeeklyReminder } from './types';
import type { Suggestion } from './lib/checkin';
import { useToast } from './components/ui/Toast';
import { BottomSheet } from './components/ui/BottomSheet';
import { DaySkeleton } from './components/ui/Skeleton';
import { IconCart, IconDay, IconTrend, IconUser, IconWeek } from './components/ui/Icons';
import { tap } from './lib/haptics';
import { exitApp, listenNativeBack, setBackFallback, useBackHandler, handleBack } from './lib/backButton';
import { setKeepAwake } from './lib/keepAwake';

type Tab = 'hoy' | 'semana' | 'compra' | 'revision' | 'perfil';

export default function App() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [plans, setPlans] = useState<Record<string, DayPlan>>({});
  const [checkins, setCheckins] = useState<CheckIn[]>([]);
  const [tab, setTab] = useState<Tab>('hoy');
  const [selected, setSelected] = useState(toISO(new Date()));
  const [pendingProfile, setPendingProfile] = useState<Profile | null>(null);
  const [lists, setLists] = useState<ShopList[]>([]);
  const [frequent, setFrequent] = useState<FrequentItem[]>([]);
  const [openList, setOpenList] = useState<string | null>(null);
  const [reminder, setReminder] = useState<WeeklyReminder>(DEFAULT_REMINDER);
  const notify = useToast();
  const [confirmExit, setConfirmExit] = useState(false);

  // Botón/gesto atrás de Android: si no queda nada que cerrar, preguntar antes de salir
  useEffect(() => {
    listenNativeBack();
    setBackFallback(() => setConfirmExit(true));
    if (import.meta.env.DEV) (window as unknown as { fuelBack: () => boolean }).fuelBack = handleBack;
    return () => setBackFallback(null);
  }, []);

  // Desde cualquier otra pestaña, atrás vuelve a «Día»
  useBackHandler(tab !== 'hoy', 'tab', () => {
    setTab('hoy');
    window.scrollTo({ top: 0 });
  });

  // La pantalla no se apaga sola mientras la app está abierta
  useEffect(() => {
    setKeepAwake(true);
    const onVisible = () => {
      if (document.visibilityState === 'visible') setKeepAwake(true);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  const saveReminder = useCallback(async (r: WeeklyReminder) => {
    setReminder(r);
    await storage.saveReminder(r);
    await applyReminder(r).catch(() => undefined);
  }, []);

  // Tocar el aviso semanal abre la revisión
  useEffect(() => onReminderTap(() => setTab('revision')), []);

  const savePlans = useCallback(async (next: Record<string, DayPlan>) => {
    setPlans(next);
    await storage.savePlans(next);
  }, []);

  const saveLists = useCallback((next: ShopList[]) => {
    setLists(next);
    storage.saveLists(next);
  }, []);
  const saveFrequent = useCallback((next: FrequentItem[]) => {
    setFrequent(next);
    storage.saveFrequent(next);
  }, []);

  /** Al abrir o volver a la app: completar hoy…hoy+6. */
  const fillWeek = useCallback(
    async (p: Profile, current: Record<string, DayPlan>) => {
      const { plans: next, created } = ensureWeek(p, current);
      if (created > 0) {
        await savePlans(next);
        return created;
      }
      return 0;
    },
    [savePlans]
  );

  useEffect(() => {
    (async () => {
      const [p, pl, ch, ls, fr, rm] = await Promise.all([
        storage.loadProfile(),
        storage.loadPlans(),
        storage.loadCheckins(),
        storage.loadLists(),
        storage.loadFrequent(),
        storage.loadReminder(),
      ]);
      if (rm) setReminder(rm);
      setCheckins(ch);
      setLists(ls);
      setFrequent(fr);
      setPlans(pl);
      if (p) {
        setProfile(p);
        const created = await fillWeek(p, pl);
        if (created) notify(`Hemos preparado ${created} día(s) nuevos de tu plan`);
      }
      setLoading(false);
    })();
  }, [fillWeek, notify]);

  // Si la app vuelve a primer plano otro día, completar la semana
  useEffect(() => {
    const onVisible = async () => {
      if (document.visibilityState !== 'visible' || !profile) return;
      setSelected((s) => (s < toISO(new Date()) ? toISO(new Date()) : s));
      const created = await fillWeek(profile, plans);
      if (created) notify(`Hemos preparado ${created} día(s) nuevos de tu plan`);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [profile, plans, fillWeek, notify]);

  const applyProfile = async (p: Profile, regenerate: boolean) => {
    setProfile(p);
    await storage.saveProfile(p);
    const { plans: next } = ensureWeek(p, plans, { regenerateGenerated: regenerate });
    await savePlans(next);
  };

  const exitSheet = (
    <BottomSheet
      open={confirmExit}
      onClose={() => setConfirmExit(false)}
      title="¿Salir de Fuel?"
      footer={
        <div className="row-2">
          <button className="btn secondary pressable" onClick={() => setConfirmExit(false)}>
            Cancelar
          </button>
          <button
            className="btn primary pressable"
            onClick={() => {
              setConfirmExit(false);
              exitApp();
            }}
          >
            Salir
          </button>
        </div>
      }
    >
      <p className="sheet-text">Tu plan y tus listas quedan guardados en el móvil.</p>
    </BottomSheet>
  );

  if (loading) return <DaySkeleton />;

  if (!profile)
    return (
      <>
        <Onboarding
          onDone={async (p) => {
            setProfile(p);
            await storage.saveProfile(p);
            const { plans: next } = ensureWeek(p, {}, {});
            await savePlans(next);
            setSelected(toISO(new Date()));
            setTab('hoy');
            notify('¡Tu plan de 7 días está listo!');
          }}
        />
        {exitSheet}
      </>
    );

  return (
    <div className="app">
      <main key={tab} className="screen-enter">
        {tab === 'hoy' && (
          <DayView
            profile={profile}
            plans={plans}
            selected={plans[selected] ? selected : toISO(new Date())}
            onSelect={setSelected}
            onSaveDay={(d) => savePlans(syncBatches(profile, { ...plans, [d.date]: d }, d.date))}
            onSaveProfile={(p) => {
              setProfile(p);
              storage.saveProfile(p);
            }}
          />
        )}
        {tab === 'semana' && (
          <WeekView
            plans={plans}
            onOpen={(iso) => {
              setSelected(iso);
              setTab('hoy');
            }}
            lists={lists}
            onLists={saveLists}
            onOpenList={(id) => {
              setOpenList(id);
              setTab('compra');
            }}
          />
        )}
        {tab === 'compra' && (
          <ShopScreen
            lists={lists}
            frequent={frequent}
            onLists={saveLists}
            onFrequent={saveFrequent}
            openId={openList}
            onOpen={setOpenList}
          />
        )}
        {tab === 'revision' && (
          <CheckInScreen
            profile={profile}
            plans={plans}
            history={checkins}
            onApply={async (c: CheckIn, s: Suggestion) => {
              const nextCheckins = [...checkins.filter((x) => x.date !== c.date), c];
              setCheckins(nextCheckins);
              await storage.saveCheckins(nextCheckins);
              const foodPrefs = { ...profile.foodPrefs };
              for (const id of c.badFoods) foodPrefs[id] = 'sienta_mal';
              const p: Profile = {
                ...profile,
                foodPrefs,
                kcalAdjust: profile.kcalAdjust + s.kcalChange,
                weightKg: s.newWeight ?? profile.weightKg,
                updatedAt: new Date().toISOString(),
              };
              await applyProfile(p, true);
              notify('Revisión guardada y plan actualizado');
              setTab('hoy');
            }}
          />
        )}
        {tab === 'perfil' && (
          <ProfileScreen
            profile={profile}
            reminder={reminder}
            onReminder={saveReminder}
            onSave={(p) => {
              if (regenerableDays(plans) > 0) setPendingProfile(p);
              else applyProfile(p, false);
            }}
            onReset={async () => {
              await storage.clearAll();
              await saveReminder(DEFAULT_REMINDER);
              setProfile(null);
              setPlans({});
              setCheckins([]);
            }}
          />
        )}
      </main>

      <BottomSheet
        open={!!pendingProfile}
        onClose={() => setPendingProfile(null)}
        dismissible={false}
        title="¿Rehacer tu plan?"
        footer={
          <div className="row-2">
            <button
              className="btn secondary pressable"
              onClick={async () => {
                if (!pendingProfile) return;
                await applyProfile(pendingProfile, false);
                setPendingProfile(null);
                notify('Perfil guardado. Se aplicará a los días nuevos');
              }}
            >
              Solo días nuevos
            </button>
            <button
              className="btn primary pressable"
              onClick={async () => {
                if (!pendingProfile) return;
                await applyProfile(pendingProfile, true);
                setPendingProfile(null);
                notify('Plan actualizado');
              }}
            >
              Rehacer
            </button>
          </div>
        }
      >
        <p className="sheet-text">
          Has cambiado tu perfil. ¿Rehacemos los {regenerableDays(plans)} días de esta semana que no has editado? Los
          días bloqueados no se tocan.
        </p>
      </BottomSheet>

      {exitSheet}

      <nav className="tabbar">
        {(
          [
            ['hoy', IconDay, 'Día'],
            ['semana', IconWeek, 'Semana'],
            ['compra', IconCart, 'Compra'],
            ['revision', IconTrend, 'Revisión'],
            ['perfil', IconUser, 'Perfil'],
          ] as const
        ).map(([k, Icon, label]) => (
          <button
            key={k}
            className={`tab pressable ${tab === k ? 'active' : ''}`}
            aria-current={tab === k ? 'page' : undefined}
            onClick={() => {
              if (tab !== k) tap();
              // tocar Compra estando dentro de una lista vuelve al resumen
              if (k === 'compra' && tab === 'compra') setOpenList(null);
              setTab(k);
              window.scrollTo({ top: 0 });
            }}
          >
            <Icon />
            <small>{label}</small>
          </button>
        ))}
      </nav>
    </div>
  );
}
