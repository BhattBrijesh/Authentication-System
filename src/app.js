const express = require('express');
const helmet = require('helmet');
const { PrismaClient } = require('@prisma/client');
const { requestIdMiddleware, captureMiddleware } = require('./common/utils/logger');
const { errorHandler } = require('./common/middleware/errorHandler');
const connectRedis = require('@/config/redisServer');
const clientRequest = require('./common/utils/detectClientRequest');
const routes = require('./routes');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./config/swagger');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const corsOrigin = require('./config/cors');

require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(
  cors({
    origin: true, //TODO fix this later
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
    exposedHeaders: ['X-Request-Id'],
  })
);

app.use(helmet());
app.use(requestIdMiddleware);
app.use(captureMiddleware);
app.use(cookieParser());
app.use((req, res, next) => {
  req.clientType = clientRequest(req);
  next();
});

app.use(express.json());

app.get('/', (req, res) => {
  res.send('JP Authentication API');
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Health
app.get('/api/v1/health', (_req, res) => res.json({ status: 'ok', service: 'auth-service' }));

// Routes
app.use('/api/v1/', routes);

app.use(errorHandler.errorHandler);

module.exports = app;
