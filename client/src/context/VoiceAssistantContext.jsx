import {
  createContext,
  useContext,
  useState,
  useRef,
  useCallback,
  useEffect,
} from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'sonner';
import api from '../services/api';
import { useCity } from './CityContext';

const VoiceAssistantContext = createContext(null);

const GENRE_KEYWORDS = [
  'action',
  'sci-fi',
  'scifi',
  'thriller',
  'drama',
  'romance',
  'comedy',
  'horror',
  'animation',
  'mystery',
  'adventure',
  'musical',
  'sports',
  'crime',
  'family',
];

const LANGUAGE_KEYWORDS = [
  'english',
  'hindi',
  'telugu',
  'tamil',
  'kannada',
  'malayalam',
  'marathi',
  'japanese',
];

const CITY_ALIASES = {
  bangalore: 'Bengaluru',
  bengalooru: 'Bengaluru',
  vizag: 'Visakhapatnam',
  visakha: 'Visakhapatnam',
  trivandrum: 'Thiruvananthapuram',
  cochin: 'Kochi',
  ernakulam: 'Kochi',
  bombay: 'Mumbai',
  calcutta: 'Kolkata',
  madras: 'Chennai',
  gurgaon: 'Gurugram',
  pondicherry: 'Puducherry',
  banaras: 'Varanasi',
  kashi: 'Varanasi',
  baroda: 'Vadodara',
  mysore: 'Mysuru',
  mangalore: 'Mangaluru',
  calicut: 'Kozhikode',
  'all india': 'All',
  everywhere: 'All',
};

const MOVIE_ALIASES = {
  'triple r': 'rrr',
  'r r r': 'rrr',
  doomsday: 'avengers doomsday',
};

const NUMBER_WORDS = {
  one: 1,
  won: 1,
  two: 2,
  to: 2,
  too: 2,
  three: 3,
  tree: 3,
  four: 4,
  for: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  ate: 8,
  nine: 9,
  ten: 10,
};

const SPOKEN_ROW_WORDS = {
  ay: 'A',
  eh: 'A',
  hey: 'A',
  bee: 'B',
  be: 'B',
  see: 'C',
  sea: 'C',
  dee: 'D',
  ee: 'E',
  ef: 'F',
  gee: 'G',
  aitch: 'H',
};

const normalizeSpeechForSeats = (text) => {
  let out = ` ${text.toLowerCase()} `;
  for (const [word, letter] of Object.entries(SPOKEN_ROW_WORDS)) {
    out = out.replace(new RegExp(`\\b${word}\\b`, 'gi'), letter);
  }
  for (const [word, digit] of Object.entries(NUMBER_WORDS)) {
    out = out.replace(new RegExp(`\\b([a-z])\\s+${word}\\b`, 'gi'), `$1${digit}`);
  }
  out = out.replace(/\b([a-z])\s+(\d{1,2})\b/gi, (_, l, d) => `${l.toUpperCase()}${d}`);
  return out;
};

const extractSeatCodes = (text) => {
  const normalized = normalizeSpeechForSeats(text).toUpperCase();
  const matches = normalized.match(/\b[A-Z]\d{1,2}\b/g);
  return matches ? [...new Set(matches)] : [];
};

const extractCount = (text) => {
  const digitMatch = text.match(/\b([1-9]|10)\b/);
  if (digitMatch) return Number(digitMatch[1]);
  for (const [word, val] of Object.entries(NUMBER_WORDS)) {
    if (new RegExp(`\\b${word}\\b`, 'i').test(text)) return val;
  }
  return 2;
};

const cleanAlphaNum = (str) =>
  String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const scoreMovieMatch = (movieTitle, query) => {
  const titleClean = cleanAlphaNum(movieTitle);
  let qClean = cleanAlphaNum(query);
  if (MOVIE_ALIASES[qClean]) qClean = MOVIE_ALIASES[qClean];
  if (!qClean) return 0;
  if (titleClean === qClean) return 100;
  if (titleClean.includes(qClean) || qClean.includes(titleClean)) return 90;

  const qTokens = qClean.split(' ').filter((t) => t.length >= 2);
  if (qTokens.length === 0) return 0;
  let hits = 0;
  for (const tok of qTokens) {
    if (titleClean.includes(tok)) hits++;
  }
  return hits > 0 ? Math.round((hits / qTokens.length) * 80) : 0;
};

export const VoiceAssistantProvider = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { cities, selectedCity, selectCity } = useCity();

  const [isOpen, setIsOpen] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [lastReply, setLastReply] = useState(
    'Hi! Tap the mic or a command below — e.g. "Book Eclipse of Chronos", "Switch city to Mumbai", "Select 2 Gold seats", or "Share mobile link".'
  );
  const [history, setHistory] = useState([]);
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState(true);
  const [shareModalOpen, setShareModalOpen] = useState(false);

  const recognitionRef = useRef(null);
  const recognitionSessionRef = useRef(0);
  const latestTranscriptRef = useRef('');
  const silenceTimerRef = useRef(null);
  const startDelayTimerRef = useRef(null);
  const pageHandlersRef = useRef({});
  const cachedMoviesRef = useRef([]);

  const refreshMovieCache = useCallback(async () => {
    try {
      const { data } = await api.get('/movies?limit=100&status=all');
      cachedMoviesRef.current = data.movies || [];
    } catch {
      // ignore
    }
    return cachedMoviesRef.current;
  }, []);

  useEffect(() => {
    refreshMovieCache();
  }, [refreshMovieCache]);

  const findBestMovie = useCallback(
    async (query) => {
      const searchCache = (list) => {
        let best = null;
        let bestScore = 0;
        for (const m of list) {
          const sc = scoreMovieMatch(m.title, query);
          if (sc > bestScore) {
            bestScore = sc;
            best = m;
          }
        }
        return bestScore >= 40 ? best : null;
      };

      let found = searchCache(cachedMoviesRef.current);
      if (!found) {
        const fresh = await refreshMovieCache();
        found = searchCache(fresh);
      }
      return found;
    },
    [refreshMovieCache]
  );

  const findCityInText = useCallback(
    (lowerText) => {
      for (const [alias, canonical] of Object.entries(CITY_ALIASES)) {
        if (new RegExp(`\\b${alias}\\b`, 'i').test(lowerText)) {
          return canonical;
        }
      }
      // Sort longest city names first so "Visakhapatnam" matches cleanly
      const sorted = [...cities].sort((a, b) => b.name.length - a.name.length);
      const exact = sorted.find((c) =>
        new RegExp(`\\b${c.name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(
          lowerText
        )
      );
      return exact ? exact.name : null;
    },
    [cities]
  );

  const speak = useCallback(
    (message) => {
      setLastReply(message);
      if (voiceOutputEnabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(message);
          utterance.lang = 'en-IN';
          utterance.rate = 1.08;
          utterance.pitch = 1.0;
          window.speechSynthesis.speak(utterance);
        } catch {
          // ignore speech synthesis issues
        }
      }
    },
    [voiceOutputEnabled]
  );

  const registerPageHandler = useCallback((key, handler) => {
    pageHandlersRef.current[key] = handler;
    return () => {
      if (pageHandlersRef.current[key] === handler) {
        delete pageHandlersRef.current[key];
      }
    };
  }, []);

  const executeCommand = useCallback(
    async (rawInput) => {
      const text = String(rawInput || '').trim();
      if (!text) return;

      const lower = text.toLowerCase();
      let reply = '';

      const pushHistory = (userText, botText) => {
        setHistory((prev) =>
          [{ user: userText, bot: botText, id: Date.now() }, ...prev].slice(0, 6)
        );
      };

      try {
        // 0. Open mobile share link modal
        if (/(share link|open on mobile|mobile link|qr link|send link)/i.test(lower)) {
          setShareModalOpen(true);
          reply = 'Opened mobile share link and QR code.';
          speak(reply);
          pushHistory(text, reply);
          return;
        }

        // 1. Payment Page commands
        if (pageHandlersRef.current.payment) {
          const payReply = await pageHandlersRef.current.payment({ text: lower });
          if (payReply) {
            speak(payReply);
            pushHistory(text, payReply);
            return;
          }
        }

        // 2. Seat Selection commands when on SeatSelection page
        if (pageHandlersRef.current.seats) {
          const seatHandler = pageHandlersRef.current.seats;

          if (/(lock seats|proceed|continue|confirm seats|book selected|next step|pay|done)/i.test(lower)) {
            reply = await seatHandler({ action: 'proceed' });
            speak(reply);
            pushHistory(text, reply);
            return;
          }

          if (/(clear|deselect all|reset seats|unselect all)/i.test(lower)) {
            reply = await seatHandler({ action: 'clear' });
            speak(reply);
            pushHistory(text, reply);
            return;
          }

          const explicitSeats = extractSeatCodes(text);
          if (explicitSeats.length > 0) {
            const isRemove = /(deselect|remove|unselect|drop|cancel)/i.test(lower);
            reply = await seatHandler({
              action: isRemove ? 'deselect' : 'select_explicit',
              seats: explicitSeats,
            });
            speak(reply);
            pushHistory(text, reply);
            return;
          }

          if (/(platinum|gold|silver|best|seat|seats|ticket|tickets)/i.test(lower)) {
            const count = extractCount(lower);
            let category = null;
            if (/platinum/i.test(lower)) category = 'Platinum';
            else if (/gold/i.test(lower)) category = 'Gold';
            else if (/silver/i.test(lower)) category = 'Silver';

            reply = await seatHandler({
              action: 'select_smart',
              count,
              category,
            });
            speak(reply);
            pushHistory(text, reply);
            return;
          }
        }

        // 3. Show Selection commands when on ShowSelection page
        if (
          pageHandlersRef.current.shows &&
          /(show|showtime|imax|2d|3d|4dx|pm|am|morning|afternoon|evening|night|first|next|tomorrow|today)/i.test(
            lower
          )
        ) {
          const showReply = await pageHandlersRef.current.shows({ text: lower });
          if (showReply) {
            speak(showReply);
            pushHistory(text, showReply);
            return;
          }
        }

        // 4. Booking Summary commands when on BookingSummary page
        if (pageHandlersRef.current.summary) {
          const summaryHandler = pageHandlersRef.current.summary;
          if (/remove coupon/i.test(lower)) {
            reply = await summaryHandler({ action: 'remove_coupon' });
            speak(reply);
            pushHistory(text, reply);
            return;
          }
          const couponMatch = lower.match(/(?:apply|use)(?:\s+coupon|\s+code)?\s+([a-z0-9]+)/i);
          if (couponMatch) {
            reply = await summaryHandler({
              action: 'apply_coupon',
              code: couponMatch[1].toUpperCase(),
            });
            speak(reply);
            pushHistory(text, reply);
            return;
          }
          if (/(proceed|pay now|open payment|open qr|my qr|checkout|confirm)/i.test(lower)) {
            reply = await summaryHandler({ action: 'proceed' });
            speak(reply);
            pushHistory(text, reply);
            return;
          }
          if (/(read summary|booking summary|how much|total)/i.test(lower)) {
            reply = await summaryHandler({ action: 'read' });
            speak(reply);
            pushHistory(text, reply);
            return;
          }
        }

        // 5. City / Location Selection (works even if user says "Switch to Kochi" or "Location Mumbai" or just a city name)
        const matchedCity = findCityInText(lower);
        const isPureCityOrSwitch =
          matchedCity &&
          (/(city|location|switch|change|set|in\s|to\s|theatres|cinemas)/i.test(lower) ||
            cleanAlphaNum(lower) === cleanAlphaNum(matchedCity));

        if (isPureCityOrSwitch) {
          await selectCity(matchedCity);
          reply = `Location updated to ${matchedCity === 'All' ? 'All India' : matchedCity}.`;
          toast.success(reply);
          speak(reply);
          pushHistory(text, reply);
          if (/(theatres|cinemas)/i.test(lower)) {
            navigate('/theatres');
          }
          return;
        }

        // 6. Fast All-in-One or Direct Movie Booking:
        const bookMatch = lower.match(/(?:book|reserve|tickets?\s+for|watch|play)\s+(.+)/i);
        if (bookMatch && !/(my bookings|booking history)/i.test(lower)) {
          const isTrailerReq = /trailer/i.test(lower);
          const rawClause = bookMatch[1]
            .replace(/\b(movie|movies|tickets?|please|now|for|me|seats?|trailer|official)\b/gi, ' ')
            .replace(/\b(platinum|gold|silver)\b/gi, ' ')
            .replace(/\b([1-9]|10|one|two|three|four|five|six|seven|eight|nine|ten)\b/gi, ' ')
            .replace(/\s+/g, ' ')
            .trim();

          const requestedSeats = /(platinum|gold|silver|seat|seats)/i.test(lower);
          const count = requestedSeats ? extractCount(lower) : 0;
          const cat = /platinum/i.test(lower)
            ? 'Platinum'
            : /gold/i.test(lower)
            ? 'Gold'
            : /silver/i.test(lower)
            ? 'Silver'
            : '';

          const found = rawClause ? await findBestMovie(rawClause) : null;
          if (found) {
            if (isTrailerReq) {
              reply = `Opening ${found.title} details and trailer.`;
              speak(reply);
              pushHistory(text, reply);
              navigate(`/movies/${found.slug || found._id}?playTrailer=1`);
              return;
            }

            if (count > 0) {
              const cityQuery = selectedCity === 'All' ? '' : `&city=${encodeURIComponent(selectedCity)}`;
              const showsRes = await api.get(`/shows?movieId=${found._id}${cityQuery}`);
              const nextShow = (showsRes.data.shows || [])[0];
              if (nextShow) {
                const qs = new URLSearchParams({
                  voiceSeats: String(count),
                  ...(cat ? { voiceCat: cat } : {}),
                });
                reply = `Opening ${found.title} seats and picking ${count} ${cat || 'best'} seats.`;
                toast.success(reply);
                speak(reply);
                pushHistory(text, reply);
                navigate(`/shows/${nextShow._id}/seats?${qs.toString()}`);
                return;
              }
            }

            reply = `Opening showtimes for ${found.title}.`;
            toast.success(reply);
            speak(reply);
            pushHistory(text, reply);
            navigate(`/movies/${found.slug || found._id}/shows`);
            return;
          }

          if (rawClause) {
            reply = `Searching movies for "${rawClause}".`;
            speak(reply);
            pushHistory(text, reply);
            navigate(`/movies?search=${encodeURIComponent(rawClause)}`);
            return;
          }
        }

        // 7. Search, Genre, or Language filtering
        const searchMatch = lower.match(/(?:search|find|look up)(?:\s+for)?\s+(.+)/i);
        if (searchMatch) {
          const query = searchMatch[1].replace(/\b(movies?|films?)\b/gi, '').trim();
          reply = `Searching IMovies for ${query}.`;
          speak(reply);
          pushHistory(text, reply);
          navigate(`/movies?search=${encodeURIComponent(query)}`);
          return;
        }

        const matchedGenre = GENRE_KEYWORDS.find((g) => lower.includes(g));
        if (matchedGenre) {
          const formatted =
            matchedGenre === 'scifi' || matchedGenre === 'sci-fi'
              ? 'Sci-Fi'
              : matchedGenre.charAt(0).toUpperCase() + matchedGenre.slice(1);
          reply = `Showing ${formatted} movies.`;
          speak(reply);
          pushHistory(text, reply);
          navigate(`/movies?genre=${encodeURIComponent(formatted)}`);
          return;
        }

        const matchedLang = LANGUAGE_KEYWORDS.find((l) => lower.includes(l));
        if (matchedLang) {
          const formatted = matchedLang.charAt(0).toUpperCase() + matchedLang.slice(1);
          reply = `Showing ${formatted} movies.`;
          speak(reply);
          pushHistory(text, reply);
          navigate(`/movies?language=${encodeURIComponent(formatted)}`);
          return;
        }

        // 8. Movie Details contextual book/trailer command
        if (pageHandlersRef.current.movieDetails && /(book|showtimes|tickets|trailer)/i.test(lower)) {
          reply = await pageHandlersRef.current.movieDetails({ text: lower });
          speak(reply);
          pushHistory(text, reply);
          return;
        }

        // 9. General Navigation
        if (/(go home|home page|homepage|\bhome\b)/i.test(lower)) {
          reply = 'Opening IMovies Home.';
          navigate('/');
        } else if (/(coming soon|upcoming)/i.test(lower)) {
          reply = 'Showing upcoming movies.';
          navigate('/movies?status=coming_soon');
        } else if (/(now showing|browse movies|all movies|show movies|\bmovies\b)/i.test(lower)) {
          reply = 'Opening Movies catalog.';
          navigate('/movies');
        } else if (/(theatres|theaters|cinemas)/i.test(lower)) {
          reply = `Showing theatres in ${selectedCity === 'All' ? 'India' : selectedCity}.`;
          navigate('/theatres');
        } else if (/(my bookings|tickets|history|bookings)/i.test(lower)) {
          reply = 'Opening your bookings.';
          navigate('/dashboard/bookings');
        } else if (/(profile|saved movies)/i.test(lower)) {
          reply = 'Opening your profile.';
          navigate('/dashboard/profile');
        } else if (/(settings|account)/i.test(lower)) {
          reply = 'Opening account settings.';
          navigate('/dashboard/settings');
        } else if (/(admin|dashboard)/i.test(lower)) {
          reply = 'Opening Admin portal.';
          navigate('/admin');
        } else if (/(cities|select city|locations|all locations)/i.test(lower)) {
          reply = 'Opening All India locations.';
          navigate('/cities');
        } else if (/(login|sign in)/i.test(lower)) {
          reply = 'Opening sign in page.';
          navigate('/login');
        } else if (/(help|what can you do|commands)/i.test(lower)) {
          reply =
            'Say: "Book Eclipse of Chronos", "Book 2 Gold seats for RRR", "Switch city to Kochi", "Select A1 and A2", or "Share mobile link".';
        } else {
          // Last-ditch fuzzy movie match if user simply spoke a movie title
          const maybeMovie = await findBestMovie(lower);
          if (maybeMovie) {
            reply = `Opening showtimes for ${maybeMovie.title}.`;
            navigate(`/movies/${maybeMovie.slug || maybeMovie._id}/shows`);
          } else {
            reply = `I heard "${text}". Try "Book Eclipse of Chronos", "Switch city to Mumbai", or "Select 2 Gold seats".`;
          }
        }

        speak(reply);
        pushHistory(text, reply);
      } catch (err) {
        const msg = err?.message || 'Could not complete command.';
        speak(msg);
        toast.error(msg);
      }
    },
    [findBestMovie, findCityInText, navigate, selectCity, selectedCity, speak]
  );

  const stopListening = useCallback((runPending = false) => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (startDelayTimerRef.current) {
      clearTimeout(startDelayTimerRef.current);
      startDelayTimerRef.current = null;
    }
    const pending = latestTranscriptRef.current.trim();
    const rec = recognitionRef.current;

    if (!runPending) {
      recognitionSessionRef.current += 1;
      latestTranscriptRef.current = '';
    }

    if (rec) {
      try {
        if (runPending) rec.stop();
        else rec.abort();
      } catch {
        // ignore
      }
      if (!runPending) recognitionRef.current = null;
    }
    setIsListening(false);

    if (runPending && pending) {
      latestTranscriptRef.current = '';
      recognitionSessionRef.current += 1;
      recognitionRef.current = null;
      executeCommand(pending);
    }
  }, [executeCommand]);

  const startListening = useCallback(() => {
    setIsOpen(true);

    const SpeechRecognition =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRecognition) {
      const msg =
        'Voice microphone is not supported in this browser. Type or tap any quick command below!';
      setLastReply(msg);
      toast.info(msg);
      return;
    }

    const isLocalhost =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (!window.isSecureContext && !isLocalhost) {
      const msg =
        'Mobile browsers restrict microphone on HTTP LAN links. Tap any quick command or type below!';
      setLastReply(msg);
      toast.info(msg);
      return;
    }

    if (isListening) {
      stopListening(true);
      return;
    }

    // Cancel any ongoing AI speech so mic doesn't record speaker echo
    const wasSpeaking =
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      window.speechSynthesis.speaking;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }

    stopListening(false);
    setTranscript('');
    latestTranscriptRef.current = '';

    const sessionId = ++recognitionSessionRef.current;

    const launchRecognition = () => {
      if (sessionId !== recognitionSessionRef.current) return;

      const recognition = new SpeechRecognition();
      recognition.lang = 'en-IN';
      recognition.interimResults = true;
      recognition.maxAlternatives = 3;
      recognition.continuous = true;

      let handledFinal = false;

      const finalize = (spoken) => {
        if (handledFinal || sessionId !== recognitionSessionRef.current) return;
        const clean = String(spoken || '').trim();
        if (!clean) return;
        handledFinal = true;
        latestTranscriptRef.current = '';
        if (silenceTimerRef.current) {
          clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = null;
        }
        try {
          recognition.stop();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
        setIsListening(false);
        executeCommand(clean);
      };

      recognition.onstart = () => {
        if (sessionId !== recognitionSessionRef.current) return;
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        if (sessionId !== recognitionSessionRef.current || handledFinal) return;

        let combined = '';
        let hasFinal = false;
        for (let i = 0; i < event.results.length; i++) {
          combined += event.results[i][0].transcript;
          if (event.results[i].isFinal) hasFinal = true;
        }

        const trimmed = combined.trim();
        latestTranscriptRef.current = trimmed;
        setTranscript(trimmed);

        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);

        if (hasFinal && trimmed) {
          finalize(trimmed);
        } else if (trimmed) {
          // Auto-commit after 1.15s of silence even if browser delays isFinal
          silenceTimerRef.current = setTimeout(() => {
            finalize(latestTranscriptRef.current);
          }, 1150);
        }
      };

      recognition.onerror = (event) => {
        if (sessionId !== recognitionSessionRef.current) return;
        if (silenceTimerRef.current) {
          clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = null;
        }
        setIsListening(false);
        recognitionRef.current = null;
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          const msg = 'Microphone permission denied. Allow mic access in browser settings or type below.';
          setLastReply(msg);
          toast.error(msg);
        } else if (event.error === 'audio-capture') {
          const msg = 'No microphone detected. Please check your audio device or type your command.';
          setLastReply(msg);
          toast.error(msg);
        } else if (event.error === 'no-speech') {
          setLastReply('Didn’t catch any audio. Tap the mic and speak clearly, or tap a chip.');
        } else if (event.error !== 'aborted') {
          setLastReply(`Voice error (${event.error}). You can type or tap commands below.`);
        }
      };

      recognition.onend = () => {
        if (sessionId !== recognitionSessionRef.current) return;
        if (silenceTimerRef.current) {
          clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = null;
        }
        setIsListening(false);
        recognitionRef.current = null;
        if (!handledFinal && latestTranscriptRef.current.trim()) {
          finalize(latestTranscriptRef.current);
        }
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch {
        setIsListening(false);
        recognitionRef.current = null;
      }
    };

    if (wasSpeaking) {
      startDelayTimerRef.current = setTimeout(launchRecognition, 220);
    } else {
      launchRecognition();
    }
  }, [executeCommand, isListening, stopListening]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        startListening();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [startListening]);

  const getSuggestedPrompts = useCallback(() => {
    if (location.pathname.includes('/seats')) {
      return [
        'Select 2 Gold seats',
        'Select A1 and A2',
        'Select 3 Platinum seats',
        'Clear seats',
        'Lock seats and proceed',
      ];
    }
    if (location.pathname.includes('/shows')) {
      return ['Book first show', 'Select 6 PM show', 'Select IMAX show'];
    }
    if (location.pathname.includes('/booking/summary')) {
      return ['Apply coupon WELCOME20', 'Read booking summary', 'Proceed to payment'];
    }
    if (location.pathname.includes('/payment')) {
      return ['Copy UPI ID', 'Open UPI app', 'Cancel payment'];
    }
    return [
      'Book Eclipse of Chronos',
      'Book 2 Gold seats for RRR',
      'Switch city to Kochi',
      'Show Action movies',
      'Share mobile link',
    ];
  }, [location.pathname]);

  return (
    <VoiceAssistantContext.Provider
      value={{
        isOpen,
        setIsOpen,
        isListening,
        transcript,
        lastReply,
        history,
        voiceOutputEnabled,
        setVoiceOutputEnabled,
        shareModalOpen,
        setShareModalOpen,
        startListening,
        stopListening,
        executeCommand,
        registerPageHandler,
        getSuggestedPrompts,
      }}
    >
      {children}
    </VoiceAssistantContext.Provider>
  );
};

export const useVoiceAssistant = () => {
  const ctx = useContext(VoiceAssistantContext);
  if (!ctx) throw new Error('useVoiceAssistant must be used inside VoiceAssistantProvider');
  return ctx;
};
