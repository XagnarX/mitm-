"""
Database models and operations for mitm++
SQLAlchemy ORM models and database utilities
"""

from sqlalchemy import create_engine, Column, Integer, BigInteger, String, Text, JSON, TIMESTAMP, ForeignKey
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, relationship
from sqlalchemy.sql import func
from sqlalchemy.dialects.mysql import LONGTEXT
from datetime import datetime
from typing import Optional, Dict, Any
import json

Base = declarative_base()


class APIEndpoint(Base):
    """API endpoint model - stores unique uri + method combinations"""
    __tablename__ = 'api_endpoints'

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    uri = Column(Text, nullable=False)
    method = Column(String(10), nullable=False)
    created_at = Column(TIMESTAMP, default=func.current_timestamp())
    updated_at = Column(TIMESTAMP, default=func.current_timestamp(), onupdate=func.current_timestamp())

    # Relationships
    requests = relationship("Request", back_populates="endpoint", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<APIEndpoint(id={self.id}, method={self.method}, uri={self.uri[:50]}...)>"


class Request(Base):
    """Request model - stores request structure with hash-based deduplication"""
    __tablename__ = 'requests'

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    endpoint_id = Column(BigInteger, ForeignKey('api_endpoints.id'), nullable=False)
    request_hash = Column(String(64), nullable=False, comment='SHA256 hash of request structure')
    headers = Column(JSON, comment='Request headers')
    body = Column(LONGTEXT, comment='Request body content')
    query_params = Column(JSON, comment='URL query parameters')
    content_type = Column(String(100))
    content_length = Column(Integer)
    created_at = Column(TIMESTAMP, default=func.current_timestamp())

    # Relationships
    endpoint = relationship("APIEndpoint", back_populates="requests")
    response = relationship("Response", back_populates="request", uselist=False, cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Request(id={self.id}, hash={self.request_hash[:8]}..., endpoint_id={self.endpoint_id})>"


class Response(Base):
    """Response model - one-to-one mapping with Request"""
    __tablename__ = 'responses'

    request_id = Column(BigInteger, ForeignKey('requests.id'), primary_key=True)
    status_code = Column(Integer, nullable=False)
    headers = Column(JSON, comment='Response headers')
    body = Column(LONGTEXT, comment='Response body content')
    response_time_ms = Column(Integer, comment='Response time in milliseconds')
    content_length = Column(Integer)
    content_type = Column(String(100))
    created_at = Column(TIMESTAMP, default=func.current_timestamp())
    updated_at = Column(TIMESTAMP, default=func.current_timestamp(), onupdate=func.current_timestamp())

    # Relationships
    request = relationship("Request", back_populates="response")

    def __repr__(self):
        return f"<Response(request_id={self.request_id}, status={self.status_code})>"


class DatabaseManager:
    """Database operations manager with response update logic"""

    def __init__(self, database_url: str):
        self.engine = create_engine(database_url, echo=False)
        self.SessionLocal = sessionmaker(bind=self.engine)

    def create_tables(self):
        """Create all tables"""
        Base.metadata.create_all(bind=self.engine)

    def get_session(self):
        """Get database session"""
        return self.SessionLocal()

    def find_or_create_endpoint(self, uri: str, method: str) -> APIEndpoint:
        """
        Find existing endpoint or create new one

        Args:
            uri: Request URI
            method: HTTP method

        Returns:
            APIEndpoint instance
        """
        with self.get_session() as session:
            endpoint = session.query(APIEndpoint).filter(
                APIEndpoint.uri == uri,
                APIEndpoint.method == method
            ).first()

            if not endpoint:
                endpoint = APIEndpoint(uri=uri, method=method)
                session.add(endpoint)
                session.commit()
                session.refresh(endpoint)

            return endpoint

    def process_request_response(
        self,
        uri: str,
        method: str,
        request_hash: str,
        request_data: Dict[str, Any],
        response_data: Dict[str, Any]
    ) -> tuple[Request, bool]:
        """
        Process request and response with deduplication and update logic

        Args:
            uri: Request URI
            method: HTTP method
            request_hash: Request structure hash
            request_data: Request information dict
            response_data: Response information dict

        Returns:
            Tuple of (Request object, is_new_request)
        """
        with self.get_session() as session:
            # Find or create endpoint
            endpoint = self.find_or_create_endpoint(uri, method)

            # Check if request with this hash already exists for this endpoint
            existing_request = session.query(Request).filter(
                Request.endpoint_id == endpoint.id,
                Request.request_hash == request_hash
            ).first()

            is_new_request = existing_request is None

            if existing_request:
                # Request exists - update/create response
                request_obj = existing_request
                self._update_or_create_response(session, request_obj, response_data)
            else:
                # New request - create request and response
                request_obj = self._create_request(session, endpoint, request_hash, request_data)
                self._update_or_create_response(session, request_obj, response_data)

            session.commit()
            return request_obj, is_new_request

    def _create_request(
        self,
        session,
        endpoint: APIEndpoint,
        request_hash: str,
        request_data: Dict[str, Any]
    ) -> Request:
        """Create new request record"""
        request = Request(
            endpoint_id=endpoint.id,
            request_hash=request_hash,
            headers=request_data.get('headers'),
            body=request_data.get('body'),
            query_params=request_data.get('query_params'),
            content_type=request_data.get('content_type'),
            content_length=request_data.get('content_length')
        )
        session.add(request)
        session.flush()  # Get the ID without committing
        return request

    def _update_or_create_response(
        self,
        session,
        request: Request,
        response_data: Dict[str, Any]
    ):
        """Update existing response or create new one"""
        existing_response = session.query(Response).filter(
            Response.request_id == request.id
        ).first()

        if existing_response:
            # Update existing response
            existing_response.status_code = response_data.get('status_code')
            existing_response.headers = response_data.get('headers')
            existing_response.body = response_data.get('body')
            existing_response.response_time_ms = response_data.get('response_time_ms')
            existing_response.content_length = response_data.get('content_length')
            existing_response.content_type = response_data.get('content_type')
            existing_response.updated_at = func.current_timestamp()
        else:
            # Create new response
            response = Response(
                request_id=request.id,
                status_code=response_data.get('status_code'),
                headers=response_data.get('headers'),
                body=response_data.get('body'),
                response_time_ms=response_data.get('response_time_ms'),
                content_length=response_data.get('content_length'),
                content_type=response_data.get('content_type')
            )
            session.add(response)

    def get_requests_by_hash(self, request_hash: str) -> list[Request]:
        """Get all requests with the same hash"""
        with self.get_session() as session:
            return session.query(Request).filter(
                Request.request_hash == request_hash
            ).all()

    def get_response_by_request_hash(self, request_hash: str) -> Optional[Response]:
        """Get response by request hash"""
        with self.get_session() as session:
            request = session.query(Request).filter(
                Request.request_hash == request_hash
            ).first()

            if request and request.response:
                return request.response
            return None

    def get_endpoints_with_stats(self) -> list[Dict[str, Any]]:
        """Get all endpoints with request count statistics"""
        with self.get_session() as session:
            results = session.query(
                APIEndpoint,
                func.count(Request.id).label('request_count')
            ).outerjoin(Request).group_by(APIEndpoint.id).all()

            return [
                {
                    'endpoint': endpoint,
                    'request_count': count
                }
                for endpoint, count in results
            ]


# Database connection singleton
_db_manager = None


def get_db_manager(database_url: str = None) -> DatabaseManager:
    """Get or create database manager singleton"""
    global _db_manager
    if _db_manager is None and database_url:
        _db_manager = DatabaseManager(database_url)
    return _db_manager