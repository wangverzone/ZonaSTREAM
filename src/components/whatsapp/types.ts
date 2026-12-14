export interface WaUser {
  id: string;
  publicId?: string;
  username?: string;
  name: string;
  email?: string;
  image: string;
  online?: boolean;
  isAdmin?: boolean;
}

export interface WaReplyQuote {
  id: string;
  userId: string;
  userName: string;
  text: string;
}

export interface WaMessage {
  id: string;
  cid: string;
  type: 'regular' | 'system';
  text: string;
  user: {
    id: string;
    name: string;
    image: string;
    isAdmin?: boolean;
  };
  replyTo?: WaReplyQuote | null;
  parentId?: string;
  replyCount?: number;
  createdAt: string;
}

export interface WaChannelSummary {
  cid: string;
  id: string;
  type: 'messaging';
  name: string;
  subtitle?: string;
  image: string;
  isDirect: boolean;
  isGlobal?: boolean;
  createdBy?: string;
  memberCount: number;
  watcherCount: number;
  members: WaUser[];
  lastMessage: WaMessage | null;
  lastMessageAt: string;
}

export interface WaCallParticipant {
  id: string;
  name: string;
  image: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  screenSharing: boolean;
}

export interface WaCallSession {
  cid: string;
  callId: string;
  channelCid: string;
  createdBy: string;
  createdByName: string;
  createdByImage: string;
  state: 'ringing' | 'joined';
  participants: WaCallParticipant[];
  createdAt: string;
}

export type WaChatTheme = 'dark' | 'light';
