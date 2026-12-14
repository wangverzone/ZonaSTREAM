import type { WaMessage } from '../types';

/**
 * Renders system messages (e.g. "Jane joined the chat") as a centered pill,
 * the way WhatsApp shows them. Exact port of CustomEventComponent.tsx.
 */
export const CustomEventComponent = ({ message }: { message: WaMessage }) => {
  if (message.type !== 'system' || !message.text) return null;

  return (
    <div className="whatsapp-system-message" data-testid="message-system">
      <span>{message.text}</span>
    </div>
  );
};
