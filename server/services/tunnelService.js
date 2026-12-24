const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const env = require('../config/env');

const TARGET_PORT = process.env.CLIENT_PORT || 5173;
const TARGET_URL = `http://127.0.0.1:${TARGET_PORT}`;
const TUNNEL_FILE = path.resolve(__dirname, '../.tunnel-url.json');

let activeStopper = null;
let activeUrl = '';
let activeChildPid = null;
let startingPromise = null;
let shuttingDown = false;

const isValidHttpUrl = (value) => {
  if (!value || typeof value !== 'string') return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const isProcessAlive = (pid) => {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err?.code === 'EPERM';
  }
};

const isLocalDevEnvironment = () =>
  env.nodeEnv === 'development' &&
  !process.env.RENDER &&
  !process.env.VERCEL &&
  !process.env.RAILWAY_ENVIRONMENT &&
  !process.env.FLY_APP_NAME;

const removeTunnelFile = () => {
  try {
    if (fs.existsSync(TUNNEL_FILE)) {
      fs.unlinkSync(TUNNEL_FILE);
    }
  } catch {
    // ignore cleanup errors
  }
};

const writeTunnelFile = (url, pid) => {
  try {
    fs.writeFileSync(
      TUNNEL_FILE,
      JSON.stringify(
        {
          publicUrl: url,
          pid: pid || process.pid,
          updatedAt: new Date().toISOString(),
        },
        null,
        2
      ),
      'utf8'
    );
  } catch (err) {
    console.error('[TUNNEL] Failed to write tunnel file:', err.message);
  }
};

const readActiveTunnelInfo = () => {
  try {
    if (!fs.existsSync(TUNNEL_FILE)) return null;
    const raw = JSON.parse(fs.readFileSync(TUNNEL_FILE, 'utf8'));
    const url = isValidHttpUrl(raw?.publicUrl) ? raw.publicUrl.trim().replace(/\/+$/, '') : '';
    const pid = Number.parseInt(raw?.pid, 10);

    if (!url || !isProcessAlive(pid)) {
      removeTunnelFile();
      return null;
    }

    return {
      publicUrl: url,
      pid,
      updatedAt: raw.updatedAt || null,
    };
  } catch {
    removeTunnelFile();
    return null;
  }
};

const readActiveTunnelUrl = () => {
  if (activeUrl && activeStopper) {
    return activeUrl;
  }
  const info = readActiveTunnelInfo();
  return info?.publicUrl || '';
};

const stopTunnel = () => {
  if (activeStopper) {
    try {
      activeStopper();
    } catch {
      // ignore stop errors
    }
    activeStopper = null;
  }
  if (activeChildPid && isProcessAlive(activeChildPid)) {
    try {
      process.kill(activeChildPid, 'SIGTERM');
    } catch {
      // ignore
    }
  }
  const info = readActiveTunnelInfo();
  if (info?.pid && info.pid !== process.pid && isProcessAlive(info.pid)) {
    try {
      process.kill(info.pid, 'SIGTERM');
    } catch {
      // ignore
    }
  }
  activeUrl = '';
  activeChildPid = null;
  removeTunnelFile();
};

const startCloudflareInProcess = () =>
  new Promise((resolve, reject) => {
    let settled = false;
    const finish = (fn, val) => {
      if (settled) return;
      settled = true;
      fn(val);
    };

    const timeout = setTimeout(() => {
      finish(reject, new Error('Timed out waiting for Cloudflare Quick Tunnel URL'));
    }, 22000);

    (async () => {
      try {
        const cfPath = require.resolve('cloudflared', {
          paths: [path.resolve(__dirname, '../..'), path.resolve(__dirname, '..')],
        });
        const { Tunnel, bin, install } = require(cfPath);

        if (!fs.existsSync(bin)) {
          console.log('[TUNNEL] Installing cloudflared binary (one-time setup)...');
          await install(bin);
        }

        if (shuttingDown) {
          clearTimeout(timeout);
          return finish(reject, new Error('Server shutting down'));
        }

        console.log(`[TUNNEL] Opening any-network HTTPS tunnel to ${TARGET_URL} ...`);
        const tunnel = Tunnel.quick(TARGET_URL);
        activeChildPid = tunnel.process?.pid || null;

        activeStopper = () => {
          try {
            tunnel.stop();
          } catch {
            // ignore
          }
        };

        tunnel.on('url', (url) => {
          const clean = String(url || '').trim().replace(/\/+$/, '');
          if (!isValidHttpUrl(clean)) return;
          activeUrl = clean;
          activeChildPid = tunnel.process?.pid || process.pid;
          writeTunnelFile(clean, activeChildPid);
          clearTimeout(timeout);
          console.log(`[TUNNEL] Live Any-Network Mobile URL: ${clean}`);
          finish(resolve, clean);
        });

        tunnel.on('error', (err) => {
          clearTimeout(timeout);
          finish(reject, err);
        });

        tunnel.on('exit', () => {
          activeUrl = '';
          activeStopper = null;
          activeChildPid = null;
          removeTunnelFile();
          clearTimeout(timeout);
          finish(reject, new Error('Tunnel exited before providing a public URL'));
        });
      } catch (err) {
        clearTimeout(timeout);
        finish(reject, err);
      }
    })();
  });

const startSshFallbackInProcess = () =>
  new Promise((resolve, reject) => {
    let settled = false;
    const finish = (fn, val) => {
      if (settled) return;
      settled = true;
      fn(val);
    };

    const timeout = setTimeout(() => {
      finish(reject, new Error('Timed out waiting for SSH fallback tunnel URL'));
    }, 18000);

    try {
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

      activeChildPid = child.pid || null;
      activeStopper = () => {
        if (!child.killed) child.kill('SIGTERM');
      };

      const onData = (chunk) => {
        const text = chunk.toString('utf8');
        const match =
          text.match(/tunneled with tls termination,\s*(https:\/\/[^\s]+)/i) ||
          text.match(/(https:\/\/[a-z0-9.-]+\.lhr\.life)/i);
        if (match && match[1]) {
          const clean = match[1].trim().replace(/\/+$/, '');
          if (!/admin\.localhost\.run/i.test(clean) && isValidHttpUrl(clean)) {
            activeUrl = clean;
            writeTunnelFile(clean, child.pid || process.pid);
            clearTimeout(timeout);
            console.log(`[TUNNEL] Live Any-Network Fallback URL: ${clean}`);
            finish(resolve, clean);
          }
        }
      };

      child.stdout.on('data', onData);
      child.stderr.on('data', onData);

      child.on('error', (err) => {
        clearTimeout(timeout);
        finish(reject, err);
      });

      child.on('close', () => {
        activeUrl = '';
        activeStopper = null;
        activeChildPid = null;
        removeTunnelFile();
        clearTimeout(timeout);
        finish(reject, new Error('SSH tunnel closed'));
      });
    } catch (err) {
      clearTimeout(timeout);
      finish(reject, err);
    }
  });

const ensurePublicTunnel = async ({ forceNew = false, waitForUrlMs = 22000 } = {}) => {
  if (!isLocalDevEnvironment()) {
    return { supported: false, publicUrl: '' };
  }

  if (forceNew) {
    stopTunnel();
    startingPromise = null;
  } else {
    const existing = readActiveTunnelUrl();
    if (existing) {
      return { supported: true, publicUrl: existing };
    }
  }

  if (!startingPromise) {
    startingPromise = (async () => {
      try {
        return await startCloudflareInProcess();
      } catch (cfErr) {
        console.warn('[TUNNEL] Cloudflare Quick Tunnel failed, trying SSH fallback:', cfErr.message);
        return await startSshFallbackInProcess();
      } finally {
        startingPromise = null;
      }
    })();
  }

  if (waitForUrlMs <= 0) {
    startingPromise.catch(() => {});
    return { supported: true, publicUrl: readActiveTunnelUrl(), starting: true };
  }

  const publicUrl = await Promise.race([
    startingPromise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Tunnel startup timed out')), waitForUrlMs)
    ),
  ]);

  return { supported: true, publicUrl };
};

const cleanupOnExit = () => {
  shuttingDown = true;
  if (activeStopper) {
    stopTunnel();
  }
};

module.exports = {
  isValidHttpUrl,
  isLocalDevEnvironment,
  readActiveTunnelInfo,
  readActiveTunnelUrl,
  ensurePublicTunnel,
  stopTunnel,
  cleanupOnExit,
};
