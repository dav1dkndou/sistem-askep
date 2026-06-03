var createError = require('http-errors');
var express = require('express');
var cookieParser = require('cookie-parser');
var logger = require('morgan');
var cors = require('cors');

// Polyfill fetch (and related globals) for Node versions that don't provide
// a global fetch (older Node <18). Services use fetch for OpenAI / embeddings
// and streaming — prefer `undici` for a robust polyfill.
if (typeof fetch === 'undefined') {
  try {
    const { fetch: _fetch, Headers, Request, Response } = require('undici');
    global.fetch = _fetch;
    global.Headers = Headers;
    global.Request = Request;
    global.Response = Response;
    console.log('[startup] global.fetch polyfilled by undici');
  } catch (e) {
    // If undici is not installed or fails, we won't crash here; the server
    // may fail later when calling fetch and will log a clear error.
    console.warn('[startup] undici not available — ensure Node >=18 or install undici');
  }
}

var authRouter = require('./routes/api/auth');
var patientsRouter = require('./routes/api/patients');
var askepRouter = require('./routes/api/askep');
var implementationsRouter = require('./routes/api/implementations');
var evaluationsRouter = require('./routes/api/evaluations');
var reportsRouter = require('./routes/api/reports');
var dashboardRouter = require('./routes/api/dashboard');
var chatbotRouter = require('./routes/api/chatbot');
var knowledgeRouter = require('./routes/api/knowledge');
var usersRouter = require('./routes/api/users');

// RAG: Initialize vector store on startup
var { initializeVectorStore } = require('./services/vector-store');
initializeVectorStore()
  .then(() => console.log('[RAG] Vector store initialized successfully'))
  .catch(err => console.error('[RAG] Vector store initialization failed:', err.message));

var app = express();

app.use(cors({
  origin: true,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

// API routes
app.use('/api/auth', authRouter);
app.use('/api/patients', patientsRouter);
app.use('/api/askep', askepRouter);
app.use('/api/implementations', implementationsRouter);
app.use('/api/evaluations', evaluationsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/chatbot', chatbotRouter);
app.use('/api/knowledge', knowledgeRouter);
app.use('/api/users', usersRouter);

// 404
app.use(function(req, res, next) {
  next(createError(404));
});

// error handler
app.use(function(err, req, res, next) {
  res.status(err.status || 500).json({ error: err.message });
});

module.exports = app;
