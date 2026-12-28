// Production entry point. Sets NODE_ENV before the config is read.
process.env.NODE_ENV = 'production';
await import('../src/server.js');
