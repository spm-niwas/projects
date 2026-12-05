import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import {
  handleAiDraft,
  handleAiTriageEmail,
  handleEmailSend,
  handleHealth,
} from './api/_shared';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (req: Request, res: Response) => {
    void handleHealth(req, res);
  });

  app.post('/api/ai/draft', (req: Request, res: Response) => {
    void handleAiDraft(req, res);
  });

  app.post('/api/ai/triage-email', (req: Request, res: Response) => {
    void handleAiTriageEmail(req, res);
  });

  app.post('/api/email/send', (req: Request, res: Response) => {
    void handleEmailSend(req, res);
  });

  // Vite Dev Middleware OR Production Static Serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NIWAS Projects server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NIWAS Projects server:', err);
  process.exit(1);
});
