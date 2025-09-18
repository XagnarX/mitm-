module.exports = {
  apps: [
    {
      name: 'mitm-api',
      script: 'start_api.py',
      interpreter: '/opt/anaconda3/bin/python3',
      cwd: '/Users/agnarsong/Work/PQ/codes/mitm++',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        MITM_API_HOST: '0.0.0.0',
        MITM_API_PORT: '9182',
        MITM_DEBUG: 'false'
      },
      env_development: {
        NODE_ENV: 'development',
        MITM_DEBUG: 'true',
        MITM_RELOAD: 'true'
      },
      log_file: 'logs/mitm-api.log',
      out_file: 'logs/mitm-api-out.log',
      error_file: 'logs/mitm-api-error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true
    },
    {
      name: 'mitm-proxy',
      script: 'start_proxy_only.py',
      interpreter: '/opt/anaconda3/bin/python3',
      cwd: '/Users/agnarsong/Work/PQ/codes/mitm++',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        MITM_PROXY_PORT: '9180',
        MITM_WEB_PORT: '9181',
        MITM_SSL_INSECURE: 'true'
      },
      env_development: {
        NODE_ENV: 'development',
        MITM_LOG_LEVEL: 'DEBUG'
      },
      log_file: 'logs/mitm-proxy.log',
      out_file: 'logs/mitm-proxy-out.log',
      error_file: 'logs/mitm-proxy-error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true
    },
    {
      name: 'mitm-frontend',
      script: 'npm',
      args: 'start',
      cwd: '/Users/agnarsong/Work/PQ/codes/mitm++/frontend',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '512M',
      env: {
        NODE_ENV: 'development',
        PORT: '3000',
        BROWSER: 'none',
        GENERATE_SOURCEMAP: 'false'
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: '3000',
        BROWSER: 'none'
      },
      log_file: 'logs/mitm-frontend.log',
      out_file: 'logs/mitm-frontend-out.log',
      error_file: 'logs/mitm-frontend-error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true
    }
  ]
};