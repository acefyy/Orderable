// PM2 process definitions for Orderable on a single VPS.
//
// This file manages ONLY the two Orderable processes:
//   - orderable-web    Next.js production server on 127.0.0.1:3000
//   - orderable-worker Baileys WhatsApp worker on 127.0.0.1:4001
//
// It never touches other PM2 apps (e.g. Flamey). Never run `pm2 delete all`
// or `pm2 reload all` on a shared PM2 daemon; target these names explicitly.
//
// Usage:
//   pm2 start ecosystem.config.cjs
//   pm2 save
//   pm2 reload ecosystem.config.cjs --only orderable-web
//   pm2 restart ecosystem.config.cjs --only orderable-worker
//
// Secrets stay in .env.local / .env.production and are loaded by the apps.

module.exports = {
  apps: [
    {
      name: "orderable-web",
      cwd: __dirname,
      script: "node_modules/next/dist/bin/next",
      args: "start -H 127.0.0.1 -p 3000",
      interpreter: "node",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_memory_restart: "512M",
      kill_timeout: 10000,
      listen_timeout: 15000,
      env: {
        NODE_ENV: "production",
        PORT: "3000",
        HOSTNAME: "127.0.0.1",
      },
    },
    {
      name: "orderable-worker",
      cwd: __dirname,
      script: "worker/index.ts",
      interpreter: "node",
      node_args: "--import tsx",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_memory_restart: "512M",
      kill_timeout: 15000,
      env: {
        NODE_ENV: "production",
        WORKER_HOST: "127.0.0.1",
        WORKER_PORT: "4001",
        WEB_INTERNAL_URL: "http://127.0.0.1:3000",
      },
    },
  ],
};
