import { useEffect, useState, useMemo } from 'react';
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
} from 'lucide-react';
import { toast } from 'sonner';
import api from '../../services/api';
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

const isValidHttpUrl = (val = '') => {
  try {
    const parsed = new URL(val.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const ShareMobileModal = () => {
  const { shareModalOpen, setShareModalOpen } = useVoiceAssistant();
  const [netInfo, setNetInfo] = useState(null);
  const [copied, setCopied] = useState(false);
  const [linkMode, setLinkMode] = useState('auto'); // 'auto' | 'lan'
  const [customOrigin, setCustomOrigin] = useState(
    () => localStorage.getItem(CUSTOM_PUBLIC_URL_KEY) || ''
  );
  const [editingCustom, setEditingCustom] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const [loading, setLoading] = useState(false);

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
    } catch {
      // ignore initial error
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!shareModalOpen) return;
    fetchNetworkInfo();
  }, [shareModalOpen]);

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
                  ? 'Works from ANY network (4G/5G mobile data & any Wi-Fi)'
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
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Globe className="h-4 w-4 text-emerald-600 shrink-0" />
              Any-Network Link Active
            </span>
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
        ) : (
          <div className="space-y-2 px-3.5 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-bold">
                <Wifi className="h-4 w-4 text-amber-600 shrink-0" />
                Same Wi-Fi Only ({netInfo?.lanIp || 'Local'})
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
                  onClick={() => fetchNetworkInfo()}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 hover:underline"
                  title="Check again for active public tunnel"
                >
                  <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>
            </div>
            <p className="text-[11px] text-amber-800 leading-relaxed">
              For access on mobile data / other networks, run{' '}
              <code className="px-1 py-0.5 rounded bg-amber-100 font-mono font-semibold">
                npm run dev:public
              </code>{' '}
              or open via your deployed Vercel URL.
            </p>
          </div>
        )}

        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col items-center text-center space-y-2.5">
          {netInfo?.qrDataUrl ? (
            <img
              src={netInfo.qrDataUrl}
              alt="Scan to open IMovies on mobile"
              className="w-44 h-44 rounded-xl bg-white p-2 border border-slate-200 shadow-sm"
            />
          ) : (
            <div className="w-44 h-44 flex items-center justify-center text-slate-400">
              <QrCode className="h-12 w-12 animate-pulse" />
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
                {editingCustom ? 'Cancel' : 'Set Custom Public URL'}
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
