// src/App.jsx
import React, { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Dashboard from './components/Dashboard';
import Sidebar from './components/Sidebar';
import './styles/Dashboard.css';

const queryClient = new QueryClient();

function App() {
  const [selectedUser, setSelectedUser] = useState('');
  const [view, setView] = useState('dashboard'); // 'dashboard', 'users', or 'sessions'

  return (
    <QueryClientProvider client={queryClient}>
      <div className="app-layout">
        <Sidebar
          selectedUser={selectedUser}
          setSelectedUser={setSelectedUser}
          setView={setView}
        />
        <Dashboard
          selectedUser={selectedUser}
          setSelectedUser={setSelectedUser}
          view={view}
          setView={setView}
        />
      </div>
    </QueryClientProvider>
  );
}

export default App;