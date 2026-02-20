import React, { useEffect, useState, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import {
  Send,
  Search,
  Phone,
  Video,
  Paperclip,
  Smile,
  Sticker,
  Check,
  CheckCheck,
  Settings,
  LogOut,
  Plus,
  User
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import VoiceRecorder from '../components/VoiceRecorder';
import CustomEmojiPicker from '../components/EmojiPicker';
import StickerPicker from '../components/StickerPicker';
import AudioPlayer from '../components/AudioPlayer';
import CallModal from '../components/CallModal';
import ProfileSettings from '../components/ProfileSettings';
import UserProfileModal from '../components/UserProfileModal';
import Peer from 'simple-peer';
import type { EmojiClickData } from 'emoji-picker-react';
import { useLanguage } from '../context/LanguageContext';
import { API_URL, resolveMediaUrl } from '../lib/api';

interface Message {
  id: string;
  content: string;
  type: string;
  fileUrl?: string;
  senderId: string;
  createdAt: string;
  sender: { username: string; avatar: string | null };
  statuses: { userId: string; status: string }[];
  chatId: string;
}

interface Chat {
  id: string;
  name: string | null;
  isGroup: boolean;
  chatMembers: { user: { id: string; username: string; avatar: string | null; isOnline: boolean; lastSeen: string | null } }[];
  messages: Message[];
  unreadCount: number;
}

const Chat: React.FC = () => {
  const { t } = useLanguage();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChat, setActiveChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [user, setUser] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showStickerPicker, setShowStickerPicker] = useState(false);
  const [showProfileSettings, setShowProfileSettings] = useState(false);
  const [selectedUserProfile, setSelectedUserProfile] = useState<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Call State
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [receivingCall, setReceivingCall] = useState(false);
  const [caller, setCaller] = useState('');
  const [callerSignal, setCallerSignal] = useState<any>();
  const [callAccepted, setCallAccepted] = useState(false);
  const [callEnded, setCallEnded] = useState(false);
  const [name, setName] = useState('');
  const [showCallModal, setShowCallModal] = useState(false);
  const [isVideoCall, setIsVideoCall] = useState(false);

  const myVideo = useRef<HTMLVideoElement>(null);
  const userVideo = useRef<HTMLVideoElement>(null);
  const connectionRef = useRef<Peer.Instance | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');

    if (!token || !storedUser) {
      navigate('/login');
      return;
    }

    try {
      const parsedUser = JSON.parse(storedUser);
      setUser(parsedUser);

      const newSocket = io(API_URL, {
        transports: ['websocket'],
        reconnection: true,
      });
      setSocket(newSocket);

      newSocket.on('connect', () => {
        console.log('Connected to socket');
        newSocket.emit('setup', parsedUser.id);
      });

      fetchChats(token);

      return () => {
        newSocket.disconnect();
      };
    } catch (error) {
      console.error('Error parsing user data:', error);
      navigate('/login');
    }
  }, [navigate]);

  useEffect(() => {
    if (socket && activeChat) {
      socket.emit('join_chat', activeChat.id);
      fetchMessages(activeChat.id);

      socket.on('new_message', (message: Message) => {
        if (message.chatId === activeChat.id) {
          setMessages((prev) => [...prev, message]);
          scrollToBottom();
          markMessagesAsRead(activeChat.id);
        } else {
          if (Notification.permission === 'granted') {
            const storedUser = localStorage.getItem('user');
            if (storedUser) {
              const parsedUser = JSON.parse(storedUser);
              if (parsedUser.notificationsEnabled !== false) {
                new Notification(`${t('new_message_from')} ${message.sender.username}`, {
                  body: message.content || (message.type === 'VOICE' ? t('voice_message') : t('sticker')),
                  icon: '/favicon.png'
                });

                const audio = new Audio('/blink.mp3');
                audio.volume = 0.5;
                audio.load();
                audio.play().catch(e => console.error('Audio play failed', e));
              }
            }
          }
        }
        fetchChats(localStorage.getItem('token') || '');
      });

      socket.on('messages_read', () => {
        fetchChats(localStorage.getItem('token') || '');
      });

      socket.on('user_online', (userId: string) => {
        setChats(prev => prev.map(chat => ({
          ...chat,
          chatMembers: chat.chatMembers.map(member =>
            member.user.id === userId ? { ...member, user: { ...member.user, isOnline: true } } : member
          )
        })));
      });

      socket.on('user_offline', (userId: string) => {
        setChats(prev => prev.map(chat => ({
          ...chat,
          chatMembers: chat.chatMembers.map(member =>
            member.user.id === userId ? { ...member, user: { ...member.user, isOnline: false, lastSeen: new Date().toISOString() } } : member
          )
        })));
      });

      socket.on('messages_read', ({ chatId, userId }) => {
        if (activeChat && activeChat.id === chatId) {
          setMessages(prev => prev.map(msg => {
            if (msg.senderId === user.id) {
              const existingStatus = msg.statuses.find(s => s.userId === userId);
              if (existingStatus) {
                return {
                  ...msg,
                  statuses: msg.statuses.map(s => s.userId === userId ? { ...s, status: 'READ' } : s)
                };
              }
              return {
                ...msg,
                statuses: [...msg.statuses, { userId, status: 'READ' }]
              };
            }
            return msg;
          }));
        }
      });

      socket.on('call_user', (data) => {
        setReceivingCall(true);
        setCaller(data.from);
        setName(data.name);
        setCallerSignal(data.signal);
        setShowCallModal(true);
      });

      socket.on('call_ended', () => {
        setCallEnded(true);
        setShowCallModal(false);
        connectionRef.current?.destroy();
        window.location.reload();
      });

      return () => {
        socket.off('new_message');
        socket.off('user_online');
        socket.off('user_offline');
        socket.off('messages_read');
        socket.off('call_user');
        socket.off('call_ended');
      };
    }
  }, [socket, activeChat, user, t]);

async function fetchChats(token: string) {
  try {
    const response = await fetch(`${API_URL}/api/chats`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await response.json();
    if (Array.isArray(data)) {
      setChats(data);
    } else {
      console.error('Failed to fetch chats:', data);
      setChats([]);
    }
  } catch (error) {
    console.error('Error fetching chats:', error);
  }
}

async function fetchMessages(chatId: string) {
  try {
    const token = localStorage.getItem('token');
    const response = await fetch(`${API_URL}/api/chats/${chatId}/messages`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await response.json();
    if (Array.isArray(data)) {
      setMessages(data);
      scrollToBottom();
      markMessagesAsRead(chatId);
    } else {
      console.error('Failed to fetch messages:', data);
      setMessages([]);
    }
  } catch (error) {
    console.error('Error fetching messages:', error);
  }
}

async function markMessagesAsRead(chatId: string) {
  try {
    const token = localStorage.getItem('token');
    await fetch(`${API_URL}/api/chats/${chatId}/read`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    // Update local unread count
    setChats(prev => prev.map(c => c.id === chatId ? { ...c, unreadCount: 0 } : c));
  } catch (error) {
    console.error('Error marking messages as read:', error);
  }
}

const sendMessage = async (e: React.FormEvent) => {
  e.preventDefault();
  if (!newMessage.trim() || !activeChat) return;
  await sendTextMessage(newMessage);
  setNewMessage('');
  setShowEmojiPicker(false);
};

const onEmojiClick = (emojiData: EmojiClickData) => {
  setNewMessage((prev) => prev + emojiData.emoji);
};

const onStickerClick = async (stickerUrl: string) => {
  if (!activeChat) return;
  try {
    const token = localStorage.getItem('token');
    await fetch(`${API_URL}/api/chats/message`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        chatId: activeChat.id,
        content: 'Sticker',
        type: 'STICKER',
        fileUrl: stickerUrl,
      }),
    });
    setShowStickerPicker(false);
  } catch (error) {
    console.error('Error sending sticker:', error);
  }
};

const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];
  if (!file || !activeChat) return;

  try {
    const token = localStorage.getItem('token');
    const formData = new FormData();
    formData.append('file', file);

    const uploadResponse = await fetch(`${API_URL}/api/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const { url } = await uploadResponse.json();

    const type = file.type.startsWith('image/') ? 'IMAGE' : file.type.startsWith('video/') ? 'VIDEO' : 'DOCUMENT';

    await fetch(`${API_URL}/api/chats/message`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        chatId: activeChat.id,
        content: file.name,
        type,
        fileUrl: url,
      }),
    });
  } catch (error) {
    console.error('Error uploading file:', error);
  }
};

const sendTextMessage = async (content: string) => {
  if (!activeChat) return;
  try {
    const token = localStorage.getItem('token');
    await fetch(`${API_URL}/api/chats/message`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        chatId: activeChat.id,
        content,
        type: 'TEXT',
      }),
    });
  } catch (error) {
    console.error('Error sending message:', error);
  }
};

const sendVoiceMessage = async (audioBlob: Blob) => {
  if (!activeChat) return;
  try {
    const token = localStorage.getItem('token');
    const formData = new FormData();
    formData.append('file', audioBlob, 'voice-message.webm');

    const uploadResponse = await fetch(`${API_URL}/api/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const { url } = await uploadResponse.json();

    await fetch(`${API_URL}/api/chats/message`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        chatId: activeChat.id,
        content: 'Voice Message',
        type: 'VOICE',
        fileUrl: url,
      }),
    });
  } catch (error) {
    console.error('Error sending voice message:', error);
  }
};

function scrollToBottom() {
  messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
}

const handleLogout = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  navigate('/login');
};

const handleUpdateProfile = (updatedUser: any) => {
  localStorage.setItem('user', JSON.stringify(updatedUser));
  setUser(updatedUser);
};

const getChatName = (chat: Chat) => {
  if (chat.isGroup) return chat.name || t('group_chat');
  const partner = chat.chatMembers?.find((m) => m.user.id !== user?.id);
  return partner?.user.username || t('unknown_user');
};

const getChatAvatar = (chat: Chat) => {
  if (chat.isGroup) return null;
  const partner = chat.chatMembers?.find((m) => m.user.id !== user?.id);
  return partner?.user.avatar;
};

const getChatStatus = (chat: Chat) => {
  if (chat.isGroup) return null;
  const partner = chat.chatMembers?.find((m) => m.user.id !== user?.id);
  if (!partner) return null;
  if (partner.user.isOnline) return t('online');
  if (partner.user.lastSeen) {
    const date = new Date(partner.user.lastSeen);
    return `${t('was_online')} ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }
  return t('offline');
};

const getMessageStatusIcon = (msg: Message) => {
  if (msg.senderId !== user?.id) return null;

  // Check if read by anyone (for private chat, this is enough)
  // For group chat, logic might be more complex
  const isRead = msg.statuses?.some(s => s.status === 'READ' && s.userId !== user.id);

  if (isRead) return <CheckCheck size={14} className="text-m3-primary" />;

  // Check if delivered (user is online) - simplified logic
  // Ideally we should track delivery status separately
  const chat = chats.find(c => c.id === msg.chatId);
  const partner = chat?.chatMembers.find(m => m.user.id !== user.id);
  const isDelivered = partner?.user.isOnline;

  if (isDelivered) return <CheckCheck size={14} className="text-m3-on-surface/30" />;

  return <Check size={14} className="text-m3-on-surface/30" />;
};

const handleSearch = async (query: string) => {
  setSearchQuery(query);
  if (query.length > 2) {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/users/search?query=${query}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (Array.isArray(data)) {
        setSearchResults(data);
      } else {
        console.error('Failed to search users:', data);
        setSearchResults([]);
      }
    } catch (error) {
      console.error('Error searching users:', error);
    }
  } else {
    setSearchResults([]);
  }
};

const startChat = async (partnerId: string) => {
  try {
    const token = localStorage.getItem('token');
    const response = await fetch(`${API_URL}/api/chats`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ partnerId, isGroup: false }),
    });
    const chat = await response.json();
    setChats((prev) => {
      if (prev.find((c) => c.id === chat.id)) return prev;
      return [chat, ...prev];
    });
    setActiveChat(chat);
    setSearchQuery('');
    setSearchResults([]);
  } catch (error) {
    console.error('Error creating chat:', error);
  }
};

const callUser = (isVideo: boolean) => {
  setIsVideoCall(isVideo);
  setShowCallModal(true);

  navigator.mediaDevices.getUserMedia({ video: isVideo, audio: true }).then((currentStream) => {
    setStream(currentStream);
    if (myVideo.current) {
      myVideo.current.srcObject = currentStream;
    }

    const peer = new Peer({
      initiator: true,
      trickle: false,
      stream: currentStream,
    });

    peer.on('signal', (data) => {
      if (activeChat && socket) {
        const partner = activeChat.chatMembers.find((m) => m.user.id !== user?.id);
        if (partner) {
          socket.emit('call_user', {
            userToCall: partner.user.id,
            signalData: data,
            from: user.id,
            name: user.username,
          });
        }
      }
    });

    peer.on('stream', (currentStream) => {
      if (userVideo.current) {
        userVideo.current.srcObject = currentStream;
      }
    });

    socket?.on('call_accepted', (signal) => {
      setCallAccepted(true);
      peer.signal(signal);
    });

    connectionRef.current = peer;
  });
};

const answerCall = () => {
  setCallAccepted(true);
  navigator.mediaDevices.getUserMedia({ video: isVideoCall, audio: true }).then((currentStream) => {
    setStream(currentStream);
    if (myVideo.current) {
      myVideo.current.srcObject = currentStream;
    }

    const peer = new Peer({
      initiator: false,
      trickle: false,
      stream: currentStream,
    });

    peer.on('signal', (data) => {
      socket?.emit('answer_call', { signal: data, to: caller });
    });

    peer.on('stream', (currentStream) => {
      if (userVideo.current) {
        userVideo.current.srcObject = currentStream;
      }
    });

    peer.signal(callerSignal);
    connectionRef.current = peer;
  });
};

const leaveCall = () => {
  setCallEnded(true);
  setShowCallModal(false);
  connectionRef.current?.destroy();
  stream?.getTracks().forEach(track => track.stop());
  setStream(null);
  // Notify other user
  if (activeChat && socket) {
    const partner = activeChat.chatMembers.find((m) => m.user.id !== user?.id);
    if (partner) {
      socket.emit('end_call', { to: partner.user.id });
    }
  }
};

return (
  <div className="flex h-screen bg-m3-surface overflow-hidden font-sans">
    {selectedUserProfile && (
      <UserProfileModal
        user={selectedUserProfile}
        onClose={() => setSelectedUserProfile(null)}
      />
    )}
    {showProfileSettings && (
      <ProfileSettings
        user={user}
        onClose={() => setShowProfileSettings(false)}
        onUpdate={handleUpdateProfile}
      />
    )}
    {showCallModal && (
      <CallModal
        stream={stream}
        callAccepted={callAccepted}
        callEnded={callEnded}
        userVideo={userVideo as React.RefObject<HTMLVideoElement>}
        myVideo={myVideo as React.RefObject<HTMLVideoElement>}
        name={name || (activeChat ? getChatName(activeChat) : 'Unknown')}
        callUser={() => callUser(isVideoCall)}
        leaveCall={leaveCall}
        answerCall={answerCall}
        receivingCall={receivingCall}
        isVideo={isVideoCall}
      />
    )}
    {/* Sidebar */}
    <div className={`w-full md:w-96 bg-m3-surface border-r border-m3-outline/10 flex flex-col flex-shrink-0 ${activeChat ? 'hidden md:flex' : 'flex'}`}>
      <div className="p-6 border-b border-m3-outline/10 flex justify-between items-center bg-m3-surface">
        <div className="flex items-center gap-4 cursor-pointer" onClick={() => setShowProfileSettings(true)}>
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-m3-primary to-m3-expressive-accent p-[2px]">
            <div className="w-full h-full rounded-2xl bg-m3-surface flex items-center justify-center overflow-hidden">
              {user?.avatar ? (
                <img
                  src={resolveMediaUrl(user.avatar)}
                  alt={user.username}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User size={20} className="text-white" />
              )}
            </div>
          </div>
          <span className="font-display font-bold text-lg text-m3-on-surface">{user?.username}</span>
        </div>
        <div className="flex gap-3">
          <button onClick={() => setShowProfileSettings(true)} className="w-10 h-10 rounded-full flex items-center justify-center text-m3-on-surface/60 hover:bg-m3-surface-variant transition-all">
            <Settings size={22} />
          </button>
          <button onClick={handleLogout} className="w-10 h-10 rounded-full flex items-center justify-center text-m3-on-surface/60 hover:bg-red-50 transition-all">
            <LogOut size={22} />
          </button>
        </div>
      </div>

      <div className="p-6">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-m3-on-surface/40" size={18} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder={t('search')}
            className="m3-input w-full pl-12 rounded-xl border-none bg-m3-surface-variant/50 focus:bg-m3-surface-variant transition-all"
          />
        </div>
        {searchResults.length > 0 && (
          <div className="absolute z-50 w-full mt-2 glass-panel rounded-lg overflow-hidden">
            {searchResults.map((result) => (
              <div
                key={result.id}
                onClick={() => startChat(result.id)}
                className="p-3 hover:bg-white/10 cursor-pointer flex items-center gap-3"
              >
                <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center">
                  <span className="font-pixel text-[10px] text-white">
                    {result.username.charAt(0).toUpperCase()}
                  </span>
                </div>
                <span className="font-pixel text-xs text-white">{result.username}</span>
                <Plus size={14} className="ml-auto text-flick-blue" />
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        {chats.map((chat) => {
          const avatar = getChatAvatar(chat);
          return (
            <div
              key={chat.id}
              onClick={() => setActiveChat(chat)}
              className={`p-4 mx-3 my-1 rounded-3xl cursor-pointer transition-all border border-transparent ${activeChat?.id === chat.id ? 'bg-m3-expressive-accent/30 border-m3-primary/20 scale-[1.02] shadow-sm' : 'hover:bg-m3-surface-variant/40'
                }`}
            >
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center overflow-hidden">
                    {avatar ? (
                      <img
                        src={resolveMediaUrl(avatar)}
                        alt={getChatName(chat) || ''}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-pixel text-xs text-flick-blue">
                        {(getChatName(chat) || '?').charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  {!chat.isGroup && (
                    <div className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-flick-dark ${chat.chatMembers.find(m => m.user.id !== user?.id)?.user.isOnline
                      ? 'bg-green-500'
                      : 'bg-gray-500'
                      }`} />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-center mb-1">
                    <h3 className="font-display font-bold text-sm text-m3-on-surface truncate">{getChatName(chat)}</h3>
                    {chat.messages?.[0] && (
                      <span className="text-[11px] font-medium text-m3-on-surface/40">
                        {new Date(chat.messages[0].createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    )}
                  </div>
                  <div className="flex justify-between items-center">
                    <p className="text-sm text-m3-on-surface/50 truncate w-32">
                      {chat.messages?.[0] ? (
                        <span className={chat.unreadCount > 0 ? 'text-m3-primary font-semibold' : ''}>
                          {chat.messages[0].senderId === user?.id && <span className="text-m3-primary/60">You: </span>}
                          {chat.messages[0].type === 'VOICE' ? t('voice_message') :
                            chat.messages[0].type === 'STICKER' ? t('sticker') :
                              chat.messages[0].content}
                        </span>
                      ) : (
                        chat.chatMembers.find(m => m.user.id !== user?.id)?.user.isOnline ? (
                          <span className="text-m3-primary">{t('online')}</span>
                        ) : (
                          <span className="text-m3-on-surface/30">{t('offline')}</span>
                        )
                      )}
                    </p>
                    {chat.unreadCount > 0 && (
                      <div className="px-2 py-0.5 rounded-full bg-m3-primary flex items-center justify-center">
                        <span className="text-[10px] font-bold text-m3-on-primary">{chat.unreadCount}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>

    {/* Chat Area */}
    <div className={`flex-1 flex flex-col relative ${!activeChat ? 'hidden md:flex' : 'flex'}`}>
      {activeChat ? (
        <>
          {/* Header */}
          <div className="h-20 bg-m3-surface/80 backdrop-blur-xl border-b border-m3-outline/10 flex items-center px-4 md:px-8 justify-between z-10">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setActiveChat(null)}
                className="md:hidden text-m3-on-surface/50 hover:text-m3-primary mr-2"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
              </button>
              <div
                className="flex items-center gap-4 cursor-pointer hover:opacity-80 transition-opacity"
                onClick={() => {
                  const partner = activeChat?.chatMembers.find((m) => m.user.id !== user?.id);
                  if (partner) {
                    // Fetch full user details including bio
                    fetch(`${API_URL}/api/users/search?query=${partner.user.username}`, {
                      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
                    })
                      .then(res => res.json())
                      .then(data => {
                        const fullUser = data.find((u: any) => u.id === partner.user.id);
                        if (fullUser) setSelectedUserProfile(fullUser);
                      });
                  }
                }}
              >
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-m3-primary to-m3-expressive-accent p-[2px]">
                  <div className="w-full h-full rounded-2xl bg-m3-surface flex items-center justify-center overflow-hidden">
                    {getChatAvatar(activeChat!) ? (
                      <img
                        src={resolveMediaUrl(getChatAvatar(activeChat!))}
                        alt={getChatName(activeChat!) || ''}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-display font-bold text-lg text-m3-primary">
                        {(getChatName(activeChat!) || '?').charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                </div>
                <div>
                  <h2 className="font-display font-bold text-lg text-m3-on-surface leading-tight">{getChatName(activeChat!)}</h2>
                  <span className="text-xs font-medium text-m3-primary">{getChatStatus(activeChat!)}</span>
                </div>
              </div>
            </div>
            <div className="flex gap-4">
              <button
                onClick={() => callUser(false)}
                className="text-m3-on-surface/50 hover:text-m3-primary transition-colors"
              >
                <Phone size={20} />
              </button>
              <button
                onClick={() => callUser(true)}
                className="text-m3-on-surface/50 hover:text-m3-primary transition-colors"
              >
                <Video size={20} />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-m3-surface">
            {messages.map((msg) => {
              const isMe = msg.senderId === user?.id;
              return (
                <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[75%] p-4 rounded-3xl transition-all ${isMe
                      ? 'bg-m3-primary text-m3-on-primary rounded-tr-lg shadow-m3-level1'
                      : 'bg-m3-surface-variant text-m3-on-surface rounded-tl-lg shadow-sm'
                      }`}
                  >
                    {!isMe && (
                      <p className="text-[11px] font-bold text-m3-primary mb-2 uppercase tracking-wider">
                        {msg.sender.username}
                      </p>
                    )}
                    {msg.type === 'VOICE' ? (
                      <AudioPlayer src={msg.fileUrl || ''} />
                    ) : msg.type === 'STICKER' ? (
                      <img src={msg.fileUrl} alt="Sticker" className="w-40 h-40 object-contain" />
                    ) : msg.type === 'IMAGE' ? (
                      <img src={msg.fileUrl} alt="Image" className="max-w-full rounded-2xl" />
                    ) : msg.type === 'VIDEO' ? (
                      <video src={msg.fileUrl} controls className="max-w-full rounded-2xl" />
                    ) : (
                      <p className="text-[15px] leading-relaxed font-medium">{msg.content}</p>
                    )}
                    <div className={`flex items-center justify-end gap-1.5 mt-2 ${isMe ? 'text-m3-on-primary/70' : 'text-m3-on-surface/40'}`}>
                      <p className="text-[10px] font-medium italic">
                        {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                      {getMessageStatusIcon(msg)}
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="p-6 bg-m3-surface relative">
            {showEmojiPicker && <CustomEmojiPicker onEmojiClick={onEmojiClick} />}
            {showStickerPicker && <StickerPicker onStickerClick={onStickerClick} />}
            <div className="flex gap-3 md:gap-5 items-center bg-m3-surface-variant/40 p-2 md:p-3 rounded-[32px] border border-m3-outline/5 shadow-sm">
              <VoiceRecorder onSend={sendVoiceMessage} />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-10 h-10 rounded-full flex items-center justify-center text-m3-on-surface/50 hover:bg-m3-surface-variant transition-all"
              >
                <Paperclip size={22} />
              </button>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                className="hidden"
                accept="image/*,video/*"
              />
              <button
                onClick={() => {
                  setShowEmojiPicker(!showEmojiPicker);
                  setShowStickerPicker(false);
                }}
                className="w-10 h-10 rounded-full items-center justify-center text-m3-on-surface/50 hover:bg-m3-surface-variant transition-all hidden md:flex"
              >
                <Smile size={22} />
              </button>
              <button
                onClick={() => {
                  setShowStickerPicker(!showStickerPicker);
                  setShowEmojiPicker(false);
                }}
                className="w-10 h-10 rounded-full items-center justify-center text-m3-on-surface/50 hover:bg-m3-surface-variant transition-all hidden md:flex"
              >
                <Sticker size={22} />
              </button>
              <form onSubmit={sendMessage} className="flex-1 flex gap-3">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Type a message..."
                  className="flex-1 bg-transparent border-none focus:ring-0 text-m3-on-surface placeholder-m3-on-surface/40 font-medium py-2"
                />
                <button
                  type="submit"
                  className="w-12 h-12 rounded-2xl bg-m3-primary text-m3-on-primary flex items-center justify-center shadow-m3-level1 transition-all hover:shadow-m3-level2 active:scale-90"
                >
                  <Send size={22} />
                </button>
              </form>
            </div>
          </div>
        </>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-m3-on-surface/20 bg-m3-surface">
          <div className="w-48 h-48 mb-8 opacity-40">
            <img src="/logo.png" alt="Oleksandrmesenger" className="w-full h-full object-contain" />
          </div>
          <p className="font-display font-bold text-2xl mb-2 text-m3-on-surface/40 uppercase tracking-widest">{t('welcome')}</p>
          <p className="font-medium text-m3-on-surface/20">{t('select_chat')}</p>
        </div>
      )}
    </div>
  </div>
);
};

export default Chat;
