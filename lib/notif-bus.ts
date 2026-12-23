import "server-only";

// Pub/sub in-memory untuk SSE notifikasi real-time (1 container aplikasi).
// Disimpan di globalThis supaya hot reload dev dan semua route handler memakai bus yang sama.
// Payload yang dikirim lewat SSE hanya nama event (tanpa isi pesan); client mengambil data
// terotorisasi lewat GET /api/notif atau router.refresh().

type UserEvent = "baru" | "ubah";
type BossEvent = "ubah";
type UserListener = (event: UserEvent) => void;
type BossListener = (event: BossEvent) => void;

type BusState = {
  users: Map<string, Set<UserListener>>;
  boss: Set<BossListener>;
};

const g = globalThis as unknown as { __jogsenNotifBus?: BusState };

function getBus(): BusState {
  if (!g.__jogsenNotifBus) {
    g.__jogsenNotifBus = { users: new Map(), boss: new Set() };
  }
  return g.__jogsenNotifBus;
}

export function subscribeUser(userId: string, fn: UserListener): () => void {
  const bus = getBus();
  let set = bus.users.get(userId);
  if (!set) {
    set = new Set();
    bus.users.set(userId, set);
  }
  set.add(fn);
  return () => {
    const cur = bus.users.get(userId);
    if (!cur) return;
    cur.delete(fn);
    if (cur.size === 0) bus.users.delete(userId);
  };
}

export function subscribeBoss(fn: BossListener): () => void {
  const bus = getBus();
  bus.boss.add(fn);
  return () => {
    bus.boss.delete(fn);
  };
}

export function emitToUsers(userIds: string[], event: UserEvent) {
  const bus = getBus();
  for (const id of userIds) {
    const set = bus.users.get(id);
    if (!set) continue;
    for (const fn of set) {
      try {
        fn(event);
      } catch {
        // Jangan biarkan satu koneksi bermasalah menghentikan penerima lain.
      }
    }
  }
}

export function emitToBoss(event: BossEvent) {
  const bus = getBus();
  for (const fn of bus.boss) {
    try {
      fn(event);
    } catch {
      // Abaikan listener yang sudah putus.
    }
  }
}
