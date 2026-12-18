-- Fitur kunci 1 perangkat dihapus (17 Des 2026): akun bisa login dari perangkat mana saja.
ALTER TABLE "User" DROP COLUMN "deviceId",
DROP COLUMN "deviceLabel",
DROP COLUMN "deviceRegisteredAt";
