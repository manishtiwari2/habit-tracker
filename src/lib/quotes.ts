/**
 * Deterministic daily quote: the same day always shows the same line, so the
 * greeting card doesn't reshuffle on every render or refresh.
 */
const QUOTES: { text: string; author: string }[] = [
  { text: "We are what we repeatedly do. Excellence, then, is not an act but a habit.", author: "Will Durant" },
  { text: "You do not rise to the level of your goals. You fall to the level of your systems.", author: "James Clear" },
  { text: "Discipline is choosing between what you want now and what you want most.", author: "Abraham Lincoln" },
  { text: "The successful warrior is the average man, with laser-like focus.", author: "Bruce Lee" },
  { text: "Small disciplines repeated with consistency lead to great achievements.", author: "John Maxwell" },
  { text: "It is not that we have a short time to live, but that we waste a lot of it.", author: "Seneca" },
  { text: "Motivation gets you going, but discipline keeps you growing.", author: "John Maxwell" },
  { text: "The chains of habit are too light to be felt until they are too heavy to be broken.", author: "Warren Buffett" },
  { text: "First we make our habits, then our habits make us.", author: "John Dryden" },
  { text: "How we spend our days is, of course, how we spend our lives.", author: "Annie Dillard" },
  { text: "You will never change your life until you change something you do daily.", author: "John Maxwell" },
  { text: "Waste no more time arguing what a good person should be. Be one.", author: "Marcus Aurelius" },
  { text: "The difference between who you are and who you want to be is what you do.", author: "Bill Phillips" },
  { text: "Consistency is what transforms average into excellence.", author: "Tony Robbins" },
  { text: "A river cuts through rock not because of its power, but its persistence.", author: "Jim Watkins" },
  { text: "Do the hard things while they are easy, and the great things while they are small.", author: "Lao Tzu" },
  { text: "Every action you take is a vote for the type of person you wish to become.", author: "James Clear" },
  { text: "The pain of discipline weighs ounces; the pain of regret weighs tons.", author: "Jim Rohn" },
  { text: "Don't count the days. Make the days count.", author: "Muhammad Ali" },
  { text: "Suffer the pain of discipline or suffer the pain of regret.", author: "Unknown" },
  { text: "What you do every day matters more than what you do once in a while.", author: "Gretchen Rubin" },
  { text: "Well begun is half done.", author: "Aristotle" },
  { text: "Success is the sum of small efforts repeated day in and day out.", author: "Robert Collier" },
  { text: "The best time to plant a tree was twenty years ago. The second best is now.", author: "Proverb" },
  { text: "Nothing will work unless you do.", author: "Maya Angelou" },
  { text: "Amateurs sit and wait for inspiration. The rest of us just get up and go to work.", author: "Stephen King" },
  { text: "Fall seven times, stand up eight.", author: "Japanese Proverb" },
  { text: "You don't have to be great to start, but you have to start to be great.", author: "Zig Ziglar" },
  { text: "Order your soul. Reduce your wants.", author: "Augustine" },
  { text: "Energy and persistence conquer all things.", author: "Benjamin Franklin" },
  { text: "The obstacle on the path becomes the way.", author: "Marcus Aurelius" },
];

export function quoteOfDay(iso: string): { text: string; author: string } {
  let h = 0;
  for (let i = 0; i < iso.length; i++) h = (h * 31 + iso.charCodeAt(i)) >>> 0;
  return QUOTES[h % QUOTES.length];
}

export function greeting(name: string, date = new Date()): string {
  const hr = date.getHours();
  if (hr < 5) return `Still up, ${name}?`;
  if (hr < 12) return `Good morning, ${name}`;
  if (hr < 17) return `Good afternoon, ${name}`;
  if (hr < 21) return `Good evening, ${name}`;
  return `Winding down, ${name}`;
}
