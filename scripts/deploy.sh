#!/usr/bin/env bash
# Deploy di VPS: ambil kode terbaru dari main, build image, migrasi DB, jalankan ulang.
#
# Dipanggil otomatis oleh GitHub Actions lewat SSH (kunci deploy di
# authorized_keys dibatasi hanya boleh menjalankan skrip ini), atau manual:
#   bash ~/absensi/scripts/deploy.sh
#
# Seluruh isi dibungkus fungsi main supaya bash membaca semuanya dulu sebelum
# `git reset` mengganti file ini dengan versi terbaru.
set -euo pipefail

main() {
  cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/.."
  local port
  port=$(sed -n 's/^APP_PORT=//p' .env 2>/dev/null | tail -1)
  port="${port:-3000}"

  # Satu deploy dalam satu waktu; deploy berikutnya menunggu.
  exec 9>/tmp/absensi-deploy.lock
  flock 9

  echo "== $(date '+%F %T') deploy mulai"
  git fetch --prune origin main
  git reset --hard origin/main
  echo "Commit: $(git log -1 --format='%h %s')"

  # Build image baru dulu; container lama tetap melayani selama build.
  docker compose build absensi
  docker compose up -d db
  # Migrasi pakai image baru, sebelum container app diganti.
  docker compose run --rm -T absensi npx prisma migrate deploy
  docker compose up -d --remove-orphans

  # Pastikan aplikasi benar-benar hidup; kalau tidak, deploy dianggap gagal.
  for _ in $(seq 1 30); do
    if curl -fs -o /dev/null "http://127.0.0.1:$port/login"; then
      # Hanya image lama milik project ini; VPS bisa dipakai bersama project lain.
      docker image prune -f --filter label=com.docker.compose.project=absensi >/dev/null
      echo "== $(date '+%F %T') deploy selesai"
      return 0
    fi
    sleep 2
  done
  echo "!! Aplikasi tidak merespons setelah deploy. Log terakhir:"
  docker compose logs --tail 50 absensi
  return 1
}

main "$@"
exit
