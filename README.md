# SSH Session Monitor Dashboard

Real-time SSH session monitoring dashboard with PostgreSQL backend.

## Features

- 📊 Real-time session monitoring
- 👥 User activity tracking
- 📅 Date-based filtering
- 📈 User distribution charts
- 🔄 Live updates via WebSocket
- 💾 PostgreSQL database integration
- 🐳 Docker deployment ready

## Quick Start with Docker

### 1. Clone and Configure

```bash
# Copy environment file
cp .env.example .env

# Edit .env with your database credentials
nano .env
```

### 2. Build and Run

```bash
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

### 3. Access Dashboard

- **Frontend**: http://localhost
- **Backend API**: http://localhost:5000/api
- **Health Check**: http://localhost:5000/health

## Manual Setup (Without Docker)

### Backend Setup

```bash
cd backend
npm install
npm start
```

### Frontend Setup

```bash
cd frontend
npm install
npm start
```

## Docker Commands

```bash
# Build images
docker-compose build

# Start services
docker-compose up -d

# View logs
docker-compose logs -f backend
docker-compose logs -f frontend

# Restart services
docker-compose restart

# Stop services
docker-compose down

# Remove all containers and volumes
docker-compose down -v

# Rebuild and restart
docker-compose up -d --build
```

## Production Deployment

### Using Docker on Server

```bash
# 1. Copy files to server
scp -r . user@server:/opt/ssh-monitor/

# 2. SSH to server
ssh user@server

# 3. Navigate to directory
cd /opt/ssh-monitor

# 4. Configure environment
cp .env.example .env
nano .env

# 5. Start services
docker-compose up -d

# 6. Check status
docker-compose ps
docker-compose logs -f
```

### Environment Variables

Create `.env` file in root directory:

```env
DB_NAME=monitor_logs
DB_USER=doadmin
DB_PASSWORD=your_password_here
DB_HOST=your-database-host.ondigitalocean.com
DB_PORT=25060
PORT=5000
```

### Nginx Reverse Proxy (Optional)

If you want to use a custom domain:

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:80;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    location /api {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

## Architecture

```
┌─────────────────┐
│  SSH Logs       │
│  (Port 5555)    │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  Bash Script    │
│  (Receiver)     │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│  PostgreSQL     │
│  Database       │
└────────┬────────┘
         │
         ▼
┌─────────────────┐      ┌─────────────────┐
│  Backend API    │◄────►│  Frontend       │
│  (Port 5000)    │      │  (Port 80)      │
│  - Express      │      │  - React        │
│  - Socket.IO    │      │  - Nginx        │
└─────────────────┘      └─────────────────┘
```

## Database Schema

```sql
CREATE TABLE ssh_logs (
    id SERIAL PRIMARY KEY,
    event_type VARCHAR(20) NOT NULL,
    ssh_user VARCHAR(100),
    server_user VARCHAR(100) NOT NULL,
    login_time TIMESTAMP,
    logout_time TIMESTAMP,
    duration INTEGER,
    pid INTEGER,
    server_ip VARCHAR(45),
    session_active BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT NOW()
);
```

## API Endpoints

- `GET /api/sessions?date=YYYY-MM-DD&user=username` - Get sessions with filters
- `GET /api/stats` - Get today's stats and top users
- `GET /api/users/:username` - Get user details
- `GET /health` - Health check

## Troubleshooting

### Database Connection Issues

If you see `ETIMEDOUT` errors:

1. **Whitelist your IP** in DigitalOcean database settings
2. **Check firewall** rules on your server
3. **Verify credentials** in `.env` file
4. **Test connection** from server:
   ```bash
   psql -h your-host -p 25060 -U doadmin -d monitor_logs
   ```

### Docker Issues

```bash
# Check container status
docker-compose ps

# View logs
docker-compose logs backend
docker-compose logs frontend

# Restart containers
docker-compose restart

# Rebuild images
docker-compose build --no-cache
docker-compose up -d
```

### Frontend Not Loading

1. Check if backend is running: `curl http://localhost:5000/health`
2. Check browser console for errors
3. Verify API URL in frontend `.env.production`

## Tech Stack

- **Frontend**: React, Recharts, TanStack Query, Socket.IO Client, Nginx
- **Backend**: Node.js, Express, PostgreSQL, Socket.IO
- **Database**: PostgreSQL (DigitalOcean)
- **Deployment**: Docker, Docker Compose
- **Log Collection**: Bash script with netcat

## License

MIT
