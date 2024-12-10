// The public origin of the site, derived at build time: cd.scripts.yml passes
// the GitHub Pages URL as SITE_URL, so a domain change needs no edits here.
// A static export without it would ship localhost links in canonical and OG
// tags, and commands that fetch scripts from localhost.
if (process.env.TARGET === 'static' && !process.env.SITE_URL) {
  throw new Error('SITE_URL is required for a static export, e.g. SITE_URL=https://install.octolab.org/')
}

export const siteUrl = (process.env.SITE_URL || 'http://localhost:3000').replace(/\/*$/, '/')

// The address the commands of the page fetch scripts from: the site itself
// once exported, the public one under `next dev`, which serves no scripts.
export const scriptOrigin = process.env.SITE_URL ? siteUrl : 'https://install.octolab.org/'
