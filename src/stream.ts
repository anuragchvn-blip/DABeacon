import { WebSocket, WebSocketServer } from 'ws';
import { Server } from 'http';
import { logger } from './logger.js';

export class StreamManager {
  private wss: WebSocketServer | null = null;

  constructor() {
    // Singleton instance
  }

  public init(server: Server) {
    this.wss = new WebSocketServer({ server });
    
    this.wss.on('connection', (ws) => {
      logger.info('New WebSocket connection');
      
      ws.on('error', (err) => {
        logger.error('WebSocket error', err);
      });

      // Send initial state if needed
      ws.send(JSON.stringify({ type: 'connected', message: 'Connected to DABeacon Stream' }));
    });

    logger.info('WebSocket server initialized');
  }

  public broadcastBlock(block: any) {
    if (!this.wss) {
        console.log('[StreamManager] No WSS instance');
        return;
    }

    console.log(`[StreamManager] Broadcasting block #${block.number} to ${this.wss.clients.size} clients`);

    const message = JSON.stringify({
      type: 'block',
      data: block
    });

    this.wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  }
}

export const streamManager = new StreamManager();
