// Seed awal: akun boss + baris Setting default dari .env.
// Dijalankan langsung oleh Node (type stripping bawaan Node 22+), jadi
// tidak butuh tsx dan bisa dipakai di image produksi: `npx prisma db seed`.
// Aman dijalankan berulang: data yang sudah ada tidak ditimpa.
import prismaPkg from "@prisma/client";
import bcrypt from "bcryptjs";

const { PrismaClient } = prismaPkg;
const db = new PrismaClient();

function requireEnv(name: string): string {
  const v = process.env[name]?.trim();
  if (!v) throw new Error(`Env ${name} wajib diisi untuk seed`);
  return v;
}

function requireNumber(name: string): number {
  const n = Number(requireEnv(name));
  if (!Number.isFinite(n)) throw new Error(`Env ${name} harus angka`);
  return n;
}

function requireHHMM(name: string): string {
  const v = requireEnv(name);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw new Error(`Env ${name} harus format HH:mm`);
  return v;
}

async function main() {
  // BOSS_USERNAME boleh ditulis "boss" atau "@boss".
  // Aturan sama dengan lib/username.ts (disalin: image produksi hanya membawa folder prisma/).
  const username = requireEnv("BOSS_USERNAME").replace(/^@/, "");
  if (!/^[a-z0-9._]{3,30}$/.test(username))
    throw new Error("Env BOSS_USERNAME: 3–30 karakter huruf kecil, angka, titik, atau garis bawah");
  const password = requireEnv("BOSS_PASSWORD");

  const boss = await db.user.upsert({
    where: { username },
    update: {},
    create: {
      name: "Boss",
      username,
      passwordHash: await bcrypt.hash(password, 10),
      role: "BOSS",
      mustChangePassword: true,
    },
  });

  const setting = await db.setting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      jamMasuk: requireHHMM("JAM_MASUK"),
      toleransiMenit: requireNumber("TOLERANSI_MENIT"),
      officeRadiusM: requireNumber("OFFICE_RADIUS_M"),
      // hariKerja, laporanWajib, batasLaporan memakai default di schema
    },
  });

  console.log(`Boss: @${boss.username}`);
  console.log(
    `Setting: jam masuk ${setting.jamMasuk} +${setting.toleransiMenit} menit, ` +
      `radius kantor ${setting.officeRadiusM} m (titik kantor dikunci di lib/office.ts)`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
