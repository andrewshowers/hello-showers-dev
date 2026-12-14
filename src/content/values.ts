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
    text: "Good intentions don't scale; good systems do. If I've done something by hand twice, I start wondering how to automate it.",
  },
  {
    title: 'Use AI well',
    text: "AI is changing how we work faster than we can reflect on it. I use it a lot (this site included), and I want to use it well without losing what makes the work human.",
  },
  {
    title: 'Security is part of quality',
    text: "Not a gate at the end. Most of what I know about it, I learned by running (and breaking) my own homelab.",
  },
]
