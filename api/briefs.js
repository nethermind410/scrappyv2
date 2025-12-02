export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=300');
  
  const niche = req.query.niche || 'anime';
  
  try {
    const data = await fetchNicheData(niche);
    res.status(200).json(data);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message, briefs: [] });
  }
}

const NICHE_CONFIG = {
  anime: {
    subs: ['anime', 'animemes', 'gaming'],
    useMAL: true,
    minScore: 300,
    hooks: ['This scene broke me', 'Wait for it', 'Anime fans know', 'No one talks about this'],
    styles: ['Phonk + slow-mo + shake', 'Beat sync + zoom cuts', 'Emotional edit + color grade'],
    tags: '#anime #animeedit #viral #fyp'
  },
  finance: {
    subs: ['wallstreetbets', 'stocks', 'investing'],
    minScore: 500,
    hooks: ['This is huge', 'Nobody talking about this', 'Mark my words', 'Pay attention'],
    styles: ['Chart overlay + zoom', 'News clip + commentary', 'Green candle celebration'],
    tags: '#stocks #investing #money #finance #viral'
  },
  fitness: {
    subs: ['fitness', 'gym', 'bodybuilding', 'GYM'],
    minScore: 200,
    hooks: ['Game changer', 'Try this', 'Stop doing this', 'Why nobody does this'],
    styles: ['Form check + slow-mo', 'Before/after reveal', 'POV workout'],
    tags: '#fitness #gym #workout #gains #viral'
  },
  food: {
    subs: ['food', 'cooking', 'recipes', 'foodporn'],
    minScore: 300,
    hooks: ['You need to try this', 'Life changing', 'So simple', 'Why did no one tell me'],
    styles: ['ASMR cooking + close-ups', 'Speed recipe + reveal', 'POV cooking'],
    tags: '#food #recipe #cooking #foodtok #viral'
  },
  beauty: {
    subs: ['MakeupAddiction', 'SkincareAddiction', 'beauty'],
    minScore: 100,
    hooks: ['Game changer', 'This changed everything', 'Stop sleeping on this', 'Holy grail'],
    styles: ['Before/after transition', 'GRWM style', 'Product reveal + results'],
    tags: '#beauty #makeup #skincare #grwm #viral'
  },
  sports: {
    subs: ['sports', 'nba', 'soccer', 'nfl'],
    minScore: 500,
    hooks: ['Unreal', 'How is this possible', 'Instant classic', 'Watch this'],
    styles: ['Replay + zoom + crowd', 'Slow-mo highlight', 'Commentary overlay'],
    tags: '#sports #highlights #viral #fyp'
  },
  crypto: {
    subs: ['cryptocurrency', 'bitcoin', 'ethereum'],
    minScore: 300,
    hooks: ['This is big', 'Pay attention', 'Not financial advice but', 'Here we go'],
    styles: ['Chart zoom + prediction', 'News overlay', 'Coin logo + stats'],
    tags: '#crypto #bitcoin #web3 #viral'
  },
  music: {
    subs: ['music', 'hiphopheads', 'popheads'],
    minScore: 200,
    hooks: ['This hits different', 'Underrated', 'On repeat', 'How is this not bigger'],
    styles: ['Lyric overlay + aesthetic', 'Album art + snippet', 'Reaction clip'],
    tags: '#music #newmusic #viral #fyp'
  },
  tech: {
    subs: ['technology', 'gadgets', 'apple', 'Android'],
    minScore: 300,
    hooks: ['This changes everything', 'Finally', 'The future is here', 'Nobody knows this'],
    styles: ['Product reveal + specs', 'Demo + reaction', 'Comparison overlay'],
    tags: '#tech #gadgets #viral #fyp'
  },
  parenting: {
    subs: ['Parenting', 'Mommit', 'daddit'],
    minScore: 100,
    hooks: ['Why did no one tell me', 'Game changer', 'Every parent needs this', 'The hack that saved me'],
    styles: ['Demo + kid reaction', 'Before/after chaos', 'POV parenting'],
    tags: '#parenting #momlife #dadlife #viral'
  },
  realestate: {
    subs: ['RealEstate', 'FirstTimeHomeBuyer', 'realestateinvesting'],
    minScore: 100,
    hooks: ['Before you buy', 'Agents wont tell you', 'Red flag', 'This is how you win'],
    styles: ['House tour style', 'Stats overlay + map', 'Before/after renovation'],
    tags: '#realestate #homebuying #investing #viral'
  },
  fashion: {
    subs: ['malefashionadvice', 'femalefashionadvice', 'streetwear'],
    minScore: 100,
    hooks: ['Outfit check', 'This look hits', 'Elevated basics', 'The fit'],
    styles: ['Outfit reveal + transition', 'Mirror check + details', 'Styling tips overlay'],
    tags: '#fashion #ootd #style #viral'
  }
};

async function fetchNicheData(niche) {
  const config = NICHE_CONFIG[niche] || NICHE_CONFIG.anime;
  
  // Fetch Reddit data
  const redditPromises = config.subs.map(sub => fetchReddit(sub));
  const redditResults = await Promise.all(redditPromises);
  
  // Combine and sort all posts
  let allPosts = redditResults.flat().filter(p => p && p.score >= config.minScore);
  allPosts.sort((a, b) => b.score - a.score);
  
  // Take top posts for briefs
  const topPosts = allPosts.slice(0, 5);
  
  // Generate briefs
  const briefs = topPosts.map(post => ({
    type: niche,
    title: getTitleFromPost(post),
    concept: post.title,
    source: post.url,
    engagement: post.score.toLocaleString() + ' upvotes',
    hook: pickRandom(config.hooks),
    searchTerm: extractSearchTerm(post.title),
    editStyle: pickRandom(config.styles),
    caption: truncate(post.title, 80) + ' 🔥',
    hashtags: config.tags
  }));
  
  // Fetch MAL if anime niche
  let trending = [];
  if (config.useMAL) {
    const malData = await fetchMAL();
    trending = malData.slice(0, 5).map(a => ({
      title: a.titleEnglish || a.title,
      image: a.image,
      meta: (a.members || 0).toLocaleString() + ' watching'
    }));
  }
  
  return {
    niche,
    generated: new Date().toISOString(),
    briefs,
    trending
  };
}

async function fetchReddit(sub) {
  try {
    const res = await fetch(`https://www.reddit.com/r/${sub}/hot.json?limit=25`, {
      headers: { 'User-Agent': 'Scrappy/1.0' }
    });
    if (!res.ok) return [];
    const data = await res.json();
    return data.data.children
      .filter(p => !p.data.stickied)
      .map(p => ({
        title: p.data.title,
        score: p.data.score,
        url: 'https://reddit.com' + p.data.permalink,
        sub: sub
      }));
  } catch (e) {
    console.error('Reddit error:', sub, e);
    return [];
  }
}

async function fetchMAL() {
  try {
    const res = await fetch('https://api.jikan.moe/v4/seasons/now?limit=10&sfw=true');
    if (!res.ok) return [];
    const data = await res.json();
    return data.data.map(a => ({
      title: a.title,
      titleEnglish: a.title_english,
      members: a.members,
      image: a.images?.jpg?.image_url
    }));
  } catch (e) {
    console.error('MAL error:', e);
    return [];
  }
}

function getTitleFromPost(post) {
  const subTitles = {
    anime: 'Anime Buzz', animemes: 'Meme Trend', gaming: 'Gaming Clip',
    wallstreetbets: 'WSB Alert', stocks: 'Stock Move', investing: 'Investment Insight',
    fitness: 'Fitness Trend', gym: 'Gym Content', bodybuilding: 'Bodybuilding',
    food: 'Food Trend', cooking: 'Recipe Idea', foodporn: 'Viral Dish',
    MakeupAddiction: 'Makeup Trend', SkincareAddiction: 'Skincare Buzz', beauty: 'Beauty Find',
    sports: 'Sports Moment', nba: 'NBA Highlight', soccer: 'Football Clip', nfl: 'NFL Play',
    cryptocurrency: 'Crypto Alert', bitcoin: 'Bitcoin News', ethereum: 'ETH Update',
    music: 'Music Buzz', hiphopheads: 'Hip-Hop', popheads: 'Pop Music',
    technology: 'Tech News', gadgets: 'Gadget Drop', apple: 'Apple News', Android: 'Android Update',
    Parenting: 'Parent Hack', Mommit: 'Mom Life', daddit: 'Dad Life',
    RealEstate: 'RE Insight', FirstTimeHomeBuyer: 'Home Buying', realestateinvesting: 'RE Investment',
    malefashionadvice: 'Mens Style', femalefashionadvice: 'Womens Style', streetwear: 'Streetwear'
  };
  return subTitles[post.sub] || 'Trending Now';
}

function extractSearchTerm(title) {
  // Get first 5-6 meaningful words
  return title
    .replace(/[\[\](){}]/g, '')
    .split(' ')
    .slice(0, 6)
    .join(' ');
}

function truncate(str, len) {
  return str.length > len ? str.slice(0, len) + '...' : str;
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}
