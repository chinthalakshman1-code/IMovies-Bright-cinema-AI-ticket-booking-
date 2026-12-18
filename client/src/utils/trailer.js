export const extractYouTubeId = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      return parsed.pathname.split('/').filter(Boolean)[0] || null;
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (parsed.pathname === '/watch') {
        return parsed.searchParams.get('v');
      }
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live' || parts[0] === 'v') {
        return parts[1] || null;
      }
    }
  } catch {
    return null;
  }
  return null;
};

export const parseTrailerSource = (rawUrl, { noCookie = false } = {}) => {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { type: 'none', embedUrl: '', externalUrl: '' };
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { type: 'none', embedUrl: '', externalUrl: '' };
  }

  // Direct HTML5 video file
  if (/\.(mp4|webm|ogg|m4v)(\?.*)?$/i.test(trimmed)) {
    return {
      type: 'video',
      embedUrl: trimmed,
      externalUrl: trimmed,
    };
  }

  // Any YouTube URL (watch, share, shorts, live, embed)
  const ytId = extractYouTubeId(trimmed);
  if (ytId) {
    const domain = noCookie ? 'https://www.youtube-nocookie.com' : 'https://www.youtube.com';
    return {
      type: 'youtube',
      videoId: ytId,
      embedUrl: `${domain}/embed/${ytId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`,
      externalUrl: `https://www.youtube.com/watch?v=${ytId}`,
    };
  }

  // Vimeo URL
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'vimeo.com') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      if (id && /^\d+$/.test(id)) {
        return {
          type: 'iframe',
          embedUrl: `https://player.vimeo.com/video/${id}?autoplay=1`,
          externalUrl: trimmed,
        };
      }
    }
  } catch {
    // ignore
  }

  return {
    type: 'iframe',
    embedUrl: trimmed,
    externalUrl: trimmed,
  };
};
