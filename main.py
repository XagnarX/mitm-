"""
mitm++ Main Application
Starts both mitmproxy and API server simultaneously
"""

import threading
import logging
import time
import signal
import sys
from concurrent.futures import ThreadPoolExecutor

# Import our modules
from api.server import start_api_server
from config.settings import get_api_config, get_mitmproxy_config, get_logging_config
from plugins.traffic_interceptor import start


def setup_logging():
    """Configure application logging"""
    log_config = get_logging_config()

    logging.basicConfig(
        level=getattr(logging, log_config['level']),
        format=log_config['format'],
        handlers=[
            logging.StreamHandler(sys.stdout),
            logging.FileHandler(log_config['file'])
        ]
    )

    logger = logging.getLogger(__name__)
    logger.info("Logging configured")
    return logger


def start_mitmproxy():
    """Start mitmproxy in a separate thread"""
    logger = logging.getLogger(__name__)
    try:
        logger.info("Starting mitmproxy...")

        # Import mitmproxy tools
        from mitmproxy.tools import main as mitm_main

        # Get configuration
        config = get_mitmproxy_config()

        # Start mitmproxy with web interface
        ssl_insecure_str = "true" if config['ssl_insecure'] else "false"
        mitm_main.mitmweb([
            "-s", "plugins/traffic_interceptor.py",
            "-p", str(config['listen_port']),
            "--web-port", str(config['web_port']),
            "--set", f"confdir={config['cert_dir']}",
            "--set", f"ssl_insecure={ssl_insecure_str}"
        ])

    except Exception as e:
        logger.error(f"Failed to start mitmproxy: {e}")
        sys.exit(1)


def start_api():
    """Start API server in a separate thread"""
    logger = logging.getLogger(__name__)
    try:
        logger.info("Starting API server...")

        # Get configuration
        config = get_api_config()

        # Start API server
        start_api_server(
            host=config['host'],
            port=config['port']
        )

    except Exception as e:
        logger.error(f"Failed to start API server: {e}")
        sys.exit(1)


def signal_handler(signum, frame):
    """Handle shutdown signals"""
    logger = logging.getLogger(__name__)
    logger.info(f"Received signal {signum}, shutting down...")
    sys.exit(0)


def main():
    """Main application entry point"""
    # Setup logging
    logger = setup_logging()
    logger.info("Starting mitm++ application...")

    # Print startup information
    mitm_config = get_mitmproxy_config()
    api_config = get_api_config()

    print("=" * 60)
    print("mitm++ - Traffic Interception and Analysis Tool")
    print("=" * 60)
    print(f"mitmproxy:     http://localhost:{mitm_config['web_port']}")
    print(f"Proxy Port:    {mitm_config['listen_port']}")
    print(f"API Server:    http://{api_config['host']}:{api_config['port']}")
    print(f"API Docs:      http://{api_config['host']}:{api_config['port']}/docs")
    print("=" * 60)
    print("\nChoose startup mode:")
    print("1. API Server only")
    print("2. mitmproxy only")
    print("3. Both services (API in background)")
    print()

    try:
        choice = input("Enter choice (1-3): ").strip()

        if choice == "1":
            logger.info("Starting API server only...")
            start_api()
        elif choice == "2":
            logger.info("Starting mitmproxy only...")
            start_mitmproxy()
        elif choice == "3":
            logger.info("Starting both services...")
            # Start API in background thread
            api_thread = threading.Thread(target=start_api, daemon=True)
            api_thread.start()
            time.sleep(2)  # Give API time to start
            logger.info("API server started in background")

            # Start mitmproxy in main thread
            logger.info("Starting mitmproxy in main thread...")
            start_mitmproxy()
        else:
            print("Invalid choice. Starting API server only...")
            start_api()

    except KeyboardInterrupt:
        logger.info("Shutdown requested by user")
    except Exception as e:
        logger.error(f"Failed to start services: {e}")
        sys.exit(1)
    finally:
        logger.info("mitm++ application stopped")


if __name__ == "__main__":
    main()