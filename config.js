// Configuration for the scroll animation and memories photo gallery
const CONFIG = {
  // Section 1: Hero Video Animation
  frameCount: 795,
  basePath: 'assets/frames/hero/frame_',
  mobileBasePath: 'assets/frames/hero-mobile/frame_',
  extension: '.webp',
  padLength: 4,
  width: 1600,
  height: 900,
  mobileWidth: 960,
  mobileHeight: 540,

  // Frontend-only convenience gate; not secure authentication.
  privateAccess: {
    enabled: true,
    password: '050207',
    privatePage: 'private/index.html',
    maxAttempts: 5
  },

  // Section 2: Our Memories Photo Gallery
  gallery: [
    {
      src: 'assets/images/gallery/photo-01.jpeg',
      title: 'That Beautiful Smile',
      caption: 'The moment that made the entire universe pause and shine a little brighter.',
      date: 'Special Memories',
      aspect: 'portrait'
    },
    {
      src: 'assets/images/gallery/photo-02.jpeg',
      title: 'A Moment Worth Remembering',
      caption: 'Lost in the rhythm of laughter, making memories that time can never fade.',
      date: 'Sweet Moments',
      aspect: 'landscape'
    },
    {
      src: 'assets/images/gallery/photo-03.jpeg',
      title: 'My Favourite View',
      caption: 'In every crowd, my eyes will always search for you and find home.',
      date: 'Pure Happiness',
      aspect: 'portrait'
    },
    {
      src: 'assets/images/gallery/photo-04.jpeg',
      title: 'Forever in My Memories',
      caption: 'A quiet afternoon, gentle words, and a bond that only grows deeper with time.',
      date: 'Unforgettable Days',
      aspect: 'square'
    },
    {
      src: 'assets/images/gallery/photo-05.jpeg',
      title: 'Radiance & Grace',
      caption: 'Your effortless poise brings warmth to every single day we share.',
      date: 'Treasured Times',
      aspect: 'portrait'
    },
    {
      src: 'assets/images/gallery/photo-06.jpeg',
      title: 'Stolen Whispers',
      caption: 'When silence speaks louder than any word could ever articulate.',
      date: 'Golden Hours',
      aspect: 'landscape'
    },
    {
      src: 'assets/images/gallery/photo-07.jpeg',
      title: 'Heart Full of Stars',
      caption: 'Some souls illuminate everything they touch — you are one of them.',
      date: 'Under The Sky',
      aspect: 'portrait'
    },
    {
      src: 'assets/images/gallery/photo-08.jpeg',
      title: 'The Sweetest Chapters',
      caption: 'Every page with you is an adventure written in golden sunlight.',
      date: 'Forever & Always',
      aspect: 'square'
    },
    {
      src: 'assets/images/gallery/photo-09.jpeg',
      title: 'Gentle Glow',
      caption: 'A smile that lights up the darkest rooms and makes hearts feel at peace.',
      date: 'Serene Days',
      aspect: 'portrait'
    },
    {
      src: 'assets/images/gallery/photo-10.jpeg',
      title: 'Moments Like Poetry',
      caption: 'Every glance holds a stanza, every smile a verse in our story.',
      date: 'Written in the Stars',
      aspect: 'landscape'
    },
    {
      src: 'assets/images/gallery/photo-11.jpeg',
      title: 'Infinite Grace',
      caption: 'Surrounded by flowers, yet you remain the most stunning blooms of all.',
      date: 'In Bloom',
      aspect: 'portrait'
    },
    {
      src: 'assets/images/gallery/photo-12.jpeg',
      title: 'Laughter Caught on Film',
      caption: 'The kind of joy that bubbles effortlessly and stays forever.',
      date: 'Cherished Times',
      aspect: 'square'
    },
    {
      src: 'assets/images/gallery/photo-13.jpeg',
      title: 'Quiet Reflections',
      caption: 'In the gentle stillness, realizing how extraordinarily lucky I am.',
      date: 'Peaceful Moments',
      aspect: 'portrait'
    },
    {
      src: 'assets/images/gallery/photo-14.jpg',
      title: 'Sunsets & Smiles',
      caption: 'Watching the day turn to dusk with the person who makes every second worthwhile.',
      date: 'Dusk till Dawn',
      aspect: 'landscape'
    },
    {
      src: 'assets/images/gallery/photo-15.jpg',
      title: 'A Story Still Being Written',
      caption: 'The best chapters are the ones we are living right now.',
      date: 'Our Journey',
      aspect: 'portrait'
    },
    {
      src: 'assets/images/gallery/photo-16.jpg',
      title: 'Always and Forever',
      caption: 'No matter where life leads, every path will always bring me back to you.',
      date: 'Eternity',
      aspect: 'square'
    }
  ]
};

function getThemeColor(token, alpha) {
  const property = token.startsWith('--') ? token : `--color-${token}`;
  const styles = window.getComputedStyle(document.documentElement);
  const color = styles.getPropertyValue(property).trim();
  if (!color) throw new Error(`Missing theme color token: ${property}`);
  if (alpha === undefined) return color;

  const channels = styles.getPropertyValue(`${property}-rgb`).trim();
  if (!channels) throw new Error(`Missing RGB channels for theme color token: ${property}`);
  const opacity = Number(alpha);
  if (!Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
    throw new RangeError(`Theme color alpha must be between 0 and 1: ${alpha}`);
  }
  return `rgba(${channels}, ${opacity})`;
}

if (typeof window !== 'undefined') window.getThemeColor = getThemeColor;

if (typeof module !== 'undefined' && module.exports) {
  module.exports = CONFIG;
}
