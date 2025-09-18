"""
Request structure hash utilities
Core deduplication logic based on request structure (keys only, not values)
"""

import json
import hashlib
import urllib.parse
from typing import Dict, List, Any, Optional


def extract_json_keys(data: Any, prefix: str = "") -> List[str]:
    """
    Recursively extract all keys from JSON object

    Args:
        data: JSON object or primitive value
        prefix: Key prefix for nested objects

    Returns:
        List of all keys in the object hierarchy
    """
    keys = []

    if isinstance(data, dict):
        for key, value in data.items():
            full_key = f"{prefix}.{key}" if prefix else key
            keys.append(full_key)

            # Recursively extract nested keys
            if isinstance(value, (dict, list)):
                keys.extend(extract_json_keys(value, full_key))

    elif isinstance(data, list):
        for i, item in enumerate(data):
            if isinstance(item, (dict, list)):
                keys.extend(extract_json_keys(item, f"{prefix}[{i}]"))

    return keys


def extract_form_keys(content: bytes) -> List[str]:
    """
    Extract keys from form-encoded data

    Args:
        content: Raw form data bytes

    Returns:
        List of form field names
    """
    try:
        content_str = content.decode('utf-8')
        parsed = urllib.parse.parse_qs(content_str)
        return list(parsed.keys())
    except (UnicodeDecodeError, ValueError):
        return []


def extract_header_keys(headers: Dict[str, str]) -> List[str]:
    """
    Extract and normalize header keys

    Args:
        headers: Request headers dictionary

    Returns:
        Sorted list of normalized header keys
    """
    # Normalize to lowercase and exclude time-sensitive headers
    excluded_headers = {
        'date', 'timestamp', 'x-request-id', 'x-correlation-id',
        'x-trace-id', 'x-span-id', 'authorization', 'cookie'
    }

    keys = []
    for key in headers.keys():
        normalized_key = key.lower()
        if normalized_key not in excluded_headers:
            keys.append(normalized_key)

    return sorted(keys)


def extract_body_keys(content: bytes, content_type: str) -> List[str]:
    """
    Extract keys from request body based on content type

    Args:
        content: Request body bytes
        content_type: Content-Type header value

    Returns:
        Sorted list of body structure keys
    """
    if not content:
        return []

    content_type_lower = content_type.lower()

    try:
        if 'json' in content_type_lower:
            # JSON content
            content_str = content.decode('utf-8')
            data = json.loads(content_str)
            return sorted(extract_json_keys(data))

        elif 'form' in content_type_lower:
            # Form data
            return sorted(extract_form_keys(content))

        elif 'xml' in content_type_lower:
            # For XML, just use content-type as identifier
            return ['xml_content']

        else:
            # Binary or other content types
            return [f'binary_{content_type_lower}']

    except (json.JSONDecodeError, UnicodeDecodeError):
        # Fallback to content type identification
        return [f'unparseable_{content_type_lower}']


def extract_query_keys(query_params: Dict[str, Any]) -> List[str]:
    """
    Extract query parameter keys

    Args:
        query_params: Query parameters dictionary

    Returns:
        Sorted list of query parameter keys
    """
    return sorted(query_params.keys()) if query_params else []


def calculate_request_structure_hash(
    headers: Dict[str, str],
    body: bytes,
    query_params: Dict[str, Any],
    content_type: Optional[str] = None
) -> str:
    """
    Calculate hash based on request structure (keys only)

    Args:
        headers: Request headers
        body: Request body bytes
        query_params: Query parameters
        content_type: Content-Type header value

    Returns:
        SHA256 hash of request structure
    """
    # Extract keys from different parts of the request
    header_keys = extract_header_keys(headers)

    # Get content type from headers if not provided
    if content_type is None:
        content_type = headers.get('content-type', headers.get('Content-Type', ''))

    body_keys = extract_body_keys(body, content_type)
    query_keys = extract_query_keys(query_params)

    # Create structure object
    structure = {
        'header_keys': header_keys,
        'body_keys': body_keys,
        'query_keys': query_keys,
        'content_type': content_type.split(';')[0].strip().lower() if content_type else ''
    }

    # Generate hash
    structure_json = json.dumps(structure, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(structure_json.encode('utf-8')).hexdigest()


def hash_mitmproxy_request(flow) -> str:
    """
    Calculate structure hash for mitmproxy flow request

    Args:
        flow: mitmproxy Flow object

    Returns:
        SHA256 hash of request structure
    """
    request = flow.request

    # Convert headers to dict
    headers = dict(request.headers)

    # Extract query parameters
    query_params = dict(request.query) if hasattr(request, 'query') else {}

    # Get content type
    content_type = request.headers.get('content-type', '')

    return calculate_request_structure_hash(
        headers=headers,
        body=request.content or b'',
        query_params=query_params,
        content_type=content_type
    )


# Test examples
if __name__ == "__main__":
    # Test JSON request
    headers = {
        'Content-Type': 'application/json',
        'User-Agent': 'test-client',
        'Authorization': 'Bearer token123',  # Will be excluded
        'X-Custom-Header': 'value'
    }

    body = b'{"user": {"name": "test", "age": 25}, "settings": {"theme": "dark"}}'
    query_params = {'page': '1', 'limit': '10'}

    hash_result = calculate_request_structure_hash(headers, body, query_params)
    print(f"Request structure hash: {hash_result}")

    # Same structure, different values - should produce same hash
    body2 = b'{"user": {"name": "different", "age": 30}, "settings": {"theme": "light"}}'
    query_params2 = {'page': '2', 'limit': '20'}

    hash_result2 = calculate_request_structure_hash(headers, body2, query_params2)
    print(f"Same structure hash: {hash_result2}")
    print(f"Hashes match: {hash_result == hash_result2}")