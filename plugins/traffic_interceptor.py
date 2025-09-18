"""
mitmproxy addon for traffic interception and database storage
Main plugin that captures HTTP/HTTPS traffic and stores in MySQL
"""

import logging
import time
from mitmproxy import http, ctx
from mitmproxy.addons import core
from typing import Dict, Any

# Import our utilities
import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from utils.hash_utils import hash_mitmproxy_request
from models.database import get_db_manager
from config.settings import get_database_url


class TrafficInterceptor:
    """mitmproxy addon for traffic interception"""

    def __init__(self):
        self.db_manager = None
        self.request_start_times = {}
        self.logger = logging.getLogger(__name__)

    def load(self, loader):
        """Called when addon is loaded"""
        self.logger.info("TrafficInterceptor addon loaded")

        # Initialize database connection
        try:
            database_url = get_database_url()
            self.db_manager = get_db_manager(database_url)
            self.db_manager.create_tables()
            self.logger.info("Database connection established")
        except Exception as e:
            self.logger.error(f"Failed to initialize database: {e}")

    def request(self, flow: http.HTTPFlow):
        """Called when request is received"""
        try:
            # Record request start time for response time calculation
            self.request_start_times[flow.id] = time.time()

            self.logger.debug(f"Request intercepted: {flow.request.method} {flow.request.pretty_url}")

        except Exception as e:
            self.logger.error(f"Error processing request: {e}")

    def response(self, flow: http.HTTPFlow):
        """Called when response is received - main processing logic"""
        try:
            if not self.db_manager:
                self.logger.warning("Database manager not initialized, skipping storage")
                return

            # Calculate response time
            response_time_ms = None
            if flow.id in self.request_start_times:
                response_time_ms = int((time.time() - self.request_start_times[flow.id]) * 1000)
                del self.request_start_times[flow.id]

            # Extract request information
            request_data = self._extract_request_data(flow)
            response_data = self._extract_response_data(flow, response_time_ms)

            # Calculate request structure hash
            request_hash = hash_mitmproxy_request(flow)

            # Store in database
            request_obj, is_new = self.db_manager.process_request_response(
                uri=flow.request.pretty_url,
                method=flow.request.method,
                request_hash=request_hash,
                request_data=request_data,
                response_data=response_data
            )

            # Log result
            action = "Created new" if is_new else "Updated existing"
            self.logger.info(
                f"{action} request: {flow.request.method} {flow.request.pretty_url} "
                f"[{flow.response.status_code}] hash={request_hash[:8]}..."
            )

        except Exception as e:
            self.logger.error(f"Error processing response: {e}")

    def _extract_request_data(self, flow: http.HTTPFlow) -> Dict[str, Any]:
        """Extract request data for database storage"""
        try:
            # Convert headers to dict
            headers = dict(flow.request.headers)

            # Extract query parameters
            query_params = dict(flow.request.query) if hasattr(flow.request, 'query') else {}

            # Get body content
            body = flow.request.content.decode('utf-8', errors='ignore') if flow.request.content else None

            # Get content info
            content_type = headers.get('content-type', headers.get('Content-Type', ''))
            content_length = len(flow.request.content) if flow.request.content else 0

            return {
                'headers': headers,
                'body': body,
                'query_params': query_params,
                'content_type': content_type,
                'content_length': content_length
            }

        except Exception as e:
            self.logger.error(f"Error extracting request data: {e}")
            return {}

    def _extract_response_data(self, flow: http.HTTPFlow, response_time_ms: int = None) -> Dict[str, Any]:
        """Extract response data for database storage"""
        try:
            # Convert headers to dict
            headers = dict(flow.response.headers)

            # Get body content
            body = flow.response.content.decode('utf-8', errors='ignore') if flow.response.content else None

            # Get content info
            content_type = headers.get('content-type', headers.get('Content-Type', ''))
            content_length = len(flow.response.content) if flow.response.content else 0

            return {
                'status_code': flow.response.status_code,
                'headers': headers,
                'body': body,
                'response_time_ms': response_time_ms,
                'content_length': content_length,
                'content_type': content_type
            }

        except Exception as e:
            self.logger.error(f"Error extracting response data: {e}")
            return {}

    def error(self, flow: http.HTTPFlow):
        """Called when an error occurs"""
        self.logger.error(f"Flow error: {flow.error}")

        # Clean up timing data
        if flow.id in self.request_start_times:
            del self.request_start_times[flow.id]


# Addon registration
addons = [TrafficInterceptor()]


def start():
    """Start mitmproxy with this addon"""
    from mitmproxy.tools import main
    main.mitmdump([
        "-s", __file__,
        "--listen-port", "8080",
        "--web-port", "8081"
    ])