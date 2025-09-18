import axios from 'axios';

// API Base URL
const API_BASE = process.env.NODE_ENV === 'production' 
  ? '/api' 
  : 'http://localhost:9182/api';

// Create axios instance
const apiClient = axios.create({
  baseURL: API_BASE,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
apiClient.interceptors.request.use(
  (config) => {
    console.log(`API Request: ${config.method?.toUpperCase()} ${config.url}`);
    return config;
  },
  (error) => {
    console.error('API Request Error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor
apiClient.interceptors.response.use(
  (response) => {
    console.log(`API Response: ${response.status} ${response.config.url}`);
    return response;
  },
  (error) => {
    console.error('API Response Error:', error);
    if (error.response?.status === 500) {
      console.error('Server Error - Please check if the API server is running');
    }
    return Promise.reject(error);
  }
);

// Types
export interface Pagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
}

export interface APIResponse<T> {
  data: T;
  pagination?: Pagination;
}

export interface EndpointRequestsResponse extends APIResponse<Request[]> {
  endpoint: {
    id: number;
    uri: string;
    method: string;
  };
}

export interface APIEndpoint {
  id: number;
  uri: string;
  method: string;
  request_count: number;
  created_at: string;
  updated_at: string;
}

export interface Request {
  id: number;
  request_hash: string;
  endpoint?: {
    id: number;
    uri: string;
    method: string;
  };
  headers: Record<string, string>;
  body: string | null;
  query_params: Record<string, any>;
  content_type: string;
  content_length: number;
  has_response: boolean;
  created_at: string;
}

export interface Response {
  request_id: number;
  request_hash: string;
  response: {
    status_code: number;
    headers: Record<string, string>;
    body: string | null;
    response_time_ms: number | null;
    content_length: number;
    content_type: string;
    created_at: string;
    updated_at: string;
  };
}

export interface Stats {
  totals: {
    endpoints: number;
    requests: number;
    responses: number;
  };
  most_active_endpoints: Array<{
    id: number;
    uri: string;
    method: string;
    request_count: number;
  }>;
}

// API Methods
export const api = {
  // Health check
  healthCheck: () => apiClient.get('/'),

  // Statistics
  getStats: (): Promise<Stats> => 
    apiClient.get('/stats/endpoints').then(res => res.data),

  // Endpoints
  getEndpoints: (params?: {
    page?: number;
    limit?: number;
    method?: string;
    search?: string;
  }): Promise<APIResponse<APIEndpoint[]>> =>
    apiClient.get('/endpoints', { params }).then(res => res.data),

  getEndpoint: (id: number): Promise<APIEndpoint> =>
    apiClient.get(`/endpoints/${id}`).then(res => res.data),

  getEndpointRequests: (
    endpointId: number,
    params?: {
      page?: number;
      limit?: number;
      hash?: string;
    }
  ): Promise<EndpointRequestsResponse> =>
    apiClient.get(`/endpoints/${endpointId}/requests`, { params }).then(res => res.data),

  // Requests
  getRequests: (params?: {
    page?: number;
    limit?: number;
    hash?: string;
    endpoint_id?: number;
  }): Promise<APIResponse<Request[]>> => 
    apiClient.get('/requests', { params }).then(res => res.data),

  getRequestResponse: (requestId: number): Promise<Response> => 
    apiClient.get(`/requests/${requestId}/response`).then(res => res.data),

  // Responses
  getResponses: (params?: {
    request_hash?: string;
    page?: number;
    limit?: number;
  }): Promise<APIResponse<any[]>> => 
    apiClient.get('/responses', { params }).then(res => res.data),
};

export default api;