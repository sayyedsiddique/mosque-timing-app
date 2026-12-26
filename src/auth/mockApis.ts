// Development-only simulated backend. All mock endpoints live here.
import * as Keychain from 'react-native-keychain';
import { pbkdf2 } from '@noble/hashes/pbkdf2';
import { sha256 } from '@noble/hashes/sha2';
import { bytesToHex } from '@noble/hashes/utils';
import type { Contribution } from '../services/contributionHistory';
import type { UpdateMosquePrayerTimingsPayload } from '../types';

type Body = Record<string, string>;
type Row = {
  userId: string;
  username: string;
  phoneNumber?: string;
  pin?: string;
  email?: string;
  googleId?: string;
  photo?: string | null;
  code?: string;
  refresh?: string;
  history: Contribution[];
};
type State = { rows: Row[] };
const storage = { service: 'chatmosque.mock.accounts.v1' };
const demo = 'mock-google';
const ascii = (v: string) =>
  Uint8Array.from(Array.from(v, ch => ch.charCodeAt(0)));
const digest = (id: string, value: string) =>
  bytesToHex(
    pbkdf2(sha256, ascii(value), ascii('mock-only-' + id), {
      c: 2000,
      dkLen: 32,
    }),
  );
function fail(status = 401): never {
  throw Object.assign(new Error('Mock API'), { status });
}
function mockProfile(r: Row) {
  return {
    userId: r.userId,
    username: r.username,
    phoneNumber: r.phoneNumber ?? null,
    email: r.email ?? null,
    profileImage: r.photo ?? null,
    hasGoogle: !!r.googleId,
    hasPin: !!r.pin,
    phoneVerified: false,
    emailVerified: false,
  };
}
function issue(r: Row) {
  r.refresh = 'mock-' + Date.now() + '-' + Math.random();
  return {
    user: mockProfile(r),
    refreshToken: r.refresh,
    accessToken: 'mock-access-' + r.userId,
    expiresIn: 900,
  };
}
function add(db: State, username: string) {
  const row: Row = {
    userId: 'mock-' + (db.rows.length + 1),
    username,
    history: [],
  };
  db.rows.push(row);
  return row;
}
function verify(r: Row | undefined, pin: string) {
  if (!r?.pin || !pin || r.pin !== digest(r.userId, pin)) fail();
  return r;
}
type GoogleProfile = {
  id: string;
  name: string | null;
  email: string;
  photo: string | null;
};
let pendingGoogle: { handle: string; profile: GoogleProfile } | undefined;
let nextHandle = 0;
function mockIdentity(b: Body): GoogleProfile {
  if (b.idToken === demo)
    return {
      id: demo,
      name: 'Demo Member',
      email: 'demo@example.com',
      photo: null,
    };
  if (!pendingGoogle || pendingGoogle.handle !== b.idToken) fail();
  const selected = pendingGoogle.profile;
  pendingGoogle = undefined;
  return selected;
}
function attach(r: Row, g: GoogleProfile) {
  r.googleId = g.id;
  r.email = g.email;
  r.photo = g.photo;
}
function mockGoogle(db: State, b: Body) {
  const g = mockIdentity(b);
  const r =
    db.rows.find(x => x.googleId === g.id) ||
    add(db, g.name?.trim() || g.email);
  attach(r, g);
  return issue(r);
}
function mockRegister(db: State, b: Body) {
  if (db.rows.some(x => x.phoneNumber === b.phoneNumber)) fail(409);
  const r = add(db, b.username);
  r.phoneNumber = b.phoneNumber;
  r.pin = digest(r.userId, b.pin);
  return issue(r);
}
function mockLogin(db: State, b: Body) {
  return issue(
    verify(
      db.rows.find(x => x.phoneNumber === b.phoneNumber),
      b.pin,
    ),
  );
}
function mockMe(r: Row) {
  return { user: mockProfile(r) };
}
function mockRefresh(db: State, b: Body) {
  const r = db.rows.find(x => x.refresh && x.refresh === b.refreshToken);
  if (!r) fail();
  return issue(r);
}
function mockLogout(db: State, b: Body) {
  const r = db.rows.find(x => x.refresh === b.refreshToken);
  if (r) delete r.refresh;
}
function mockLinkGoogle(db: State, r: Row, b: Body) {
  verify(r, b.currentPin);
  const g = mockIdentity(b);
  if (
    (r.googleId && r.googleId !== g.id) ||
    db.rows.some(x => x.googleId === g.id && x !== r)
  )
    fail(409);
  attach(r, g);
  return mockMe(r);
}
function mockLinkMobile(db: State, r: Row, b: Body) {
  if (mockIdentity(b).id !== r.googleId) fail();
  if (r.pin || db.rows.some(x => x.phoneNumber === b.phoneNumber)) fail(409);
  r.phoneNumber = b.phoneNumber;
  r.pin = digest(r.userId, b.pin);
  return mockMe(r);
}
function mockRecoveryCode(r: Row, b: Body) {
  verify(r, b.currentPin);
  const recoveryCode = Math.random().toString(36).slice(2).toUpperCase();
  r.code = digest(r.userId, recoveryCode);
  return { recoveryCode };
}
function replacePin(r: Row, pin: string) {
  r.pin = digest(r.userId, pin);
  delete r.code;
  delete r.refresh;
}
function mockChangePin(r: Row, b: Body) {
  replacePin(verify(r, b.currentPin), b.newPin);
}
function mockResetPin(db: State, b: Body) {
  const google = b.idToken ? mockIdentity(b) : null;
  const r = db.rows.find(x =>
    google
      ? x.googleId === google.id
      : !!b.phoneNumber && x.phoneNumber === b.phoneNumber,
  );
  if (
    !r?.pin ||
    (!google &&
      (!b.recoveryCode || r.code !== digest(r.userId, b.recoveryCode)))
  )
    fail();
  replacePin(r, b.newPin);
}
function mockHistory(r: Row) {
  return { data: r.history, nextCursor: null };
}
function mockSubmit(r: Row, p: UpdateMosquePrayerTimingsPayload) {
  const { mosqueId, mosqueName, placeId, prayerTimes, ...schedule } = p;
  r.history.unshift({
    historyId: String(Date.now()),
    updatedAt: new Date().toISOString(),
    mosque: {
      mosqueId,
      placeId,
      name: mosqueName,
      address: null,
      latitude: null,
      longitude: null,
    },
    prayerSchedule: {
      mosqueName,
      ...schedule,
      prayerTimes: Object.entries(prayerTimes).map(([namazName, v]) => ({
        ...v,
        namazName,
      })),
    },
  });
  return { status: 'saved' };
}
export async function mockGoogleToken(profile?: GoogleProfile) {
  if (!profile) return demo;
  if (!profile.id || !profile.email) fail();
  const handle = 'mock-selected-' + ++nextHandle;
  pendingGoogle = { handle, profile };
  return handle;
}
let queue = Promise.resolve();
export function mockRequest(action: string, body: unknown, token?: string) {
  const task = queue.then(async () => {
    if (!__DEV__) fail(403);
    const saved = await Keychain.getGenericPassword(storage);
    const db: State = saved ? JSON.parse(saved.password) : { rows: [] };
    // Existing demo profiles predate the per-account Google identifier.
    for (const row of db.rows)
      if (!row.googleId && row.email === 'demo@example.com')
        row.googleId = demo;
    const b = body as Body;
    const run = () => {
      switch (action) {
        case 'GOOGLE':
          return mockGoogle(db, b);
        case 'REGISTER':
          return mockRegister(db, b);
        case 'LOGIN':
          return mockLogin(db, b);
        case 'REFRESH':
          return mockRefresh(db, b);
        case 'LOGOUT':
          return mockLogout(db, b);
        case 'RESET':
          return mockResetPin(db, b);
      }
      const r = db.rows.find(
        x => x.refresh && 'mock-access-' + x.userId === token,
      );
      if (!r) fail();
      switch (action) {
        case 'ME':
          return mockMe(r);
        case 'LINK_GOOGLE':
          return mockLinkGoogle(db, r, b);
        case 'LINK_MOBILE':
          return mockLinkMobile(db, r, b);
        case 'RECOVERY':
          return mockRecoveryCode(r, b);
        case 'CHANGE_PIN':
          return mockChangePin(r, b);
        case 'HISTORY':
          return mockHistory(r);
        case 'SUBMIT':
          return mockSubmit(r, body as UpdateMosquePrayerTimingsPayload);
        default:
          return fail(404);
      }
    };
    const result = run();
    if (
      action !== 'HISTORY' &&
      action !== 'ME' &&
      !(await Keychain.setGenericPassword('mock', JSON.stringify(db), storage))
    )
      fail(500);
    return result;
  });
  queue = task.then(
    () => {},
    () => {},
  );
  return task;
}
