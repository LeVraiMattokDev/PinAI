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
// Le port suit PORT quand il est posé : nginx et l'application ne peuvent
// pas diverger si le script d'installation en choisit un autre.
const port = process.env.PORT ?? "3001";
// Le reverse proxy est sur une autre machine : il faut écouter sur toutes les
// interfaces, pas seulement sur la boucle locale. HOTE=127.0.0.1 referme si le
// proxy vient à tourner sur la même machine.
const hote = process.env.HOTE ?? "0.0.0.0";

module.exports = {
  apps: [
    {
      name: "pinai",
      script: "node_modules/next/dist/bin/next",
      args: `start -H ${hote} -p ${port}`,
      cwd: __dirname,
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
        PORT: port,
        HOSTNAME: hote,
      },
      // Les secrets restent dans .env, lu par Next au démarrage.
      out_file: "logs/pinai.out.log",
      error_file: "logs/pinai.err.log",
      merge_logs: true,
      time: true,
    },
    {
      // Le worker de PinBot : les tâches de fond, les routines, et bientôt
      // l'ordinateur. Il lit le même `.env` que le site (dotenv), et une
      // seule instance suffit : il réclame ses tâches en base, un second
      // tournerait à côté sans rien doubler.
      name: "pinai-pinbot",
      script: "src/worker/pinbot.ts",
      interpreter: "node",
      node_args: "--conditions=react-server --import tsx --import ./src/worker/crochets.mjs",
      cwd: __dirname,
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_memory_restart: "512M",
      // Laisse au worker le temps de rendre ses tâches en cours à la file.
      kill_timeout: 10000,
      env: { NODE_ENV: "production" },
      out_file: "logs/pinai-pinbot.out.log",
      error_file: "logs/pinai-pinbot.err.log",
      merge_logs: true,
      time: true,
    },
    {
      // La passerelle d'écran de PinBot : le websocket que Next ne sait pas
      // servir. Le proxy lui envoie le chemin /ecran/ (websockets activés).
      name: "pinai-ecran",
      script: "src/ecran/passerelle.ts",
      interpreter: "node",
      node_args: "--import tsx",
      cwd: __dirname,
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_memory_restart: "256M",
      env: { NODE_ENV: "production" },
      out_file: "logs/pinai-ecran.out.log",
      error_file: "logs/pinai-ecran.err.log",
      merge_logs: true,
      time: true,
    },
  ],
};
