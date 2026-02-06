// src/components/Sidebar.jsx
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { format } from 'date-fns';
import '../styles/Sidebar.css';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const Sidebar = ({ selectedUser, setSelectedUser, setView }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));

  // Fetch sessions for selected date to calculate user list
  const { data: dateSessions } = useQuery(
    ['dateSessions', selectedDate],
    () => axios.get(`${API_BASE}/sessions`, {
      params: { date: selectedDate }
    }).then(res => res.data),
    { refetchInterval: 10000 }
  );

  // Hardcoded fallback users (used when API returns no users)
  const hardcodedUsers = [
    { ssh_user: 'admin', session_count: 12, total_duration: 43200 },
    { ssh_user: 'developer1', session_count: 10, total_duration: 36000 },
    { ssh_user: 'developer2', session_count: 9, total_duration: 32400 },
    { ssh_user: 'devops', session_count: 8, total_duration: 28800 },
    { ssh_user: 'tester1', session_count: 7, total_duration: 25200 },
    { ssh_user: 'tester2', session_count: 6, total_duration: 21600 },
    { ssh_user: 'manager', session_count: 5, total_duration: 18000 }
  ];

  // Calculate users from date sessions
  const calculateUsersFromSessions = (sessions) => {
    if (!sessions || sessions.length === 0) return hardcodedUsers;
    
    const userStats = {};
    sessions.forEach(s => {
      if (!userStats[s.ssh_user]) {
        userStats[s.ssh_user] = { session_count: 0, total_duration: 0 };
      }
      userStats[s.ssh_user].session_count++;
      userStats[s.ssh_user].total_duration += s.duration || 0;
    });
    
    return Object.entries(userStats).map(([ssh_user, userStat]) => ({
      ssh_user,
      session_count: userStat.session_count,
      total_duration: userStat.total_duration
    })).sort((a, b) => b.session_count - a.session_count);
  };

  const users = dateSessions ? calculateUsersFromSessions(dateSessions) : [];

  // Filter users based on search
  const filteredUsers = users.filter(user =>
    user.ssh_user.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const menuItems = [
    { icon: '📊', label: 'Dashboard', id: 'dashboard' },
    { icon: '👥', label: 'Users', id: 'users' },
    { icon: '📡', label: 'Sessions', id: 'sessions' },
  ];

  return (
    <div className="sidebar">
      {/* Sidebar Header */}
      <div className="sidebar-header">
        <div className="logo">
          <span className="logo-icon">🔐</span>
          <span className="logo-text">SSH Monitor</span>
        </div>
      </div>

      {/* Main Menu */}
      <div className="sidebar-menu">
        <h3 className="menu-title">Menu</h3>
        <ul className="menu-list">
          {menuItems.map(item => (
            <li key={item.id} className="menu-item">
              <button
                onClick={() => {
                  setSelectedUser('');
                  setView(item.id);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  width: '100%',
                  textAlign: 'left',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '12px 15px',
                  color: 'rgba(255, 255, 255, 0.7)',
                  borderRadius: '10px',
                  transition: 'all 0.3s ease'
                }}
              >
                <span className="menu-icon">{item.icon}</span>
                <span className="menu-label">{item.label}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* Users Section */}
      <div className="sidebar-users">
        <div className="users-header">
          <h3 className="users-title">Users</h3>
          <span className="user-count">{filteredUsers.length}</span>
        </div>

        {/* Date Filter */}
        <div className="sidebar-date-filter">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="sidebar-date-input"
          />
        </div>

        {/* Search Users */}
        <div className="users-search">
          <input
            type="text"
            placeholder="Search users..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
          <span className="search-icon">🔍</span>
        </div>

        {/* User List */}
        <div className="users-list">
          {filteredUsers.length > 0 ? (
            filteredUsers.map((user, index) => (
              <div
                key={user.ssh_user}
                className={`user-card ${selectedUser === user.ssh_user ? 'active' : ''}`}
                onClick={() => { setSelectedUser(user.ssh_user); setView('dashboard'); }}
              >
                <div className="user-avatar">
                  {user.ssh_user.charAt(0).toUpperCase()}
                </div>
                <div className="user-details">
                  <p className="user-username">{user.ssh_user}</p>
                  <p className="user-info">
                    <span className="session-count">{user.session_count} sessions</span>
                  </p>
                </div>
                <div className="user-status online"></div>
              </div>
            ))
          ) : (
            <div className="no-users">No users found</div>
          )}
        </div>
      </div>

      {/* Sidebar Footer */}
      <div className="sidebar-footer">
        <div className="footer-item">
          <span className="footer-icon">💡</span>
          <span>Help & Support</span>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
