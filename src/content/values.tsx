// "What I care about" on the About page.
//
// This file is .tsx, not .ts, so a value's text can include JSX, like the
// link to the guestbook below. Most entries are just a string.

import type { ReactNode } from 'react'
import { Link } from 'react-router'

export type Value = {
  title: string
  text: ReactNode
}

export const values: Value[] = [
  {
    title: 'Stay curious',
    text: 'Most of my projects start with "I wonder if I could…" Some end a weekend later. Some are still going. It\'s also how I ended up with a server rack at home.',
  },
  {
    title: 'Make the right thing easy',
    text: "Good intentions don't scale; good systems do. This idea applies to so much more than just technology. Half the battle is knowing yourself, and the other half is setting yourself up for success. I'm terrible about following up to book appointments and set up meetings, so I have a rule: schedule it in the moment, not \"later.\" Put a system in place once, and the right thing just happens.",
  },
  {
    title: 'Use AI well',
    text: 'News flash: AI is kind of a big deal. I use it a lot (this site included), and I want to use it well without losing the spark that makes my projects uniquely mine.',
  },
  {
    title: 'A healthy dose of paranoia',
    text: (
      <>
        It's not paranoia if they really are scanning your ports (they are). Nothing is ever 100%
        secure, but "annoying" is often enough. And if you don't use a password manager, come find
        me in the <Link to="/guestbook">guestbook</Link> and I'll talk you into one.
      </>
    ),
  },
]
