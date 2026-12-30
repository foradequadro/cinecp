/**
 * Cine Cornélio Procópio - script simples
 * - carrega os dados de data/filmes.json
 * - renderiza os cards de programação
 * - filtros por dia
 * - menu mobile
 *
 * Para atualizar os filmes/horários, edite: data/filmes.json
 */

const DATA_URL = 'data/filmes.json';

// Estado carregado do JSON
let PROGRAMACAO = { periodo: '', hojeKey: 'qui', amanhaKey: 'sex', filmes: [] };
let DESTAQUE = null;
let EM_BREVE = [];

function getDayKey(date = new Date()) {
  const map = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
  return map[date.getDay()];
}

function getHojeKey() {
  return getDayKey(new Date());
}

function getAmanhaKey() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return getDayKey(d);
}

async function carregarDados() {
  const resposta = await fetch(DATA_URL, { cache: 'no-store' });
  if (!resposta.ok) {
    throw new Error(`Falha ao carregar ${DATA_URL} (${resposta.status})`);
  }
  const dados = await resposta.json();

  // Normaliza estrutura esperada (com fallback seguro)
  const prog = dados.programacao || {};
  PROGRAMACAO = {
    periodo: prog.periodo || '',
    // Dinâmico: baseado na data atual do visitante
    hojeKey: getHojeKey(),
    amanhaKey: getAmanhaKey(),
    filmes: Array.isArray(prog.filmes) ? prog.filmes : []
  };

  DESTAQUE = dados.destaque || null;
  EM_BREVE = Array.isArray(dados.emBreve) ? dados.emBreve : [];
}

const DAY_LABELS = {
  dom: 'Domingo',
  seg: 'Segunda',
  ter: 'Terça',
  qua: 'Quarta',
  qui: 'Quinta',
  sex: 'Sexta',
  sab: 'Sábado'
};

const DAY_ORDER = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];

function getClassBadge(cl) {
  const safe = String(cl || '').toUpperCase();
  const cls = safe === 'L' ? 'class-l' : `class-${safe}`;
  return `<span class="tag tag-class ${cls}" title="Classificação ${safe === 'L' ? 'Livre' : safe + ' anos'}">${safe}</span>`;
}

function formatLang(lang) {
  return lang === 'LEG' ? 'LEG' : 'DUB';
}

function isPromoSession(sessao, dayKey) {
  if (sessao.promo) return true;
  if (sessao.promoDay && sessao.promoDay === dayKey) return true;
  // Regra prática: terça costuma ser promoção (conforme informação do site)
  if (dayKey === 'ter') return true;
  return false;
}

function sessionMatchesFilter(sessao, filter) {
  const { hojeKey, amanhaKey } = PROGRAMACAO;
  if (filter === 'semana') return true;
  if (filter === 'hoje') return sessao.dias.includes(hojeKey);
  if (filter === 'amanha') return sessao.dias.includes(amanhaKey);
  if (filter === 'promocao') return sessao.dias.some((d) => isPromoSession(sessao, d));
  return true;
}

function getSessionsForFilter(filme, filter) {
  return filme.sessoes.filter((s) => sessionMatchesFilter(s, filter));
}

function getSessionDaysForDisplay(sessao, filter) {
  if (filter === 'hoje') return [PROGRAMACAO.hojeKey].filter((d) => sessao.dias.includes(d));
  if (filter === 'amanha') return [PROGRAMACAO.amanhaKey].filter((d) => sessao.dias.includes(d));
  if (filter === 'promocao') return sessao.dias.filter((d) => isPromoSession(sessao, d));
  return sessao.dias;
}

function groupSessionsForDisplay(filme, filter) {
  const matching = getSessionsForFilter(filme, filter);
  const groups = [];

  matching.forEach((sessao) => {
    const days = getSessionDaysForDisplay(sessao, filter);
    if (!days.length) return;

    // Para "semana", mostramos o rótulo do próprio bloco (mais legível)
    if (filter === 'semana') {
      const key = `${sessao.label}|${sessao.hora}|${sessao.lang}|${sessao.obs || ''}`;
      const existing = groups.find((g) => g.key === key);
      if (!existing) {
        groups.push({
          key,
          label: sessao.label,
          sub: sessao.obs || (sessao.lang === 'LEG' ? 'Legendado' : 'Dublado'),
          times: [{ hora: sessao.hora, lang: sessao.lang, url: filme.compraUrl, promo: sessao.dias.some((d) => isPromoSession(sessao, d)) }]
        });
      }
      return;
    }

    // Para hoje/amanhã/promoção, agrupamos por dia
    days.forEach((day) => {
      const label = DAY_LABELS[day] || day;
      const sub = day === 'ter' ? 'Promoção (todos pagam meia)' : (sessao.obs || (sessao.lang === 'LEG' ? 'Legendado' : 'Dublado'));
      let group = groups.find((g) => g.day === day);
      if (!group) {
        group = { day, label, sub, times: [] };
        groups.push(group);
      }
      const timeKey = `${sessao.hora}-${sessao.lang}`;
      if (!group.times.find((t) => `${t.hora}-${t.lang}` === timeKey)) {
        group.times.push({ hora: sessao.hora, lang: sessao.lang, url: filme.compraUrl, promo: isPromoSession(sessao, day) });
      }
    });
  });

  // Ordena grupos por dia quando aplicável
  groups.sort((a, b) => {
    const ia = DAY_ORDER.indexOf(a.day);
    const ib = DAY_ORDER.indexOf(b.day);
    if (ia === -1 && ib === -1) return 0;
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });

  // Ordena horários
  groups.forEach((g) => g.times.sort((a, b) => a.hora.localeCompare(b.hora)));
  return groups;
}

function renderFeatured() {
  const el = document.getElementById('heroFeatured');
  if (!el) return;
  const d = DESTAQUE;
  if (!d) {
    el.innerHTML = '';
    return;
  }
  el.innerHTML = `
    <article class="featured-card">
      <img class="featured-poster" src="${d.poster}" alt="Cartaz do filme ${d.titulo}" loading="eager">
      <div class="featured-content">
        <p class="featured-label">Em destaque</p>
        <h2>${d.titulo}</h2>
        <p class="featured-meta">${d.info}<br>${d.genero} • ${d.duracao}</p>
        <div class="featured-tags">
          <span class="tag tag-laser">Full Laser</span>
          <span class="tag tag-promo">${d.selo || 'Destaque'}</span>
          ${getClassBadge(d.classificacao)}
        </div>
        <div class="featured-actions">
          <a class="btn btn-primary" href="${d.compraUrl}" target="_blank" rel="noopener noreferrer">Garantir ingresso</a>
          <a class="btn btn-secondary" href="#programacao">Ver programação</a>
        </div>
      </div>
    </article>
  `;
}

function renderMovies(filter = 'hoje') {
  const grid = document.getElementById('moviesGrid');
  if (!grid) return;

  const cards = PROGRAMACAO.filmes.map((filme) => {
    const groups = groupSessionsForDisplay(filme, filter);
    return { filme, groups };
  }).filter(({ groups }) => groups.length > 0);

  if (!cards.length) {
    grid.innerHTML = `
      <div class="empty-state">
        <strong>Nenhuma sessão encontrada para este filtro.</strong>
        <p>Tente ver a "Semana toda" ou confira a compra online para horários atualizados.</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = cards.map(({ filme, groups }) => {
    const hasPromo = groups.some((g) => g.times.some((t) => t.promo) || g.day === 'ter');
    const totalHorarios = groups.reduce((acc, g) => acc + g.times.length, 0);
    const muitosHorarios = totalHorarios > 3 || groups.length > 2;
    const cardClass = muitosHorarios ? 'movie-card movie-card--long' : 'movie-card';
    const sessoesClass = totalHorarios > 4 ? 'sessions sessions-compact' : 'sessions';
    return `
      <article class="${cardClass}" id="filme-${filme.id}">
        <div class="movie-poster-wrap">
          <img class="movie-poster" src="${filme.poster}" alt="Cartaz do filme ${filme.titulo}" loading="lazy">
          <span class="movie-poster-badge">${filme.sala}</span>
        </div>

        <div class="movie-main">
          <div class="movie-top">
            <div class="movie-tags">
              ${getClassBadge(filme.classificacao)}
              <span class="tag">${filme.genero.split(',')[0]}</span>
              <span class="tag">${filme.duracao}</span>
              ${hasPromo ? '<span class="tag tag-promo">Promoção</span>' : ''}
            </div>
            <h3 class="movie-title">${filme.titulo}</h3>
            <p class="movie-meta">${filme.genero} • ${filme.sala} • ${filme.sessoes.some(s => s.lang === 'LEG') ? 'DUB/LEG' : 'Dublado'}</p>
          </div>
          <p class="movie-synopsis">${filme.sinopse}</p>
        </div>

        <div class="${sessoesClass}">
          <p class="sessions-label">Sessões</p>
          <div class="session-groups">
            ${groups.map((group) => `
              <div class="session-group">
                <div class="session-day">
                  ${group.label}
                  <span>${group.sub || ''}</span>
                </div>
                <div class="session-times">
                  ${group.times.map((t) => `
                    <a class="time-btn" href="${t.url}" target="_blank" rel="noopener noreferrer" aria-label="Comprar ingresso para ${filme.titulo} ${group.label} às ${t.hora} ${t.lang === 'LEG' ? 'legendado' : 'dublado'}">
                      ${t.hora}<span class="time-lang">${formatLang(t.lang)}</span>
                    </a>
                  `).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="movie-footer">
          <span class="movie-note">Compra segura via Velox Tickets</span>
          <a class="movie-link" href="${filme.compraUrl}" target="_blank" rel="noopener noreferrer">Ver detalhes / comprar</a>
        </div>
      </article>
    `;
  }).join('');
}

function renderComingSoon() {
  const grid = document.getElementById('comingGrid');
  if (!grid) return;
  grid.innerHTML = EM_BREVE.map((filme) => `
    <article class="coming-card">
      <img class="coming-poster" src="${filme.poster}" alt="Cartaz do filme ${filme.titulo}" loading="lazy">
      <div class="coming-body">
        <span class="coming-tag">Em breve</span>
        <h3 class="coming-title">${filme.titulo}</h3>
        <p class="coming-date">${filme.data}</p>
      </div>
    </article>
  `).join('');
}

function updateFilterNote(filter) {
  const note = document.getElementById('filterNote');
  if (!note) return;
  const labels = {
    hoje: `hoje (${DAY_LABELS[PROGRAMACAO.hojeKey] || 'dia'})`,
    amanha: `amanhã (${DAY_LABELS[PROGRAMACAO.amanhaKey] || 'dia'})`,
    semana: 'a semana toda',
    promocao: 'dias com promoção'
  };
  note.innerHTML = `Mostrando sessões para <strong>${labels[filter] || 'a semana toda'}</strong>.`;
}

function setActiveFilter(filter) {
  const buttons = document.querySelectorAll('.filter-btn[data-filter]');
  buttons.forEach((btn) => {
    const isActive = btn.dataset.filter === filter;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
  });
  updateFilterNote(filter);
  renderMovies(filter);
}

function setupFilters() {
  document.querySelectorAll('.filter-btn[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setActiveFilter(btn.dataset.filter);
    });
  });

  // Links internos que ativam filtro (ex: "Ver sessões em promoção")
  document.querySelectorAll('[data-filter-link]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const filter = link.getAttribute('data-filter-link');
      if (!filter) return;
      e.preventDefault();
      setActiveFilter(filter);
      const target = document.getElementById('programacao');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

function setupMenu() {
  const toggle = document.getElementById('menuToggle');
  const nav = document.getElementById('siteNav');
  if (!toggle || !nav) return;

  toggle.addEventListener('click', () => {
    const isOpen = nav.classList.toggle('open');
    toggle.classList.toggle('open', isOpen);
    toggle.setAttribute('aria-expanded', String(isOpen));
    toggle.setAttribute('aria-label', isOpen ? 'Fechar menu' : 'Abrir menu');
  });

  // Fecha menu ao clicar em link (mobile)
  nav.querySelectorAll('a').forEach((a) => {
    a.addEventListener('click', () => {
      nav.classList.remove('open');
      toggle.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Abrir menu');
    });
  });

  // Fecha ao clicar fora
  document.addEventListener('click', (e) => {
    if (!nav.classList.contains('open')) return;
    if (nav.contains(e.target) || toggle.contains(e.target)) return;
    nav.classList.remove('open');
    toggle.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  });
}

function setupFooterYear() {
  const el = document.getElementById('currentYear');
  if (el) el.textContent = String(new Date().getFullYear());
}

function setupProgramPeriod() {
  const el = document.getElementById('programPeriod');
  if (el) el.textContent = PROGRAMACAO.periodo ? `Semana: ${PROGRAMACAO.periodo}` : 'Programação da semana';
}

function renderErroDados(erro) {
  console.error(erro);
  const grid = document.getElementById('moviesGrid');
  if (grid) {
    grid.innerHTML = `
      <div class="empty-state">
        <strong>Não foi possível carregar a programação.</strong>
        <p>Verifique o arquivo <code>data/filmes.json</code> e tente atualizar a página.</p>
      </div>
    `;
  }
}

function getFiltroInicial() {
  const temHoje = PROGRAMACAO.filmes.some((f) => getSessionsForFilter(f, 'hoje').length > 0);
  return temHoje ? 'hoje' : 'semana';
}

async function init() {
  setupMenu();
  setupFooterYear();
  setupFilters();

  try {
    await carregarDados();
    setupProgramPeriod();
    renderFeatured();
    renderComingSoon();
    setActiveFilter(getFiltroInicial()); // estado inicial inteligente
  } catch (erro) {
    renderErroDados(erro);
  }
}

document.addEventListener('DOMContentLoaded', init);
