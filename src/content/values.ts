// "What I care about" on the About page.

export type Value = {
  title: string
  text: string
}

export const values: Value[] = [
  {
    title: 'Stay curious',
    text: "I never want to stop asking why. Curiosity turns problems into puzzles and setbacks into lessons. It's also how I ended up with a server rack at home.",
  },
  {
    title: 'Make the right thing easy',
    text: "Good intentions don't scale; good systems do, and not just in tech. Half of it is knowing yourself. I never get around to booking appointments, so I book the next one before I leave. Set it up once, and the right thing just happens.",
  },
  {
    title: 'Use AI well',
    text: 'News flash: AI is fundamentally changing how we work. I use it a lot (this site included), and I want to use it well without losing the spark that makes my projects uniquely mine.',
  },
  {
    title: 'A healthy dose of paranoia',
    text: "Nothing is ever fully secure, so I build like someone's going to try anyway. Most of what I know about security, I learned by running (and breaking) my own homelab.",
  },
]
