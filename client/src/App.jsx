import { Navigate, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import GamesListPage from './pages/GamesListPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import CreateGamePage from './pages/CreateGamePage';
import EditGamePage from './pages/EditGamePage';
import GameDetailsPage from './pages/GameDetailsPage';
import MyHostedGamesPage from './pages/MyHostedGamesPage';
import MyRequestsPage from './pages/MyRequestsPage';

function App() {
  return (
    <div>
      <Navbar />
      <main className="container">
        <Routes>
          <Route path="/" element={<GamesListPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/games/:id" element={<GameDetailsPage />} />
          <Route
            path="/create"
            element={
              <ProtectedRoute>
                <CreateGamePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/games/:id/edit"
            element={
              <ProtectedRoute>
                <EditGamePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-hosted"
            element={
              <ProtectedRoute>
                <MyHostedGamesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-requests"
            element={
              <ProtectedRoute>
                <MyRequestsPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;
