import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const links = [
  ['/', 'Overview'],
  ['/services', 'Services'],
  ['/deployments', 'Deployments'],
  ['/incidents', 'Incidents'],
];

export default function Navbar() {
  const { user, logout } = useAuth();
  return (
    <header className="navbar">
      <span className="brand"><span className="pulse" /> DeployPulse</span>
      {user && (
        <>
          <nav className="tabs">
            {links.map(([to, text]) => (
              <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>{text}</NavLink>
            ))}
          </nav>
          <div className="nav-right">
            <span className="muted hide-sm">{user.name}</span>
            <button className="btn btn-ghost btn-sm" onClick={logout}>Logout</button>
          </div>
        </>
      )}
    </header>
  );
}
