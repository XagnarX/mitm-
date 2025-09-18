-- mitm++ Database Schema
-- MySQL database setup for traffic interception data storage

CREATE DATABASE IF NOT EXISTS db_mitmpp CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE db_mitmpp;

-- API endpoints table (uri + method unique combinations)
CREATE TABLE api_endpoints (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    uri TEXT NOT NULL COMMENT 'Request URI',
    method VARCHAR(10) NOT NULL COMMENT 'HTTP method (GET, POST, etc.)',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_uri_method (uri(255), method),
    INDEX idx_method (method),
    INDEX idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='API endpoint definitions';

-- Requests table (hash-based deduplication)
CREATE TABLE requests (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    endpoint_id BIGINT NOT NULL COMMENT 'Reference to api_endpoints',
    request_hash VARCHAR(64) NOT NULL COMMENT 'SHA256 hash of request structure (keys only)',
    headers JSON COMMENT 'Request headers as JSON',
    body LONGTEXT COMMENT 'Request body content',
    query_params JSON COMMENT 'URL query parameters as JSON',
    content_type VARCHAR(100) COMMENT 'Request content type',
    content_length INT COMMENT 'Request body size in bytes',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (endpoint_id) REFERENCES api_endpoints(id) ON DELETE CASCADE,
    UNIQUE KEY uk_endpoint_hash (endpoint_id, request_hash),
    INDEX idx_hash (request_hash),
    INDEX idx_created_at (created_at),
    INDEX idx_content_type (content_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Request data with structure-based deduplication';

-- Responses table (one-to-one with requests)
CREATE TABLE responses (
    request_id BIGINT PRIMARY KEY COMMENT 'One-to-one mapping with requests',
    status_code INT NOT NULL COMMENT 'HTTP response status code',
    headers JSON COMMENT 'Response headers as JSON',
    body LONGTEXT COMMENT 'Response body content',
    response_time_ms INT COMMENT 'Response time in milliseconds',
    content_length INT COMMENT 'Response body size in bytes',
    content_type VARCHAR(100) COMMENT 'Response content type',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Updated when response is overwritten',
    FOREIGN KEY (request_id) REFERENCES requests(id) ON DELETE CASCADE,
    INDEX idx_status_code (status_code),
    INDEX idx_updated_at (updated_at),
    INDEX idx_content_type (content_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Response data with update capability';

-- Create indexes for performance optimization
ALTER TABLE api_endpoints ADD INDEX idx_uri_prefix (uri(50));
ALTER TABLE requests ADD INDEX idx_endpoint_created (endpoint_id, created_at);
ALTER TABLE responses ADD INDEX idx_status_time (status_code, response_time_ms);

-- Example queries for verification:
-- SELECT COUNT(*) FROM api_endpoints;
-- SELECT e.method, e.uri, COUNT(r.id) as request_count FROM api_endpoints e LEFT JOIN requests r ON e.id = r.endpoint_id GROUP BY e.id;
-- SELECT request_hash, COUNT(*) as count FROM requests GROUP BY request_hash HAVING count > 1;