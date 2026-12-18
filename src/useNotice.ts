import { useCallback, useEffect, useRef, useState } from 'react';

// Restart the timeout even when the same action produces the same message.
export function useNotice(duration = 4000) {
  const [message, setMessage] = useState('');
  const timer = useRef<number | undefined>(undefined);
  const show = useCallback((text: string) => {
    window.clearTimeout(timer.current);
    setMessage(text);
    if (text) timer.current = window.setTimeout(() => setMessage(''), duration);
  }, [duration]);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  return [message, show] as const;
}
