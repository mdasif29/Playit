import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand">
          &lt;/&gt; PLAY PARTNER FINDER
        </Link>

        <div className="nav-links">
          <Link to="/">Games</Link>
          {user ? (
            <>
              <Link to="/create">Create Game</Link>
              <Link to="/my-hosted">My Hosted</Link>
              <Link to="/my-requests">My Requests</Link>
              <span className="user-pill">
                {user.name} // {user.points} PTS
              </span>
              <button type="button" className="btn btn-purple btn-sm" onClick={handleLogout}>
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login">Login</Link>
              <Link to="/register" className="btn btn-purple btn-sm">
                Register &rarr;
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

export default Navbar;
