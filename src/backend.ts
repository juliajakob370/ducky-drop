import type { Counts } from './badges.ts';
import type { DuckId } from './ducks.ts';

export type PondLayout = Record<string, { x: number; y: number }>;

export interface Pull {
  duck: DuckId;
  dateKey: string;
  /** True when this pull is stored on an account (logged-in). */
  saved: boolean;
  /** True when this exact duck kind had never been collected before. */
  isNew: boolean;
}

export interface Profile {
  displayName: string;
  counts: Counts;
  pond: PondLayout;
  isPublic: boolean;
}

export interface Session {
  displayName: string;
}

/**
 * Everything the UI needs from a server. `localBackend.ts` fakes it in the browser;
 * a Supabase adapter will implement the same interface (rolling server-side).
 */
export interface Backend {
  readonly mode: 'local' | 'remote';
  session(): Session | null;
  signIn(displayName: string): Promise<{ claimed: Pull | null }>;
  signOut(): Promise<void>;
  /** Today's pull if already done, else null. */
  todaysPull(): Promise<Pull | null>;
  /** Roll today's duck. Idempotent for the day: a second call returns the same duck. */
  pull(): Promise<Pull>;
  profile(): Promise<Profile | null>;
  savePond(layout: PondLayout): Promise<void>;
  setPublic(isPublic: boolean): Promise<void>;
  publicProfile(displayName: string): Promise<Profile | null>;
}
