"""
Configuration settings for mitm++
Database connection, logging, and other configuration
"""

import os
from typing import Optional
from pathlib import Path

# Load .env file if exists
def load_env_file():
    """Load environment variables from .env file"""
    env_file = Path(__file__).parent.parent / '.env'
    if env_file.exists():
        with open(env_file, 'r', encoding='utf-8') as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith('#') and '=' in line:
                    key, value = line.split('=', 1)
                    if key not in os.environ:
                        os.environ[key] = value

# Load .env on import
load_env_file()


def get_database_url() -> str:
    """
    Get database connection URL from environment or default

    Returns:
        Database URL string
    """
    # Environment variables
    DB_HOST = os.getenv('MITM_DB_HOST', 'localhost')
    DB_PORT = os.getenv('MITM_DB_PORT', '3306')
    DB_USER = os.getenv('MITM_DB_USER', 'root')
    DB_PASSWORD = os.getenv('MITM_DB_PASSWORD', 'password')
    DB_NAME = os.getenv('MITM_DB_NAME', 'mitmpp')

    return f"mysql+pymysql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}?charset=utf8mb4"


def get_api_config() -> dict:
    """
    Get API server configuration

    Returns:
        API configuration dictionary
    """
    return {
        'host': os.getenv('MITM_API_HOST', '0.0.0.0'),
        'port': int(os.getenv('MITM_API_PORT', '8082')),
        'debug': os.getenv('MITM_DEBUG', 'false').lower() == 'true',
        'reload': os.getenv('MITM_RELOAD', 'false').lower() == 'true'
    }


def get_mitmproxy_config() -> dict:
    """
    Get mitmproxy configuration

    Returns:
        mitmproxy configuration dictionary
    """
    return {
        'listen_port': int(os.getenv('MITM_PROXY_PORT', '8080')),
        'web_port': int(os.getenv('MITM_WEB_PORT', '8081')),
        'ssl_insecure': os.getenv('MITM_SSL_INSECURE', 'true').lower() == 'true',
        'cert_dir': os.getenv('MITM_CERT_DIR', '~/.mitmproxy')
    }


def get_logging_config() -> dict:
    """
    Get logging configuration

    Returns:
        Logging configuration dictionary
    """
    return {
        'level': os.getenv('MITM_LOG_LEVEL', 'INFO'),
        'format': '%(asctime)s - %(name)s - %(levelname)s - %(message)s',
        'file': os.getenv('MITM_LOG_FILE', 'mitm++.log')
    }


# Configuration constants
DEFAULT_PAGE_SIZE = 50
MAX_PAGE_SIZE = 1000
REQUEST_TIMEOUT = 30

# Database table names
TABLE_API_ENDPOINTS = 'api_endpoints'
TABLE_REQUESTS = 'requests'
TABLE_RESPONSES = 'responses'