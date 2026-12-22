import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';
import authRoutes from './routes/authRoutes.js';
import changeRoutes from './routes/changeRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import dependencyRoutes from './routes/dependencyRoutes.js';
import runbookRoutes from './routes/runbookRoutes.js';
import serviceRoutes from './routes/serviceRoutes.js';

const app = express();

app.use(
  cors({
    origin: env.clientOrigin,
    credentials: true
  })
);
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ success: true, status: 'ok', service: 'OpsAtlas API' });
});

app.use('/api/auth', authRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/dependencies', dependencyRoutes);
app.use('/api/runbooks', runbookRoutes);
app.use('/api/changes', changeRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
