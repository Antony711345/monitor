const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const http = require('http');
const socketIo = require('socket.io');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: ["http://localhost:3000", "http://localhost", "http://localhost:80"],
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(cors());
app.use(express.json());

// PostgreSQL connection pool
const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: {
    rejectUnauthorized: false
  }
});

// Test database connection
pool.query('SELECT NOW()', (err, res) => {
  if (err) {
    console.error('❌ Database connection error:', err);
  } else {
    console.log('✅ Database connected successfully');
  }
});

// API Routes

// Get sessions with optional filters
app.get('/api/sessions', async (req, res) => {
  try {
    const { date, user } = req.query;
    
    let query = `
      SELECT 
        id,
        event_type,
        ssh_user,
        server_user,
        login_time,
        logout_time,
        duration,
        pid,
        server_ip,
        session_active,
        created_at
      FROM ssh_logs
      WHERE 1=1
    `;
    
    const params = [];
    let paramCount = 1;
    
    // Filter by date if provided
    if (date) {
      query += ` AND DATE(login_time) = $${paramCount}`;
      params.push(date);
      paramCount++;
    }
    
    // Filter by user if provided
    if (user) {
      query += ` AND ssh_user = $${paramCount}`;
      params.push(user);
      paramCount++;
    }
    
    query += ` ORDER BY login_time DESC LIMIT 1000`;
    
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching sessions:', error);
    res.status(500).json({ error: 'Failed to fetch sessions' });
  }
});

// Get statistics
app.get('/api/stats', async (req, res) => {
  try {
    // Today's stats
    const todayStats = await pool.query(`
      SELECT 
        COUNT(*) as total_sessions,
        COUNT(DISTINCT ssh_user) as unique_users,
        COALESCE(SUM(duration), 0) as total_duration
      FROM ssh_logs
      WHERE DATE(login_time) = CURRENT_DATE
    `);
    
    // Top users (last 7 days)
    const topUsers = await pool.query(`
      SELECT 
        ssh_user,
        COUNT(*) as session_count,
        COALESCE(SUM(duration), 0) as total_duration
      FROM ssh_logs
      WHERE login_time >= CURRENT_DATE - INTERVAL '7 days'
        AND ssh_user IS NOT NULL
        AND ssh_user != ''
      GROUP BY ssh_user
      ORDER BY session_count DESC
      LIMIT 15
    `);
    
    res.json({
      today: todayStats.rows[0],
      topUsers: topUsers.rows
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
});

// Get user details
app.get('/api/users/:username', async (req, res) => {
  try {
    const { username } = req.params;
    
    const userStats = await pool.query(`
      SELECT 
        COUNT(*) as total_sessions,
        COALESCE(SUM(duration), 0) as total_duration,
        MIN(login_time) as first_login,
        MAX(login_time) as last_login
      FROM ssh_logs
      WHERE ssh_user = $1
    `, [username]);
    
    const recentSessions = await pool.query(`
      SELECT 
        id,
        event_type,
        server_user,
        login_time,
        logout_time,
        duration,
        server_ip,
        session_active
      FROM ssh_logs
      WHERE ssh_user = $1
      ORDER BY login_time DESC
      LIMIT 50
    `, [username]);
    
    res.json({
      stats: userStats.rows[0],
      sessions: recentSessions.rows
    });
  } catch (error) {
    console.error('Error fetching user details:', error);
    res.status(500).json({ error: 'Failed to fetch user details' });
  }
});

// WebSocket for real-time updates
io.on('connection', (socket) => {
  console.log('Client connected');
  
  socket.on('disconnect', () => {
    console.log('Client disconnected');
  });
});

// Poll database for new sessions and emit to clients
let lastCheckTime = new Date();
setInterval(async () => {
  try {
    const result = await pool.query(`
      SELECT 
        id,
        event_type,
        ssh_user,
        server_user,
        login_time,
        server_ip,
        session_active
      FROM ssh_logs
      WHERE created_at > $1
      ORDER BY created_at DESC
      LIMIT 10
    `, [lastCheckTime]);
    
    if (result.rows.length > 0) {
      io.emit('newSession', result.rows);
      lastCheckTime = new Date();
    }
  } catch (error) {
    console.error('Error polling for new sessions:', error);
  }
}, 5000); // Check every 5 seconds

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date() });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📊 Dashboard: http://localhost:3000`);
  console.log(`🔌 API: http://localhost:${PORT}/api`);
});
