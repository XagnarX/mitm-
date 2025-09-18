"""
FastAPI server for mitm++ data query and management
RESTful API for querying intercepted traffic data
"""

from fastapi import FastAPI, HTTPException, Depends, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from typing import Optional, List, Dict, Any
import uvicorn
import logging

# Import our models and utilities
import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from models.database import get_db_manager, APIEndpoint, Request, Response
from config.settings import get_api_config, get_database_url, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE

# Initialize FastAPI app
app = FastAPI(
    title="mitm++ API",
    description="Traffic interception and analysis API",
    version="1.0.0"
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify exact origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize database
db_manager = None

@app.on_event("startup")
async def startup_event():
    """Initialize database connection on startup"""
    global db_manager
    try:
        database_url = get_database_url()
        db_manager = get_db_manager(database_url)
        db_manager.create_tables()
        logging.info("API server started, database connected")
    except Exception as e:
        logging.error(f"Failed to initialize database: {e}")
        raise


def get_db():
    """Dependency to get database session"""
    if not db_manager:
        raise HTTPException(status_code=500, detail="Database not initialized")
    return db_manager.get_session()


# API Endpoints

@app.get("/")
async def root():
    """Health check endpoint"""
    return {"message": "mitm++ API server is running", "version": "1.0.0"}


@app.get("/api/endpoints")
async def get_endpoints(
    page: int = Query(1, ge=1, description="Page number"),
    limit: int = Query(DEFAULT_PAGE_SIZE, ge=1, le=MAX_PAGE_SIZE, description="Items per page"),
    method: Optional[str] = Query(None, description="Filter by HTTP method"),
    search: Optional[str] = Query(None, description="Search in URI")
):
    """
    Get all API endpoints with pagination and filtering

    Returns:
        List of endpoints with request count statistics
    """
    try:
        with get_db() as session:
            query = session.query(APIEndpoint)

            # Apply filters
            if method:
                query = query.filter(APIEndpoint.method == method.upper())

            if search:
                query = query.filter(APIEndpoint.uri.contains(search))

            # Get total count
            total = query.count()

            # Apply pagination
            offset = (page - 1) * limit
            endpoints = query.offset(offset).limit(limit).all()

            # Get request counts for each endpoint
            result = []
            for endpoint in endpoints:
                request_count = session.query(Request).filter(
                    Request.endpoint_id == endpoint.id
                ).count()

                result.append({
                    "id": endpoint.id,
                    "uri": endpoint.uri,
                    "method": endpoint.method,
                    "request_count": request_count,
                    "created_at": endpoint.created_at.isoformat(),
                    "updated_at": endpoint.updated_at.isoformat()
                })

            return {
                "data": result,
                "pagination": {
                    "page": page,
                    "limit": limit,
                    "total": total,
                    "pages": (total + limit - 1) // limit
                }
            }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/endpoints/{endpoint_id}/requests")
async def get_endpoint_requests(
    endpoint_id: int,
    page: int = Query(1, ge=1),
    limit: int = Query(DEFAULT_PAGE_SIZE, ge=1, le=MAX_PAGE_SIZE),
    hash_filter: Optional[str] = Query(None, alias="hash", description="Filter by request hash")
):
    """
    Get all requests for a specific endpoint

    Args:
        endpoint_id: Endpoint ID
        hash_filter: Optional request hash filter

    Returns:
        List of requests for the endpoint
    """
    try:
        with get_db() as session:
            # Verify endpoint exists
            endpoint = session.query(APIEndpoint).filter(APIEndpoint.id == endpoint_id).first()
            if not endpoint:
                raise HTTPException(status_code=404, detail="Endpoint not found")

            query = session.query(Request).filter(Request.endpoint_id == endpoint_id)

            # Apply hash filter
            if hash_filter:
                query = query.filter(Request.request_hash == hash_filter)

            # Get total count
            total = query.count()

            # Apply pagination
            offset = (page - 1) * limit
            requests = query.offset(offset).limit(limit).all()

            result = []
            for request in requests:
                # Check if response exists
                has_response = session.query(Response).filter(
                    Response.request_id == request.id
                ).first() is not None

                result.append({
                    "id": request.id,
                    "request_hash": request.request_hash,
                    "headers": request.headers,
                    "body": request.body,
                    "query_params": request.query_params,
                    "content_type": request.content_type,
                    "content_length": request.content_length,
                    "has_response": has_response,
                    "created_at": request.created_at.isoformat()
                })

            return {
                "endpoint": {
                    "id": endpoint.id,
                    "uri": endpoint.uri,
                    "method": endpoint.method
                },
                "data": result,
                "pagination": {
                    "page": page,
                    "limit": limit,
                    "total": total,
                    "pages": (total + limit - 1) // limit
                }
            }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/requests")
async def get_requests(
    page: int = Query(1, ge=1),
    limit: int = Query(DEFAULT_PAGE_SIZE, ge=1, le=MAX_PAGE_SIZE),
    hash_filter: Optional[str] = Query(None, alias="hash", description="Filter by request hash"),
    endpoint_id: Optional[int] = Query(None, description="Filter by endpoint ID")
):
    """
    Get requests with filtering and pagination

    Returns:
        List of requests matching filters
    """
    try:
        with get_db() as session:
            query = session.query(Request)

            # Apply filters
            if hash_filter:
                query = query.filter(Request.request_hash == hash_filter)

            if endpoint_id:
                query = query.filter(Request.endpoint_id == endpoint_id)

            # Get total count
            total = query.count()

            # Apply pagination
            offset = (page - 1) * limit
            requests = query.offset(offset).limit(limit).all()

            result = []
            for request in requests:
                # Get endpoint info
                endpoint = session.query(APIEndpoint).filter(
                    APIEndpoint.id == request.endpoint_id
                ).first()

                # Check if response exists
                has_response = session.query(Response).filter(
                    Response.request_id == request.id
                ).first() is not None

                result.append({
                    "id": request.id,
                    "request_hash": request.request_hash,
                    "endpoint": {
                        "id": endpoint.id,
                        "uri": endpoint.uri,
                        "method": endpoint.method
                    } if endpoint else None,
                    "headers": request.headers,
                    "body": request.body,
                    "query_params": request.query_params,
                    "content_type": request.content_type,
                    "content_length": request.content_length,
                    "has_response": has_response,
                    "created_at": request.created_at.isoformat()
                })

            return {
                "data": result,
                "pagination": {
                    "page": page,
                    "limit": limit,
                    "total": total,
                    "pages": (total + limit - 1) // limit
                }
            }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/requests/{request_id}/response")
async def get_request_response(request_id: int):
    """
    Get response for a specific request

    Args:
        request_id: Request ID

    Returns:
        Response data
    """
    try:
        with get_db() as session:
            # Verify request exists
            request = session.query(Request).filter(Request.id == request_id).first()
            if not request:
                raise HTTPException(status_code=404, detail="Request not found")

            # Get response
            response = session.query(Response).filter(Response.request_id == request_id).first()
            if not response:
                raise HTTPException(status_code=404, detail="Response not found")

            return {
                "request_id": request_id,
                "request_hash": request.request_hash,
                "response": {
                    "status_code": response.status_code,
                    "headers": response.headers,
                    "body": response.body,
                    "response_time_ms": response.response_time_ms,
                    "content_length": response.content_length,
                    "content_type": response.content_type,
                    "created_at": response.created_at.isoformat(),
                    "updated_at": response.updated_at.isoformat()
                }
            }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/responses")
async def get_responses(
    request_hash: Optional[str] = Query(None, description="Filter by request hash"),
    page: int = Query(1, ge=1),
    limit: int = Query(DEFAULT_PAGE_SIZE, ge=1, le=MAX_PAGE_SIZE)
):
    """
    Get responses with optional request hash filter

    Returns:
        List of responses
    """
    try:
        with get_db() as session:
            query = session.query(Response).join(Request)

            # Apply hash filter
            if request_hash:
                query = query.filter(Request.request_hash == request_hash)

            # Get total count
            total = query.count()

            # Apply pagination
            offset = (page - 1) * limit
            responses = query.offset(offset).limit(limit).all()

            result = []
            for response in responses:
                request = response.request
                endpoint = request.endpoint

                result.append({
                    "request_id": response.request_id,
                    "request_hash": request.request_hash,
                    "endpoint": {
                        "id": endpoint.id,
                        "uri": endpoint.uri,
                        "method": endpoint.method
                    },
                    "response": {
                        "status_code": response.status_code,
                        "headers": response.headers,
                        "body": response.body,
                        "response_time_ms": response.response_time_ms,
                        "content_length": response.content_length,
                        "content_type": response.content_type,
                        "created_at": response.created_at.isoformat(),
                        "updated_at": response.updated_at.isoformat()
                    }
                })

            return {
                "data": result,
                "pagination": {
                    "page": page,
                    "limit": limit,
                    "total": total,
                    "pages": (total + limit - 1) // limit
                }
            }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/stats/endpoints")
async def get_endpoint_stats():
    """
    Get endpoint statistics

    Returns:
        Statistics about endpoints and requests
    """
    try:
        with get_db() as session:
            # Total endpoints
            total_endpoints = session.query(APIEndpoint).count()

            # Total requests
            total_requests = session.query(Request).count()

            # Total responses
            total_responses = session.query(Response).count()

            # Most active endpoints - use subquery approach
            from sqlalchemy import func
            most_active = session.query(
                APIEndpoint,
                func.count(Request.id).label('request_count')
            ).outerjoin(Request).group_by(APIEndpoint.id).order_by(func.count(Request.id).desc()).limit(10).all()

            return {
                "totals": {
                    "endpoints": total_endpoints,
                    "requests": total_requests,
                    "responses": total_responses
                },
                "most_active_endpoints": [
                    {
                        "id": endpoint.id,
                        "uri": endpoint.uri,
                        "method": endpoint.method,
                        "request_count": count
                    }
                    for endpoint, count in most_active
                ]
            }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def start_api_server(host: str = None, port: int = None):
    """Start the API server"""
    config = get_api_config()

    uvicorn.run(
        "api.server:app",
        host=host or config['host'],
        port=port or config['port'],
        reload=config['reload'],
        log_level="info" if config['debug'] else "warning"
    )


if __name__ == "__main__":
    start_api_server()