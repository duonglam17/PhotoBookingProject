/**
 * Pdun.Foto - Interactive Photo Spots & Photographers Map Logic
 * Tích hợp Leaflet.js, OpenStreetMap, Geolocation và đồng bộ 2 chiều (Bidirectional UI).
 */

(function () {
  'use strict';

  // Tọa độ trung tâm các thành phố lớn tại Việt Nam
  const CITY_COORDINATES = {
    'Hà Nội': { lat: 21.0285, lng: 105.8542, zoom: 12 },
    'TP. Hồ Chí Minh': { lat: 10.7769, lng: 106.7009, zoom: 12 },
    'Đà Lạt': { lat: 11.9404, lng: 108.4583, zoom: 13 },
    'Đà Nẵng': { lat: 16.0544, lng: 108.2022, zoom: 13 },
    'Hội An': { lat: 15.8801, lng: 108.3380, zoom: 14 }
  };

  const state = {
    map: null,
    userLocation: null,
    userMarker: null,
    userCircle: null,
    clientLocation: null,
    clientMarker: null,
    activeLayer: 'all', // 'all' | 'cafe' | 'food' | 'entertainment' | 'spots' | 'photographers'
    activeCity: 'all',
    activeCategory: 'all',
    searchQuery: '',
    spots: [],
    photographers: [],
    nearbyPois: [], // Danh sách các quán cà phê, quán ăn, khu vui chơi, điểm chụp quanh vị trí soi
    poiCounts: { all: 0, cafe: 0, food: 0, entertainment: 0, spot: 0 },
    spotMarkers: new Map(),
    photogMarkers: new Map(),
    poiMarkers: new Map(),
    selectedItem: null,
    currentTileLayers: [],
    activeStyle: 'satellite',
    inspectCenter: null
  };

  // Nguồn Tile Map API: Ảnh Vệ Tinh Chụp Thực Tế (ESRI Satellite) + Đường Phố (OpenStreetMap)
  const MAP_STYLES = {
    satellite: {
      name: 'Vệ tinh thật',
      createLayers: () => [
        // Lớp 1: Ảnh chụp vệ tinh độ nét cao toàn cầu của ESRI (thấy rõ từng tòa nhà, dòng sông, đồi núi)
        window.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
          maxZoom: 19,
          attribution: 'Ảnh vệ tinh &copy; Esri, Maxar, Earthstar Geographics'
        }),
        // Lớp 2: Lớp nhãn tên đường, quận huyện, địa danh nổi tiếng tiếng Việt
        window.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
          maxZoom: 19
        })
      ]
    },
    street: {
      name: 'Đường phố chi tiết',
      createLayers: () => [
        // Lớp bản đồ đường phố OpenStreetMap chính thức (100% miễn phí, không watermark)
        window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        })
      ]
    },
    topo: {
      name: 'Địa hình tự nhiên',
      createLayers: () => [
        window.L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
          maxZoom: 17,
          attribution: 'Map data: &copy; OpenStreetMap, SRTM | Map style: &copy; OpenTopoMap'
        })
      ]
    }
  };

  // DOM Elements
  const mapElement = document.getElementById('leafletMap');
  const sidebarList = document.getElementById('sidebarList');
  const searchInput = document.getElementById('mapSearchInput');
  const categorySelect = document.getElementById('mapCategorySelect');
  const citySelect = document.getElementById('mapCitySelect');
  const locateMeBtn = document.getElementById('locateMeBtn');
  const layerTabs = document.querySelectorAll('.layer-tab-btn');
  const quickCityBtns = document.querySelectorAll('.map-quick-city-btn');
  const spotCountBadge = document.getElementById('spotCountBadge');
  const mapStyleBtns = document.querySelectorAll('.map-style-btn');

  function escapeHtml(str) {
    return String(str || '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function formatVnd(amount) {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount || 0);
  }

  // 1. Khởi tạo bản đồ Leaflet
  function initMap() {
    if (typeof window.L === 'undefined') {
      console.warn('Leaflet not loaded yet, retrying...');
      setTimeout(initMap, 200);
      return;
    }

    // Mặc định focus vào Hà Nội
    const defaultCenter = CITY_COORDINATES['Hà Nội'];
    state.map = window.L.map(mapElement, {
      center: [defaultCenter.lat, defaultCenter.lng],
      zoom: defaultCenter.zoom,
      zoomControl: false
    });

    // Thêm nút zoom ở góc phải dưới
    window.L.control.zoom({ position: 'bottomright' }).addTo(state.map);

    // Kích hoạt mặc định: Ảnh vệ tinh chụp thực tế (Satellite Hybrid)
    setMapStyle('satellite');

    // Hỗ trợ click trực tiếp trên bản đồ để định vị điểm chụp
    state.map.on('click', (e) => {
      pinExactCoordinate(
        e.latlng.lat,
        e.latlng.lng,
        `Tọa độ [${e.latlng.lat.toFixed(4)}, ${e.latlng.lng.toFixed(4)}]`
      );
    });

    loadMapData();

    // Tự động kiểm tra URL query ?address=... hoặc ?location=... để bay đến định vị
    const urlParams = new URLSearchParams(window.location.search);
    const urlAddress = urlParams.get('address') || urlParams.get('location') || urlParams.get('q');
    if (urlAddress) {
      if (searchInput) searchInput.value = urlAddress;
      setTimeout(() => locateCustomAddress(urlAddress), 400);
    }
  }

  // Chuyển đổi linh hoạt giữa các chế độ bản đồ: Vệ tinh thật / Đường phố / Địa hình
  function setMapStyle(styleKey) {
    if (!state.map) return;
    const styleConfig = MAP_STYLES[styleKey] || MAP_STYLES.satellite;

    // Gỡ các tile layers hiện tại
    state.currentTileLayers.forEach((layer) => {
      try {
        state.map.removeLayer(layer);
      } catch (e) {}
    });
    state.currentTileLayers = [];

    // Tạo và thêm các layers mới
    const newLayers = styleConfig.createLayers();
    newLayers.forEach((layer) => {
      layer.addTo(state.map);
      state.currentTileLayers.push(layer);
      if (typeof layer.bringToBack === 'function') {
        layer.bringToBack();
      }
    });

    state.activeStyle = styleKey;

    // Cập nhật trạng thái active của nút trên giao diện
    document.querySelectorAll('.map-style-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.style === styleKey);
    });
  }

  // 2. Tải dữ liệu từ API
  async function loadMapData() {
    try {
      const res = await fetch('/api/photo-locations/map-data');
      const data = await res.json();

      if (data.success) {
        state.spots = data.spots || [];
        state.photographers = data.photographers || [];

        populateFilterOptions(data.cities, data.categories);
        renderMarkers();
        renderSidebar();

        // Mặc định tải gợi ý phong phú quanh Hà Nội
        const defaultCenter = CITY_COORDINATES['Hà Nội'];
        fetchNearbyPois(defaultCenter.lat, defaultCenter.lng, 'Hà Nội');
      }
    } catch (err) {
      console.error('Failed to load map data:', err);
    }
  }

  // 2b. Quét và gợi ý tất cả các quán cà phê, quán ăn, khu vui chơi quanh vị trí đang soi
  async function fetchNearbyPois(lat, lng, label) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    state.inspectCenter = { lat, lng, label: label || `Tọa độ [${lat.toFixed(4)}, ${lng.toFixed(4)}]` };

    try {
      const res = await fetch(`/api/photo-locations/nearby-pois?lat=${lat}&lng=${lng}&radius=10`);
      const result = await res.json();
      if (result.success && Array.isArray(result.data)) {
        state.nearbyPois = result.data;
        state.poiCounts = result.counts || { all: result.data.length, cafe: 0, food: 0, entertainment: 0, spot: 0 };
        updateContextBanner(state.inspectCenter.label, result.data.length, result.radiusKm || 8);
      }
    } catch (err) {
      console.error('Failed to fetch nearby POIs:', err);
    } finally {
      renderMarkers();
      renderSidebar();
    }
  }

  function updateContextBanner(label, count, radiusKm) {
    const banner = document.getElementById('activeLocationContext');
    if (!banner) return;
    if (!label) {
      banner.style.display = 'none';
      return;
    }
    banner.style.display = 'flex';
    banner.innerHTML = `
      <div style="display:flex; align-items:center; gap:6px; overflow:hidden;">
        <span style="font-size:15px; flex-shrink:0;">🎯</span>
        <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
          Quanh: <strong>${escapeHtml(label)}</strong>
          <span style="opacity:0.85; font-size:11px; margin-left:4px;">(${count} địa điểm trong ${radiusKm}km)</span>
        </span>
      </div>
      <button type="button" onclick="window.PhotoMap.clearInspectedLocation()" style="border:none;background:none;cursor:pointer;color:#1d4ed8;font-weight:700;font-size:13px;padding:2px 4px;" title="Xóa vị trí đang soi">✕</button>
    `;
  }

  function clearInspectedLocation() {
    if (state.clientMarker && state.map) {
      state.map.removeLayer(state.clientMarker);
      state.clientMarker = null;
    }
    state.clientLocation = null;
    state.inspectCenter = null;
    const banner = document.getElementById('activeLocationContext');
    if (banner) banner.style.display = 'none';
    const clientBanner = document.getElementById('clientLocationBanner');
    if (clientBanner) clientBanner.style.display = 'none';
    if (searchInput) searchInput.value = '';

    const defaultCenter = CITY_COORDINATES[state.activeCity !== 'all' ? state.activeCity : 'Hà Nội'];
    fetchNearbyPois(defaultCenter.lat, defaultCenter.lng, state.activeCity !== 'all' ? state.activeCity : 'Hà Nội');
  }

  function populateFilterOptions(cities, categories) {
    if (citySelect && cities) {
      citySelect.innerHTML = '<option value="all">Tất cả thành phố</option>' +
        cities.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    }
    if (categorySelect && categories) {
      categorySelect.innerHTML = '<option value="all">Tất cả thể loại</option>' +
        categories.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    }
  }

  function getFilteredNearbyPois() {
    let list = state.nearbyPois || [];

    if (state.activeLayer === 'cafe') {
      list = list.filter(p => p.type === 'cafe');
    } else if (state.activeLayer === 'food') {
      list = list.filter(p => p.type === 'food');
    } else if (state.activeLayer === 'entertainment') {
      list = list.filter(p => p.type === 'entertainment');
    } else if (state.activeLayer === 'spots') {
      list = list.filter(p => p.type === 'spot');
    } else if (state.activeLayer === 'photographers') {
      return [];
    }

    if (state.searchQuery) {
      const q = state.searchQuery.toLowerCase();
      list = list.filter(p =>
        (p.name && p.name.toLowerCase().includes(q)) ||
        (p.address && p.address.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q)) ||
        (p.tags && p.tags.some(t => t.toLowerCase().includes(q)))
      );
    }
    return list;
  }

  // 3. Render Markers trên bản đồ
  function renderMarkers() {
    if (!state.map) return;

    // Xóa markers cũ
    state.spotMarkers.forEach(m => state.map.removeLayer(m));
    state.spotMarkers.clear();

    state.poiMarkers.forEach(m => state.map.removeLayer(m));
    state.poiMarkers.clear();

    state.photogMarkers.forEach(m => state.map.removeLayer(m));
    state.photogMarkers.clear();

    // 3a. Hiển thị POIs (Quán cà phê, Quán ăn, Khu vui chơi, Góc chụp) quanh vị trí đang soi
    if (state.activeLayer !== 'photographers') {
      const poisToRender = getFilteredNearbyPois();
      poisToRender.forEach(poi => {
        const iconEmoji = poi.icon || (poi.type === 'cafe' ? '☕' : poi.type === 'food' ? '🍜' : poi.type === 'entertainment' ? '🎡' : '📸');
        const typeClass = poi.type || 'spot';
        const iconHtml = `
          <div class="custom-poi-pin" id="pin-poi-${poi.id}">
            <div class="poi-pin-inner ${typeClass}">${iconEmoji}</div>
            ${poi.distanceFormatted ? `<span class="poi-pin-distance-tag">⚡ ${poi.distanceFormatted}</span>` : ''}
          </div>
        `;
        const customIcon = window.L.divIcon({
          html: iconHtml,
          className: '',
          iconSize: [40, 52],
          iconAnchor: [20, 42],
          popupAnchor: [0, -38]
        });

        const marker = window.L.marker([poi.lat, poi.lng], { icon: customIcon }).addTo(state.map);

        const typeLabel = poi.typeLabel || (poi.type === 'cafe' ? 'Quán Cà Phê' : poi.type === 'food' ? 'Ẩm Thực / Quán Ăn' : poi.type === 'entertainment' ? 'Vui Chơi / Check-in' : 'Điểm Chụp Đẹp');
        const popupHtml = `
          <div class="map-popup-card">
            <div class="popup-img-wrap">
              <img class="popup-img" src="${escapeHtml(poi.coverImage)}" alt="${escapeHtml(poi.name)}" />
              <span class="popup-category-badge">${escapeHtml(typeLabel)}</span>
              <span class="popup-rating">★ ${(Number(poi.rating) || 5.0).toFixed(1)}</span>
            </div>
            <div class="popup-body">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                <h4 class="popup-title" style="margin:0;">${escapeHtml(poi.name)}</h4>
                ${poi.distanceFormatted ? `<span style="font-size:11px; font-weight:700; color:#0284c7; background:#e0f2fe; padding:2px 6px; border-radius:999px;">⚡ ${poi.distanceFormatted}</span>` : ''}
              </div>
              <p class="popup-address">📍 ${escapeHtml(poi.address)}</p>
              ${poi.priceRange ? `<div style="font-size:11.5px; color:#ea580c; font-weight:600; margin-bottom:6px;">💰 ${escapeHtml(poi.priceRange)}</div>` : ''}
              <p class="popup-desc">${escapeHtml(poi.description || '')}</p>
              <div class="popup-btn-row">
                <a class="popup-btn-primary" href="/pages/booking.html?photographerId=1&location=${encodeURIComponent(poi.name + ' - ' + poi.address)}">
                  📸 Đặt lịch chụp tại đây
                </a>
              </div>
            </div>
          </div>
        `;

        marker.bindPopup(popupHtml);
        marker.on('click', () => {
          highlightCardInSidebar('poi', poi.id);
        });

        state.poiMarkers.set(poi.id, marker);
      });
    }

    // 3b. Hiển thị Photographer Markers (nếu tab là 'all' hoặc 'photographers')
    if (state.activeLayer === 'all' || state.activeLayer === 'photographers') {
      const filteredPhotogs = getFilteredPhotographers();
      filteredPhotogs.forEach(photog => {
        const avatarUrl = photog.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80';
        const iconHtml = `
          <div class="custom-photog-pin" id="pin-photog-${photog.id}">
            <div class="photog-pin-avatar">
              <img src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(photog.name)}" />
            </div>
            <span class="photog-pin-badge">★ ${photog.rating}</span>
          </div>
        `;
        const customIcon = window.L.divIcon({
          html: iconHtml,
          className: '',
          iconSize: [44, 52],
          iconAnchor: [22, 42],
          popupAnchor: [0, -38]
        });

        const marker = window.L.marker([photog.lat, photog.lng], { icon: customIcon }).addTo(state.map);

        const popupHtml = `
          <div class="map-popup-card">
            <div class="popup-body">
              <div style="display:flex; gap:10px; align-items:center; margin-bottom:10px;">
                <img src="${escapeHtml(avatarUrl)}" style="width:48px;height:48px;border-radius:50%;object-fit:cover;border:2px solid #ff650d;" />
                <div>
                  <h4 style="margin:0;font-size:14px;color:#0f172a;">${escapeHtml(photog.name)}</h4>
                  <span style="font-size:11.5px;color:#64748b;">📍 ${escapeHtml(photog.location)} • ${escapeHtml(photog.experience)}</span>
                </div>
              </div>
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; font-size:12px;">
                <span>Số buổi chụp: <strong>${photog.bookingCount || 0}</strong></span>
                <span style="color:#ff650d;font-weight:700;">Từ ${formatVnd(photog.price)}</span>
              </div>
              <div class="popup-btn-row">
                <a class="popup-btn-primary" href="/pages/photographer-profile.html?id=${photog.id}">
                  Xem hồ sơ thợ
                </a>
                <a class="popup-btn-secondary" href="/pages/booking.html?photographerId=${photog.id}">
                  Đặt lịch
                </a>
              </div>
            </div>
          </div>
        `;

        marker.bindPopup(popupHtml);
        marker.on('click', () => {
          highlightCardInSidebar('photog', photog.id);
        });

        state.photogMarkers.set(photog.id, marker);
      });
    }
  }

  // 4. Render danh sách bên Sidebar
  function renderSidebar() {
    if (!sidebarList) return;

    let totalCount = 0;
    let html = '';

    // Nếu người dùng đã ghim vị trí tùy ý (nhập địa chỉ hoặc click bản đồ)
    if (state.clientLocation) {
      totalCount += 1;
      html += `
        <article class="spot-card client-custom-card selected" style="border: 2px solid #10b981; background: #f0fdf4; margin-bottom: 6px;" onclick="window.PhotoMap.focusClientLocation()">
          <div class="spot-card-body" style="padding: 12px 14px;">
            <div class="spot-card-title-row">
              <h3 class="spot-card-name" style="color: #047857; font-size: 14.5px;">🎯 ${escapeHtml(state.clientLocation.label)}</h3>
              <span class="spot-card-badge" style="position:static; background:#10b981; padding: 2px 6px; font-size: 10.5px;">Vị trí bạn đã chọn</span>
            </div>
            <p class="spot-card-address" style="color:#15803d; margin: 4px 0 8px;">📍 ${escapeHtml(state.clientLocation.address || state.clientLocation.label)}</p>
            <div class="spot-card-footer" style="padding-top: 6px;">
              <span style="font-size: 11px; color:#047857; font-weight: 600;">Tọa độ: ${state.clientLocation.lat.toFixed(4)}, ${state.clientLocation.lng.toFixed(4)}</span>
              <a class="spot-card-book-btn" style="background:#10b981; padding: 4px 10px; font-size: 11px;" href="/pages/booking.html?photographerId=1&location=${encodeURIComponent(state.clientLocation.address || state.clientLocation.label)}" onclick="event.stopPropagation()">
                Đặt lịch tại đây →
              </a>
            </div>
          </div>
        </article>
      `;
    }

    // Hiển thị danh sách POIs (Cà phê, Quán ăn, Khu vui chơi, Góc chụp) quanh vị trí đang soi
    if (state.activeLayer !== 'photographers') {
      const filteredPois = getFilteredNearbyPois();
      totalCount += filteredPois.length;

      filteredPois.forEach(poi => {
        const typeClass = poi.type || 'spot';
        const typeBadgeText = poi.typeLabel || (poi.type === 'cafe' ? '☕ Cà phê' : poi.type === 'food' ? '🍜 Quán ăn' : poi.type === 'entertainment' ? '🎡 Vui chơi' : '📸 Góc chụp');
        const distBadge = poi.distanceFormatted
          ? `<span class="poi-card-distance">⚡ ${poi.distanceFormatted}</span>`
          : '';

        const tagsHtml = (poi.tags || [])
          .slice(0, 3)
          .map(t => `<span class="spot-tag">${escapeHtml(t)}</span>`)
          .join('');

        html += `
          <article class="spot-card poi-card" id="card-poi-${poi.id}" onclick="window.PhotoMap.focusPoi('${poi.id}')">
            <div class="spot-card-img-wrap">
              <img class="spot-card-img" src="${escapeHtml(poi.coverImage)}" alt="${escapeHtml(poi.name)}" loading="lazy" />
              <span class="poi-badge ${typeClass}">${escapeHtml(typeBadgeText)}</span>
              ${distBadge}
            </div>
            <div class="spot-card-body">
              <div class="spot-card-title-row">
                <h3 class="spot-card-name">${escapeHtml(poi.name)}</h3>
                <span class="spot-card-rating">★ ${(Number(poi.rating) || 5.0).toFixed(1)}</span>
              </div>
              <p class="spot-card-address">📍 ${escapeHtml(poi.address)}</p>
              ${poi.priceRange ? `<div style="font-size:11.5px; color:#ea580c; font-weight:600; margin: 2px 0 6px;">💰 ${escapeHtml(poi.priceRange)}</div>` : ''}
              <div class="spot-card-footer">
                <div class="spot-card-tags">${tagsHtml}</div>
                <a class="spot-card-book-btn" href="/pages/booking.html?photographerId=1&location=${encodeURIComponent(poi.name + ' - ' + poi.address)}" onclick="event.stopPropagation()">
                  Đặt lịch →
                </a>
              </div>
            </div>
          </article>
        `;
      });
    }

    // Hiển thị danh sách Thợ ảnh quanh đây (nếu tab là 'all' hoặc 'photographers')
    if (state.activeLayer === 'all' || state.activeLayer === 'photographers') {
      const filteredPhotogs = getFilteredPhotographers();
      totalCount += filteredPhotogs.length;

      filteredPhotogs.forEach(p => {
        const avatarUrl = p.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80';
        html += `
          <article class="photog-map-card" id="card-photog-${p.id}" onclick="window.PhotoMap.focusPhotog(${p.id})">
            <div class="photog-avatar-wrap">
              <img class="photog-avatar-img" src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(p.name)}" />
            </div>
            <div class="photog-info">
              <h4 class="photog-name">${escapeHtml(p.name)}</h4>
              <div class="photog-meta">
                <span>📍 ${escapeHtml(p.location)}</span>
                <span>⭐ ${p.rating} (${p.reviewCount || 0})</span>
              </div>
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <span class="photog-price">Từ ${formatVnd(p.price)}</span>
                <a class="spot-card-book-btn" style="padding:4px 10px; font-size:11px;" href="/pages/photographer-profile.html?id=${p.id}" onclick="event.stopPropagation()">
                  Hồ sơ
                </a>
              </div>
            </div>
          </article>
        `;
      });
    }

    if (totalCount === 0) {
      html = `
        <div style="text-align:center; padding: 40px 20px; color:#64748b;">
          <div style="font-size:36px; margin-bottom:8px;">🔍</div>
          <p style="font-weight:600; margin:0 0 4px; color:#0f172a;">Không tìm thấy địa điểm hoặc thợ ảnh phù hợp</p>
          <span style="font-size:12px;">Hãy thử đổi thể loại (Cà phê, Quán ăn, Vui chơi, Góc chụp) hoặc định vị lại địa chỉ</span>
        </div>
      `;
    }

    sidebarList.innerHTML = html;
    if (spotCountBadge) spotCountBadge.textContent = totalCount;
  }

  // Helper tính khoảng cách Haversine
  function getDistanceKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c * 10) / 10;
  }

  function getFilteredSpots() {
    return state.spots.filter(spot => {
      // Filter City
      if (state.activeCity !== 'all' && !spot.city.toLowerCase().includes(state.activeCity.toLowerCase())) {
        return false;
      }
      // Filter Category
      if (state.activeCategory !== 'all' && !spot.category.toLowerCase().includes(state.activeCategory.toLowerCase())) {
        return false;
      }
      // Filter Search
      if (state.searchQuery) {
        const q = state.searchQuery.toLowerCase();
        const matchName = spot.name.toLowerCase().includes(q);
        const matchAddr = spot.address.toLowerCase().includes(q);
        const matchTags = (spot.tags || []).some(t => t.toLowerCase().includes(q));
        if (!matchName && !matchAddr && !matchTags) return false;
      }
      return true;
    });
  }

  function getFilteredPhotographers() {
    return state.photographers.filter(p => {
      if (state.activeCity !== 'all' && !p.location.toLowerCase().includes(state.activeCity.toLowerCase())) {
        return false;
      }
      if (state.searchQuery) {
        const q = state.searchQuery.toLowerCase();
        if (!p.name.toLowerCase().includes(q) && !p.location.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }

  // 5. Tương tác 2 chiều: Highlight card khi click marker
  function highlightCardInSidebar(type, id) {
    document.querySelectorAll('.spot-card, .photog-map-card').forEach(c => c.classList.remove('selected'));
    const targetCard = document.getElementById(`card-${type}-${id}`);
    if (targetCard) {
      targetCard.classList.add('selected');
      targetCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  // 6. Tương tác 2 chiều: Focus marker khi click card
  function focusSpot(id) {
    const marker = state.spotMarkers.get(id);
    const spot = state.spots.find(s => s.id === id);
    if (marker && spot && state.map) {
      state.map.flyTo([spot.lat, spot.lng], 15, { duration: 1.2 });
      setTimeout(() => marker.openPopup(), 600);
      highlightCardInSidebar('spot', id);
    }
  }

  function focusPhotog(id) {
    const marker = state.photogMarkers.get(id);
    const photog = state.photographers.find(p => p.id === id);
    if (marker && photog && state.map) {
      state.map.flyTo([photog.lat, photog.lng], 15, { duration: 1.2 });
      setTimeout(() => marker.openPopup(), 600);
      highlightCardInSidebar('photog', id);
    }
  }

  function focusPoi(id) {
    const marker = state.poiMarkers.get(id);
    const poi = state.nearbyPois.find(p => p.id === id);
    if (marker && poi && state.map) {
      state.map.flyTo([poi.lat, poi.lng], 16, { duration: 1.2 });
      setTimeout(() => marker.openPopup(), 600);
      highlightCardInSidebar('poi', id);
    }
  }

  // 7. Định vị vị trí người dùng (Geolocation)
  function locateUser() {
    if (!navigator.geolocation) {
      alert('Trình duyệt của bạn không hỗ trợ định vị GPS.');
      return;
    }

    locateMeBtn.innerHTML = '⏳ Đang định vị...';

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        state.userLocation = { lat, lng };

        locateMeBtn.innerHTML = '📍 Đã định vị';
        locateMeBtn.style.background = '#dcfce7';

        // Xóa marker cũ nếu có
        if (state.userMarker) state.map.removeLayer(state.userMarker);
        if (state.userCircle) state.map.removeLayer(state.userCircle);

        // Vẽ vòng tròn vị trí người dùng
        const userIcon = window.L.divIcon({
          html: '<div style="width:16px;height:16px;background:#0284c7;border:3px solid #ffffff;border-radius:50%;box-shadow:0 0 10px rgba(2,132,199,0.7);"></div>',
          className: '',
          iconSize: [16, 16],
          iconAnchor: [8, 8]
        });

        state.userMarker = window.L.marker([lat, lng], { icon: userIcon }).addTo(state.map);
        state.userMarker.bindPopup('<strong>📍 Vị trí hiện tại của bạn</strong>').openPopup();

        state.userCircle = window.L.circle([lat, lng], {
          radius: 3000,
          color: '#0284c7',
          fillColor: '#38bdf8',
          fillOpacity: 0.12,
          weight: 1.5
        }).addTo(state.map);

        // Tính khoảng cách đến các điểm chụp
        state.spots.forEach(s => {
          s.distanceKm = getDistanceKm(lat, lng, s.lat, s.lng);
        });
        state.spots.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));

        state.map.flyTo([lat, lng], 14, { duration: 1.5 });
        fetchNearbyPois(lat, lng, 'Vị trí hiện tại của bạn');
      },
      (err) => {
        locateMeBtn.innerHTML = '📍 Vị trí của tôi';
        alert('Không thể lấy vị trí hiện tại: ' + (err.message || 'Quyền truy cập bị từ chối.'));
      },
      { timeout: 8000 }
    );
  }

  // 7b. Định vị vị trí khách hàng nhập địa chỉ muốn chụp
  async function locateCustomAddress(addressText) {
    const raw = String(addressText || '').trim();
    if (!raw) return;

    const geocodeBtn = document.getElementById('geocodeBtn');
    if (geocodeBtn) geocodeBtn.textContent = '⏳...';

    try {
      const res = await fetch(`/api/photo-locations/geocode?address=${encodeURIComponent(raw)}`);
      const result = await res.json();
      if (!result.success || !result.data) {
        alert('Không tìm thấy tọa độ của địa chỉ này. Vui lòng nhập chi tiết hơn (kèm tên thành phố/quận).');
        return;
      }

      const { name, lat, lng } = result.data;
      pinExactCoordinate(lat, lng, name, raw);
    } catch (err) {
      console.error('Lỗi định vị địa chỉ:', err);
      alert('Không thể định vị địa chỉ lúc này. Vui lòng thử lại.');
    } finally {
      if (geocodeBtn) geocodeBtn.textContent = 'Định vị';
    }
  }

  // Cắm ghim vị trí chụp cụ thể (Pulsing pin)
  function pinExactCoordinate(lat, lng, label, originalAddress) {
    if (!state.map) return;

    // Gỡ ghim khách cũ nếu có
    if (state.clientMarker) {
      state.map.removeLayer(state.clientMarker);
    }

    state.clientLocation = { lat, lng, label, address: originalAddress || label };

    const clientIcon = window.L.divIcon({
      html: `
        <div class="custom-client-pin">
          <div class="client-pin-inner">🎯</div>
          <span class="client-pin-label">${escapeHtml(label)}</span>
        </div>
      `,
      className: '',
      iconSize: [44, 56],
      iconAnchor: [22, 46],
      popupAnchor: [0, -42]
    });

    state.clientMarker = window.L.marker([lat, lng], { icon: clientIcon }).addTo(state.map);

    const bookingLocationText = originalAddress ? `${label} - ${originalAddress}` : label;
    const popupHtml = `
      <div class="map-popup-card">
        <div class="popup-body" style="padding:14px;">
          <div style="display:flex; align-items:center; gap:8px; margin-bottom:8px;">
            <span style="font-size:22px;">🎯</span>
            <div>
              <h4 style="margin:0; font-size:14.5px; color:#10b981; font-weight:700;">Vị trí chụp của bạn</h4>
              <span style="font-size:12px; color:#334155; font-weight:600;">${escapeHtml(label)}</span>
            </div>
          </div>
          <p style="font-size:11px; color:#64748b; margin:0 0 10px;">Tọa độ: ${lat.toFixed(5)}, ${lng.toFixed(5)}</p>
          <div class="popup-btn-row">
            <a class="popup-btn-primary" href="/pages/booking.html?photographerId=1&location=${encodeURIComponent(bookingLocationText)}">
              📸 Đặt lịch chụp tại đây
            </a>
          </div>
        </div>
      </div>
    `;

    state.clientMarker.bindPopup(popupHtml).openPopup();
    state.map.flyTo([lat, lng], 16, { duration: 1.4 });

    // Hiển thị banner thông báo vị trí khách hàng
    const banner = document.getElementById('clientLocationBanner');
    if (banner) {
      banner.style.display = 'flex';
      banner.innerHTML = `
        <span>🎯 Đang định vị: <strong>${escapeHtml(label)}</strong></span>
        <button type="button" onclick="document.getElementById('clientLocationBanner').style.display='none'" style="border:none;background:none;cursor:pointer;color:#15803d;font-weight:700;font-size:13px;">✕</button>
      `;
    }

    // Tự động chuyển đổi City tương ứng dựa trên vĩ độ để đồng bộ danh sách thợ & điểm chụp
    let targetCity = null;
    if (lat >= 19.5) targetCity = 'Hà Nội';
    else if (lat >= 15.0 && lat < 17.5) targetCity = 'Đà Nẵng';
    else if (lat >= 11.5 && lat < 13.0) targetCity = 'Đà Lạt';
    else if (lat < 11.5) targetCity = 'TP. Hồ Chí Minh';

    if (targetCity) {
      state.activeCity = targetCity;
      if (citySelect) citySelect.value = targetCity;
      quickCityBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.city === targetCity);
      });
    }

    // Reset bộ lọc tìm kiếm text để hiển thị toàn bộ các điểm chụp & thợ quanh địa chỉ vừa ghim
    state.searchQuery = '';

    // Tự động tính khoảng cách từ vị trí khách vừa ghim đến tất cả điểm chụp & thợ ảnh
    state.spots.forEach(s => {
      s.distanceKm = getDistanceKm(lat, lng, s.lat, s.lng);
    });
    state.spots.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));

    // Quét toàn bộ các quán cà phê, quán ăn, khu vui chơi, góc chụp quanh tọa độ vừa ghim
    fetchNearbyPois(lat, lng, label);
  }

  // 8. Đổi thành phố nhanh (Quick City Switcher)
  function switchCity(cityName) {
    state.activeCity = cityName;

    quickCityBtns.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.city === cityName);
    });

    if (citySelect) {
      citySelect.value = cityName;
    }

    if (cityName !== 'all' && CITY_COORDINATES[cityName] && state.map) {
      const target = CITY_COORDINATES[cityName];
      state.map.flyTo([target.lat, target.lng], target.zoom, { duration: 1.2 });
      fetchNearbyPois(target.lat, target.lng, cityName);
    } else {
      const defaultCenter = CITY_COORDINATES['Hà Nội'];
      fetchNearbyPois(defaultCenter.lat, defaultCenter.lng, 'Hà Nội');
    }
  }

  // 9. Xem trước ảnh mẫu của điểm chụp
  function previewSpotPhotos(spotId) {
    const spot = state.spots.find(s => s.id === spotId);
    if (!spot) return;

    const photos = (spot.samplePhotos && spot.samplePhotos.length > 0)
      ? spot.samplePhotos
      : [spot.coverImage];

    // Tạo modal popup xem ảnh
    let modal = document.getElementById('spotGalleryModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'spotGalleryModal';
      modal.style.cssText = `
        position: fixed; inset: 0; background: rgba(0,0,0,0.85); z-index: 99999;
        display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 20px;
      `;
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div style="background:#fff; border-radius:16px; max-width:640px; width:100%; overflow:hidden; position:relative; box-shadow:0 20px 40px rgba(0,0,0,0.4);">
        <div style="padding:16px 20px; display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0;">
          <h3 style="margin:0; font-size:16px; color:#0f172a;">📸 Ảnh mẫu tại: ${escapeHtml(spot.name)}</h3>
          <button style="border:none;background:none;font-size:20px;cursor:pointer;color:#64748b;" onclick="document.getElementById('spotGalleryModal').remove()">✕</button>
        </div>
        <div style="padding:16px; display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:12px; max-height:480px; overflow-y:auto;">
          ${photos.map(p => `
            <img src="${escapeHtml(p)}" style="width:100%; height:160px; object-fit:cover; border-radius:10px;" alt="Sample" />
          `).join('')}
        </div>
        <div style="padding:12px 20px; background:#f8fafc; border-top:1px solid #e2e8f0; display:flex; justify-content:flex-end;">
          <a href="/pages/booking.html?location=${encodeURIComponent(spot.name + ' - ' + spot.address)}" class="spot-card-book-btn" style="text-decoration:none;">
            Đặt lịch chụp tại góc này →
          </a>
        </div>
      </div>
    `;

    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });
  }

  // 10. Đăng ký sự kiện (Event Listeners)
  function bindEvents() {
    // Search input
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value.trim();
        renderMarkers();
        renderSidebar();
      });

      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (searchInput.value.trim()) {
            locateCustomAddress(searchInput.value.trim());
          }
        }
      });
    }

    // Geocode button
    const geocodeBtn = document.getElementById('geocodeBtn');
    if (geocodeBtn) {
      geocodeBtn.addEventListener('click', () => {
        if (searchInput && searchInput.value.trim()) {
          locateCustomAddress(searchInput.value.trim());
        }
      });
    }

    // City select
    if (citySelect) {
      citySelect.addEventListener('change', (e) => {
        switchCity(e.target.value);
      });
    }

    // Category select
    if (categorySelect) {
      categorySelect.addEventListener('change', (e) => {
        state.activeCategory = e.target.value;
        renderMarkers();
        renderSidebar();
      });
    }

    // Layer tabs
    layerTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        layerTabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        state.activeLayer = tab.dataset.layer;
        renderMarkers();
        renderSidebar();
      });
    });

    // Quick city buttons
    quickCityBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        switchCity(btn.dataset.city);
      });
    });

    // Locate me button
    if (locateMeBtn) {
      locateMeBtn.addEventListener('click', locateUser);
    }

    // Map style switch buttons (Vệ tinh thật / Đường phố / Địa hình)
    document.querySelectorAll('.map-style-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        setMapStyle(btn.dataset.style);
      });
    });
  }

  // Khởi động khi DOM sẵn sàng
  document.addEventListener('DOMContentLoaded', () => {
    initMap();
    bindEvents();
  });

  function focusClientLocation() {
    if (state.clientMarker && state.clientLocation && state.map) {
      state.map.flyTo([state.clientLocation.lat, state.clientLocation.lng], 16, { duration: 1.2 });
      setTimeout(() => state.clientMarker.openPopup(), 600);
    }
  }

  // Export methods ra window
  window.PhotoMap = {
    focusSpot,
    focusPhotog,
    focusPoi,
    focusClientLocation,
    clearInspectedLocation,
    previewSpotPhotos,
    switchCity,
    setMapStyle,
    locateCustomAddress,
    pinExactCoordinate,
    fetchNearbyPois
  };

})();
