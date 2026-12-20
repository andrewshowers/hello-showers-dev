// Facts about the site and its owner, in one place. Pages import from here
// instead of repeating them, so a change (a new link, a new headline) is made once.

export const site = {
  name: 'Andrew Showers',
  // The site's own address, for link previews and the sitemap.
  url: 'https://hello.showers.dev',
  // The home page's description in search results and link previews.
  description: 'Andrew Showers: projects and writing.',
  // The home page's headline: the first thing anyone reads.
  headline: "Hi, I'm Andrew.",
  mobileIntro: 'I learn by building things I’m curious about. This site is one of them.',
  intro: [
    'I think technology is pretty cool, and I enjoy the process (and pain) of hands-on learning.',
    'I\'m a big believer in personal projects and in doing things "without a reason." Some of the best things I\'ve learned came from building something just because I was curious. This site is one of them.',
  ],
  links: {
    github: 'https://github.com/andrewshowers',
    blog: 'https://blog.showers.dev',
    source: 'https://github.com/andrewshowers/hello-showers-dev',
  },
}
