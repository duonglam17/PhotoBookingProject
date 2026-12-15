const photographerGrid = document.getElementById('photographerGrid');
let photographerOffset = 0;
let photographers = [];

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function renderPhotographers() {
  if (!photographers.length) {
    photographerGrid.innerHTML = '<p class="photographer-empty">Chưa có nhiếp ảnh gia được duyệt. <a href="/pages/photographers.html">Xem danh sách</a></p>';
    document.querySelector('.carousel-controls').hidden = true;
    return;
  }

  const visibleCount = window.innerWidth <= 560 ? 1 : 3;
  const cards = Array.from({ length: Math.min(visibleCount, photographers.length) }, (_, index) => photographers[(photographerOffset + index) % photographers.length]);
  document.querySelector('.carousel-controls').hidden = photographers.length <= visibleCount;
  photographerGrid.innerHTML = cards.map((photographer) => `
    <article class="photographer-card">
      ${photographer.cover ? `<img src="${escapeHtml(photographer.cover)}" alt="Ảnh bìa ${escapeHtml(photographer.name)}" loading="lazy" />` : `<div class="home-photographer-placeholder" aria-label="Chưa có ảnh hồ sơ">${escapeHtml((photographer.name || 'P').trim().charAt(0).toUpperCase())}</div>`}
      <div class="photographer-info">
        <h3>${escapeHtml(photographer.name)}</h3>
        <div class="photographer-meta">${escapeHtml(photographer.experience || 'Nhiếp ảnh gia')} · ${escapeHtml((photographer.locations || []).join(', '))}</div>
        <p>${escapeHtml(photographer.equipment || 'Thông tin thiết bị chưa được cập nhật.')}</p>
        <a class="card-link" href="/pages/photographer-profile.html?id=${encodeURIComponent(photographer.id)}">Xem hồ sơ →</a>
      </div>
    </article>
  `).join('');
}

async function loadPhotographers() {
  photographerGrid.innerHTML = '<p class="photographer-empty">Đang tải nhiếp ảnh gia...</p>';
  try {
    const response = await fetch('/api/photographers?page=1&limit=12&sort=rating');
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || 'Không thể tải nhiếp ảnh gia.');
    photographers = result.data;
    renderPhotographers();
  } catch (error) {
    photographerGrid.innerHTML = `<p class="photographer-empty">${escapeHtml(error.message || 'Không thể tải nhiếp ảnh gia.')} <a href="/pages/photographers.html">Mở danh sách</a></p>`;
    document.querySelector('.carousel-controls').hidden = true;
  }
}

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 2800);
}

document.querySelector('.menu-toggle').addEventListener('click', (event) => {
  const button = event.currentTarget;
  const navigation = document.querySelector('.main-nav');
  const expanded = button.getAttribute('aria-expanded') === 'true';
  button.setAttribute('aria-expanded', String(!expanded));
  navigation.classList.toggle('open', !expanded);
});

document.querySelectorAll('.main-nav a').forEach((link) => {
  link.addEventListener('click', () => {
    document.querySelector('.main-nav').classList.remove('open');
    document.querySelector('.menu-toggle').setAttribute('aria-expanded', 'false');
  });
});

document.getElementById('quickSearch').addEventListener('submit', (event) => {
  event.preventDefault();
  const category = document.getElementById('searchCategory').value;
  const date = document.getElementById('searchDate').value;
  const location = document.getElementById('searchLocation').value.trim();
  const search = new URLSearchParams({ category, date, location });
  window.location.href = `/pages/booking.html?${search.toString()}`;
});

document.getElementById('prevPhotographer').addEventListener('click', () => {
  if (!photographers.length) return;
  photographerOffset = (photographerOffset - 1 + photographers.length) % photographers.length;
  renderPhotographers();
});

document.getElementById('nextPhotographer').addEventListener('click', () => {
  if (!photographers.length) return;
  photographerOffset = (photographerOffset + 1) % photographers.length;
  renderPhotographers();
});

const backToTop = document.getElementById('backToTop');
window.addEventListener('scroll', () => backToTop.classList.toggle('visible', window.scrollY > 500));
backToTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
window.addEventListener('resize', renderPhotographers);

const homeMoodboardGrid = document.getElementById('homeMoodboardGrid');
const homeMbCatLabels = {
  wedding: 'Ảnh Cưới',
  graduation: 'Kỷ Yếu',
  couple: 'Cặp Đôi',
  portrait: 'Chân Dung',
  concept: 'Concept',
};

function renderFeaturedMoodboards(items) {
  if (!homeMoodboardGrid) return;
  const visibleItems = (items || []).slice(0, 6);
  if (!visibleItems.length) {
    homeMoodboardGrid.innerHTML = '<p class="photographer-empty">Chưa có moodboard nào được Admin đẩy lên trang chủ trong mục này. <a href="/pages/moodboard-studio.html">Khám phá thư viện mẫu →</a></p>';
    return;
  }

  homeMoodboardGrid.innerHTML = visibleItems.map((m, idx) => {
    const nextImg = visibleItems[(idx + 1) % visibleItems.length]?.extractedImageUrl || m.extractedImageUrl;
    const prevImg = visibleItems[(idx + visibleItems.length - 1) % visibleItems.length]?.extractedImageUrl || m.extractedImageUrl;
    const fallbackUrl = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80';

    return `
    <article class="home-mb-card home-mb-stacked-card">
      <div class="home-mb-stack-wrap">
        <div class="home-mb-stack-layer layer-back" aria-hidden="true">
          <img src="${escapeHtml(prevImg)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='${fallbackUrl}';" />
        </div>
        <div class="home-mb-stack-layer layer-mid" aria-hidden="true">
          <img src="${escapeHtml(nextImg)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='${fallbackUrl}';" />
        </div>
        <div class="home-mb-media">
          <img src="${escapeHtml(m.extractedImageUrl)}" alt="${escapeHtml(m.themeName)}" loading="lazy" onerror="this.onerror=null;this.src='${fallbackUrl}';" />
          <span class="home-mb-score" title="${escapeHtml(m.scoreReason || 'Độ phù hợp được đánh giá trên thang điểm 10')}">
            ⭐ ${Number(m.suitabilityScore || 0).toFixed(1)}/10
          </span>
          <span class="home-mb-cat">${escapeHtml(homeMbCatLabels[m.category] || m.category)}</span>
        </div>
      </div>
      <div class="home-mb-body">
        <h3>${escapeHtml(m.themeName)}</h3>
        ${m.adminComment ? `<p class="home-mb-comment">“${escapeHtml(m.adminComment)}”</p>` : ''}
        ${m.extractedContent ? `<p class="home-mb-extracted"><strong>Nội dung lọc từ Pinterest:</strong> ${escapeHtml(m.extractedContent)}</p>` : ''}
        <div class="home-mb-tags">
          ${(m.extractedTags || []).slice(0, 4).map((t) => `<span class="home-mb-tag">#${escapeHtml(t)}</span>`).join('')}
        </div>
        <div class="home-mb-footer">
          <a class="home-mb-pin-link" href="/pages/moodboard-studio.html?featuredId=${encodeURIComponent(m.featuredId)}">Xem chi tiết Moodboard</a>
          <a class="card-link" href="/pages/booking.html?concept=${encodeURIComponent(m.themeName)}">Đặt lịch chủ đề này →</a>
        </div>
      </div>
    </article>
  `;
  }).join('');
}

async function loadFeaturedMoodboards(category = 'all') {
  if (!homeMoodboardGrid) return;
  homeMoodboardGrid.innerHTML = '<p class="photographer-empty">Đang tải bộ sưu tập moodboard...</p>';
  try {
    const res = await fetch(`/api/moodboard/featured?category=${encodeURIComponent(category)}&limit=6`);
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || 'Không thể tải moodboard.');
    renderFeaturedMoodboards(json.data || []);
  } catch (err) {
    homeMoodboardGrid.innerHTML = `<p class="photographer-empty">${escapeHtml(err.message || 'Không thể tải moodboard lúc này.')}</p>`;
  }
}

document.querySelectorAll('#homeMoodboardFilters .home-mb-filter').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    document.querySelectorAll('#homeMoodboardFilters .home-mb-filter').forEach((b) => b.classList.remove('active'));
    e.currentTarget.classList.add('active');
    loadFeaturedMoodboards(e.currentTarget.dataset.category || 'all');
  });
});

loadPhotographers();
loadFeaturedMoodboards('all');