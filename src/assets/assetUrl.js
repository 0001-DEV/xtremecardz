// Only bundle optimized WebP images, vector SVGs, and modern videos
const assetModules = import.meta.glob('./*.{webp,svg,mp4,webm}', {
  eager: true,
  import: 'default'
});

const LEGACY_HASH_MAP = {
  'GCV570Tb0ZmpDoHGXAY3N5Vh2r8.png': 'logo-seplat-energy.png',
  '8tmvtGfhOVVmIrVAUqs9waQExg.png': 'logo-nova-bank.png',
  '0XbuTevuBnHJYx9DKL1GRkOBUUk.png': 'logo-invera-energy.png',
  'iQfFipkw27K0IjyZCHm5vGnKvEU.png': 'logo-optiva-capital.png',
  '8pDoOBBJyHWiSaN0gG2rWYKGH0Y.png': 'logo-guinness-nigeria.png',
  'RU1WIInwLchX3hRsYaT6E9XkvtU.png': 'logo-rainoil.png',
  'os1wVdf5rrzlyBNvLKxIACOR7ro.png': 'logo-ikeja-electric.png',
  'e0aRnbXw3kKmPWRS3NxYiBsxF5Y.webp': 'logo-sapetro-oil.webp',
  'q1yIUKqwDkzVb854iBSHW4lZ6P8.png': 'logo-tvc-communications.png',
  'GSIRRGf14EqnjS1zcX49ww1I.png': 'logo-iogc-petroleum.png',
  'itQitqLAZDWH9DHhSPoPvVF5kO8.png': 'logo-sterling-capital.png',
  '9F5Oaz0bZ86BRoJu0YMQjUtGo.svg': 'logo-horizon-group.svg',
  '9JkqgOhzgaW97POoV3QJBN6OKhw.png': 'logo-neca-nigeria.png',
  'Hc2wclYvwfkHy84Cgubp1aCMUM.png': 'logo-apex-synergy.png',
  'JyVElSfsuVxHhfLB88jM9BNonk.png': 'logo-falcon-oil.png',
  'dtEewob0v5vfGEgiK3rQ5sytVk.png': 'logo-credit-direct.png',
  'blsE8ntgNC0myl9MVfRRUmf9o.jpg': 'avatar-tariq-al-mansoor.jpg',
  'H7g08OdB1d2NhCmSTZz4iFHV2F4.png': 'avatar-elena-rostova.png',
  'ljF2u5K5KRhABVThBcOFz5BdXKg.jpeg': 'avatar-marcus-sterling.jpeg',
  'hYfCvJ3IVdEznEOwIQiiAxWOsPY.jpg': 'avatar-maya-zong.jpg',
  'E0DlVQ4cHxgNCHBSHOdAc7mG7w.jpg': 'avatar-daniel-perez.jpg',
  'pfX9Sn5qRme6iCFMisneY4YIt7I.jpg': 'avatar-siddharth-rao.jpg',
  'X0ECJ5xGgYrCVgHB8RYd3RABTQ.jpg': 'avatar-sarah-jenkins.jpg',
  'bphS41hVtvFCNiuHkZkxk8imJk.jpg': 'avatar-kemi-adebayo.jpg',
  'gDcaZH5xt6hqSU2VbK2snAw.jpg': 'avatar-ahmed-al-hassan.jpg',
  'P0sSNnMlhW7adaGkZFmKHL828bY.jpg': 'avatar-chinedu-okonkwo.jpg',
  'W13V3WO2YwDah4yBxCcZc70Es.jpg': 'avatar-fatima-bello.jpg',
  'CYC5VQ0ZcK8uEE5jBbm51FTJq0.jpg': 'avatar-amara-nwosu.jpg',
  'PIWQDqE3mZVxdwrIZvc8VQdMaOo.jpeg': 'team-joy-akosa.jpeg',
  'zTJqZZB8GsOFELbFZvLwRLasDus.jpeg': 'team-love-olaoye.jpeg',
  'xoH0PgrlSQG1BzGGpmB16ZjkV2I.jpg': 'team-olabisi-olaleye.jpg',
  'WRAp8VzH00hxe4XxQqAqA2UuJ0.jpg': 'card-24k-mirror-gold.jpg',
  'SBijkNBC3TclRbWyps5E1TZAD4.png': 'card-black-matte-stealth.png',
  'm23rWmTC1t117pl0p0yuKgkA2vE.png': 'card-gunmetal-titanium.png',
  'noNpD2fR8Da0MQ0ehkSf8BFajA.png': 'card-metal-vip-access.png',
  '1ilKe6L6KbWv5xrI6p4uunW2Es.png': 'card-submillimeter-cnc.png',
  'yyE2pUgUrjBeDKRRIF0gWhZRuhM.jpg': 'card-luxury-unboxing.jpg',
  'wlGihJYpWqbIZpHT1ClDFDgUmk.png': 'op2.webp',
  'o68ySUGItelO001iABjXqy2SM.png': 'card-corporate-id-system.png',
  '38hQqx2XpWVtVAMCUrp8MllUU.jpg': 'card-access-smart-nfc.jpg',
  'UfQB7tO8pjiN1b0SOhPXtAtkT0.jpg': 'card-accessories-lanyard.jpg',
  '3A40A4v52WoGH879ZyjpCtgSHI.png': 'card-membership-special.png',
  'zC4jLN8Gl7PEI1dnMBZtqihqGI.png': 'op2.webp',
  'card-metal-business-front.png': 'op2.webp',
  'card-elevate-cta-floating.png': 'op2.webp',
  'xMdWyxvX8jT2RJqub8GPYlnweA.png': 'qr-code-quote-scanner.png',
  'oUscxluBetLnso5wtiCRMM5TpDE.png': 'card-metal-dark-preview.png',
  'LuRk2mi9PkL9qpq8u7aAhmN27dM.png': 'icon-identity-bell.png',
  'VfPcVMbua1hRofTVGKZLXlg4k.jpg': 'black.webp',
  'ring-card-nova.jpg': 'black.webp',
  'CUgTBF7cbByxZQwWFMDNfXIz3P0.jpg': 'ring-card-seplat.jpg',
  'J4rNvZKvbrN2dGnk6QWrdshukM.jpg': 'ring-card-invera.jpg',
  'VILreelej6FJF9afHUpDst42A.jpg': 'ring-card-ikeja-electric.jpg',
  'KbC32uNkRogiHgIDhEAgdcpcVM.jpg': 'ring-card-rainoil.jpg',
  'NpFjo55ZAEbQNkN0qv3ycj4Yt4.jpg': 'ring-card-optiva.jpg',
  'bsnXpVxiTZRCi1WNX88kRJ5zw.png': 'ring-card-iogc.png',
  'r0DPyi62oGifYQcTojJdd5XRb8.png': 'ring-card-tvc.png',
  'cruV4sTOrLcmDG4xvwqyxbri1w.jpg': 'ring-card-sapetro.jpg',
  'lKRhEofMwZNBLJNUophq5OfQg.png': 'ring-card-guinness.png',
  'vKLA5noqez4ivqTZhi1pVCsC0.jpg': 'about-story-hero-left.jpg',
  'OYjbGFeFtRaK5xxouRxEn3zMtfA.jpg': 'about-story-hero-right.jpg',
  'bWh0pVd78Am5KRfPjOhMoF5Ddk.png': 'badge-certified-craft.png',
  'vK1naOOAfBeOfzjSqlloxH7w.png': 'badge-100-percent-metal.png',
  'c5yKOUxAULPtn3CoxX5b92vgJ8U.png': 'badge-precision-engineered.png',
  'MDc8e866Fs6chT3px99iqkoyo.jpg': 'about-craft-materials.jpg',
  'zFRvUTUggY7JssaqPWiRNdxCuFE.png': 'about-craft-sparkle.png',
  'jZ4gDm8VvvBuQI1lWsnRMTu4.png': 'about-craft-badge.png',
  '7AeCYMcqGCsC65f7s3s7l9eKk4.png': 'about-craft-star.png',
  '7LHrHtfQE6CEvh827HEXAxs3Ya8.png': 'about-earth-map.png',
  'xA3haEWkHhpeiKLMxOQGOu5jeY.svg': 'icon-globe-badge.svg',
  'Uvn5Mx5mAgY4bGYeoUUCmuDT1HY.svg': 'icon-arrow-diagonal.svg',
  'RSAGEJ3GHnXJZh25RBmTUYsgPN0.svg': 'icon-calendar-dark.svg',
  'TIE6j7FRwyBM9OUVaiuBat0Rms.svg': 'icon-clock-dark.svg',
  'DwvDzvq5ufVSuuLjScdVQSZ8ho.svg': 'icon-tag-light.svg',
  'yt1zM811Rtw2oj8FiZVyRNaehFs.svg': 'icon-meta-light.svg',
  'xs3x3LVAEfxRiibI6WzAtjXB8zs.jpg': 'blog-modern-nfc-future.jpg',
  'PmemE7Oy5EmmTl6dcCO8x6Wi68o.jpg': 'blog-laser-cut-finishes.jpg',
  'Vjf97vYKt0bpNIS1sLdjmOxD4o.jpg': 'blog-stainless-steel-longevity.jpg',
  '8PPo4xrKMwWrMsclJgmOl5Mo.png': 'blog-hybrid-smart-metal.png',
  'yq7uwG0c0PshAuxyZ7sFFzYrjA.jpg': 'blog-article-hero-banner.jpg',
  'Gtyqt0M3HovgDWQhC6mwWbJc.jpg': 'blog-article-detail-tall.jpg',
  'Rv0laiDKXOihHcLCHZslTO1KGbI.jpg': 'contact-visual-bg.jpg',
  'k1ZnZrxbA7yzw3gEgyzNFfUu31w.png': 'contact-card-graphic.png',
  'tLK0vd89o1TNNFSzF5qXoI9SVU.svg': 'icon-whatsapp-contact.svg',
  'UMQT61btnTYqLG4O8gklKle0U8.png': 'icon-mail-contact.png',
  '2XJieegrw2XRCWWN7Jvr36gBPE.png': 'icon-verified-shield.png'
};

export function getAsset(filename) {
  if (!filename) return '';
  const resolved = LEGACY_HASH_MAP[filename] || filename;

  // Auto-resolve WebP version for images (eliminates all heavy png/jpg files)
  const webpVersion = resolved.replace(/\.(png|jpe?g)$/i, '.webp');
  if (assetModules[`./${webpVersion}`]) {
    return assetModules[`./${webpVersion}`];
  }

  // Auto-resolve WebM version for videos if available
  if (/\.mp4$/i.test(resolved)) {
    const webmVersion = resolved.replace(/\.mp4$/i, '.webm');
    if (assetModules[`./${webmVersion}`]) {
      return assetModules[`./${webmVersion}`];
    }
  }

  return assetModules[`./${resolved}`] || assetModules[`./${webpVersion}`] || `/src/assets/${webpVersion}`;
}
