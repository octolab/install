import { Footer, Layout, Navbar } from 'nextra-theme-docs'
import { Head } from 'nextra/components'
import { getPageMap } from 'nextra/page-map'
import 'nextra-theme-docs/style.css'
import './globals.css'
import './brand.css'
import './landing.css'
import { siteUrl } from '../site.mjs'

export const metadata = {
  title: { default: 'install.octolab.org — OctoLab tools, one line from your PATH.', template: '%s · install.octolab.org' },
  description: 'The install scripts of OctoLab: what each one installs, from which release, and a link to the project’s own site.',
  metadataBase: new URL(siteUrl),
  icons: { icon: `${process.env.BASE_PATH || ''}/icon.svg` },
}

export default async function RootLayout({ children }) {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <Head color={{ hue: 148, saturation: 59, lightness: { light: 28, dark: 63 } }} backgroundColor={{ light: 'rgb(245, 247, 242)', dark: 'rgb(14, 19, 16)' }} />
      <body>
        <Layout
          navbar={<Navbar logo={<span className="wordmark"><span className="brand-emoji" aria-hidden="true">📦</span>octolab/install</span>} projectLink="https://github.com/octolab/install" />}
          pageMap={await getPageMap()}
          docsRepositoryBase="https://github.com/octolab/install/tree/main/docs"
          footer={<Footer><div className="site-footer"><span><b>octolab/install</b> <span>OctoLab tools, one line from your PATH.</span></span><span>MIT © {new Date().getFullYear()} <a href="https://github.com/octolab">OctoLab</a></span></div></Footer>}
          search={null}
          copyPageButton={false}
          feedback={{ content: 'Something wrong with a script?', link: 'https://github.com/octolab/install/issues/new' }}
          nextThemes={{ defaultTheme: 'system' }}
        >
          {children}
        </Layout>
      </body>
    </html>
  )
}
