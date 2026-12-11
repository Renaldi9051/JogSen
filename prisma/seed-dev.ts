// Data uji untuk DEVELOPMENT saja: 2 karyawan + IP localhost sebagai IP kantor.
// Jalankan: npm run seed:dev  (menjalankan seed utama dulu, lalu file ini).
// Menolak jalan kalau NODE_ENV=production.
import prismaPkg from "@prisma/client";
import bcrypt from "bcryptjs";

if (process.env.NODE_ENV === "production") {
  console.error("seed:dev tidak boleh dijalankan di production.");
  process.exit(1);
}

const { PrismaClient } = prismaPkg;
const db = new PrismaClient();

const PASSWORD = "Karyawan123";
const KARYAWAN = [
  { name: "Rina Wulandari", email: "rina@kantor.test", jabatan: "Staf Administrasi" },
  { name: "Dimas Saputra", email: "dimas@kantor.test", jabatan: "Teknisi IT" },
];
// next dev di laptop: request dari browser lokal terbaca sebagai salah satu IP ini.
const LOCAL_IPS = ["127.0.0.1", "::1"];

async function main() {
  const hash = await bcrypt.hash(PASSWORD, 10);
  for (const k of KARYAWAN) {
    await db.user.upsert({
      where: { email: k.email },
      update: {}, // tidak menimpa data yang sudah ada
      create: { ...k, passwordHash: hash, role: "KARYAWAN", mustChangePassword: false },
    });
  }
  for (const ip of LOCAL_IPS) {
    await db.officeIp.upsert({ where: { ip }, update: {}, create: { ip } });
  }

  console.log("Data uji dev:");
  for (const k of KARYAWAN) console.log(`  ${k.email} / ${PASSWORD}`);
  console.log(`  OfficeIp: ${LOCAL_IPS.join(", ")}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
