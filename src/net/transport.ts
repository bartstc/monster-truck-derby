/** One open connection to a room. */
export interface Connection {
  send: (data: string | Uint8Array) => void;
  close: () => void;
}

export interface ConnectionHandlers {
  onOpen: () => void;
  onMessage: (data: string | Uint8Array) => void;
  /** The connection is closed, or it did not open. The room client calls nothing after `close()`. */
  onClose: () => void;
}

/** Opens a connection. The tests use their own version with delays. */
export type Connect = (url: string, handlers: ConnectionHandlers) => Connection;

export const connectWebSocket: Connect = (url, handlers) => {
  const socket = new WebSocket(url);
  socket.binaryType = "arraybuffer";
  socket.onopen = handlers.onOpen;
  socket.onmessage = ({ data }: MessageEvent<string | ArrayBuffer>) => {
    handlers.onMessage(typeof data === "string" ? data : new Uint8Array(data));
  };
  socket.onclose = handlers.onClose;
  return {
    send: (data) => {
      if (socket.readyState !== WebSocket.OPEN) return;
      // The array owns its full buffer, but TypeScript does not know the type of the buffer.
      socket.send(typeof data === "string" ? data : new Uint8Array(data));
    },
    close: () => {
      socket.onopen = null;
      socket.onmessage = null;
      socket.onclose = null;
      socket.close();
    },
  };
};
