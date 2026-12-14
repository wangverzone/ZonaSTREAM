import { useEffect, useState } from 'react';
import { Globe, Users } from 'lucide-react';

const AVATAR_GRADIENTS = [
  'from-indigo-500 to-violet-600',
  'from-sky-500 to-indigo-600',
  'from-rose-500 to-orange-500',
  'from-violet-500 to-fuchsia-600',
  'from-amber-500 to-orange-600',
  'from-cyan-500 to-blue-600',
];

function pickGradient(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];
}

export function ChatAvatar({
  src,
  name,
  isGlobal = false,
  isGroup = false,
  sizeClass = 'h-10 w-10',
  textClass = 'text-sm',
  className = '',
}: {
  src?: string | null;
  name: string;
  isGlobal?: boolean;
  isGroup?: boolean;
  sizeClass?: string;
  textClass?: string;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const validSrc = Boolean(src && src.trim() && !imgFailed);
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('') || 'Z';

  if (validSrc && src) {
    return (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} shrink-0 rounded-full object-cover ring-1 ring-white/10 ${className}`}
      />
    );
  }

  const grad = isGlobal ? 'from-indigo-500 via-violet-500 to-blue-600' : pickGradient(name || 'Z');

  return (
    <div
      className={`flex ${sizeClass} shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${grad} font-bold text-white shadow-sm ring-1 ring-white/15 ${textClass} ${className}`}
    >
      {isGlobal ? (
        <Globe className="h-[52%] w-[52%]" />
      ) : isGroup ? (
        <Users className="h-[48%] w-[48%]" />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
}

export default ChatAvatar;
