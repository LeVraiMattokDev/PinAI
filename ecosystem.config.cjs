/**
 * Configuration PM2.
 *
 *   npm ci && npm run build
 *   pm2 start ecosystem.config.cjs
 *   pm2 save && pm2 startup      # relance au démarrage de la machine
 *
 * Le mode « fork » avec une seule instance est volontaire : chaque instance
 * ouvre son propre pool Postgres, donc passer en cluster multiplie les
 * connexions. Pour monter en charge, augmentez `instances` et divisez
 * DATABASE_POOL_MAX d'autant.
 */
module.exports = {
  apps: [
    {
      name: "pinai",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000",
      cwd: __dirname,
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
      },
      // Les secrets restent dans .env, lu par Next au démarrage.
      out_file: "logs/pinai.out.log",
      error_file: "logs/pinai.err.log",
      merge_logs: true,
      time: true,
    },
  ],
};
