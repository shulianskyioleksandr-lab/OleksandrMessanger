import React from 'react';
import { X, User, Heart, Info } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { resolveMediaUrl } from '../lib/api';

interface UserProfileModalProps {
  user: {
    username: string;
    avatar: string | null;
    bio?: string | null;
    relationshipStatus?: string | null;
    isOnline?: boolean;
    lastSeen?: string | null;
  };
  onClose: () => void;
}

const UserProfileModal: React.FC<UserProfileModalProps> = ({ user, onClose }) => {
  const { t } = useLanguage();

  const getRelationshipStatusText = (status: string | null | undefined) => {
    switch (status) {
      case 'single': return t('single');
      case 'dating': return t('dating');
      case 'married': return t('married');
      case 'complicated': return t('complicated');
      case 'searching': return t('searching');
      default: return t('not_specified');
    }
  };

  return (
    <div className="fixed inset-0 bg-m3-surface/60 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <div className="bg-m3-surface p-8 rounded-[40px] shadow-m3-level2 w-full max-w-md relative border border-m3-outline/10">
        <button onClick={onClose} className="absolute top-6 right-6 text-m3-on-surface/50 hover:text-m3-primary p-2 rounded-full hover:bg-m3-surface-variant transition-all">
          <X size={24} />
        </button>

        <div className="flex flex-col items-center mb-10">
          <div className="w-32 h-32 rounded-3xl bg-gradient-to-br from-m3-primary to-m3-expressive-accent p-[3px] mb-6 shadow-sm">
            <div className="w-full h-full rounded-3xl bg-m3-surface flex items-center justify-center overflow-hidden">
              {user.avatar ? (
                <img
                  src={resolveMediaUrl(user.avatar)}
                  alt={user.username}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User size={48} className="text-m3-primary/40" />
              )}
            </div>
          </div>
          <h2 className="text-2xl font-display font-bold text-m3-on-surface mb-2">{user.username}</h2>
          <p className="text-sm font-medium">
            {user.isOnline ? (
              <span className="text-m3-primary">{t('online')}</span>
            ) : (
              <span className="text-m3-on-surface/40">
                {user.lastSeen
                  ? `${t('was_online')} ${new Date(user.lastSeen).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                  : t('offline')}
              </span>
            )}
          </p>
        </div>

        <div className="space-y-6">
          <div className="bg-m3-surface-variant/30 p-5 rounded-3xl border border-m3-outline/5 transition-all hover:bg-m3-surface-variant/50">
            <div className="flex items-center gap-3 mb-3 text-m3-primary">
              <Info size={20} />
              <span className="font-display font-bold text-sm uppercase tracking-wider">{t('about_me')}</span>
            </div>
            <p className="text-[15px] text-m3-on-surface/80 leading-relaxed whitespace-pre-wrap">
              {user.bio || t('not_specified')}
            </p>
          </div>

          <div className="bg-m3-surface-variant/30 p-5 rounded-3xl border border-m3-outline/5 transition-all hover:bg-m3-surface-variant/50">
            <div className="flex items-center gap-3 mb-3 text-m3-expressive-vibrant">
              <Heart size={20} />
              <span className="font-display font-bold text-sm uppercase tracking-wider">{t('relationship_status')}</span>
            </div>
            <p className="text-[15px] text-m3-on-surface/80 font-medium">
              {getRelationshipStatusText(user.relationshipStatus)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserProfileModal;
