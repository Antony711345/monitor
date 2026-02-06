// src/components/Dashboard.jsx
import React, { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { io } from 'socket.io-client';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { format } from 'date-fns';
import '../styles/Dashboard.css';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const Dashboard = ({ selectedUser, setSelectedUser, view, setView }) => {
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [usersFilterName, setUsersFilterName] = useState('');
  const [usersSelectedUser, setUsersSelectedUser] = useState('');
  const [realtimeSessions, setRealtimeSessions] = useState([]);
  const queryClient = useQueryClient();

  // Fetch sessions data (for selectedDate; if selectedUser is empty, returns all)
  const { data: sessions, isLoading } = useQuery(
    ['sessions', selectedDate, selectedUser],
    () => axios.get(`${API_BASE}/sessions`, {
      params: { date: selectedDate, user: selectedUser }
    }).then(res => res.data),
    { refetchInterval: 10000 }
  );

  // Fetch stats
  const { data: stats } = useQuery(
    'stats',
    () => axios.get(`${API_BASE}/stats`).then(res => res.data),
    { refetchInterval: 10000 }
  );

  // Calculate today's stats for selected user on selected date
  const calculateUserTodayStats = (user) => {
    if (!user || !dateStats.sessions) return { sessionCount: 0, totalTime: 0 };
    const userDateSessions = dateStats.sessions.filter(s => s.ssh_user === user);
    const totalTime = userDateSessions.reduce((sum, s) => sum + (s.duration || 0), 0);
    return {
      sessionCount: userDateSessions.length,
      totalTime: Math.round(totalTime / 60) // in minutes
    };
  };

  // Hardcoded fallback data with 15 users and 10 days of sessions (only used if API fails)
  const hardcodedStats = {
    today: { total_sessions: 0, unique_users: 0, total_duration: 0 },
    topUsers: []
  };

  const effectiveStats = stats || { today: { total_sessions: 0, unique_users: 0 }, topUsers: [] };
  const effectiveSessions = sessions || [];
  
  // Calculate stats for selected date
  const calculateDateStats = (date) => {
    const dateStr = format(new Date(date), 'yyyy-MM-dd');
    const dateSessions = effectiveSessions.filter(s => {
      const sessionDate = format(new Date(s.login_time), 'yyyy-MM-dd');
      return sessionDate === dateStr;
    });
    
    const uniqueUsers = new Set(dateSessions.map(s => s.ssh_user)).size;
    const totalSessions = dateSessions.length;
    
    return {
      totalSessions,
      uniqueUsers,
      sessions: dateSessions
    };
  };

  const dateStats = calculateDateStats(selectedDate);
  
  // Calculate users list based on selected date
  const getUsersForDate = (date) => {
    const dateStr = format(new Date(date), 'yyyy-MM-dd');
    const dateSessions = effectiveSessions.filter(s => {
      const sessionDate = format(new Date(s.login_time), 'yyyy-MM-dd');
      return sessionDate === dateStr;
    });
    
    const userStats = {};
    dateSessions.forEach(s => {
      if (!userStats[s.ssh_user]) {
        userStats[s.ssh_user] = { session_count: 0, total_duration: 0 };
      }
      userStats[s.ssh_user].session_count++;
      userStats[s.ssh_user].total_duration += s.duration || 0;
    });
    
    return Object.entries(userStats).map(([ssh_user, stats]) => ({
      ssh_user,
      session_count: stats.session_count,
      total_duration: stats.total_duration
    })).sort((a, b) => b.session_count - a.session_count);
  };

  const usersList = getUsersForDate(selectedDate);
  const filteredUsersList = usersList.filter(u => u.ssh_user.toLowerCase().includes(usersFilterName.toLowerCase()));
  const usersPageSessions = usersSelectedUser ? effectiveSessions.filter(s => (s.ssh_user || '').toString() === usersSelectedUser.toString()) : [];

  // If a user is selected, show only that user's sessions
  const displayedSessions = selectedUser
    ? dateStats.sessions.filter(s => (s.ssh_user || '').toString() === selectedUser.toString())
    : dateStats.sessions;

  // Calculate today's user distribution (always show all users for selected date, not filtered)
  const todayUserDistribution = (() => {
    const userCounts = {};
    dateStats.sessions.forEach(s => {
      userCounts[s.ssh_user] = (userCounts[s.ssh_user] || 0) + 1;
    });
    return Object.entries(userCounts).map(([ssh_user, session_count]) => ({
      ssh_user,
      session_count
    }));
  })();

  // WebSocket for real-time updates
  useEffect(() => {
    const socket = io('http://localhost:5000');
    socket.on('newSession', (data) => {
      setRealtimeSessions(data);
      queryClient.invalidateQueries('stats');
      queryClient.invalidateQueries('sessions');
    });
    return () => socket.disconnect();
  }, [queryClient]);

  // Prepare data for charts
  const COLORS = ['#667eea', '#764ba2', '#f093fb', '#f5576c', '#fa709a'];

  return (
    <div className="dashboard-container">
      {/* Dashboard View */}
      {view === 'dashboard' && (
        <>
          <div className="dashboard-header">
            <div className="header-content">
              <div className="header-left">
                <div className="logo-container">
                  <span className="logo-icon">📊</span>
                  <h1>SSH Session Monitor</h1>
                </div>
                <p className="header-subtitle">Real-time monitoring and analytics</p>
              </div>
              <div className="header-right">
                <div className="filters-container">
                  <div className="filter-group">
                    <span className="filter-icon">📅</span>
                    <label className="filter-label">Select Date:</label>
                    <input 
                      type="date" 
                      className="date-input"
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                    />
                  </div>
                  {selectedUser && (
                    <div className="filter-group">
                      <span className="filter-icon">👤</span>
                      <label className="filter-label">User:</label>
                      <span className="selected-user-badge">{selectedUser}</span>
                      <button className="clear-filter-btn" onClick={() => setSelectedUser('')}>×</button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Stats Cards */}
          {selectedUser ? (
            <div className="stats-grid">
              <div className="stat-card card-blue">
                <div className="card-header">
                  <div className="card-icon">📊</div>
                  <h3>{selectedUser}'s Sessions</h3>
                </div>
                <p className="stat-value">{calculateUserTodayStats(selectedUser).sessionCount}</p>
                <p className="stat-desc">On {format(new Date(selectedDate), 'MMM dd, yyyy')}</p>
              </div>
              <div className="stat-card card-green">
                <div className="card-header">
                  <div className="card-icon">⏱️</div>
                  <h3>Total Working Time</h3>
                </div>
                <p className="stat-value">{calculateUserTodayStats(selectedUser).totalTime}</p>
                <p className="stat-desc">Minutes on selected date</p>
              </div>
            </div>
          ) : (
            <div className="stats-grid">
              <div className="stat-card card-blue">
                <div className="card-header">
                  <div className="card-icon">📊</div>
                  <h3>Total Sessions</h3>
                </div>
                <p className="stat-value">{dateStats.totalSessions}</p>
                <p className="stat-desc">On {format(new Date(selectedDate), 'MMM dd, yyyy')}</p>
              </div>
              <div className="stat-card card-green">
                <div className="card-header">
                  <div className="card-icon">👥</div>
                  <h3>Total Users</h3>
                </div>
                <p className="stat-value">{dateStats.uniqueUsers}</p>
                <p className="stat-desc">Unique connections</p>
              </div>
            </div>
          )}

          {/* Charts Section - Show all users for selected date */}
          <div className="charts-section">
            <div className="chart-header">
              <div>
                <h3>User Distribution</h3>
                <p className="chart-subtitle">{format(new Date(selectedDate), 'MMMM dd, yyyy')} - All users</p>
              </div>
            </div>
            {todayUserDistribution.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={todayUserDistribution}
                      dataKey="session_count"
                      nameKey="ssh_user"
                      cx="50%"
                      cy="50%"
                      outerRadius={100}
                      fill="#8884d8"
                      label={({ ssh_user, percent }) => `${ssh_user} (${(percent * 100).toFixed(0)}%)`}
                    >
                      {todayUserDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      formatter={(value, name, props) => [
                        `${value} sessions (${((props.payload.session_count / dateStats.totalSessions) * 100).toFixed(1)}%)`,
                        props.payload.ssh_user
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="chart-legend">
                  {todayUserDistribution.map((user, index) => (
                    <div key={user.ssh_user} className="legend-item">
                      <div 
                        className="legend-color" 
                        style={{ backgroundColor: COLORS[index % COLORS.length] }}
                      ></div>
                      <span>{user.ssh_user}</span>
                      <span className="legend-count">
                        {user.session_count} ({((user.session_count / dateStats.totalSessions) * 100).toFixed(1)}%)
                      </span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="no-data-message">
                <p>No sessions found for {format(new Date(selectedDate), 'MMMM dd, yyyy')}</p>
              </div>
            )}
          </div>
        </>
      )}

      {/* Users View */}
      {view === 'users' && (
        <div className="users-page-container">
          {!usersSelectedUser ? (
            <>
              <div className="users-page-header">
                <h1>
                  <span className="header-icon">👥</span>
                  All Users
                </h1>
                <div className="user-count-badge">
                  <span>📊</span>
                  <span>{filteredUsersList.length} users</span>
                </div>
              </div>

              <div className="users-filter-section">
                <div className="filter-card">
                  <div className="filter-card-header">
                    <span className="filter-icon">🔍</span>
                    <h3>Filters</h3>
                  </div>
                  <div className="filter-controls">
                    <div className="search-box">
                      <span className="search-icon">🔍</span>
                      <input
                        type="text"
                        placeholder="Search by username..."
                        value={usersFilterName}
                        onChange={(e) => setUsersFilterName(e.target.value)}
                        className="search-input"
                      />
                      {usersFilterName && (
                        <button className="clear-search-btn" onClick={() => setUsersFilterName('')}>×</button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="users-content">
                <div className="users-grid">
                  {filteredUsersList.length > 0 ? (
                    filteredUsersList.map((u, idx) => (
                      <div key={u.ssh_user || idx} className="user-card" onClick={() => setUsersSelectedUser(u.ssh_user)}>
                        <div className="user-card-header">
                          <div className="user-avatar">
                            {u.ssh_user.charAt(0).toUpperCase()}
                          </div>
                          <div className="user-status-indicator"></div>
                        </div>
                        <div className="user-card-body">
                          <h4 className="user-name">{u.ssh_user}</h4>
                          <div className="user-stats">
                            <div className="user-stat">
                              <span>📊</span>
                              <span>{u.session_count} sessions</span>
                            </div>
                            <div className="user-stat">
                              <span>⏱️</span>
                              <span>{Math.round((u.total_duration||0)/60)} mins</span>
                            </div>
                          </div>
                        </div>
                        <div className="user-card-footer">
                          <button className="view-details-btn">
                            View Details →
                          </button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="no-users-state">
                      <div className="no-users-icon">👥</div>
                      <h3>No users found</h3>
                      <p>Try adjusting your filters</p>
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="user-detail-view">
              <div className="user-detail-header">
                <button className="back-btn" onClick={() => setUsersSelectedUser('')}>
                  ← Back to Users
                </button>
                <div className="user-detail-title">
                  <div className="user-detail-avatar">
                    {usersSelectedUser.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h2>{usersSelectedUser}</h2>
                    <p className="user-email">User Details</p>
                  </div>
                </div>
                <div className="user-detail-stats">
                  <div className="detail-stat">
                    <span className="stat-label">Sessions</span>
                    <span className="stat-value">{usersPageSessions.length}</span>
                  </div>
                  <div className="detail-stat">
                    <span className="stat-label">Total Time</span>
                    <span className="stat-value">
                      {Math.round(usersPageSessions.reduce((s, it) => s + (it.duration||0), 0) / 60)} m
                    </span>
                  </div>
                </div>
              </div>

              {/* Date Filter for User Details */}
              <div className="user-detail-filters">
                <div className="filter-group-right">
                  <input 
                    type="date" 
                    className="date-input-icon-only"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="sessions-table-container">
                <div className="table-header">
                  <h3>Session History</h3>
                  <span className="total-count">{usersPageSessions.length} sessions</span>
                </div>
                {usersPageSessions.length > 0 ? (
                  <div className="table-wrapper">
                    <table className="sessions-table">
                      <thead>
                        <tr>
                          <th>Login Time</th>
                          <th>Logout Time</th>
                          <th>Duration</th>
                          <th>Server IP</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {usersPageSessions.map(s => (
                          <tr key={s.id}>
                            <td>
                              <div className="timestamp">
                                <span className="time">{format(new Date(s.login_time), 'HH:mm:ss')}</span>
                                <span className="date">{format(new Date(s.login_time), 'MMM dd, yyyy')}</span>
                              </div>
                            </td>
                            <td>
                              {s.logout_time ? (
                                <div className="timestamp">
                                  <span className="time">{format(new Date(s.logout_time), 'HH:mm:ss')}</span>
                                  <span className="date">{format(new Date(s.logout_time), 'MMM dd, yyyy')}</span>
                                </div>
                              ) : (
                                <span className="still-active">Still active</span>
                              )}
                            </td>
                            <td>
                              <div className="duration-cell">
                                <span>⏱️</span>
                                <span>{Math.round(s.duration / 60)} mins</span>
                              </div>
                            </td>
                            <td>
                              <div className="server-cell">
                                <span>🖥️</span>
                                <span>{s.server_ip}</span>
                              </div>
                            </td>
                            <td>
                              <span className={`status-badge ${s.session_active ? 'active' : 'inactive'}`}>
                                <span className="status-dot"></span>
                                {s.session_active ? 'Active' : 'Closed'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p>No sessions found</p>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sessions View */}
      {view === 'sessions' && (
        <div className="sessions-page-container">
          <div className="users-page-header">
            <h1>
              <span className="header-icon">📡</span>
              All Sessions
            </h1>
            <div className="session-count-badge">
              <span>📊</span>
              <span>{displayedSessions.length} sessions</span>
            </div>
          </div>

          <div className="sessions-filter-section">
            <div className="filter-card">
              <div className="filter-card-header">
                <span className="filter-icon">🔍</span>
                <h3>Filters</h3>
              </div>
              <div className="filter-row">
                <div className="filter-group">
                  <span className="filter-icon">📅</span>
                  <input 
                    type="date" 
                    className="date-input"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                  />
                </div>
                {selectedUser && (
                  <div className="filter-group">
                    <span className="filter-icon">👤</span>
                    <input 
                      type="text" 
                      className="user-input"
                      value={selectedUser}
                      readOnly
                    />
                    <button className="clear-filter-btn" onClick={() => setSelectedUser('')}>×</button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="sessions-table-container">
            <div className="table-header">
              <h3>Session Details</h3>
              <span className="total-count">{displayedSessions.length} sessions</span>
            </div>
            {isLoading && (!sessions || sessions.length === 0) ? (
              <div className="loading-state">
                <div className="spinner"></div>
                <p>Loading sessions...</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table className="sessions-table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Login Time</th>
                      <th>Logout Time</th>
                      <th>Duration</th>
                      <th>Server IP</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayedSessions.map(session => (
                      <tr key={session.id}>
                        <td>
                          <div className="user-cell">
                            <div className="user-avatar small">
                              {session.ssh_user.charAt(0).toUpperCase()}
                            </div>
                            <span>{session.ssh_user}</span>
                          </div>
                        </td>
                        <td>
                          <div className="timestamp">
                            <span className="time">{format(new Date(session.login_time), 'HH:mm:ss')}</span>
                            <span className="date">{format(new Date(session.login_time), 'MMM dd, yyyy')}</span>
                          </div>
                        </td>
                        <td>
                          {session.logout_time ? (
                            <div className="timestamp">
                              <span className="time">{format(new Date(session.logout_time), 'HH:mm:ss')}</span>
                              <span className="date">{format(new Date(session.logout_time), 'MMM dd, yyyy')}</span>
                            </div>
                          ) : (
                            <span className="still-active">Still active</span>
                          )}
                        </td>
                        <td>
                          <div className="duration-cell">
                            <span>⏱️</span>
                            <span>{Math.round(session.duration / 60)} mins</span>
                          </div>
                        </td>
                        <td>
                          <div className="server-cell">
                            <span>🖥️</span>
                            <span>{session.server_ip}</span>
                          </div>
                        </td>
                        <td>
                          <span className={`status-badge ${session.session_active ? 'active' : 'inactive'}`}>
                            <span className="status-dot"></span>
                            {session.session_active ? 'Active' : 'Closed'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Real-time Updates */}
      {realtimeSessions.length > 0 && (
        <div className="realtime-notification">
          <h4>📡 New Sessions Detected!</h4>
          <div className="realtime-list">
            {realtimeSessions.map(session => (
              <div key={session.id} className="realtime-item">
                <strong>{session.ssh_user}</strong> logged in at {session.server_ip}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;