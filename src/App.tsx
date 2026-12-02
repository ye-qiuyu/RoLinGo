import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import Home from './pages/Home';
import ImageProcess from './pages/ImageProcess';
import BottomNav from './components/Layout/BottomNav';
import './App.css';
import Icon from './components/Icon';

const AppContent = () => {
  const location = useLocation();
  const showBottomNav = location.pathname !== '/process';

  return (
    <div className="app-shell flex flex-col min-h-screen">
      <div className={`flex-1 overflow-auto ${showBottomNav ? 'pb-16' : ''}`}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/process" element={<ImageProcess />} />
          <Route 
            path="/profile" 
            element={
              <div className="profile-page"><span className="profile-avatar"><Icon name="person" /></span><h1>我的 RoLingo</h1><p>个人主页即将开放</p></div>
            } 
          />
        </Routes>
      </div>
      {showBottomNav && <BottomNav />}
    </div>
  );
};

function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}

export default App;
