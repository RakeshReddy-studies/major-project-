import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axiosInstance from '../../api/axiosInstance';
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/common/Button';

export default function Login() {
  const [role, setRole] = useState('therapist');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [therapistSlug, setTherapistSlug] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { saveSession } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (role === 'therapist') {
        const { data } = await axiosInstance.post('/auth/therapist/login', { email, password });
        saveSession(data.token, data.user);
        navigate('/therapist/dashboard');
      } else {
        const { data } = await axiosInstance.post('/auth/client/login', {
          email,
          password,
          therapistSlug: therapistSlug.trim() || undefined,
        });
        saveSession(data.token, data.user);
        navigate('/portal');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-3xl bg-white border border-slate-200 p-8 shadow-sm space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-slate-900">Welcome back to Unfazed</h1>
          <p className="mt-1 text-sm text-slate-500">
            Sign in to your Therapist Hub or Client Portal
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
          {['therapist', 'client'].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRole(r)}
              className={`py-2 rounded-lg text-sm font-semibold capitalize cursor-pointer transition-all ${
                role === r ? 'bg-white text-[#0F5149] shadow-2xs' : 'text-slate-600'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {role === 'client' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Therapist Link Slug (optional)
              </label>
              <input
                type="text"
                value={therapistSlug}
                onChange={(e) => setTherapistSlug(e.target.value)}
                placeholder="e.g. dr-sharma"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0F5149]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0F5149]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0F5149]"
            />
          </div>

          <Button type="submit" disabled={loading} className="w-full" size="lg">
            {loading ? 'Signing in...' : `Sign in as ${role}`}
          </Button>
        </form>

        <div className="rounded-xl bg-[#FAF8F5] border border-slate-200 p-3.5 text-xs text-slate-600 space-y-1">
          <p className="font-semibold text-slate-800">Demo Accounts (after running npm run seed):</p>
          <p>Therapist: <code className="text-[#0F5149]">dr.sharma@unfazed.in</code> / <code className="text-[#0F5149]">Password123!</code></p>
          <p>Client: <code className="text-[#0F5149]">aarav@client.in</code> / <code className="text-[#0F5149]">Password123!</code></p>
        </div>

        <p className="text-center text-xs text-slate-500">
          New to Unfazed?{' '}
          <Link to="/register" className="font-semibold text-[#0F5149] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
