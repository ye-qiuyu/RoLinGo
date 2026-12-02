import Icon from '../Icon';
import { useLocation, useNavigate } from 'react-router-dom';

const BottomNav = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const currentPath = location.pathname;

  return (
    <nav className="bottom-nav fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200">
      <div className="flex justify-around items-center h-16">
        <button
          onClick={() => navigate('/')}
          aria-current={currentPath === '/' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center w-full h-full ${
            currentPath === '/' ? 'text-orange-600' : 'text-gray-500'
          }`}
        >
          <Icon name="cards" />
          <span className="text-xs mt-1">卡片</span>
        </button>

        <button
          onClick={() => navigate('/profile')}
          aria-current={currentPath === '/profile' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center w-full h-full ${
            currentPath === '/profile' ? 'text-orange-600' : 'text-gray-500'
          }`}
        >
          <Icon name="person" />
          <span className="text-xs mt-1">我的</span>
        </button>
      </div>
    </nav>
  );
};

export default BottomNav; 