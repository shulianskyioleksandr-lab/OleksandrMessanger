import React, { useState, useRef } from 'react';
import { X, Save, Upload, User, Globe } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { API_URL, resolveMediaUrl } from '../lib/api';

interface ProfileSettingsProps {
  user: any;
  onClose: () => void;
  onUpdate: (user: any) => void;
  isPage?: boolean;
}

const ProfileSettings: React.FC<ProfileSettingsProps> = ({ user, onClose, onUpdate, isPage = false }) => {
  const { t, language, setLanguage } = useLanguage();
  const [username, setUsername] = useState(user.username);
  const [avatar, setAvatar] = useState(user.avatar || '');
  const [bio, setBio] = useState(user.bio || '');
  const [relationshipStatus, setRelationshipStatus] = useState(user.relationshipStatus || '');
  const [notificationsEnabled, setNotificationsEnabled] = useState(user.notificationsEnabled ?? true);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const token = localStorage.getItem('token');
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`${API_URL}/api/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await response.json();
      setAvatar(data.url);
    } catch (error) {
      console.error('Error uploading avatar:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/users/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ username, avatar, bio, relationshipStatus, notificationsEnabled }),
      });
      const updatedUser = await response.json();
      onUpdate(updatedUser);
      if (!isPage) onClose();
      else alert(t('profile_updated'));
    } catch (error) {
      console.error('Error updating profile:', error);
    }
  };

  const requestNotificationPermission = async () => {
    if (!('Notification' in window)) {
      alert(t('browser_not_supported'));
      return;
    }
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      setNotificationsEnabled(true);
    }
  };

  const content = (
    <div className={`bg-m3-surface p-8 rounded-[40px] w-full max-w-lg relative ${!isPage ? 'max-h-[85vh] overflow-y-auto shadow-m3-level2' : ''} mx-4 md:mx-0 border border-m3-outline/10`}>
      {!isPage && (
        <button onClick={onClose} className="absolute top-6 right-6 text-m3-on-surface/50 hover:text-m3-primary p-2 rounded-full hover:bg-m3-surface-variant transition-all">
          <X size={24} />
        </button>
      )}

      <h2 className="text-2xl font-display font-bold text-m3-on-surface mb-8 text-center">{t('profile_settings')}</h2>

      <div className="flex flex-col items-center mb-10">
        <div className="relative group cursor-pointer" onClick={() => fileInputRef.current?.click()}>
          <div className="w-32 h-32 rounded-3xl bg-gradient-to-br from-m3-primary to-m3-expressive-accent p-[3px] shadow-sm">
            <div className="w-full h-full rounded-3xl bg-m3-surface flex items-center justify-center overflow-hidden relative">
              {avatar ? (
                <img
                  src={resolveMediaUrl(avatar)}
                  alt={username}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User size={48} className="text-m3-primary/40" />
              )}
              <div className="absolute inset-0 bg-m3-primary/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all backdrop-blur-sm">
                <Upload size={28} className="text-white" />
              </div>
            </div>
          </div>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="image/*"
            className="hidden"
          />
        </div>
        <p className="text-sm font-bold text-m3-primary mt-4 uppercase tracking-wider">{t('upload_avatar')}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className="block font-display font-bold text-sm mb-2 text-m3-primary">{t('username')}</label>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="m3-input w-full"
          />
        </div>

        <div>
          <label className="block font-display font-bold text-sm mb-2 text-m3-primary">{t('bio')}</label>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="m3-input w-full h-28 resize-none"
            placeholder={t('bio')}
          />
        </div>

        <div>
          <label className="block font-display font-bold text-sm mb-2 text-m3-secondary">{t('relationship_status')}</label>
          <select
            value={relationshipStatus}
            onChange={(e) => setRelationshipStatus(e.target.value)}
            className="m3-input w-full py-3"
          >
            <option value="">{t('not_specified')}</option>
            <option value="single">{t('single')}</option>
            <option value="dating">{t('dating')}</option>
            <option value="married">{t('married')}</option>
            <option value="complicated">{t('complicated')}</option>
            <option value="searching">{t('searching')}</option>
          </select>
        </div>

        <div className="flex items-center justify-between p-4 bg-m3-surface-variant/30 rounded-2xl border border-m3-outline/5 transition-all hover:bg-m3-surface-variant/50">
          <span className="font-display font-bold text-sm text-m3-on-surface">{t('notifications')}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!notificationsEnabled) requestNotificationPermission();
                else setNotificationsEnabled(false);
              }}
              className={`w-12 h-6 rounded-full relative transition-all duration-300 ${notificationsEnabled ? 'bg-m3-primary' : 'bg-m3-outline/30'}`}
            >
              <div className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow-sm transition-all duration-300 ${notificationsEnabled ? 'left-7' : 'left-1'}`} />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between p-4 bg-m3-surface-variant/30 rounded-2xl border border-m3-outline/5 transition-all hover:bg-m3-surface-variant/50">
          <span className="font-display font-bold text-sm text-m3-on-surface">LANGUAGE / ЯЗЫК</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLanguage(language === 'en' ? 'ru' : 'en')}
              className="flex items-center gap-3 px-4 py-1.5 rounded-full bg-m3-primary/10 text-m3-primary border border-m3-primary/20 hover:bg-m3-primary/20 transition-all"
            >
              <Globe size={18} />
              <span className="font-bold text-sm">{language.toUpperCase()}</span>
            </button>
          </div>
        </div>

        <button type="submit" className="m3-btn-filled w-full py-4 mt-8 flex items-center justify-center gap-3 text-lg">
          <Save size={20} />
          {t('save')}
        </button>
      </form>
    </div>
  );

  if (isPage) return content;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
      {content}
    </div>
  );
};

export default ProfileSettings;
