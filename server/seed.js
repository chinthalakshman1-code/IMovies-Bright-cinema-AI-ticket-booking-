const dayjs = require('dayjs');
const env = require('./config/env');
const connectDB = require('./config/db');
const User = require('./models/User');
const City = require('./models/City');
const Movie = require('./models/Movie');
const Theatre = require('./models/Theatre');
const Screen = require('./models/Screen');
const Show = require('./models/Show');
const Coupon = require('./models/Coupon');
const Booking = require('./models/Booking');
const Payment = require('./models/Payment');
const Settings = require('./models/Settings');
const { buildSeatLayout } = require('./utils/seatLayout');
const { createSignedQRToken } = require('./utils/tokens');

const CITIES = [
  // Popular Metros & Major Hubs
  { name: 'Hyderabad', state: 'Telangana', isPopular: true },
  { name: 'Bengaluru', state: 'Karnataka', isPopular: true },
  { name: 'Chennai', state: 'Tamil Nadu', isPopular: true },
  { name: 'Mumbai', state: 'Maharashtra', isPopular: true },
  { name: 'Delhi', state: 'Delhi NCR', isPopular: true },
  { name: 'Kolkata', state: 'West Bengal', isPopular: true },
  { name: 'Pune', state: 'Maharashtra', isPopular: true },
  { name: 'Ahmedabad', state: 'Gujarat', isPopular: true },
  { name: 'Kochi', state: 'Kerala', isPopular: true },
  { name: 'Jaipur', state: 'Rajasthan', isPopular: true },
  { name: 'Vijayawada', state: 'Andhra Pradesh', isPopular: true },
  { name: 'Visakhapatnam', state: 'Andhra Pradesh', isPopular: true },
  // Andhra Pradesh & Telangana
  { name: 'Tirupati', state: 'Andhra Pradesh', isPopular: false },
  { name: 'Guntur', state: 'Andhra Pradesh', isPopular: false },
  { name: 'Warangal', state: 'Telangana', isPopular: false },
  // Karnataka & Tamil Nadu & Kerala & Puducherry
  { name: 'Mysuru', state: 'Karnataka', isPopular: false },
  { name: 'Mangaluru', state: 'Karnataka', isPopular: false },
  { name: 'Coimbatore', state: 'Tamil Nadu', isPopular: false },
  { name: 'Madurai', state: 'Tamil Nadu', isPopular: false },
  { name: 'Thiruvananthapuram', state: 'Kerala', isPopular: false },
  { name: 'Kozhikode', state: 'Kerala', isPopular: false },
  { name: 'Puducherry', state: 'Puducherry', isPopular: false },
  // Maharashtra, Goa & Gujarat
  { name: 'Nagpur', state: 'Maharashtra', isPopular: false },
  { name: 'Nashik', state: 'Maharashtra', isPopular: false },
  { name: 'Panaji', state: 'Goa', isPopular: false },
  { name: 'Surat', state: 'Gujarat', isPopular: false },
  { name: 'Vadodara', state: 'Gujarat', isPopular: false },
  { name: 'Rajkot', state: 'Gujarat', isPopular: false },
  // Delhi NCR, UP, Uttarakhand, Haryana, Punjab, Chandigarh, HP, J&K, Ladakh
  { name: 'Noida', state: 'Uttar Pradesh', isPopular: false },
  { name: 'Gurugram', state: 'Haryana', isPopular: false },
  { name: 'Lucknow', state: 'Uttar Pradesh', isPopular: false },
  { name: 'Kanpur', state: 'Uttar Pradesh', isPopular: false },
  { name: 'Varanasi', state: 'Uttar Pradesh', isPopular: false },
  { name: 'Agra', state: 'Uttar Pradesh', isPopular: false },
  { name: 'Dehradun', state: 'Uttarakhand', isPopular: false },
  { name: 'Chandigarh', state: 'Chandigarh', isPopular: false },
  { name: 'Amritsar', state: 'Punjab', isPopular: false },
  { name: 'Ludhiana', state: 'Punjab', isPopular: false },
  { name: 'Shimla', state: 'Himachal Pradesh', isPopular: false },
  { name: 'Jammu', state: 'Jammu & Kashmir', isPopular: false },
  { name: 'Srinagar', state: 'Jammu & Kashmir', isPopular: false },
  { name: 'Leh', state: 'Ladakh', isPopular: false },
  // Rajasthan, MP, Chhattisgarh
  { name: 'Udaipur', state: 'Rajasthan', isPopular: false },
  { name: 'Jodhpur', state: 'Rajasthan', isPopular: false },
  { name: 'Bhopal', state: 'Madhya Pradesh', isPopular: false },
  { name: 'Indore', state: 'Madhya Pradesh', isPopular: false },
  { name: 'Raipur', state: 'Chhattisgarh', isPopular: false },
  // East & Northeast India & Islands
  { name: 'Patna', state: 'Bihar', isPopular: false },
  { name: 'Ranchi', state: 'Jharkhand', isPopular: false },
  { name: 'Bhubaneswar', state: 'Odisha', isPopular: false },
  { name: 'Cuttack', state: 'Odisha', isPopular: false },
  { name: 'Siliguri', state: 'West Bengal', isPopular: false },
  { name: 'Guwahati', state: 'Assam', isPopular: false },
  { name: 'Shillong', state: 'Meghalaya', isPopular: false },
  { name: 'Gangtok', state: 'Sikkim', isPopular: false },
  { name: 'Imphal', state: 'Manipur', isPopular: false },
  { name: 'Agartala', state: 'Tripura', isPopular: false },
  { name: 'Aizawl', state: 'Mizoram', isPopular: false },
  { name: 'Kohima', state: 'Nagaland', isPopular: false },
  { name: 'Itanagar', state: 'Arunachal Pradesh', isPopular: false },
  { name: 'Port Blair', state: 'Andaman & Nicobar Islands', isPopular: false },
];

const MOVIES = [
  {
    title: 'Eclipse of Chronos',
    slug: 'eclipse-of-chronos',
    description:
      'When an orbital quantum relay fractures time across Neo-Hyderabad, a rogue astrophysicist must race through parallel timelines to prevent the collapse of the solar grid.',
    poster: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=700&q=85',
    backdrop: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1600&q=85',
    trailerUrl: 'https://www.youtube.com/embed/YoHD9XEInc0',
    genre: ['Sci-Fi', 'Action', 'Thriller'],
    language: ['English', 'Hindi', 'Telugu'],
    duration: 158,
    releaseDate: dayjs().subtract(10, 'day').toDate(),
    certification: 'UA',
    cast: [
      { name: 'Aarav Vardhan', role: 'Dr. Kabir Rao (Lead)' },
      { name: 'Elena Rostova', role: 'Commander Sera' },
      { name: 'Vikram Sethi', role: 'Director Arjun' },
      { name: 'Neha Deshpande', role: 'Dr. Anika Sen' },
    ],
    crew: [
      { name: 'Siddharth Menon', role: 'Director', department: 'Direction' },
      { name: 'Rhea Kapoor', role: 'Producer', department: 'Production' },
      { name: 'A. R. Karthik', role: 'Music Composer', department: 'Music' },
      { name: 'Senthil Kumar', role: 'Cinematographer', department: 'Camera' },
      { name: 'Sreekar Prasad', role: 'Film Editor', department: 'Editing' },
    ],
    director: 'Siddharth Menon',
    rating: 9.1,
    votesCount: 48200,
    popularity: 99,
    isFeatured: true,
    isTrending: true,
    isRecommended: true,
    formats: ['2D', 'IMAX', '3D'],
    status: 'now_showing',
  },
  {
    title: 'Crimson Horizon',
    slug: 'crimson-horizon',
    description:
      'An elite naval rescue squadron ventures into a Category-6 cyclone in the Indian Ocean to extract survivors from a classified research vessel.',
    poster: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=700&q=85',
    backdrop: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=1600&q=85',
    trailerUrl: 'https://www.youtube.com/embed/qSqVVswa420',
    genre: ['Action', 'Drama'],
    language: ['Hindi', 'English', 'Tamil'],
    duration: 146,
    releaseDate: dayjs().subtract(18, 'day').toDate(),
    certification: 'UA',
    cast: [
      { name: 'Rohan Malhotra', role: 'Capt. Dev' },
      { name: 'Meera Nair', role: 'Lt. Tara' },
      { name: 'Kunal Roy', role: 'Chief Engineer Bala' },
      { name: 'Sana Mir', role: 'Dr. Kavita' },
    ],
    crew: [
      { name: 'Kabir Anand', role: 'Director', department: 'Direction' },
      { name: 'Aditya Chopra', role: 'Producer', department: 'Production' },
      { name: 'Vishal-Shekhar', role: 'Music Director', department: 'Music' },
      { name: 'Ravi Varman', role: 'Cinematographer', department: 'Camera' },
    ],
    director: 'Kabir Anand',
    rating: 8.7,
    votesCount: 31400,
    popularity: 95,
    isFeatured: true,
    isTrending: true,
    isRecommended: true,
    formats: ['2D', 'IMAX', '4DX'],
    status: 'now_showing',
  },
  {
    title: 'Deccan Rhapsody',
    slug: 'deccan-rhapsody',
    description:
      'Set in the bustling streets of Old Hyderabad, two rival street musicians form an unlikely alliance to save their historic neighbourhood amphitheatre.',
    poster: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=700&q=85',
    backdrop: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1600&q=85',
    trailerUrl: 'https://www.youtube.com/embed/0pdqf4P9MB8',
    genre: ['Drama', 'Musical', 'Romance'],
    language: ['Telugu', 'Hindi'],
    duration: 138,
    releaseDate: dayjs().subtract(7, 'day').toDate(),
    certification: 'U',
    cast: [
      { name: 'Karthik Reddy', role: 'Nikhil' },
      { name: 'Ananya Sharma', role: 'Zoya' },
      { name: 'Rao Ramesh', role: 'Ustad Ibrahim' },
      { name: 'Vennela Kishore', role: 'Chanti' },
    ],
    crew: [
      { name: 'Prashanth Varma', role: 'Director & Writer', department: 'Direction' },
      { name: 'Dil Raju', role: 'Producer', department: 'Production' },
      { name: 'M. M. Keeravani', role: 'Music Composer', department: 'Music' },
      { name: 'P. C. Sreeram', role: 'Cinematographer', department: 'Camera' },
    ],
    director: 'Prashanth Varma',
    rating: 8.9,
    votesCount: 27900,
    popularity: 92,
    isFeatured: false,
    isTrending: true,
    isRecommended: true,
    formats: ['2D'],
    status: 'now_showing',
  },
  {
    title: 'Shadow Protocol: Zero',
    slug: 'shadow-protocol-zero',
    description:
      'After an encrypted satellite vault is breached in Mumbai, an intelligence analyst has 12 hours to unmask the double agent inside her own agency.',
    poster: 'https://images.unsplash.com/photo-1509347528160-9a9e33742cdb?auto=format&fit=crop&w=700&q=85',
    backdrop: 'https://images.unsplash.com/photo-1478720568477-152d9b164e26?auto=format&fit=crop&w=1600&q=85',
    trailerUrl: 'https://www.youtube.com/embed/vKQi3bBA1y8',
    genre: ['Thriller', 'Mystery', 'Action'],
    language: ['Hindi', 'English'],
    duration: 132,
    releaseDate: dayjs().subtract(14, 'day').toDate(),
    certification: 'U/A 16+',
    cast: [
      { name: 'Tara Sen', role: 'Agent Rhea' },
      { name: 'Arjun Kapoor', role: 'Vikramaditya' },
      { name: 'Manoj Bajpayee', role: 'Chief Rathore' },
    ],
    crew: [
      { name: 'Nikhil Advani', role: 'Director', department: 'Direction' },
      { name: 'Sujoy Ghosh', role: 'Screenplay', department: 'Writing' },
      { name: 'Amit Trivedi', role: 'Background Score', department: 'Music' },
      { name: 'Tushar Kanti', role: 'Cinematographer', department: 'Camera' },
    ],
    director: 'Nikhil Advani',
    rating: 8.5,
    votesCount: 22100,
    popularity: 88,
    isFeatured: false,
    isTrending: true,
    isRecommended: false,
    formats: ['2D', 'IMAX'],
    status: 'now_showing',
  },
  {
    title: 'Monsoon Letters',
    slug: 'monsoon-letters',
    description:
      'A restorative architect uncovers decades-old love letters tucked inside a heritage Bengaluru bungalow, intertwining two generations of stories.',
    poster: 'https://images.unsplash.com/photo-1518676590629-3dcbd9c5a5c9?auto=format&fit=crop&w=700&q=85',
    backdrop: 'https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=1600&q=85',
    trailerUrl: 'https://www.youtube.com/embed/2LqzF5WauAw',
    genre: ['Romance', 'Drama'],
    language: ['Kannada', 'English', 'Hindi'],
    duration: 124,
    releaseDate: dayjs().subtract(21, 'day').toDate(),
    certification: 'U',
    cast: [
      { name: 'Rishab Gowda', role: 'Aditya' },
      { name: 'Shraddha Iyer', role: 'Kavya' },
      { name: 'Prakash Raj', role: 'Raghavendra' },
    ],
    crew: [
      { name: 'Anjali Menon', role: 'Director & Writer', department: 'Direction' },
      { name: 'Sushil Shetty', role: 'Producer', department: 'Production' },
      { name: 'Govind Vasantha', role: 'Music Composer', department: 'Music' },
      { name: 'Littil Swayamp', role: 'Cinematographer', department: 'Camera' },
    ],
    director: 'Anjali Menon',
    rating: 8.8,
    votesCount: 19300,
    popularity: 84,
    isFeatured: false,
    isTrending: false,
    isRecommended: true,
    formats: ['2D'],
    status: 'now_showing',
  },
  {
    title: 'Neon Samurai: Neo Tokyo',
    slug: 'neon-samurai-neo-tokyo',
    description:
      'In a rain-soaked cybernetic metropolis, a lone swordsmith protects an AI prodigy hunted by megacorporate syndicates.',
    poster: 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=700&q=85',
    backdrop: 'https://images.unsplash.com/photo-1535016120720-40c646be5580?auto=format&fit=crop&w=1600&q=85',
    trailerUrl: 'https://www.youtube.com/embed/6ZfuNTqbHE8',
    genre: ['Animation', 'Action', 'Sci-Fi'],
    language: ['English', 'Japanese', 'Hindi'],
    duration: 118,
    releaseDate: dayjs().subtract(5, 'day').toDate(),
    certification: 'UA',
    cast: [
      { name: 'Kenji Takahashi', role: 'Kuro (Voice)' },
      { name: 'Maya Lin', role: 'Hana (Voice)' },
      { name: 'Hiroshi Watanabe', role: 'Director Sato (Voice)' },
    ],
    crew: [
      { name: 'Haruto Sato', role: 'Director', department: 'Direction' },
      { name: 'Aoi Nakamura', role: 'Lead Animator', department: 'Animation' },
      { name: 'Yuki Kajiura', role: 'Music Composer', department: 'Music' },
      { name: 'Kenji Kawai', role: 'Sound Designer', department: 'Sound' },
    ],
    director: 'Haruto Sato',
    rating: 9.0,
    votesCount: 34500,
    popularity: 94,
    isFeatured: true,
    isTrending: true,
    isRecommended: true,
    formats: ['2D', '3D', 'IMAX'],
    status: 'now_showing',
  },
  {
    title: 'Kaveri Chronicles',
    slug: 'kaveri-chronicles',
    description:
      'An epic historical saga following a fearless maritime commander defending ancient southern trade routes against an invading armada.',
    poster: 'https://images.unsplash.com/photo-1440404653325-ab127d49abc1?auto=format&fit=crop&w=700&q=85',
    backdrop: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1600&q=85',
    trailerUrl: 'https://www.youtube.com/embed/zSWdZVtXT7E',
    genre: ['Adventure', 'Drama', 'Action'],
    language: ['Tamil', 'Telugu', 'Hindi'],
    duration: 164,
    releaseDate: dayjs().subtract(12, 'day').toDate(),
    certification: 'UA',
    cast: [
      { name: 'Surya Narayanan', role: 'Commander Cholan' },
      { name: 'Nithya Menon', role: 'Princess Vennila' },
      { name: 'Karthi Sivakumar', role: 'Vikram Dev' },
    ],
    crew: [
      { name: 'Mani Ratnam', role: 'Director & Screenplay', department: 'Direction' },
      { name: 'Subaskaran', role: 'Producer', department: 'Production' },
      { name: 'A. R. Rahman', role: 'Music Director', department: 'Music' },
      { name: 'Ravi Varman', role: 'Cinematographer', department: 'Camera' },
    ],
    director: 'Mani Ratnam',
    rating: 8.6,
    votesCount: 29800,
    popularity: 90,
    isFeatured: false,
    isTrending: true,
    isRecommended: true,
    formats: ['2D', 'IMAX'],
    status: 'now_showing',
  },
  {
    title: 'Midnight Express 404',
    slug: 'midnight-express-404',
    description:
      'A high-stakes comedy of errors unfolds when four strangers accidentally swap identical briefcases aboard an overnight sleeper train to Pune.',
    poster: 'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?auto=format&fit=crop&w=700&q=85',
    backdrop: 'https://images.unsplash.com/photo-1524985069106-bd781b3b1e55?auto=format&fit=crop&w=1600&q=85',
    trailerUrl: 'https://www.youtube.com/embed/EXeTwQWrcwY',
    genre: ['Comedy', 'Thriller'],
    language: ['Hindi', 'Marathi'],
    duration: 128,
    releaseDate: dayjs().subtract(9, 'day').toDate(),
    certification: 'UA',
    cast: [
      { name: 'Varun Joshi', role: 'Raju' },
      { name: 'Kriti Deshmukh', role: 'Simran' },
      { name: 'Boman Irani', role: 'Ticket Collector' },
    ],
    crew: [
      { name: 'Rajkumar Hirani', role: 'Director & Editor', department: 'Direction' },
      { name: 'Vidhu Vinod Chopra', role: 'Producer', department: 'Production' },
      { name: 'Shantanu Moitra', role: 'Music Composer', department: 'Music' },
      { name: 'C. K. Muraleedharan', role: 'Cinematographer', department: 'Camera' },
    ],
    director: 'Rajkumar Hirani',
    rating: 8.2,
    votesCount: 16400,
    popularity: 82,
    isFeatured: false,
    isTrending: false,
    isRecommended: true,
    formats: ['2D'],
    status: 'now_showing',
  },
  {
    title: 'The Last Lighthouse',
    slug: 'the-last-lighthouse',
    description:
      'A retired coastal keeper along the Visakhapatnam shoreline confronts supernatural mysteries when a phantom distress signal arrives every midnight.',
    poster: 'https://images.unsplash.com/photo-1507676184212-d03ab07a01bf?auto=format&fit=crop&w=700&q=85',
    backdrop: 'https://images.unsplash.com/photo-1500462918059-b1a0cb512f1d?auto=format&fit=crop&w=1600&q=85',
    trailerUrl: 'https://www.youtube.com/embed/ByXuk9QqQkk',
    genre: ['Horror', 'Mystery', 'Thriller'],
    language: ['Telugu', 'English'],
    duration: 121,
    releaseDate: dayjs().subtract(6, 'day').toDate(),
    certification: 'A',
    cast: [
      { name: 'Naveen Chandra', role: 'Prakash' },
      { name: 'Divya Pillai', role: 'Dr. Maya' },
      { name: 'Murali Sharma', role: 'Harbour Officer' },
    ],
    crew: [
      { name: 'Vikram K. Kumar', role: 'Director & Story', department: 'Direction' },
      { name: 'Mythri Makers', role: 'Producer', department: 'Production' },
      { name: 'Thaman S', role: 'Music & Sound', department: 'Music' },
      { name: 'P. S. Vinod', role: 'Cinematographer', department: 'Camera' },
    ],
    director: 'Vikram K. Kumar',
    rating: 8.1,
    votesCount: 14100,
    popularity: 79,
    isFeatured: false,
    isTrending: false,
    isRecommended: false,
    formats: ['2D', '4DX'],
    status: 'now_showing',
  },
  {
    title: 'Skyline Grand Prix',
    slug: 'skyline-grand-prix',
    description:
      'An underdog racing engineer and a fearless rookie driver take on street circuits from Delhi to Monaco to claim the world hypercar crown.',
    poster: 'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?auto=format&fit=crop&w=700&q=85',
    backdrop: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1600&q=85',
    trailerUrl: 'https://www.youtube.com/embed/I3h9Z89U9ZA',
    genre: ['Action', 'Sports', 'Drama'],
    language: ['English', 'Hindi'],
    duration: 142,
    releaseDate: dayjs().subtract(3, 'day').toDate(),
    certification: 'UA',
    cast: [
      { name: 'Liam Mercer', role: 'Cole Vance' },
      { name: 'Zara Khan', role: 'Nadia' },
      { name: 'R. Madhavan', role: 'Team Principal Dev' },
    ],
    crew: [
      { name: 'Joseph Kosinski', role: 'Director', department: 'Direction' },
      { name: 'Jerry Bruckheimer', role: 'Producer', department: 'Production' },
      { name: 'Hans Zimmer', role: 'Music Composer', department: 'Music' },
      { name: 'Claudio Miranda', role: 'Cinematographer', department: 'Camera' },
    ],
    director: 'Joseph Kosinski',
    rating: 8.9,
    votesCount: 38700,
    popularity: 96,
    isFeatured: false,
    isTrending: true,
    isRecommended: true,
    formats: ['2D', 'IMAX', '4DX'],
    status: 'now_showing',
  },
  {
    title: 'Solaris Odyssey',
    slug: 'solaris-odyssey',
    description:
      'Humanity’s first deep-space ark enters an uncharted nebula, forcing its crew to decode an ancient cosmic signal before oxygen runs out.',
    poster: 'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=700&q=85',
    backdrop: 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=1600&q=85',
    trailerUrl: 'https://www.youtube.com/embed/zSWdZVtXT7E',
    genre: ['Sci-Fi', 'Adventure'],
    language: ['English', 'Hindi', 'Telugu', 'Tamil'],
    duration: 155,
    releaseDate: dayjs().add(14, 'day').toDate(),
    certification: 'UA',
    cast: [
      { name: 'Dev Patel', role: 'Capt. Aarav' },
      { name: 'Rebecca Vance', role: 'Dr. Clara' },
      { name: 'Irrfan Sen', role: 'Navigator Kabir' },
    ],
    crew: [
      { name: 'Denis Villeneuve', role: 'Director', department: 'Direction' },
      { name: 'Emma Thomas', role: 'Producer', department: 'Production' },
      { name: 'Ludwig Goransson', role: 'Music Composer', department: 'Music' },
      { name: 'Greig Fraser', role: 'Cinematographer', department: 'Camera' },
    ],
    director: 'Denis Villeneuve',
    rating: 0,
    votesCount: 0,
    popularity: 91,
    isFeatured: false,
    isTrending: false,
    isRecommended: false,
    formats: ['IMAX', '3D', '2D'],
    status: 'coming_soon',
  },
  {
    title: 'Veil of Varanasi',
    slug: 'veil-of-varanasi',
    description:
      'A gripping crime mystery following an investigative journalist uncovering a centuries-old artifact smuggling ring along the ghats.',
    poster: 'https://images.unsplash.com/photo-1513106580091-1d82408b8cd6?auto=format&fit=crop&w=700&q=85',
    backdrop: 'https://images.unsplash.com/photo-1478720568477-152d9b164e26?auto=format&fit=crop&w=1600&q=85',
    trailerUrl: 'https://www.youtube.com/embed/TcMBFSGVi1c',
    genre: ['Mystery', 'Crime', 'Drama'],
    language: ['Hindi'],
    duration: 136,
    releaseDate: dayjs().add(21, 'day').toDate(),
    certification: 'U/A 13+',
    cast: [
      { name: 'Pankaj Verma', role: 'Inspector Mishra' },
      { name: 'Radhika Rao', role: 'Nandini' },
      { name: 'Vikrant Massey', role: 'Reporter Kabir' },
    ],
    crew: [
      { name: 'Neeraj Ghaywan', role: 'Director', department: 'Direction' },
      { name: 'Guneet Monga', role: 'Producer', department: 'Production' },
      { name: 'Varun Grover', role: 'Screenplay & Dialogues', department: 'Writing' },
      { name: 'Avinash Arun', role: 'Cinematographer', department: 'Camera' },
    ],
    director: 'Neeraj Ghaywan',
    rating: 0,
    votesCount: 0,
    popularity: 83,
    isFeatured: false,
    isTrending: false,
    isRecommended: false,
    formats: ['2D'],
    status: 'coming_soon',
  },
  {
    title: 'Golden Goal',
    slug: 'golden-goal',
    description:
      'An inspiring sports drama chronicling a grassroots coastal football club fighting for survival and national championship glory.',
    poster: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=700&q=85',
    backdrop: 'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=1600&q=85',
    trailerUrl: 'https://www.youtube.com/embed/YoHD9XEInc0',
    genre: ['Sports', 'Drama'],
    language: ['Malayalam', 'Tamil', 'Hindi'],
    duration: 140,
    releaseDate: dayjs().add(28, 'day').toDate(),
    certification: 'U',
    cast: [
      { name: 'Fahadh Mathew', role: 'Coach Antony' },
      { name: 'Aishwarya Raj', role: 'Meera' },
      { name: 'Tovino Thomas', role: 'Capt. Manu' },
    ],
    crew: [
      { name: 'Basil Joseph', role: 'Director', department: 'Direction' },
      { name: 'Sophia Paul', role: 'Producer', department: 'Production' },
      { name: 'Sushin Shyam', role: 'Music Director', department: 'Music' },
      { name: 'Nimish Ravi', role: 'Cinematographer', department: 'Camera' },
    ],
    director: 'Basil Joseph',
    rating: 0,
    votesCount: 0,
    popularity: 80,
    isFeatured: false,
    isTrending: false,
    isRecommended: false,
    formats: ['2D'],
    status: 'coming_soon',
  },
  {
    title: 'Pixel Kingdoms',
    slug: 'pixel-kingdoms',
    description:
      'Two imaginative siblings get pulled inside a hand-drawn arcade realm where teamwork is the only power-up that unlocks the way home.',
    poster: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=700&q=85',
    backdrop: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1600&q=85',
    trailerUrl: 'https://www.youtube.com/embed/6ZfuNTqbHE8',
    genre: ['Animation', 'Family', 'Adventure'],
    language: ['English', 'Hindi', 'Telugu'],
    duration: 105,
    releaseDate: dayjs().add(35, 'day').toDate(),
    certification: 'U',
    cast: [
      { name: 'Aryan Sen', role: 'Leo (Voice)' },
      { name: 'Diya Patel', role: 'Zoe (Voice)' },
      { name: 'Kabir Bedi', role: 'Pixel King (Voice)' },
    ],
    crew: [
      { name: 'Pete Docter', role: 'Director', department: 'Direction' },
      { name: 'Jonas Rivera', role: 'Producer', department: 'Production' },
      { name: 'Michael Giacchino', role: 'Music Composer', department: 'Music' },
      { name: 'Sharon Calahan', role: 'Animation Director', department: 'Animation' },
    ],
    director: 'Pete Docter',
    rating: 0,
    votesCount: 0,
    popularity: 86,
    isFeatured: false,
    isTrending: false,
    isRecommended: false,
    formats: ['2D', '3D'],
    status: 'coming_soon',
  },
];

const THEATRES_DATA = [
  {
    name: 'IMovies IMAX Nexus',
    address: 'Kukatpally Housing Board, Phase 6, Madhapur Road',
    city: 'Hyderabad',
    contactNumber: '040-23451001',
    facilities: ['IMAX Laser', 'Dolby Atmos', 'Recliners', 'Valet Parking', 'Gourmet Lounge'],
    rating: 4.9,
    screens: [
      { name: 'Screen 1 - IMAX', rows: 7, cols: 12, platinumRows: 2, goldRows: 3, formats: ['IMAX', '3D', '2D'], prices: { Platinum: 480, Gold: 340, Silver: 240 } },
      { name: 'Screen 2 - Atmos', rows: 6, cols: 10, platinumRows: 1, goldRows: 2, formats: ['2D', '3D'], prices: { Platinum: 360, Gold: 260, Silver: 180 } },
    ],
  },
  {
    name: 'IMovies Luxe Banjara',
    address: 'Road No. 12, Banjara Hills',
    city: 'Hyderabad',
    contactNumber: '040-23451002',
    facilities: ['Dolby Atmos', '4DX', 'Cafe & Dine', 'Wheelchair Access'],
    rating: 4.7,
    screens: [
      { name: 'Audi 1 - Luxe', rows: 6, cols: 10, platinumRows: 2, goldRows: 2, formats: ['2D', '4DX'], prices: { Platinum: 420, Gold: 290, Silver: 200 } },
      { name: 'Audi 2 - Classic', rows: 5, cols: 10, platinumRows: 1, goldRows: 2, formats: ['2D'], prices: { Platinum: 320, Gold: 230, Silver: 160 } },
    ],
  },
  {
    name: 'IMovies Orion Bengaluru',
    address: 'Brigade Gateway, Malleswaram West',
    city: 'Bengaluru',
    contactNumber: '080-41122001',
    facilities: ['IMAX', 'Dolby Atmos', '4DX', 'EV Charging', 'Food Court'],
    rating: 4.8,
    screens: [
      { name: 'Screen 1 - IMAX', rows: 7, cols: 12, platinumRows: 2, goldRows: 3, formats: ['IMAX', '3D', '2D'], prices: { Platinum: 500, Gold: 360, Silver: 250 } },
      { name: 'Screen 2 - Premier', rows: 6, cols: 10, platinumRows: 1, goldRows: 2, formats: ['2D', '4DX'], prices: { Platinum: 380, Gold: 270, Silver: 190 } },
    ],
  },
  {
    name: 'IMovies Marina Express',
    address: 'Royapettah High Road, Express Estate',
    city: 'Chennai',
    contactNumber: '044-28463001',
    facilities: ['Dolby Atmos', 'Laser Projection', 'Parking', 'Snack Bar'],
    rating: 4.6,
    screens: [
      { name: 'Screen 1 - Grand', rows: 6, cols: 10, platinumRows: 1, goldRows: 3, formats: ['2D', '3D', 'IMAX'], prices: { Platinum: 350, Gold: 240, Silver: 170 } },
      { name: 'Screen 2 - Boutique', rows: 5, cols: 10, platinumRows: 1, goldRows: 2, formats: ['2D'], prices: { Platinum: 300, Gold: 210, Silver: 150 } },
    ],
  },
  {
    name: 'IMovies Palladium Mumbai',
    address: 'High Street Phoenix, Lower Parel',
    city: 'Mumbai',
    contactNumber: '022-49884001',
    facilities: ['IMAX', 'Recliner Lounges', 'Dolby Atmos', 'Valet Parking'],
    rating: 4.9,
    screens: [
      { name: 'Screen 1 - IMAX', rows: 7, cols: 12, platinumRows: 2, goldRows: 3, formats: ['IMAX', '3D', '2D'], prices: { Platinum: 550, Gold: 390, Silver: 270 } },
      { name: 'Screen 2 - Gold Class', rows: 5, cols: 10, platinumRows: 2, goldRows: 2, formats: ['2D', '4DX'], prices: { Platinum: 450, Gold: 320, Silver: 220 } },
    ],
  },
  {
    name: 'IMovies Select City Delhi',
    address: 'Saket District Centre, Pushp Vihar',
    city: 'Delhi',
    contactNumber: '011-40505001',
    facilities: ['IMAX', '4DX', 'Dolby Atmos', 'Parking'],
    rating: 4.7,
    screens: [
      { name: 'Screen 1 - IMAX', rows: 6, cols: 12, platinumRows: 2, goldRows: 2, formats: ['IMAX', '3D', '2D'], prices: { Platinum: 490, Gold: 350, Silver: 240 } },
    ],
  },
  {
    name: 'IMovies Trendset Vijayawada',
    address: 'MG Road, Benz Circle',
    city: 'Vijayawada',
    contactNumber: '0866-2476001',
    facilities: ['Dolby Atmos', '4K Laser', 'Food Court', 'Parking'],
    rating: 4.6,
    screens: [
      { name: 'Screen 1 - Laser', rows: 6, cols: 10, platinumRows: 1, goldRows: 2, formats: ['2D', '3D'], prices: { Platinum: 310, Gold: 220, Silver: 150 } },
    ],
  },
  {
    name: 'IMovies CMR Central Vizag',
    address: 'Maddilapalem Junction, NH-16',
    city: 'Visakhapatnam',
    contactNumber: '0891-2787001',
    facilities: ['Dolby Atmos', 'Recliners', 'Parking', 'Cafe'],
    rating: 4.6,
    screens: [
      { name: 'Screen 1 - Atmos', rows: 6, cols: 10, platinumRows: 1, goldRows: 2, formats: ['2D', '3D'], prices: { Platinum: 300, Gold: 210, Silver: 150 } },
    ],
  },
  {
    name: 'IMovies Pavillion Pune',
    address: 'Senapati Bapat Road, Shivajinagar',
    city: 'Pune',
    contactNumber: '020-66408001',
    facilities: ['IMAX', 'Dolby Atmos', 'Food Court', 'Parking'],
    rating: 4.7,
    screens: [
      { name: 'Screen 1 - Grand', rows: 6, cols: 10, platinumRows: 1, goldRows: 3, formats: ['2D', 'IMAX', '3D'], prices: { Platinum: 400, Gold: 280, Silver: 190 } },
    ],
  },
];

const COUPONS = [
  {
    code: 'WELCOME20',
    description: '20% off up to ₹150 on your movie tickets',
    discountType: 'percentage',
    discountValue: 20,
    maxDiscount: 150,
    minimumAmount: 250,
    usageLimit: 1000,
    startDate: dayjs().subtract(30, 'day').toDate(),
    expiryDate: dayjs().add(180, 'day').toDate(),
    isActive: true,
  },
  {
    code: 'IMOVIES100',
    description: 'Flat ₹100 off on bookings above ₹500',
    discountType: 'fixed',
    discountValue: 100,
    maxDiscount: 100,
    minimumAmount: 500,
    usageLimit: 500,
    startDate: dayjs().subtract(15, 'day').toDate(),
    expiryDate: dayjs().add(180, 'day').toDate(),
    isActive: true,
  },
  {
    code: 'IMAX15',
    description: '15% off up to ₹200 for IMAX & 4DX shows',
    discountType: 'percentage',
    discountValue: 15,
    maxDiscount: 200,
    minimumAmount: 400,
    usageLimit: 500,
    startDate: dayjs().subtract(10, 'day').toDate(),
    expiryDate: dayjs().add(180, 'day').toDate(),
    isActive: true,
  },
];

const seedDatabase = async ({ skipConnect = false, exitWhenDone = true } = {}) => {
  if (!skipConnect) {
    await connectDB();
  }
  console.log('Seeding IMovies database...');

  // 1. Settings
  await Settings.findOneAndUpdate(
    { key: 'global' },
    {
      $setOnInsert: {
        key: 'global',
        convenienceFeePercent: 6,
        taxPercent: 18,
        reservationLockMinutes: 10,
      },
    },
    { upsert: true, new: true }
  );

  // 2. Admin & Sample User (using env credentials)
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@imovies.local';
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@IMovies2026';
  const adminName = process.env.ADMIN_NAME || 'IMovies Admin';
  const adminPhone = process.env.ADMIN_PHONE || '9000000000';

  let adminUser = await User.findOne({ email: adminEmail.toLowerCase() });
  if (!adminUser) {
    adminUser = await User.create({
      name: adminName,
      email: adminEmail.toLowerCase(),
      phone: adminPhone,
      password: adminPassword,
      role: 'admin',
      city: 'Hyderabad',
      isActive: true,
    });
    console.log(`Created admin user: ${adminUser.email}`);
  }

  let demoUser = await User.findOne({ email: 'user@imovies.local' });
  if (!demoUser) {
    demoUser = await User.create({
      name: 'Arjun Mehta',
      email: 'user@imovies.local',
      phone: '9876543210',
      password: 'User@IMovies2026',
      role: 'user',
      city: 'Hyderabad',
      isActive: true,
    });
    console.log(`Created sample customer: ${demoUser.email}`);
  }

  // 3. Cities
  for (const cityData of CITIES) {
    await City.findOneAndUpdate(
      { name: cityData.name },
      { $set: cityData },
      { upsert: true, new: true }
    );
  }

  // 4. Movies
  await Movie.collection.dropIndexes().catch(() => {});
  await Movie.syncIndexes();
  const movieDocs = [];
  for (const m of MOVIES) {
    const doc = await Movie.findOneAndUpdate(
      { slug: m.slug },
      { $set: m },
      { upsert: true, new: true }
    );
    movieDocs.push(doc);
  }
  const nowShowingMovies = movieDocs.filter((m) => m.status === 'now_showing');

  // 5. Theatres & Screens (Ensure EVERY Indian city has theatres & screens)
  const seededTheatreCities = new Set(THEATRES_DATA.map((t) => t.city));
  const allTheatresToSeed = [...THEATRES_DATA];

  CITIES.forEach((c, idx) => {
    if (!seededTheatreCities.has(c.name)) {
      allTheatresToSeed.push({
        name: `IMovies Multiplex ${c.name}`,
        address: `Central City Mall, Main Road`,
        city: c.name,
        contactNumber: `040-3300${String(1000 + idx)}`,
        facilities: ['Dolby Atmos', '4K Laser', 'Recliners', 'Food Court', 'Parking'],
        rating: Number((4.4 + (idx % 5) * 0.1).toFixed(1)),
        screens: [
          {
            name: 'Screen 1 - Atmos Laser',
            rows: 6,
            cols: 10,
            platinumRows: 1,
            goldRows: 3,
            formats: ['2D', '3D', 'IMAX'],
            prices: { Platinum: 340, Gold: 240, Silver: 160 },
          },
          {
            name: 'Screen 2 - Classic',
            rows: 5,
            cols: 10,
            platinumRows: 1,
            goldRows: 2,
            formats: ['2D'],
            prices: { Platinum: 280, Gold: 200, Silver: 140 },
          },
        ],
      });
    }
  });

  const theatreScreenPairs = [];
  for (const tData of allTheatresToSeed) {
    let theatre = await Theatre.findOne({ name: tData.name, city: tData.city });
    if (!theatre) {
      theatre = await Theatre.create({
        name: tData.name,
        address: tData.address,
        city: tData.city,
        contactNumber: tData.contactNumber,
        facilities: tData.facilities,
        rating: tData.rating,
        screens: [],
      });
    }

    for (const sData of tData.screens) {
      let screen = await Screen.findOne({ theatre: theatre._id, name: sData.name });
      if (!screen) {
        const built = buildSeatLayout({
          rows: sData.rows,
          cols: sData.cols,
          aisleAfterCols: [Math.floor(sData.cols / 2)],
          platinumRows: sData.platinumRows,
          goldRows: sData.goldRows,
        });

        screen = await Screen.create({
          theatre: theatre._id,
          name: sData.name,
          totalSeats: built.totalSeats,
          seatLayout: built.seatLayout,
          seatCategories: {
            Platinum: { price: sData.prices.Platinum, rows: built.categories.Platinum },
            Gold: { price: sData.prices.Gold, rows: built.categories.Gold },
            Silver: { price: sData.prices.Silver, rows: built.categories.Silver },
          },
          supportedFormats: sData.formats,
        });

        if (!theatre.screens.some((id) => String(id) === String(screen._id))) {
          theatre.screens.push(screen._id);
        }
      }
      theatreScreenPairs.push({ theatre, screen });
    }
    await theatre.save();
  }

  // 6. Shows for today + next 3 days (fast batch check + insertMany per screen/date/slot)
  const timeSlots = ['10:30', '14:15', '18:00', '21:30'];
  const existingShowDocs = await Show.find(
    { showDate: { $gte: dayjs().startOf('day').toDate() } },
    'screen showDate startTime movie theatre showDateTime language format seatPricing'
  );
  const existingKeys = new Set(
    existingShowDocs.map(
      (s) => `${String(s.screen)}_${dayjs(s.showDate).format('YYYY-MM-DD')}_${s.startTime}`
    )
  );

  const showsToInsert = [];
  for (let dayOffset = 0; dayOffset < 4; dayOffset++) {
    const dateObj = dayjs().add(dayOffset, 'day');
    const showDate = dateObj.startOf('day').toDate();
    const dateStr = dateObj.format('YYYY-MM-DD');

    for (let idx = 0; idx < theatreScreenPairs.length; idx++) {
      const { theatre, screen } = theatreScreenPairs[idx];

      for (let slotIdx = 0; slotIdx < timeSlots.length; slotIdx++) {
        const startTime = timeSlots[slotIdx];
        const showDateTime = new Date(`${dateStr}T${startTime}:00`);

        if (dayOffset === 0 && showDateTime <= new Date()) {
          continue;
        }

        const key = `${String(screen._id)}_${dateStr}_${startTime}`;
        if (existingKeys.has(key)) continue;

        const movie = nowShowingMovies[(idx + slotIdx + dayOffset) % nowShowingMovies.length];
        const [sh, sm] = startTime.split(':').map(Number);
        const endMins = sh * 60 + sm + movie.duration + 20;
        const endTime = `${String(Math.floor(endMins / 60) % 24).padStart(2, '0')}:${String(
          endMins % 60
        ).padStart(2, '0')}`;

        const format =
          screen.supportedFormats.find((f) => movie.formats.includes(f)) || '2D';
        const language = movie.language[0] || 'English';

        showsToInsert.push({
          movie: movie._id,
          theatre: theatre._id,
          screen: screen._id,
          showDate,
          startTime,
          endTime,
          showDateTime,
          language,
          format,
          seatPricing: {
            Platinum: screen.seatCategories.Platinum.price,
            Gold: screen.seatCategories.Gold.price,
            Silver: screen.seatCategories.Silver.price,
          },
          status: 'scheduled',
        });
      }
    }
  }

  let insertedShows = [];
  if (showsToInsert.length > 0) {
    insertedShows = await Show.insertMany(showsToInsert, { ordered: false });
  }
  const createdShows = [...existingShowDocs, ...insertedShows];

  // 7. Coupons
  for (const c of COUPONS) {
    await Coupon.findOneAndUpdate(
      { code: c.code },
      { $set: c },
      { upsert: true, new: true }
    );
  }

  // 8. Sample Bookings for demo user & dashboard analytics (idempotent)
  await Payment.deleteMany({ $or: [{ orderRef: null }, { orderRef: { $exists: false } }] });
  await Payment.collection.dropIndexes().catch(() => {});
  await Payment.syncIndexes();
  if (createdShows.length > 0) {
    const sampleShow = createdShows[0];
    const sampleBookingId = 'IMV-SEED-1001';
    const existingSampleBooking = await Booking.findOne({ bookingId: sampleBookingId });
    if (!existingSampleBooking) {
      const seat1 = 'B4';
      const seat2 = 'B5';
      const price = sampleShow.seatPricing.Gold;
      const ticketAmount = price * 2;
      const convenienceFee = Math.round(ticketAmount * 0.06);
      const tax = Math.round(convenienceFee * 0.18);
      const totalAmount = ticketAmount + convenienceFee + tax;
      const qrToken = createSignedQRToken(sampleBookingId, sampleShow._id);

      const sampleBooking = await Booking.create({
        bookingId: sampleBookingId,
        user: demoUser._id,
        movie: sampleShow.movie,
        theatre: sampleShow.theatre,
        screen: sampleShow.screen,
        show: sampleShow._id,
        seats: [
          { seatNumber: seat1, category: 'Gold', price },
          { seatNumber: seat2, category: 'Gold', price },
        ],
        ticketAmount,
        convenienceFee,
        tax,
        discount: 0,
        totalAmount,
        paymentStatus: 'paid',
        bookingStatus: 'confirmed',
        qrVerificationToken: qrToken,
      });

      await Show.updateOne(
        { _id: sampleShow._id },
        { $addToSet: { bookedSeats: { $each: [seat1, seat2] } } }
      );

      await Payment.create({
        booking: sampleBooking._id,
        user: demoUser._id,
        paymentMethod: 'upi_qr',
        orderRef: 'QR-IMV-SEED-1001',
        upiId: 'imovies@upi',
        utrNumber: 'UTRSEED10019988',
        amount: totalAmount,
        currency: 'INR',
        paymentStatus: 'captured',
        method: 'upi_qr',
      });
    }
  }

  console.log('Seed completed successfully!');
  if (exitWhenDone) {
    process.exit(0);
  }
};

if (require.main === module) {
  seedDatabase({ skipConnect: false, exitWhenDone: true }).catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
}

module.exports = { seedDatabase };
