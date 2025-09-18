#!/usr/bin/env python3
"""
Start mitmproxy only (no Web UI)
Pure proxy for traffic interception
"""

import logging
import sys
from config.settings import get_mitmproxy_config

def setup_logging():
    """Configure logging"""
    logging.basicConfig(
        level=logging.INFO,
        format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
    )

def start_mitmproxy():
    """Start mitmproxy without web interface"""
    logger = logging.getLogger(__name__)
    try:
        # Import mitmproxy tools
        from mitmproxy.tools import main as mitm_main

        # Get configuration
        config = get_mitmproxy_config()

        # Start mitmdump (no web interface)
        ssl_insecure_str = "true" if config['ssl_insecure'] else "false"
        mitm_main.mitmdump([
            "-s", "plugins/traffic_interceptor.py",
            "-p", str(config['listen_port']),
            "--set", f"confdir={config['cert_dir']}",
            "--set", f"ssl_insecure={ssl_insecure_str}"
        ])

    except Exception as e:
        logger.error(f"Failed to start mitmproxy: {e}")
        sys.exit(1)

def main():
    """Start mitmproxy only"""
    setup_logging()
    logger = logging.getLogger(__name__)

    config = get_mitmproxy_config()

    print("=" * 50)
    print("mitm++ Proxy (No Web UI)")
    print("=" * 50)
    print(f"Proxy Port: {config['listen_port']}")
    print(f"Cert Dir:   {config['cert_dir']}")
    print("=" * 50)
    print("\nPress Ctrl+C to stop")

    try:
        logger.info("Starting mitmproxy (no web UI)...")
        start_mitmproxy()
    except KeyboardInterrupt:
        logger.info("mitmproxy stopped")
    except Exception as e:
        logger.error(f"Failed to start mitmproxy: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()