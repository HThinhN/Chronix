function icon(name: string, color: string, edge: string, shape: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
    <defs>
      <radialGradient id="bg"><stop stop-color="${edge}"/><stop offset="1" stop-color="#04122c"/></radialGradient>
      <linearGradient id="gem" x2=".7" y2="1">
        <stop stop-color="white"/><stop offset=".34" stop-color="${color}"/>
        <stop offset=".68" stop-color="${edge}"/><stop offset="1" stop-color="${color}"/>
      </linearGradient>
      <linearGradient id="light" x2=".4" y2="1">
        <stop stop-color="${edge}"/><stop offset=".58" stop-color="${color}"/><stop offset="1" stop-color="white"/>
      </linearGradient>
    </defs>
    <circle cx="50" cy="50" r="50" fill="url(#bg)"/>
    <g fill="url(#gem)" stroke="${color}" stroke-width=".6" stroke-linejoin="round">${shape}</g>
  </svg>`
  return { name, src: `data:image/svg+xml,${encodeURIComponent(svg)}` }
}

export const avatars = [
  icon('Cube', '#37ffff', '#006078', `
    <path d="M50 14 83 33 50 53 17 33Z"/>
    <path fill="url(#light)" d="M17 33 50 53V89L17 70Z"/>
    <path d="M83 33 50 53V89L83 70Z"/>
    <path fill="white" opacity=".24" d="M50 14V52L17 70V33L50 53 83 33V70L50 52Z"/>
    <path fill="none" stroke="white" d="M17 33 50 53 83 33M50 53V89"/>`),
  icon('Lightning', '#45dfff', '#5634bb', `
    <path d="M4 51 55 7 82 16 40 53 88 44 39 94 17 81 57 43Z"/>
    <path fill="url(#light)" d="M17 81 55 7 82 16Z"/>
    <path fill="#976bff" d="M40 53 91 29 57 43Z"/>`),
  icon('Pyramid', '#ffe298', '#b16a05', `
    <path fill-rule="evenodd" d="M50 10 88 79H12ZM31 45H69L50 79Z"/>
    <path fill="url(#light)" d="M50 10V45H31ZM12 79 31 45V79ZM69 45V79H50Z"/>`),
  icon('Moon', '#aaaaff', '#3936a2', `
    <path d="M61 13A39 39 0 1 0 88 68A34 34 0 0 1 61 13Z"/>
    <path fill="url(#light)" d="M61 13C4 24 31 108 88 68A39 39 0 1 1 61 13"/>
    <path fill="white" d="M71 26Q71 39 84 41Q71 42 71 56Q69 42 57 41Q69 39 71 26"/>`),
  icon('Crystal', '#ffb3ff', '#7120ac', `
    <path d="M50 10 88 50 50 90 12 50Z"/>
    <path fill="url(#light)" d="M50 10V54L12 50ZM50 54 88 50 50 90Z"/>
    <path fill="white" opacity=".45" d="M50 10 57 47 88 50 57 55 50 90 44 55 12 50 44 47Z"/>`),
]
