const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const TARGET_PORT = process.env.CLIENT_PORT || 5173;
const TARGET_URL = `http://127.0.0.1:${TARGET_PORT}`;
const TUNNEL_FILE = path.resolve(__dirname, '../.tunnel-url.json');

const removeTunnelFile = () => {
  try {
    if (fs.existsSync(TUNNEL_FILE)) {
      fs.unlinkSync(TUNNEL_FILE);
    }
  } catch {
    // ignore cleanup errors
  }
};

const writeTunnelUrl = (url) => {
  try {
    fs.writeFileSync(
      TUNNEL_FILE,
      JSON.stringify(
        { publicUrl: url, pid: process.pid, updatedAt: new Date().toISOString() },
        null,
        2
      ),
      'utf8'
    );
  } catch (err) {
    console.error('[TUNNEL] Failed to write tunnel URL file:', err.message);
  }
};

let activeStopper = null;
let shuttingDown = false;
let currentUrl = '';

const announceUrl = (rawUrl) => {
  const publicUrl = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!publicUrl || /admin\.localhost\.run/i.test(publicUrl) || publicUrl === currentUrl) {
    return;
  }
  currentUrl = publicUrl;
  writeTunnelUrl(publicUrl);
  console.log(`\n==================================================`);
  console.log(`[TUNNEL] Any-Network Mobile URL: ${publicUrl}`);
  console.log(`Works on ANY network (4G/5G mobile data & any Wi-Fi)`);
  console.log(`==================================================\n`);
};

const startSshFallback = () => {
  if (shuttingDown) return;
  console.log(`[TUNNEL] Opening SSH fallback tunnel to ${TARGET_URL} ...`);
  const child = spawn(
    'ssh',
    [
      '-T',
      '-o',
      'StrictHostKeyChecking=no',
      '-o',
      'ServerAliveInterval=30',
      '-o',
      'ServerAliveCountMax=3',
      '-o',
      'ExitOnForwardFailure=yes',
      '-R',
      `80:127.0.0.1:${TARGET_PORT}`,
      'nokey@localhost.run',
    ],
    { stdio: ['pipe', 'pipe', 'pipe'] }
  );

  activeStopper = () => {
    if (!child.killed) child.kill('SIGTERM');
  };

  const handleOutput = (chunk) => {
    const text = chunk.toString('utf8');
    const match =
      text.match(/tunneled with tls termination,\s*(https:\/\/[^\s]+)/i) ||
      text.match(/(https:\/\/[a-z0-9.-]+\.lhr\.life)/i);
    if (match && match[1]) {
      announceUrl(match[1]);
    }
  };

  child.stdout.on('data', handleOutput);
  child.stderr.on('data', handleOutput);

  child.on('close', () => {
    removeTunnelFile();
    currentUrl = '';
    if (!shuttingDown) {
      setTimeout(startTunnel, 4000);
    }
  });
};

const startCloudflareTunnel = async () => {
  const cfPath = require.resolve('cloudflared', {
    paths: [path.resolve(__dirname, '../..'), path.resolve(__dirname, '..')],
  });
  const { Tunnel, bin, install } = require(cfPath);

  if (!fs.existsSync(bin)) {
    console.log('[TUNNEL] Downloading Cloudflare Quick Tunnel binary (one-time setup)...');
    await install(bin);
  }

  console.log(`[TUNNEL] Opening Cloudflare Quick Tunnel to ${TARGET_URL} ...`);
  const tunnel = Tunnel.quick(TARGET_URL);

  activeStopper = () => {
    try {
      tunnel.stop();
    } catch {
      // ignore stop errors
    }
  };

  tunnel.on('url', (url) => {
    announceUrl(url);
  });

  tunnel.on('error', (err) => {
    console.error('[TUNNEL] Cloudflare tunnel error:', err.message);
  });

  tunnel.on('exit', (code) => {
    removeTunnelFile();
    currentUrl = '';
    if (!shuttingDown) {
      console.log(`[TUNNEL] Cloudflare tunnel exited (code ${code}). Reconnecting in 4s...`);
      setTimeout(startTunnel, 4000);
    }
  });
};

const startTunnel = async () => {
  if (shuttingDown) return;
  try {
    await startCloudflareTunnel();
  } catch (err) {
    console.warn(`[TUNNEL] Cloudflare unavailable (${err.message}), falling back to SSH tunnel.`);
    startSshFallback();
  }
};

const cleanup = () => {
  shuttingDown = true;
  removeTunnelFile();
  if (activeStopper) activeStopper();
  process.exit(0);
};

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
process.on('exit', removeTunnelFile);

startTunnel();
