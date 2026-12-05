import localFont from 'next/font/local'

// Tipografías de la revista, guardadas en el propio sitio (app/fonts) para que el build no dependa de Google Fonts.
export const caslon = localFont({
  src: [
    { path: '../app/fonts/LibreCaslonText.woff2', weight: '400 700', style: 'normal' },
    { path: '../app/fonts/LibreCaslonText-Italic.woff2', weight: '400 700', style: 'italic' },
  ],
  variable: '--font-caslon',
  display: 'swap',
})

export const bodoni = localFont({
  src: [
    { path: '../app/fonts/BodoniModa.woff2', weight: '400 900', style: 'normal' },
    { path: '../app/fonts/BodoniModa-Italic.woff2', weight: '400 900', style: 'italic' },
  ],
  variable: '--font-bodoni',
  display: 'swap',
})
