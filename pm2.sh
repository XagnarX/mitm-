#!/bin/bash

# mitm++ PM2 Management Script
# Manage API, Proxy, and Frontend services

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
PROJECT_NAME="mitm++"
API_NAME="mitm-api"
PROXY_NAME="mitm-proxy"
FRONTEND_NAME="mitm-frontend"
ECOSYSTEM_FILE="ecosystem.config.js"

# Helper functions
print_header() {
    echo -e "${BLUE}========================================${NC}"
    echo -e "${BLUE}  $PROJECT_NAME PM2 Management${NC}"
    echo -e "${BLUE}========================================${NC}"
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

check_ecosystem() {
    if [ ! -f "$ECOSYSTEM_FILE" ]; then
        print_error "Ecosystem config file not found: $ECOSYSTEM_FILE"
        exit 1
    fi
}

check_frontend_deps() {
    if [ ! -d "frontend/node_modules" ]; then
        print_warning "Frontend dependencies not installed"
        print_info "Running: npm run setup"
        npm run setup
        print_success "Frontend dependencies installed"
    fi
}

# Main commands
start_services() {
    print_header
    print_info "Starting $PROJECT_NAME services..."

    check_ecosystem
    check_frontend_deps

    # Start all services
    pm2 start $ECOSYSTEM_FILE

    print_success "All services started"

    # Show status
    sleep 2
    show_status
    show_urls
}

stop_services() {
    print_header
    print_info "Stopping $PROJECT_NAME services..."

    pm2 stop $API_NAME $PROXY_NAME $FRONTEND_NAME 2>/dev/null || true

    print_success "All services stopped"
}

restart_services() {
    print_header
    print_info "Restarting $PROJECT_NAME services..."

    check_ecosystem
    check_frontend_deps

    pm2 restart $ECOSYSTEM_FILE

    print_success "All services restarted"

    # Show status
    sleep 2
    show_status
}

reload_services() {
    print_header
    print_info "Reloading $PROJECT_NAME services..."

    pm2 reload $API_NAME $PROXY_NAME $FRONTEND_NAME 2>/dev/null || true

    print_success "All services reloaded"

    # Show status
    sleep 2
    show_status
}

delete_services() {
    print_header
    print_info "Deleting $PROJECT_NAME services..."

    pm2 delete $API_NAME $PROXY_NAME $FRONTEND_NAME 2>/dev/null || true

    print_success "All services deleted"
}

show_status() {
    print_header
    pm2 list | grep -E "(mitm-|Process)" || print_warning "No mitm++ services found"
}

show_logs() {
    local service=$2

    case $service in
        "api")
            pm2 logs $API_NAME
            ;;
        "proxy")
            pm2 logs $PROXY_NAME
            ;;
        "frontend")
            pm2 logs $FRONTEND_NAME
            ;;
        *)
            print_info "Showing logs for all services..."
            pm2 logs $API_NAME $PROXY_NAME $FRONTEND_NAME
            ;;
    esac
}

show_monitor() {
    print_header
    print_info "Opening PM2 monitoring interface..."
    pm2 monit
}

start_dev() {
    print_header
    print_info "Starting $PROJECT_NAME in development mode..."

    check_ecosystem
    check_frontend_deps

    # Start with development environment
    pm2 start $ECOSYSTEM_FILE --env development

    print_success "Development services started"

    # Show status
    sleep 2
    show_status
    show_urls
}

start_prod() {
    print_header
    print_info "Starting $PROJECT_NAME in production mode..."

    check_ecosystem
    check_frontend_deps

    # Build frontend first
    print_info "Building frontend..."
    npm run build:frontend

    # Start with production environment
    pm2 start $ECOSYSTEM_FILE --env production

    print_success "Production services started"

    # Show status
    sleep 2
    show_status
    show_urls
}

show_urls() {
    echo ""
    print_info "Service URLs:"
    echo "  🌐 Frontend Dashboard: http://localhost:3000"
    echo "  🔌 API Server:        http://localhost:9182"
    echo "  🕸️  Proxy Web UI:      http://localhost:9181"
    echo "  🔗 Proxy Server:      http://localhost:9180"
    echo ""
    print_info "To view logs: ./pm2.sh logs [api|proxy|frontend]"
    print_info "To monitor:   ./pm2.sh monitor"
}

show_help() {
    print_header
    echo "Usage: ./pm2.sh <command>"
    echo ""
    echo "Commands:"
    echo "  start     - Start all services"
    echo "  stop      - Stop all services"
    echo "  restart   - Restart all services"
    echo "  reload    - Reload all services (zero downtime)"
    echo "  status    - Show service status"
    echo "  logs      - Show logs [api|proxy|frontend]"
    echo "  monitor   - Open PM2 monitoring interface"
    echo "  dev       - Start in development mode"
    echo "  prod      - Start in production mode"
    echo "  delete    - Delete all services"
    echo "  help      - Show this help"
    echo ""
    echo "Examples:"
    echo "  ./pm2.sh start         # Start all services"
    echo "  ./pm2.sh logs api      # Show API logs"
    echo "  ./pm2.sh dev           # Development mode"
    echo ""
}

# Main command handler
case "${1:-help}" in
    "start")
        start_services
        ;;
    "stop")
        stop_services
        ;;
    "restart")
        restart_services
        ;;
    "reload")
        reload_services
        ;;
    "status")
        show_status
        ;;
    "logs")
        show_logs "$@"
        ;;
    "monitor")
        show_monitor
        ;;
    "dev")
        start_dev
        ;;
    "prod")
        start_prod
        ;;
    "delete")
        delete_services
        ;;
    "help"|"--help"|"-h")
        show_help
        ;;
    *)
        print_error "Unknown command: $1"
        echo ""
        show_help
        exit 1
        ;;
esac