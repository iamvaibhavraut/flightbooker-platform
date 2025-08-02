'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { SocketEvents } from '@/shared';

interface SocketContextType {
  socket: Socket | null;
  isConnected: boolean;
  joinSearchRoom: (searchId: string) => void;
  leaveSearchRoom: (searchId: string) => void;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const socketInstance = io(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001', {
      transports: ['websocket'],
      autoConnect: true,
    });

    socketInstance.on('connect', () => {
      console.log('Socket connected:', socketInstance.id);
      setIsConnected(true);
    });

    socketInstance.on('disconnect', () => {
      console.log('Socket disconnected');
      setIsConnected(false);
    });

    socketInstance.on('connect_error', (error) => {
      console.error('Socket connection error:', error);
      setIsConnected(false);
    });

    setSocket(socketInstance);

    return () => {
      socketInstance.disconnect();
    };
  }, []);

  const joinSearchRoom = (searchId: string) => {
    if (socket && isConnected) {
      socket.emit('join-search', searchId);
    }
  };

  const leaveSearchRoom = (searchId: string) => {
    if (socket && isConnected) {
      socket.emit('leave-search', searchId);
    }
  };

  const value = {
    socket,
    isConnected,
    joinSearchRoom,
    leaveSearchRoom,
  };

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket() {
  const context = useContext(SocketContext);
  if (context === undefined) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
}

// Hook for listening to specific socket events
export function useSocketEvent<T extends keyof SocketEvents>(
  event: T,
  handler: (data: SocketEvents[T]) => void
) {
  const { socket, isConnected } = useSocket();

  useEffect(() => {
    if (socket && isConnected) {
      socket.on(event, handler);

      return () => {
        socket.off(event, handler);
      };
    }
  }, [socket, isConnected, event, handler]);
}