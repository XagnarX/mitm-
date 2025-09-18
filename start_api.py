#!/usr/bin/env python3
"""
Start API server only
For development and testing purposes
"""

import logging
import sys
from api.server import start_api_server
from config.settings import get_api_config

def setup_logging():
    """Configure logging"""
    logging.basicConfig(
        level=logging.INFO,
        format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
    )

def main():
    """Start API server only"""
    setup_logging()
    logger = logging.getLogger(__name__)

    config = get_api_config()

    print("=" * 50)
    print("mitm++ API Server")
    print("=" * 50)
    print(f"API Server: http://{config['host']}:{config['port']}")
    print(f"API Docs:   http://{config['host']}:{config['port']}/docs")
    print("=" * 50)
    print("\nPress Ctrl+C to stop")

    try:
        logger.info("Starting API server...")
        start_api_server()
    except KeyboardInterrupt:
        logger.info("API server stopped")
    except Exception as e:
        logger.error(f"Failed to start API server: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()