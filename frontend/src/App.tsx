import './App.css';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import Navbar from './components/common/Navbar';
import ProtectedRoute from './components/common/ProtectedRoute';
import HomePage from './pages/Home/HomePage';
import PlannerPage from './pages/Planner/PlannerPage';
import TripPage from './pages/Trip/TripPage';
import BookingPage from './pages/Booking/BookingPage';
import ProfilePage from './pages/Profile/ProfilePage';
import LoginPage from './pages/Register/LoginPage';
import SignupPage from './pages/Register/SignupPage';
import AuthSuccess from './pages/Register/AuthSuccess';
import ChatBot from './pages/test/ChatBot';
import RecommendationPage from './pages/Recommendations/RecommendationPage';
import TripDetailPage from './pages/Trip/TripDetailPage';
import SharedTripPage from './pages/Trip/SharedTripPage';
import AgentsStudioPage from './pages/Agents/AgentsStudioPage';
import ComparePage from './pages/Compare/ComparePage';

function NotFoundPage() {
  return (
    <div className="min-h-[calc(100vh-5rem)] flex flex-col items-center justify-center p-6 text-center">
      <h1 className="text-5xl font-serif text-[#4A5D4B] mb-3">404</h1>
      <p className="text-[#2D2D2D]/60 mb-6">The page you are looking for does not exist.</p>
      <Link to="/" className="px-6 py-3 bg-[#4A5D4B] text-white rounded-xl font-semibold">
        Return Home
      </Link>
    </div>
  );
}

function AppContent() {
  return (
    <div className="min-h-screen bg-[#FDFCFB]">
      <Navbar />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/auth/success" element={<AuthSuccess />} />
        <Route path="/shared/:shareToken" element={<SharedTripPage />} />

        {/* Protected User Routes */}
        <Route path="/planner" element={<ProtectedRoute><PlannerPage /></ProtectedRoute>} />
        <Route path="/compare" element={<ProtectedRoute><ComparePage /></ProtectedRoute>} />
        <Route path="/agents" element={<ProtectedRoute><AgentsStudioPage /></ProtectedRoute>} />
        <Route path="/trips" element={<ProtectedRoute><TripPage /></ProtectedRoute>} />
        <Route path="/bookings" element={<ProtectedRoute><BookingPage /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
        <Route path="/chat" element={<ProtectedRoute><ChatBot /></ProtectedRoute>} />
        <Route path="/chat/:chatId" element={<ProtectedRoute><ChatBot /></ProtectedRoute>} />
        <Route path="/recommendations/:tripId" element={<ProtectedRoute><RecommendationPage /></ProtectedRoute>} />
        <Route path="/trip/:tripId" element={<ProtectedRoute><TripDetailPage /></ProtectedRoute>} />

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </div>
  );
}

function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}

export default App;
