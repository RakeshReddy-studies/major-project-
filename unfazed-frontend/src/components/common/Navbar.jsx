import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Button from './Button';

export default function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const therapistLinks = [
    { to: '/therapist/dashboard', label: 'Overview' },
    { to: '/therapist/schedule', label: 'Schedule' },
    { to: '/therapist/clients', label: 'Clients' },
    { to: '/therapist/notes', label: 'Clinical Notes' },
    { to: '/therapist/analytics', label: 'Analytics' },
  ];

  const clientLinks = [
    { to: '/portal', label: 'My Portal' },
    ...(user?.therapist_slug
      ? [{ to: `/${user.therapist_slug}/book`, label: 'Book Session' }]
      : []),
    { to: '/portal/pay', label: 'Billing & Packages' },
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#0F5149] text-white flex items-center justify-center font-bold text-lg shadow-xs">
              U
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight text-slate-900">Unfazed</span>
              <span className="hidden sm:inline-block ml-2 text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#E6F4F1] text-[#0F5149]">
                Practice OS
              </span>
            </div>
          </Link>

          {user?.role === 'therapist' && (
            <nav className="hidden md:flex items-center gap-1">
              {therapistLinks.map((item) => {
                const active = location.pathname.startsWith(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#E6F4F1] text-[#0F5149]'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          )}

          {user?.role === 'client' && (
            <nav className="hidden md:flex items-center gap-1">
              {clientLinks.map((item) => {
                const active = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#E6F4F1] text-[#0F5149]'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              {user.role === 'therapist' && user.slug && (
                <Link
                  to={`/${user.slug}`}
                  className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  <span>unfazed.in/{user.slug}</span>
                  <span className="text-[#0F5149]">↗</span>
                </Link>
              )}
              <div className="text-right hidden sm:block">
                <p className="text-xs font-semibold text-slate-800">{user.name}</p>
                <p className="text-[11px] capitalize text-slate-500">{user.role}</p>
              </div>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                Sign out
              </Button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/login">
                <Button variant="ghost" size="sm">
                  Sign in
                </Button>
              </Link>
              <Link to="/register">
                <Button size="sm">Start Practice</Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
