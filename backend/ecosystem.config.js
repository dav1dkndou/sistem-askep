/**
 * PM2 Config - Sistem Askep API
 * pm2 start ecosystem.config.js
 */
module.exports = {
  apps: [
    {
      name: 'sistem-askep-api',
      script: './bin/www',
      cwd: '/var/www/sistem-askep/backend',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '256M',
      error_file: './logs/err.log',
      out_file: './logs/out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      env_file: '.env',
    },
  ],
};
