import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import ProfileSettings from '../components/ProfileSettings';

const Profile: React.FC = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        setUser(parsedUser);
      } catch (error) {
        console.error('Error parsing user data:', error);
        localStorage.removeItem('user');
        navigate('/login');
      }
    } else {
      navigate('/login');
    }
  }, [navigate]);

  const handleUpdate = (updatedUser: any) => {
    localStorage.setItem('user', JSON.stringify(updatedUser));
    setUser(updatedUser);
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-m3-surface flex flex-col items-center p-6">
      <div className="w-full max-w-lg">
        <button
          onClick={() => navigate('/chat')}
          className="flex items-center gap-3 text-m3-primary font-bold mb-8 hover:bg-m3-surface-variant transition-all px-4 py-2 rounded-full w-fit"
        >
          <ArrowLeft size={20} />
          BACK TO CHAT
        </button>

        <ProfileSettings
          user={user}
          onClose={() => navigate('/chat')}
          onUpdate={handleUpdate}
          isPage={true}
        />
      </div>
    </div>
  );
};

export default Profile;