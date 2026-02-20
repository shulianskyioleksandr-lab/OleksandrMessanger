import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { API_URL } from '../lib/api';

const Register: React.FC = () => {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch(`${API_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password }),
      });
      const data = await response.json();
      if (response.ok) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        navigate('/chat');
      } else {
        alert(data.message);
      }
    } catch (error) {
      console.error('Registration error:', error);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-m3-surface">
      <div className="m3-expressive-panel w-full max-w-md relative overflow-hidden">
        <h2 className="text-3xl font-display font-bold text-center mb-8 text-m3-expressive-vibrant tracking-tight">
          OLEKSANDRMESENGER
        </h2>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block font-sans text-sm font-medium mb-2 text-m3-secondary">USERNAME</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="m3-input w-full"
              placeholder="Your name"
            />
          </div>

          <div>
            <label className="block font-sans text-sm font-medium mb-2 text-m3-primary">EMAIL</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="m3-input w-full"
              placeholder="example@mail.com"
            />
          </div>

          <div>
            <label className="block font-sans text-sm font-medium mb-2 text-m3-secondary">PASSWORD</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="m3-input w-full"
              placeholder="••••••••"
            />
          </div>

          <button type="submit" className="m3-btn-filled w-full py-4 mt-6 text-lg">
            CREATE ACCOUNT
          </button>
        </form>

        <div className="mt-8 text-center text-sm font-medium text-m3-on-surface/60">
          ALREADY PLAYER? <Link to="/login" className="text-m3-primary hover:underline transition-all">SIGN IN</Link>
        </div>
      </div>
    </div>
  );
};

export default Register;
