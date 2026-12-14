// "What I care about" on the About page.

export type Value = {
  title: string
  text: string
}

export const values: Value[] = [
  {
    title: 'Curiosity',
    text: 'The best engineers I know never stop asking why. Curiosity turns problems into puzzles and setbacks into lessons.',
  },
  {
    title: 'Systems that help people succeed',
    text: "Good intentions don't scale; good systems do. The right tooling and workflows make doing the right thing the easy thing.",
  },
  {
    title: 'Using AI well',
    text: 'AI is changing how we work faster than we can reflect on it. I want to use it well without losing what makes the work human.',
  },
  {
    title: 'Security as part of quality',
    text: "It's not a gate at the end. Secure-by-default habits and threat thinking, most of which I learned by running my own homelab.",
  },
]
