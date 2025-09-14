// src/polyfills.js
import { Buffer } from 'buffer';

// Polyfill Buffer for the browser
window.Buffer = Buffer;

// Polyfill process
window.process = window.process || {
  env: { NODE_ENV: process.env.NODE_ENV || 'development' },
  version: '',
  versions: { node: '' },
  browser: true
};