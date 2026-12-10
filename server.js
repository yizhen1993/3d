const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const compression = require('compression');

const app = express();
const PORT = process.env.PORT || 3000;
const MODELS_DIR = path.join(__dirname, 'models');
const PUBLIC_DIR = path.join(__dirname, 'public');

const MODEL_EXTENSIONS = new Set(['.glb', '.gltf', '.fbx', '.obj', '.stl', '.ply']);

const MIME_TYPES = {
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.fbx': 'application/octet-stream',
  '.obj': 'text/plain; charset=utf-8',
  '.mtl': 'text/plain; charset=utf-8',
  '.stl': 'model/stl',
  '.ply': 'application/octet-stream',
  '.usdz': 'model/vnd.usdz+zip',
  '.bin': 'application/octet-stream',
};

app.use(cors());
app.use(compression({
  level: 1,
  threshold: 1024,
  filter: (req, res) => {
    if (req.path.startsWith('/models/')) return true;
    return compression.filter(req, res);
  }
}));

// Serve /models directly from ./models with proper MIME types and browser caching
app.use('/models', express.static(MODELS_DIR, {
  maxAge: '1d',
  etag: true,
  setHeaders: (res, filePath) => {
    const ext = path.extname(filePath).toLowerCase();
    if (MIME_TYPES[ext]) {
      res.setHeader('Content-Type', MIME_TYPES[ext]);
    }
    res.setHeader('Cache-Control', 'public, max-age=86400');
  }
}));

// Serve public static assets
app.use(express.static(PUBLIC_DIR, {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.html') || filePath.endsWith('.js') || filePath.endsWith('.css')) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  }
}));

function scanModels(dir, baseDir = dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...scanModels(fullPath, baseDir));
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (MODEL_EXTENSIONS.has(ext)) {
        const stat = fs.statSync(fullPath);
        const relPath = path.relative(baseDir, fullPath).split(path.sep).join('/');
        results.push({
          name: entry.name,
          path: relPath,
          url: `/models/${relPath.split('/').map(encodeURIComponent).join('/')}`,
          ext: ext.slice(1),
          sizeBytes: stat.size,
          updatedAt: stat.mtime.toISOString(),
        });
      }
    }
  }

  return results.sort((a, b) => a.path.localeCompare(b.path));
}

app.get('/api/models', (req, res) => {
  try {
    const models = scanModels(MODELS_DIR);
    res.json({
      count: models.length,
      models,
    });
  } catch (err) {
    console.error('Failed to scan models directory:', err);
    res.status(500).json({ error: 'Failed to scan models directory' });
  }
});

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: '3d',
    uptime: process.uptime(),
    timestamp: Date.now(),
  });
});

app.get('/viewer', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'viewer.html'));
});

app.get('*', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[3D Game] Server running on http://0.0.0.0:${PORT}`);
});
