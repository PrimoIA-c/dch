const TAB_COLORS = { bonus: '#7c3aed', discord: '#5865F2', youtube: '#FF0000', live: '#16a34a' };

const LANGS = [
  { code: 'fr', flag: '<img src="https://flagcdn.com/w40/fr.png" width="28" style="border-radius:4px">', label: 'Français' },
  { code: 'en', flag: '<img src="https://flagcdn.com/w40/gb.png" width="28" style="border-radius:4px">', label: 'English' },
  { code: 'de', flag: '<img src="https://flagcdn.com/w40/de.png" width="28" style="border-radius:4px">', label: 'Deutsch' },
  { code: 'ca', flag: '<img src="https://flagcdn.com/w40/ca.png" width="28" style="border-radius:4px">', label: 'Canada' },
];

function showSplash() {
  const splash = document.getElementById('splash');
  // app.classList.add('hidden');  ← supprime cette ligne
  splash.classList.remove('hidden', 'fade-out');
  splash.style.display = 'flex';
  splash.style.opacity = '1';
  
  splash.innerHTML = `
    <div class="splash-inner">
      <img src="assets/logo.png" alt="Degen Club House" class="splash-logo">
      <p class="splash-sub">Choisissez votre langue · Choose your language · Sprache wählen</p>
      <div class="splash-grid">
        ${LANGS.map(l => `
          <button class="lang-btn" data-lang="${l.code}">
            ${l.flag}
            <span class="lang-label">${l.label}</span>
          </button>
        `).join('')}
      </div>
    </div>
  `;

  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      localStorage.setItem('dch_lang', btn.dataset.lang);
      hideSplash(btn.dataset.lang);
    });
  });
}

function hideSplash(lang) {
  const splash = document.getElementById('splash');
  splash.classList.add('fade-out');
  setTimeout(() => {
    splash.classList.add('hidden');
    splash.style.display = 'none';
    initApp(lang);
  }, 400);
}

function renderBonusSection(lang) {
  const casinos = CASINOS[lang] || CASINOS['en'];
  const featured = casinos.find(c => c.featured);
  const rest = casinos.filter(c => !c.featured);
  let html = '';

  if (featured) {
    const bg = featured.banner
      ? `background: linear-gradient(rgba(0,0,0,0.5), rgba(0,0,0,0.5)), url('${featured.banner}') center/cover no-repeat;`
      : `background: linear-gradient(135deg, #6d28d9 0%, #4c1d95 100%);`;
    html += `
      <a href="${featured.url}" class="featured reveal d3" target="_blank" rel="noopener noreferrer">
        <div class="feat-banner" style="${bg}">
          <span class="feat-num">★</span>
          <div class="feat-right">
            ${featured.tags.map(t => `<span class="feat-tag">${t}</span>`).join('')}
          </div>
        </div>
        <div class="feat-info">
          <strong>${featured.name}</strong>
          <p>${featured.desc}</p>
        </div>
      </a>
    `;
  }

  html += '<div class="grid">';
  rest.forEach((c, i) => {
    const delay = ['d4','d4','d5','d5','d6','d6','d7','d7'][i] || 'd8';
    html += `
      <a href="${c.url}" class="card reveal ${delay}" target="_blank" rel="noopener noreferrer">
        <div class="card-banner ${c.color}">
          <span class="card-num">${i + 1}</span>
          <div class="card-logo-area"><span class="card-logo-text">${c.name}</span></div>
          <span class="card-percent">${c.bonus}</span>
          <div class="card-right">
            ${c.tags.map(t => `<span class="card-tag">${t}</span>`).join('')}
          </div>
        </div>
        <div class="card-info">
          <strong>${c.name}</strong>
          <p>${c.desc}</p>
        </div>
      </a>
    `;
  });
  html += '</div>';
  return html;
}

function initApp(lang) {
  const t = UI_TEXT[lang] || UI_TEXT['en'];
  document.getElementById('app').classList.remove('hidden');
  document.getElementById('app').style.display = 'block';   

  document.querySelector('.header-desc').textContent = t.header_desc;
  document.querySelector('.tab[data-target="bonus"]').textContent = t.tab_bonus;
  document.querySelector('.tab[data-target="discord"]').textContent = t.tab_discord;
  document.querySelector('.tab[data-target="youtube"]').textContent = t.tab_youtube;
  document.querySelector('.tab[data-target="live"]').textContent = t.tab_live;
  document.querySelector('.live-soon').textContent = t.live_soon;
  document.querySelector('.discord-card-title').textContent = t.discord_title;
  document.querySelector('.discord-card-sub').textContent = t.discord_sub;
  document.querySelector('.discord-btn').textContent = t.discord_btn;
  document.querySelector('.youtube-card-title').textContent = t.yt_title;
  document.querySelector('.youtube-card-sub').textContent = t.yt_sub;
  document.querySelector('.youtube-btn').textContent = t.yt_btn;
  document.querySelector('.soc-live-title').textContent = t.soc_live_title;
  document.querySelector('.soc-live-desc').textContent = t.soc_live_desc;
  document.querySelector('.soc-yt-title').textContent = t.soc_yt_title;
  document.querySelector('.soc-yt-desc').textContent = t.soc_yt_desc;
  document.querySelector('.soc-dc-title').textContent = t.soc_dc_title;
  document.querySelector('.soc-dc-desc').textContent = t.soc_dc_desc;
  document.querySelector('.footer-legal').textContent = t.footer_legal;
  document.querySelector('.footer-rg').textContent = t.footer_rg;
  document.querySelector('.footer-aff').textContent = t.footer_aff;
  document.querySelector('.change-lang-btn').textContent = t.change_lang;

  const changeLangBtn = document.querySelector('.change-lang-btn');
  changeLangBtn.replaceWith(changeLangBtn.cloneNode(true));
  document.querySelector('.change-lang-btn').addEventListener('click', () => {
    localStorage.removeItem('dch_lang');
    document.getElementById('app').classList.add('hidden');
    showSplash();
  });

  document.getElementById('bonus-content').innerHTML = renderBonusSection(lang);
  initTabs();
}

function setTabActive(tab) {
  if (!tab) return;
  const target = tab.dataset.target;
  const color = TAB_COLORS[target] || '#7c3aed';
  tab.classList.add('active');
  tab.style.background = color;
  tab.style.color = '#fff';
  tab.style.borderColor = color;
  document.getElementById('section-' + target).classList.add('active');
}

function resetTab(tab) {
  tab.classList.remove('active');
  tab.style.background = '';
  tab.style.color = '';
  tab.style.borderColor = '';
}

function initTabs() {
  const initTab = document.querySelector('.tab.active');
  setTabActive(initTab);
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => resetTab(t));
      document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
      setTabActive(tab);
      document.getElementById('section-' + tab.dataset.target).classList.add('active');
    });
  });
}

function boot() {
  const savedLang = localStorage.getItem('dch_lang');
  if (savedLang && CASINOS[savedLang]) {
    initApp(savedLang);   
  } else {
    initApp('fr');        
  }
  showSplash();           
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}

const mouseOrb = document.createElement('div');
mouseOrb.style.cssText = `
  position: fixed;
  width: 500px;
  height: 500px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(124,58,237,0.18) 0%, transparent 70%);
  pointer-events: none;
  z-index: 0;
  transform: translate(-50%, -50%);
  transition: left 0.12s ease, top 0.12s ease;
  filter: blur(40px);
`;
document.body.appendChild(mouseOrb);

document.addEventListener('mousemove', (e) => {
  mouseOrb.style.left = e.clientX + 'px';
  mouseOrb.style.top = e.clientY + 'px';
});