import { useEffect, useState, useMemo, useRef } from 'react';
import {
  Smartphone,
  Copy,
  Check,
  Share2,
  X,
  QrCode,
  MessageCircle,
  Globe,
  Wifi,
  RefreshCw,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../../services/api';
import { useVoiceAssistant } from '../../context/VoiceAssistantContext';

const CUSTOM_PUBLIC_URL_KEY = 'imovies_custom_public_url';

const isLocalHostname = (hostname = '') => {
  const h = hostname.toLowerCase();
  return (
    !h ||
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '::1' ||
    h.endsWith('.local') ||
    /^10\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^169\.254\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(h)
  );
};

const isEphemeralTunnelHost = (hostname = '') =>
  /\.(trycloudflare\.com|lhr\.life|loca\.lt|ngrok-free\.app|ngrok\.io)$/i.test(hostname);

const isValidHttpUrl = (val = '') => {
  try {
    const parsed = new URL(val.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const readSavedCustomUrl = () => {
  try {
    const saved = localStorage.getItem(CUSTOM_PUBLIC_URL_KEY) || '';
    if (!saved || !isValidHttpUrl(saved)) return '';
    const { hostname } = new URL(saved);
    // Do not retain expired ephemeral tunnel URLs from old sessions
    if (isEphemeralTunnelHost(hostname)) {
      localStorage.removeItem(CUSTOM_PUBLIC_URL_KEY);
      return '';
    }
    return saved.replace(/\/+$/, '');
  } catch {
    return '';
  }
};

const ShareMobileModal = () => {
  const { shareModalOpen, setShareModalOpen } = useVoiceAssistant();
  const [netInfo, setNetInfo] = useState(null);
  const [copied, setCopied] = useState(false);
  const [linkMode, setLinkMode] = useState('auto'); // 'auto' | 'lan'
  const [customOrigin, setCustomOrigin] = useState(readSavedCustomUrl);
  const [editingCustom, setEditingCustom] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [startingTunnel, setStartingTunnel] = useState(false);
  const autoStartTriedRef = useRef(false);

  const browserIsPublic =
    typeof window !== 'undefined' && !isLocalHostname(window.location.hostname);
  const currentPath =
    typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '/';

  const activeBaseUrl = useMemo(() => {
    if (linkMode === 'lan' && netInfo?.lanUrl) {
      return netInfo.lanUrl;
    }
    if (browserIsPublic) {
      return window.location.origin;
    }
    if (netInfo?.publicUrl) {
      return netInfo.publicUrl;
    }
    if (customOrigin && isValidHttpUrl(customOrigin) && !isLocalHostname(new URL(customOrigin).hostname)) {
      return customOrigin.replace(/\/+$/, '');
    }
    return netInfo?.mobileUrl || netInfo?.lanUrl || window.location.origin;
  }, [linkMode, netInfo, browserIsPublic, customOrigin]);

  const shareUrl = `${activeBaseUrl.replace(/\/+$/, '')}${currentPath}`;
  const isPublicShare =
    linkMode !== 'lan' &&
    isValidHttpUrl(activeBaseUrl) &&
    !isLocalHostname(new URL(activeBaseUrl).hostname);
  const isTemporaryTunnel =
    isPublicShare && isEphemeralTunnelHost(new URL(activeBaseUrl).hostname);

  const fetchNetworkInfo = async (targetUrlOverride = '') => {
    setLoading(true);
    try {
      const params = {
        clientOrigin: window.location.origin,
      };
      if (targetUrlOverride) {
        params.target = targetUrlOverride;
      }
      const { data } = await api.get('/network-info', { params });
      setNetInfo(data);
      return data;
    } catch {
      return null;
    } finally {
      setLoading(false);
    }
  };

  const handleStartOrRotateTunnel = async (forceNew = false, silent = false) => {
    setStartingTunnel(true);
    try {
      const { data } = await api.post('/network-info/start-tunnel', {
        forceNew,
        clientOrigin: window.location.origin,
      });
      setNetInfo(data);
      setLinkMode('auto');
      if (!silent && data?.publicUrl) {
        toast.success(
          forceNew
            ? 'New any-network mobile link created!'
            : 'Any-network mobile link is ready!'
        );
      }
    } catch (err) {
      if (!silent) {
        toast.error(getErrorMessage(err, 'Could not start public link right now.'));
      }
    } finally {
      setStartingTunnel(false);
    }
  };

  useEffect(() => {
    if (!shareModalOpen) {
      autoStartTriedRef.current = false;
      return;
    }
    let mounted = true;
    (async () => {
      const info = await fetchNetworkInfo();
      if (
        mounted &&
        info &&
        !info.publicUrl &&
        !browserIsPublic &&
        info.localTunnelSupported &&
        !autoStartTriedRef.current
      ) {
        autoStartTriedRef.current = true;
        handleStartOrRotateTunnel(false, true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [shareModalOpen, browserIsPublic]);

  // Refresh QR image whenever the active shareUrl updates
  useEffect(() => {
    if (!shareModalOpen || !netInfo) return;
    if (netInfo.qrTarget === shareUrl) return;
    const timer = setTimeout(() => {
      fetchNetworkInfo(shareUrl);
    }, 150);
    return () => clearTimeout(timer);
  }, [shareModalOpen, shareUrl, netInfo]);

  if (!shareModalOpen) return null;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    toast.success(
      isPublicShare ? 'Any-network public mobile link copied!' : 'Same-Wi-Fi mobile link copied!'
    );
    setTimeout(() => setCopied(false), 2000);
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'IMovies — Book Movie Tickets',
          text: 'Open IMovies on your mobile phone to browse movies and book seats!',
          url: shareUrl,
        });
        return;
      } catch {
        // user cancelled or unsupported
      }
    }
    handleCopy();
  };

  const handleSaveCustomUrl = (e) => {
    e.preventDefault();
    const trimmed = customInput.trim().replace(/\/+$/, '');
    if (!trimmed) {
      localStorage.removeItem(CUSTOM_PUBLIC_URL_KEY);
      setCustomOrigin('');
      setEditingCustom(false);
      toast.info('Cleared custom public URL');
      return;
    }
    if (!isValidHttpUrl(trimmed)) {
      toast.error('Please enter a valid URL starting with https:// or http://');
      return;
    }
    localStorage.setItem(CUSTOM_PUBLIC_URL_KEY, trimmed);
    setCustomOrigin(trimmed);
    setLinkMode('auto');
    setEditingCustom(false);
    toast.success('Public link updated for any-network sharing!');
  };

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `Book movie tickets on IMovies: ${shareUrl}`
  )}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-rose-50 text-[#E11D48] flex items-center justify-center">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg text-slate-900">
                Open &amp; Share on Mobile
              </h2>
              <p className="text-xs text-slate-500">
                {isPublicShare
                  ? 'Works on ANY network (4G/5G mobile data & any Wi-Fi)'
                  : startingTunnel
                  ? 'Generating live any-network HTTPS link...'
                  : 'Currently using local Wi-Fi link'}
              </p>
            </div>
          </div>
          <button
            onClick={() => setShareModalOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Close share dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Network Scope Banner */}
        {isPublicShare ? (
          <div className="space-y-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Globe className="h-4 w-4 text-emerald-600 shrink-0" />
                {isTemporaryTunnel ? 'Any-Network Tunnel Active' : 'Permanent Public Link Active'}
              </span>
              <div className="flex items-center gap-2.5">
                {netInfo?.localTunnelSupported && !browserIsPublic && (
                  <button
                    type="button"
                    disabled={startingTunnel}
                    onClick={() => handleStartOrRotateTunnel(true)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#E11D48] hover:underline disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3 w-3 ${startingTunnel ? 'animate-spin' : ''}`} />
                    {startingTunnel ? 'Creating...' : 'New Link'}
                  </button>
                )}
                {netInfo?.lanUrl && !browserIsPublic && (
                  <button
                    type="button"
                    onClick={() => setLinkMode(linkMode === 'lan' ? 'auto' : 'lan')}
                    className="text-[11px] font-bold underline text-emerald-700 hover:text-emerald-900"
                  >
                    Switch to LAN
                  </button>
                )}
              </div>
            </div>
            {isTemporaryTunnel && (
              <p className="text-[11px] text-emerald-800 leading-relaxed">
                This live link works on any mobile 4G/5G or Wi-Fi while your PC is on. For a link
                that stays live even when your PC is shut down, host on Vercel + Render.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-2 px-3.5 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-bold">
                <Wifi className="h-4 w-4 text-amber-600 shrink-0" />
                {startingTunnel
                  ? 'Connecting Public Link...'
                  : `Same Wi-Fi Only (${netInfo?.lanIp || 'Local'})`}
              </span>
              <div className="flex items-center gap-2">
                {netInfo?.publicUrl && (
                  <button
                    type="button"
                    onClick={() => setLinkMode('auto')}
                    className="text-[11px] font-bold underline text-emerald-700"
                  >
                    Use Public Link
                  </button>
                )}
                <button
                  type="button"
                  disabled={startingTunnel || loading}
                  onClick={() =>
                    netInfo?.localTunnelSupported
                      ? handleStartOrRotateTunnel(true)
                      : fetchNetworkInfo()
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800 disabled:opacity-50"
                >
                  <Sparkles className={`h-3 w-3 ${startingTunnel ? 'animate-spin' : ''}`} />
                  {startingTunnel ? 'Starting...' : 'Get Any-Network Link'}
                </button>
              </div>
            </div>
            <p className="text-[11px] text-amber-800 leading-relaxed">
              Click <strong>Get Any-Network Link</strong> to generate an HTTPS link for 4G/5G phones,
              or paste your deployed <strong>Vercel</strong> URL below for 24/7 cloud access.
            </p>
          </div>
        )}

        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col items-center text-center space-y-2.5">
          {netInfo?.qrDataUrl && !startingTunnel ? (
            <img
              src={netInfo.qrDataUrl}
              alt="Scan to open IMovies on mobile"
              className="w-44 h-44 rounded-xl bg-white p-2 border border-slate-200 shadow-sm"
            />
          ) : (
            <div className="w-44 h-44 flex flex-col items-center justify-center text-slate-400 gap-2">
              <QrCode className="h-12 w-12 animate-pulse" />
              <span className="text-[11px] font-medium">
                {startingTunnel ? 'Preparing public QR...' : 'Loading QR...'}
              </span>
            </div>
          )}
          <p className="text-xs text-slate-600">
            {isPublicShare
              ? 'Scan this QR from any phone on 4G/5G or Wi-Fi to open IMovies.'
              : 'Point your mobile camera at the QR code on the same Wi-Fi.'}
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-semibold text-slate-600">
              {isPublicShare ? 'Any-Network Public Link' : 'Mobile / Shareable Link'}
            </label>
            {!browserIsPublic && (
              <button
                type="button"
                onClick={() => {
                  setCustomInput(customOrigin || netInfo?.publicUrl || '');
                  setEditingCustom((v) => !v);
                }}
                className="text-[11px] font-semibold text-[#E11D48] hover:underline"
              >
                {editingCustom ? 'Cancel' : 'Set Custom Vercel/Public URL'}
              </button>
            )}
          </div>

          {editingCustom && (
            <form onSubmit={handleSaveCustomUrl} className="flex gap-2">
              <input
                type="url"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                placeholder="https://your-app.vercel.app"
                className="flex-1 bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-xl bg-[#E11D48] text-white text-xs font-bold"
              >
                Apply
              </button>
            </form>
          )}

          <div className="flex gap-2">
            <input
              readOnly
              value={shareUrl}
              className="flex-1 bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-mono text-slate-800"
            />
            <a
              href={shareUrl}
              target="_blank"
              rel="noreferrer"
              className="px-2.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center"
              title="Open link in browser"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
            <button
              onClick={handleCopy}
              className="px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={handleNativeShare}
            className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl btn-primary-glow text-white text-xs font-bold"
          >
            <Share2 className="h-4 w-4" /> Share Link
          </button>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            <MessageCircle className="h-4 w-4" /> Send on WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
};

export default ShareMobileModal;
