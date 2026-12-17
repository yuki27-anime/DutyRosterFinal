import {
  AppSettings,
  AuditLogEntry,
  DutyCode,
  MonthlyRoster,
  RosterStaffSnapshot,
  StaffMember,
} from '../types/roster';
import { formatRosterId, getMonthCalendarDays } from './rosterCalculations';

const DB_NAME = 'duty_roster_management_db';
const DB_VERSION = 1;

const STORES = {
  STAFF: 'staff',
  ROSTERS: 'rosters',
  AUDIT_LOGS: 'auditLogs',
  SETTINGS: 'settings',
} as const;

const LS_PREFIX = 'drm_offline_fallback_v1_';
const LS_INITIALIZED_KEY = `${LS_PREFIX}seeded`;

let useLocalStorageFallback = false;

export async function hashPin(pin: string): Promise<string> {
  const normalized = `drm-pin-salt:${pin.trim()}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(normalized);
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Deterministic fallback hash when subtle crypto is unavailable (e.g. non-HTTPS local IP)
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORES.STAFF)) {
          db.createObjectStore(STORES.STAFF, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORES.ROSTERS)) {
          db.createObjectStore(STORES.ROSTERS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORES.AUDIT_LOGS)) {
          db.createObjectStore(STORES.AUDIT_LOGS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
          db.createObjectStore(STORES.SETTINGS, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('IndexedDB open error'));
    } catch (err) {
      reject(err);
    }
  });
}

function lsGet<T>(storeName: string): T[] {
  try {
    const raw = window.localStorage.getItem(`${LS_PREFIX}${storeName}`);
    if (!raw) return [];
    return JSON.parse(raw) as T[];
  } catch {
    return [];
  }
}

function lsSet<T>(storeName: string, items: T[]): void {
  try {
    window.localStorage.setItem(`${LS_PREFIX}${storeName}`, JSON.stringify(items));
  } catch {
    // Ignore quota errors gracefully
  }
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  if (useLocalStorageFallback) {
    return lsGet<T>(storeName);
  }
  try {
    const db = await openDB();
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    useLocalStorageFallback = true;
    return lsGet<T>(storeName);
  }
}

async function putInStore<T extends { id: string }>(storeName: string, item: T): Promise<void> {
  // Always mirror in localStorage as extra offline resilience
  const existing = lsGet<T>(storeName);
  const idx = existing.findIndex((x) => x.id === item.id);
  if (idx >= 0) {
    existing[idx] = item;
  } else {
    existing.push(item);
  }
  lsSet(storeName, existing);

  if (useLocalStorageFallback) return;

  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put(item);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    useLocalStorageFallback = true;
  }
}

async function putManyInStore<T extends { id: string }>(
  storeName: string,
  items: T[]
): Promise<void> {
  if (items.length === 0) return;

  const existing = lsGet<T>(storeName);
  const map = new Map<string, T>();
  for (const item of existing) map.set(item.id, item);
  for (const item of items) map.set(item.id, item);
  lsSet(storeName, Array.from(map.values()));

  if (useLocalStorageFallback) return;

  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      for (const item of items) {
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    useLocalStorageFallback = true;
  }
}

export async function getAllStaff(): Promise<StaffMember[]> {
  const staff = await getAllFromStore<StaffMember>(STORES.STAFF);
  return staff.sort((a, b) => a.employeeId.localeCompare(b.employeeId));
}

export async function saveStaffMember(member: StaffMember): Promise<void> {
  await putInStore(STORES.STAFF, member);

  // Propagate updated name, employeeId, role, and department to draft rosters
  const rosters = await getAllFromStore<MonthlyRoster>(STORES.ROSTERS);
  const updatedRosters: MonthlyRoster[] = [];

  for (const roster of rosters) {
    if (roster.status !== 'draft') continue;
    let changed = false;
    const nextSnapshots = roster.staffSnapshots.map((snap) => {
      if (snap.staffId !== member.id) return snap;
      if (
        snap.name !== member.name ||
        snap.employeeId !== member.employeeId ||
        snap.role !== member.role ||
        snap.department !== member.department
      ) {
        changed = true;
        return {
          ...snap,
          name: member.name,
          employeeId: member.employeeId,
          role: member.role,
          department: member.department,
        };
      }
      return snap;
    });

    if (changed) {
      updatedRosters.push({
        ...roster,
        staffSnapshots: nextSnapshots,
        updatedAt: new Date().toISOString(),
      });
    }
  }

  if (updatedRosters.length > 0) {
    await putManyInStore(STORES.ROSTERS, updatedRosters);
  }
}

export async function getAllRosters(): Promise<MonthlyRoster[]> {
  const rosters = await getAllFromStore<MonthlyRoster>(STORES.ROSTERS);
  return rosters.sort((a, b) => {
    if (a.year !== b.year) return b.year - a.year;
    return b.month - a.month;
  });
}

export async function saveRoster(roster: MonthlyRoster): Promise<void> {
  await putInStore(STORES.ROSTERS, roster);
}

export async function getAllAuditLogs(): Promise<AuditLogEntry[]> {
  const logs = await getAllFromStore<AuditLogEntry>(STORES.AUDIT_LOGS);
  return logs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

/**
 * Insert-only audit log append. Existing audit entries are never modified or deleted.
 */
export async function appendAuditLogs(entries: AuditLogEntry[]): Promise<void> {
  if (entries.length === 0) return;
  await putManyInStore(STORES.AUDIT_LOGS, entries);
}

interface StoredSettings extends AppSettings {
  id: string;
}

export async function getAppSettings(): Promise<AppSettings> {
  const items = await getAllFromStore<StoredSettings>(STORES.SETTINGS);
  const found = items.find((i) => i.id === 'app_settings');
  if (found) {
    const { id: _id, ...rest } = found;
    return rest;
  }
  const defaultHash = await hashPin('1234');
  const defaults: AppSettings = {
    organizationName: 'Central Operations Division',
    defaultPreparedBy: 'Operations Supervisor',
    logoDataUrl: null,
    pinEnabled: true,
    pinHash: defaultHash,
    updatedAt: new Date().toISOString(),
  };
  await saveAppSettings(defaults);
  return defaults;
}

export async function saveAppSettings(settings: AppSettings): Promise<void> {
  await putInStore<StoredSettings>(STORES.SETTINGS, {
    id: 'app_settings',
    ...settings,
  });
}

export function createSnapshotFromStaff(member: StaffMember): RosterStaffSnapshot {
  return {
    staffId: member.id,
    employeeId: member.employeeId,
    name: member.name,
    role: member.role,
    department: member.department,
    activeAtSnapshot: member.active,
  };
}

function buildPatternAssignments(
  staff: RosterStaffSnapshot[],
  year: number,
  month: number,
  complete: boolean
): Record<string, Record<number, DutyCode>> {
  const calDays = getMonthCalendarDays(year, month);
  const assignments: Record<string, Record<number, DutyCode>> = {};
  const cycle: DutyCode[] = ['M', 'M', 'E', 'E', 'N', 'N', 'O'];

  staff.forEach((member, idx) => {
    const row: Record<number, DutyCode> = {};
    calDays.forEach((calDay, dIdx) => {
      // Leave last 3 days open for first 2 staff when partial draft
      if (!complete && idx < 2 && calDay.day > calDays.length - 3) {
        return;
      }
      if (calDay.isSunday && (calDay.day + idx) % 2 === 0) {
        row[calDay.day] = 'O';
        return;
      }
      if (idx === 1 && calDay.day === 10) {
        row[calDay.day] = 'CL';
        return;
      }
      if (idx === 2 && calDay.day === 14) {
        row[calDay.day] = 'EL';
        return;
      }
      if (idx === 3 && calDay.day === 18) {
        row[calDay.day] = 'ML';
        return;
      }
      if (idx === 4 && calDay.day === 21) {
        row[calDay.day] = 'CCL';
        return;
      }
      row[calDay.day] = cycle[(dIdx + idx * 2) % cycle.length];
    });
    assignments[member.staffId] = row;
  });

  return assignments;
}

export async function initializeAndSeedIfEmpty(): Promise<{
  staff: StaffMember[];
  rosters: MonthlyRoster[];
  auditLogs: AuditLogEntry[];
  settings: AppSettings;
  storageMode: 'indexeddb' | 'localstorage';
}> {
  const settings = await getAppSettings();
  let staff = await getAllStaff();
  let rosters = await getAllRosters();
  let auditLogs = await getAllAuditLogs();

  const alreadySeeded =
    typeof window !== 'undefined' && window.localStorage.getItem(LS_INITIALIZED_KEY) === '1';

  if (!alreadySeeded && staff.length === 0 && rosters.length === 0) {
    const now = new Date();
    const nowIso = now.toISOString();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    const prevDate = new Date(currentYear, currentMonth - 2, 1);
    const prevYear = prevDate.getFullYear();
    const prevMonth = prevDate.getMonth() + 1;

    const initialStaff: StaffMember[] = [
      {
        id: 'stf-101',
        employeeId: 'EMP-101',
        name: 'Aarav Mehta',
        role: 'Shift Supervisor',
        department: 'Control Room',
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'stf-102',
        employeeId: 'EMP-102',
        name: 'Priya Nair',
        role: 'Senior Operator',
        department: 'Control Room',
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'stf-103',
        employeeId: 'EMP-103',
        name: 'Rohan Kulkarni',
        role: 'Duty Technician',
        department: 'Field Ops',
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'stf-104',
        employeeId: 'EMP-104',
        name: 'Elena Vance',
        role: 'Systems Specialist',
        department: 'Monitoring',
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'stf-105',
        employeeId: 'EMP-105',
        name: 'David Okafor',
        role: 'Duty Technician',
        department: 'Field Ops',
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'stf-106',
        employeeId: 'EMP-106',
        name: 'Meera Krishnan',
        role: 'Control Analyst',
        department: 'Monitoring',
        active: false,
        createdAt: nowIso,
        updatedAt: nowIso,
        deactivatedAt: nowIso,
      },
    ];

    const prevSnapshots = initialStaff.map((s) => ({
      ...createSnapshotFromStaff(s),
      activeAtSnapshot: true,
    }));
    const currentSnapshots = initialStaff
      .filter((s) => s.active)
      .map(createSnapshotFromStaff);

    const prevRoster: MonthlyRoster = {
      id: formatRosterId(prevYear, prevMonth),
      year: prevYear,
      month: prevMonth,
      status: 'published',
      staffSnapshots: prevSnapshots,
      assignments: buildPatternAssignments(prevSnapshots, prevYear, prevMonth, true),
      createdAt: new Date(prevYear, prevMonth - 1, 1).toISOString(),
      updatedAt: new Date(prevYear, prevMonth - 1, 25).toISOString(),
      publishedAt: new Date(prevYear, prevMonth - 1, 25).toISOString(),
    };

    const currentRoster: MonthlyRoster = {
      id: formatRosterId(currentYear, currentMonth),
      year: currentYear,
      month: currentMonth,
      status: 'draft',
      staffSnapshots: currentSnapshots,
      assignments: buildPatternAssignments(currentSnapshots, currentYear, currentMonth, false),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const initialAuditLogs: AuditLogEntry[] = [
      {
        id: `aud-${Date.now()}-1`,
        rosterId: currentRoster.id,
        year: currentYear,
        month: currentMonth,
        day: 1,
        dateIso: `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`,
        staffId: 'stf-101',
        employeeId: 'EMP-101',
        staffName: 'Aarav Mehta',
        previousCode: null,
        newCode: 'M',
        timestamp: nowIso,
      },
      {
        id: `aud-${Date.now()}-2`,
        rosterId: currentRoster.id,
        year: currentYear,
        month: currentMonth,
        day: 10,
        dateIso: `${currentYear}-${String(currentMonth).padStart(2, '0')}-10`,
        staffId: 'stf-102',
        employeeId: 'EMP-102',
        staffName: 'Priya Nair',
        previousCode: 'E',
        newCode: 'CL',
        timestamp: nowIso,
      },
    ];

    await putManyInStore(STORES.STAFF, initialStaff);
    await putManyInStore(STORES.ROSTERS, [prevRoster, currentRoster]);
    await putManyInStore(STORES.AUDIT_LOGS, initialAuditLogs);

    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LS_INITIALIZED_KEY, '1');
    }

    staff = await getAllStaff();
    rosters = await getAllRosters();
    auditLogs = await getAllAuditLogs();
  }

  return {
    staff,
    rosters,
    auditLogs,
    settings,
    storageMode: useLocalStorageFallback ? 'localstorage' : 'indexeddb',
  };
}
