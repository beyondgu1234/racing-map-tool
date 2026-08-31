import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Spin } from 'antd';
import { authApi } from './api';

export default function ProtectedRoute({ children }) {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('admin_token');
    if (!token) {
      navigate('/login', { replace: true });
      return;
    }
    authApi.me()
      .then(() => setChecking(false))
      .catch(() => {
        localStorage.removeItem('admin_token');
        navigate('/login', { replace: true });
      });
  }, [navigate]);

  if (checking) {
    return <Spin size="large" style={{ display: 'block', margin: '120px auto' }} />;
  }
  return children;
}
