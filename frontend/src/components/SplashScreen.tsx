import React, { useEffect, useState } from 'react';

interface SplashScreenProps {
  onComplete: () => void;
}

const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const splashImage = '/favicon.png';
  const [show, setShow] = useState(true);
  const [scaling, setScaling] = useState(false);
  const [dissolve, setDissolve] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);

  useEffect(() => {
    const audio = new Audio('/start.mp3');
    audio.volume = 0.5;
    audio.load(); // Preload audio
    
    const playAudio = async () => {
        try {
            await audio.play();
        } catch (e) {
            console.error("Audio play failed", e);
            setAudioBlocked(true);
            // Try playing on user interaction if autoplay is blocked
            const playOnInteraction = () => {
                audio.play().catch(console.error);
                setAudioBlocked(false);
                document.removeEventListener('click', playOnInteraction);
                document.removeEventListener('keydown', playOnInteraction);
                document.removeEventListener('touchstart', playOnInteraction);
            };
            document.addEventListener('click', playOnInteraction);
            document.addEventListener('keydown', playOnInteraction);
            document.addEventListener('touchstart', playOnInteraction);
        }
    };

    // Start gentle scaling
    setScaling(true);

    // Start dissolve after some time
    const timer1 = setTimeout(() => {
      setDissolve(true);
      playAudio(); // Play sound when dissolve starts
    }, 2200);

    // Complete splash screen
    const timer2 = setTimeout(() => {
      setShow(false);
      setTimeout(onComplete, 600); // Wait for fade out animation
    }, 3200);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, [onComplete]);

  if (!show) return null;

  return (
    <div className={`fixed inset-0 z-[100] bg-m3-surface flex items-center justify-center transition-opacity duration-700 ${show ? 'opacity-100' : 'opacity-0'}`}>
      <div className={`relative flex flex-col items-center transition-all duration-1000 ease-in-out ${dissolve ? 'scale-125 opacity-0 filter blur-2xl' : scaling ? 'scale-110' : 'scale-90 opacity-0'}`}>
        <div className="relative w-64 h-64 md:w-80 md:h-80">
            <img src={splashImage} alt="Oleksandr Messenger" className="w-full h-full object-contain drop-shadow-m3-level2" />
            {dissolve && (
                <div className="absolute inset-0 bg-m3-primary/10 backdrop-blur-md rounded-full animate-pulse"></div>
            )}
        </div>
        {audioBlocked && (
            <div className="absolute bottom-16 text-m3-primary/40 text-sm font-display font-bold tracking-[0.2em] animate-pulse">
                CLICK TO ENTER
            </div>
        )}
      </div>
    </div>
  );
};

export default SplashScreen;
