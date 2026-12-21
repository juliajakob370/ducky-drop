import type { Backend, Profile, Pull, PondLayout, Session } from './backend.ts';
import type { DuckId } from './ducks.ts';
import { localDateKey } from './dates.ts';
import { rollDuck, type Rng, secureRandom } from './roll.ts';

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

interface Account {
  displayName: string;
  counts: Record<string, number>;
  pond: PondLayout;
  isPublic: boolean;
  lastPullDate: string | null;
  lastDuck: DuckId | null;
}

interface Pending {
  dateKey: string;
  duck: DuckId;
  claimed: boolean;
}

const K_SESSION = 'dd.session';
const K_PENDING = 'dd.pending';
const accountKey = (name: string) => `dd.account.${name.toLowerCase()}`;

/** Browser-only stand-in for the real server, for building and testing the UI. */
export function createLocalBackend(
  store: Store,
  opts: { rng?: Rng; now?: () => Date } = {},
): Backend {
  const rng = opts.rng ?? secureRandom;
  const now = opts.now ?? (() => new Date());

  const read = <T>(key: string): T | null => {
    try {
      const raw = store.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  };
  const write = (key: string, value: unknown) => store.setItem(key, JSON.stringify(value));

  const today = () => localDateKey(now());
  const account = (): Account | null => {
    const s = read<Session>(K_SESSION);
    return s ? read<Account>(accountKey(s.displayName)) : null;
  };
  const toProfile = (a: Account): Profile => ({
    displayName: a.displayName, counts: a.counts, pond: a.pond, isPublic: a.isPublic,
  });

  function addToAccount(a: Account, duck: DuckId, dateKey: string): Pull {
    const isNew = !(a.counts[duck] > 0);
    a.counts[duck] = (a.counts[duck] ?? 0) + 1;
    a.lastPullDate = dateKey;
    a.lastDuck = duck;
    write(accountKey(a.displayName), a);
    return { duck, dateKey, saved: true, isNew };
  }

  return {
    mode: 'local',
    session: () => read<Session>(K_SESSION),

    async signIn(displayName) {
      const name = displayName.trim();
      let a = read<Account>(accountKey(name));
      if (!a) {
        a = { displayName: name, counts: {}, pond: {}, isPublic: true, lastPullDate: null, lastDuck: null };
        write(accountKey(name), a);
      }
      write(K_SESSION, { displayName: a.displayName });

      // Carry today's logged-out duck onto the account, if that account hasn't pulled today.
      const pending = read<Pending>(K_PENDING);
      let claimed: Pull | null = null;
      if (pending && pending.dateKey === today() && !pending.claimed && a.lastPullDate !== today()) {
        claimed = addToAccount(a, pending.duck, pending.dateKey);
        write(K_PENDING, { ...pending, claimed: true });
      }
      return { claimed };
    },

    async signOut() {
      store.removeItem(K_SESSION);
    },

    async todaysPull() {
      const a = account();
      if (a) {
        return a.lastPullDate === today() && a.lastDuck
          ? { duck: a.lastDuck, dateKey: a.lastPullDate, saved: true, isNew: false }
          : null;
      }
      const p = read<Pending>(K_PENDING);
      return p && p.dateKey === today() ? { duck: p.duck, dateKey: p.dateKey, saved: false, isNew: false } : null;
    },

    async pull() {
      const existing = await this.todaysPull();
      if (existing) return existing;
      const duck = rollDuck(rng);
      const a = account();
      if (a) return addToAccount(a, duck, today());
      write(K_PENDING, { dateKey: today(), duck, claimed: false } satisfies Pending);
      return { duck, dateKey: today(), saved: false, isNew: true };
    },

    async profile() {
      const a = account();
      return a ? toProfile(a) : null;
    },

    async savePond(layout) {
      const a = account();
      if (!a) return;
      a.pond = layout;
      write(accountKey(a.displayName), a);
    },

    async setPublic(isPublic) {
      const a = account();
      if (!a) return;
      a.isPublic = isPublic;
      write(accountKey(a.displayName), a);
    },

    async publicProfile(displayName) {
      const a = read<Account>(accountKey(displayName));
      return a && a.isPublic ? toProfile(a) : null;
    },
  };
}
