import { useEffect, useRef, useState } from 'react';

export function useWebSocket(jobId, onMessage) {
  const [status, setStatus] = useState('idle');
  const onMessageRef = useRef(onMessage);

  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);

  useEffect(() => {
    if (!jobId) {
      setStatus('idle');
      return undefined;
    }

    const baseUrl = import.meta.env.VITE_WS_URL;
    const socket = new WebSocket(`${baseUrl}/ws/${jobId}`);
    let isClosed = false;

    setStatus('connecting');

    socket.onopen = () => {
      if (!isClosed) {
        setStatus('running');
      }
    };

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        if (data.status === 'done') {
          setStatus('done');
          socket.close();
        } else if (data.status === 'error') {
          setStatus('error');
          socket.close();
        } else {
          setStatus('running');
        }

        onMessageRef.current?.(data);
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error);
      }
    };

    socket.onerror = () => {
      if (!isClosed) {
        setStatus('error');
      }
    };

    socket.onclose = () => {
      isClosed = true;
    };

    return () => {
      isClosed = true;
      socket.close();
    };
  }, [jobId]);

  return { status };
}
