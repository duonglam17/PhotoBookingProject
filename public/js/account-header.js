(() => {
  const accountLink = document.querySelector('[data-account-link]');

  let role = localStorage.getItem('userRole') || '';
  let savedName = localStorage.getItem('userFullName') || '';

  function getProfileHref(userRole) {
    if (userRole === 'admin') return '/pages/admin.html';
    if (userRole === 'photographer') return '/pages/photographer-profile.html?me=1';
    return '/pages/my-bookings.html';
  }

  let profileHref = getProfileHref(role);

  function escapeHtml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function formatTimeAgo(isoDate) {
    if (!isoDate) return '';
    const diff = Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000);
    if (diff < 60) return 'Vừa xong';
    if (diff < 3600) return `${Math.floor(diff / 60)} phút trước`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} giờ trước`;
    return new Date(isoDate).toLocaleDateString('vi-VN');
  }

  function showRealtimeToast(title, message, onClick = null) {
    let container = document.getElementById('realtimeToastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'realtimeToastContainer';
      container.className = 'realtime-toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = 'realtime-toast';
    if (onClick) {
      toast.style.cursor = 'pointer';
      toast.title = 'Bấm để mở cuộc trò chuyện';
    }
    toast.innerHTML = `
      <span style="font-size: 20px;">💬</span>
      <div style="flex: 1; min-width: 0;">
        <strong style="display:block; font-size: 13px; margin-bottom: 2px;">${escapeHtml(title)}</strong>
        <span style="font-size: 12px; color: #475569; display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(message)}</span>
      </div>
    `;
    if (onClick) {
      toast.addEventListener('click', () => {
        toast.remove();
        onClick();
      });
    }
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      setTimeout(() => toast.remove(), 300);
    }, 4500);
  }

  function initSocketNotifications(updateBadge, refreshList) {
    function setupSocket() {
      if (typeof window.io === 'undefined') return;
      if (window._headerSocketInitialized) return;
      window._headerSocketInitialized = true;

      const socket = window.io({ auth: { token: localStorage.getItem('token') || '' } });
      const userId = localStorage.getItem('userId');
      if (userId) socket.emit('join_user', Number(userId));
      const photoId = localStorage.getItem('photographerId');
      if (photoId) socket.emit('join_photographer', Number(photoId));

      socket.on('notification', (payload) => {
        const lowerTitle = String(payload.title || '').toLowerCase();
        const isChatNotif = lowerTitle.includes('tin nhắn');
        const isEditReqNotif = lowerTitle.includes('ảnh yêu thích') || lowerTitle.includes('danh sách ảnh sửa');
        const isWeatherOrResched = lowerTitle.includes('dời lịch') || lowerTitle.includes('thời tiết');
        let onClick = null;
        if (isChatNotif && payload.referenceId && window.BookingChatDrawer && typeof window.BookingChatDrawer.open === 'function') {
          onClick = () => window.BookingChatDrawer.open(payload.referenceId);
        } else if (isEditReqNotif && localStorage.getItem('userRole') === 'photographer') {
          onClick = () => {
            const hl = payload.referenceId && lowerTitle.includes('ảnh yêu thích')
              ? `?highlightClient=${encodeURIComponent(payload.referenceId)}`
              : '';
            window.location.href = `/pages/photographer-bookings.html${hl}#editRequestsSection`;
          };
        } else if (isWeatherOrResched) {
          onClick = () => {
            window.location.href = localStorage.getItem('userRole') === 'photographer'
              ? '/pages/photographer-bookings.html'
              : '/pages/my-bookings.html';
          };
        }
        showRealtimeToast(payload.title, payload.message, onClick);
        if (payload.unreadCount !== undefined) {
          updateBadge(payload.unreadCount);
        }
        refreshList();
        window.dispatchEvent(new CustomEvent('notification_received', { detail: payload }));
      });

      socket.on('notification_count_updated', (data) => {
        if (data && data.unreadCount !== undefined) {
          updateBadge(data.unreadCount);
        }
      });
    }

    if (typeof window.io !== 'undefined') {
      setupSocket();
    } else {
      const script = document.createElement('script');
      script.src = '/socket.io/socket.io.js';
      script.onload = setupSocket;
      document.head.appendChild(script);
    }
  }

  function initNotifications(menuWrapper) {
    if (document.getElementById('notifBellWrapper')) return;

    const bellWrapper = document.createElement('div');
    bellWrapper.id = 'notifBellWrapper';
    bellWrapper.className = 'notification-bell-wrapper';

    bellWrapper.innerHTML = `
      <button type="button" class="notification-bell-btn" id="notifBellBtn" aria-label="Thông báo" title="Thông báo">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
          <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
        </svg>
        <span class="notif-badge" id="notifBadge" hidden>0</span>
      </button>
      <div class="notification-dropdown" id="notifDropdown" hidden>
        <div class="notif-header">
          <h4>Thông báo</h4>
          <button type="button" class="notif-mark-all-btn" id="notifMarkAllBtn">Đã đọc tất cả</button>
        </div>
        <div class="notif-list" id="notifList">
          <div class="notif-empty">Đang tải thông báo...</div>
        </div>
      </div>
    `;

    menuWrapper.parentNode.insertBefore(bellWrapper, menuWrapper);

    const bellBtn = document.getElementById('notifBellBtn');
    const dropdown = document.getElementById('notifDropdown');
    const badge = document.getElementById('notifBadge');
    const markAllBtn = document.getElementById('notifMarkAllBtn');
    const list = document.getElementById('notifList');

    const notifIcons = {
      booking_created: '📅',
      booking_confirmed: '✅',
      booking_cancelled: '❌',
      booking_rejected: '⛔',
      payment_success: '💵',
      deliverables_ready: '📸',
      review_received: '⭐',
      system: '🔔',
    };

    function updateBadge(count) {
      if (!badge) return;
      if (count > 0) {
        badge.textContent = count > 99 ? '99+' : String(count);
        badge.hidden = false;
      } else {
        badge.hidden = true;
      }
    }

    async function loadNotifications() {
      const token = localStorage.getItem('token');
      if (!token) return;
      try {
        const res = await fetch('/api/notifications', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const result = await res.json();
        if (result.success) {
          updateBadge(result.unreadCount);
          renderNotificationsList(result.data);
        }
      } catch (err) {
        console.warn('Lỗi tải thông báo:', err);
      }
    }

    function renderNotificationsList(items) {
      if (!list) return;
      if (!items || items.length === 0) {
        list.innerHTML = '<div class="notif-empty">Chưa có thông báo nào.</div>';
        return;
      }

      list.innerHTML = items
        .map((item) => {
          const icon = notifIcons[item.type] || '🔔';
          const timeAgo = formatTimeAgo(item.createdAt);
          return `
            <div class="notif-item ${item.isRead ? '' : 'unread'}" data-notif-id="${item.notificationId}" data-notif-type="${item.type}" data-notif-ref="${item.referenceId || ''}" data-notif-title="${escapeHtml(item.title)}" data-notif-message="${escapeHtml(item.message)}">
              <span class="notif-icon">${icon}</span>
              <div class="notif-content">
                <div class="notif-title">${escapeHtml(item.title)}</div>
                <div class="notif-message">${escapeHtml(item.message)}</div>
                <div class="notif-time">${timeAgo}</div>
              </div>
            </div>
          `;
        })
        .join('');

      list.querySelectorAll('.notif-item').forEach((itemEl) => {
        itemEl.addEventListener('click', async () => {
          const nid = itemEl.dataset.notifId;
          const type = itemEl.dataset.notifType;
          const refId = itemEl.dataset.notifRef || '';
          const titleLower = (itemEl.dataset.notifTitle || '').toLowerCase();
          const msgLower = (itemEl.dataset.notifMessage || '').toLowerCase();
          const token = localStorage.getItem('token');
          if (token && nid) {
            fetch(`/api/notifications/${nid}/read`, {
              method: 'PATCH',
              headers: { Authorization: `Bearer ${token}` },
            }).catch(() => {});
          }
          itemEl.classList.remove('unread');
          dropdown.hidden = true;

          const currentRole = localStorage.getItem('userRole');
          if (type === 'review_received') {
            window.location.href = '/pages/photographer-profile.html?me=1';
          } else if (currentRole === 'photographer') {
            if (titleLower.includes('ảnh yêu thích') || titleLower.includes('danh sách ảnh sửa')) {
              const highlightParam = refId && titleLower.includes('ảnh yêu thích')
                ? `?highlightClient=${encodeURIComponent(refId)}`
                : '';
              window.location.href = `/pages/photographer-bookings.html${highlightParam}#editRequestsSection`;
            } else {
              window.location.href = '/pages/photographer-bookings.html';
            }
          } else if (titleLower.includes('trang cá nhân') || msgLower.includes('trang cá nhân')) {
            window.location.href = '/pages/client-profile.html';
          } else {
            window.location.href = '/pages/my-bookings.html';
          }
        });
      });
    }

    bellBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isHidden = dropdown.hidden;
      dropdown.hidden = !isHidden;
      if (!dropdown.hidden) {
        loadNotifications();
      }
    });

    markAllBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const token = localStorage.getItem('token');
      if (!token) return;
      try {
        await fetch('/api/notifications/read-all', {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${token}` },
        });
        updateBadge(0);
        list.querySelectorAll('.notif-item.unread').forEach((el) => el.classList.remove('unread'));
      } catch (err) {
        console.error(err);
      }
    });

    document.addEventListener('click', (e) => {
      if (!bellWrapper.contains(e.target)) {
        dropdown.hidden = true;
      }
    });

    loadNotifications();
    initSocketNotifications(updateBadge, loadNotifications);
  }

  function applyRoleNavigation(userRole) {
    const isPhotographer = userRole === 'photographer';
    const isAdmin = userRole === 'admin';

    if (userRole) {
      document.documentElement.setAttribute('data-user-role', userRole);
    } else {
      document.documentElement.removeAttribute('data-user-role');
    }

    // 1. Ẩn/hiện các nút và liên kết đặt lịch
    document.querySelectorAll('a[href*="/pages/booking.html"]').forEach((link) => {
      if (
        link.closest('nav') ||
        link.closest('header') ||
        link.closest('.bookings-header') ||
        link.id === 'headerBookingLink' ||
        link.classList.contains('new-booking') ||
        link.id === 'newBookingBtn' ||
        link.classList.contains('hero-button') ||
        link.classList.contains('category-card')
      ) {
        if (isPhotographer || isAdmin) {
          link.style.display = 'none';
          link.hidden = true;
        } else {
          link.style.removeProperty('display');
          link.hidden = false;
        }
      }
    });

    // 2. Ẩn/hiện nút Đặt buổi chụp trên trang Lịch của tôi
    const newBookingBtn = document.getElementById('newBookingBtn');
    if (newBookingBtn) {
      if (isPhotographer || isAdmin) {
        newBookingBtn.style.display = 'none';
        newBookingBtn.hidden = true;
      } else {
        newBookingBtn.style.removeProperty('display');
        newBookingBtn.hidden = false;
      }
    }

    // 3. Ẩn/hiện nút Đặt lịch trên các thẻ thợ ảnh (.card-book-btn)
    document.querySelectorAll('.card-book-btn').forEach((btn) => {
      if (isPhotographer || isAdmin) {
        btn.style.display = 'none';
        btn.hidden = true;
      } else {
        btn.style.removeProperty('display');
        btn.hidden = false;
      }
    });

    // 4. Ẩn/hiện nút Đặt lịch trên trang chi tiết thợ
    ['bookButton', 'secondaryBookButton'].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) {
        if (isPhotographer || isAdmin) {
          btn.style.display = 'none';
          btn.hidden = true;
        } else {
          btn.style.removeProperty('display');
          btn.hidden = false;
        }
      }
    });

    // 5. Cập nhật thanh điều hướng chính (nav)
    const mainNav = document.querySelector('nav.main-nav, header nav, .bookings-header nav');
    if (mainNav) {
      const hasListWrapper = Boolean(mainNav.querySelector('ul'));

      // a) Link Quản trị cho Admin
      let adminNavLink = mainNav.querySelector('.nav-admin-link');
      if (isAdmin && !hasListWrapper) {
        if (!adminNavLink) {
          adminNavLink = document.createElement('a');
          adminNavLink.href = '/pages/admin.html';
          adminNavLink.className = 'nav-admin-link';
          adminNavLink.textContent = '👑 Bảng quản trị Admin';
          mainNav.prepend(adminNavLink);
        }
      } else if (adminNavLink) {
        adminNavLink.remove();
      }

      // a2) Link Bản đồ chụp ảnh tương tác (Photo Map)
      let mapNavLink = mainNav.querySelector('a[href*="/pages/photo-map.html"]');
      if (!mapNavLink && !hasListWrapper) {
        mapNavLink = document.createElement('a');
        mapNavLink.href = '/pages/photo-map.html';
        mapNavLink.className = 'nav-photo-map-link';
        mapNavLink.textContent = '🗺️ Bản đồ';
        if (window.location.pathname.includes('photo-map.html')) {
          mapNavLink.classList.add('active');
        }
        const photogLink = mainNav.querySelector('a[href*="/pages/photographers.html"]');
        if (photogLink && photogLink.nextSibling) {
          mainNav.insertBefore(mapNavLink, photogLink.nextSibling);
        } else {
          mainNav.appendChild(mapNavLink);
        }
      }

      // b) Đồng bộ link Lịch đặt / Lịch nhận chụp (tránh trùng lặp khi trang có sẵn #photographerScheduleLink)
      const scheduleLink = mainNav.querySelector('#photographerScheduleLink');
      const clientBookingLinks = Array.from(mainNav.querySelectorAll('a[href*="/pages/my-bookings.html"]'));
      const photogBookingLinks = Array.from(mainNav.querySelectorAll('a[href*="/pages/photographer-bookings.html"]'));

      clientBookingLinks.forEach((link) => {
        if (!link.dataset.originalHref) link.dataset.originalHref = link.getAttribute('href') || '/pages/my-bookings.html';
        if (!link.dataset.originalLabel) link.dataset.originalLabel = link.textContent.trim() || 'Lịch đặt của tôi';
      });

      if (scheduleLink) {
        // Trang có sẵn #photographerScheduleLink (VD: photographer-profile.html)
        if (isPhotographer) {
          clientBookingLinks.forEach((link) => {
            link.style.display = 'none';
            link.hidden = true;
          });
          scheduleLink.style.removeProperty('display');
          scheduleLink.hidden = false;
        } else if (isAdmin) {
          clientBookingLinks.forEach((link) => {
            link.style.display = 'none';
            link.hidden = true;
          });
          scheduleLink.style.display = 'none';
          scheduleLink.hidden = true;
        } else {
          scheduleLink.style.display = 'none';
          scheduleLink.hidden = true;
          clientBookingLinks.forEach((link) => {
            link.href = link.dataset.originalHref || '/pages/my-bookings.html';
            link.textContent = link.dataset.originalLabel || 'Lịch đặt của tôi';
            link.style.removeProperty('display');
            link.hidden = false;
          });
        }
      } else {
        // Các trang chỉ có 1 link lịch (chuyển đổi in-place giữa client và photographer)
        const allBookingLinks = [...clientBookingLinks, ...photogBookingLinks];
        const uniqueLinks = Array.from(new Set(allBookingLinks));
        uniqueLinks.forEach((link, idx) => {
          if (idx > 0) {
            link.style.display = 'none';
            link.hidden = true;
            return;
          }
          if (isPhotographer) {
            link.href = '/pages/photographer-bookings.html';
            link.textContent = '📸 Lịch nhận chụp';
            link.style.removeProperty('display');
            link.hidden = false;
          } else if (isAdmin) {
            link.style.display = 'none';
            link.hidden = true;
          } else {
            link.href = link.dataset.originalHref || '/pages/my-bookings.html';
            link.textContent = link.dataset.originalLabel || 'Lịch đặt của tôi';
            link.style.removeProperty('display');
            link.hidden = false;
          }
        });
      }

      // c) Link Đẩy ảnh cho khách hàng dành riêng cho Thợ ảnh
      let pushGalleryLink = mainNav.querySelector('a[href*="/pages/photographer-client-gallery.html"]');
      if (isPhotographer) {
        if (!pushGalleryLink && !hasListWrapper) {
          pushGalleryLink = document.createElement('a');
          pushGalleryLink.href = '/pages/photographer-client-gallery.html';
          pushGalleryLink.className = 'nav-photographer-gallery-link';
          pushGalleryLink.textContent = '🖼️ Đẩy ảnh cho khách';
          const anchorRef = scheduleLink || mainNav.querySelector('a[href*="/pages/photographer-bookings.html"]');
          if (anchorRef && anchorRef.nextSibling) {
            mainNav.insertBefore(pushGalleryLink, anchorRef.nextSibling);
          } else {
            const ctaOrLang = mainNav.querySelector('.language-button, .header-cta, [data-account-link]');
            if (ctaOrLang) mainNav.insertBefore(pushGalleryLink, ctaOrLang);
            else mainNav.appendChild(pushGalleryLink);
          }
        } else if (pushGalleryLink) {
          pushGalleryLink.style.removeProperty('display');
          pushGalleryLink.hidden = false;
        }
      } else if (pushGalleryLink) {
        if (pushGalleryLink.classList.contains('nav-photographer-gallery-link')) {
          pushGalleryLink.remove();
        } else {
          pushGalleryLink.style.display = 'none';
          pushGalleryLink.hidden = true;
        }
      }

      // d) Link Trang cá nhân khách hàng (/pages/client-profile.html): ẩn khỏi nav khi là Thợ hoặc Admin
      mainNav.querySelectorAll('a[href*="/pages/client-profile.html"]').forEach((link) => {
        if (isPhotographer || isAdmin) {
          link.style.display = 'none';
          link.hidden = true;
        } else {
          link.style.removeProperty('display');
          link.hidden = false;
        }
      });
    }
  }

  // Chạy ngay lập tức để đồng bộ giao diện
  applyRoleNavigation(role);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => applyRoleNavigation(role));
  }

  if (!accountLink || !localStorage.getItem('token')) {
    applyRoleNavigation(null);
    return;
  }

  function showSignedInAccount(name) {
    profileHref = getProfileHref(role);
    accountLink.href = profileHref;
    accountLink.classList.add('signed-in-name');

    let roleTag = '';
    if (role === 'admin') {
      roleTag = '<span class="account-role-tag role-admin">Admin</span>';
    } else if (role === 'photographer') {
      roleTag = '<span class="account-role-tag role-photographer">Thợ ảnh</span>';
    } else if (role === 'client') {
      roleTag = '<span class="account-role-tag role-client">Khách</span>';
    }

    accountLink.innerHTML = `${escapeHtml(name || 'Tài khoản')} ${roleTag}`;
    accountLink.title = name || 'Tài khoản';
    accountLink.setAttribute('aria-label', `Tài khoản: ${name || 'Tài khoản'}`);

    let menuWrapper = accountLink.closest('.account-menu-wrapper');
    if (!menuWrapper) {
      menuWrapper = document.createElement('span');
      menuWrapper.className = 'account-menu-wrapper';
      accountLink.parentNode.insertBefore(menuWrapper, accountLink);
      menuWrapper.append(accountLink);
    }

    initNotifications(menuWrapper);

    const oldMenu = menuWrapper.querySelector('.account-menu');
    if (oldMenu) oldMenu.remove();

    const accountMenu = document.createElement('div');
    accountMenu.className = 'account-menu';
    accountMenu.setAttribute('role', 'menu');

    if (role === 'admin') {
      const adminItem = document.createElement('a');
      adminItem.href = '/pages/admin.html';
      adminItem.textContent = '👑 Bảng quản trị hệ thống';
      adminItem.setAttribute('role', 'menuitem');
      accountMenu.append(adminItem);
    } else if (role === 'photographer') {
      const profileItem = document.createElement('a');
      profileItem.href = '/pages/photographer-profile.html?me=1';
      profileItem.textContent = '👤 Hồ sơ thợ ảnh của tôi';
      profileItem.setAttribute('role', 'menuitem');
      accountMenu.append(profileItem);

      const scheduleItem = document.createElement('a');
      scheduleItem.href = '/pages/photographer-bookings.html';
      scheduleItem.className = 'photographer-schedule-menu-item';
      scheduleItem.setAttribute('role', 'menuitem');
      scheduleItem.innerHTML = '📸 Lịch nhận chụp <span class="menu-pending-badge" hidden></span>';
      accountMenu.append(scheduleItem);

      const clientGalleryItem = document.createElement('a');
      clientGalleryItem.href = '/pages/photographer-client-gallery.html';
      clientGalleryItem.textContent = '🖼️ Đẩy ảnh cho khách hàng';
      clientGalleryItem.setAttribute('role', 'menuitem');
      accountMenu.append(clientGalleryItem);

      const paymentConfigItem = document.createElement('a');
      paymentConfigItem.href = '/pages/photographer-profile.html?me=1#payment';
      paymentConfigItem.textContent = '💳 Cài đặt nhận tiền';
      paymentConfigItem.setAttribute('role', 'menuitem');
      accountMenu.append(paymentConfigItem);

      const clientShootsItem = document.createElement('a');
      clientShootsItem.href = '/pages/my-bookings.html';
      clientShootsItem.textContent = '🛍️ Lịch tôi đã đặt';
      clientShootsItem.setAttribute('role', 'menuitem');
      accountMenu.append(clientShootsItem);

      const updatePendingBadges = async () => {
        try {
          const response = await fetch('/api/bookings/photographer/notifications', {
            headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` },
          });
          if (!response.ok) return;
          const result = await response.json();
          document.querySelectorAll('.menu-pending-badge, .photographer-pending-badge').forEach((badge) => {
            const count = Number(result.pendingCount) || 0;
            badge.textContent = String(count);
            badge.hidden = count === 0;
            badge.setAttribute('aria-label', `${count} yêu cầu đặt lịch mới`);
          });
        } catch {
        }
      };
      updatePendingBadges();
      window.setInterval(updatePendingBadges, 30000);
    } else {
      const personalPageItem = document.createElement('a');
      personalPageItem.href = '/pages/client-profile.html';
      personalPageItem.textContent = '🖼️ Trang cá nhân & Album ảnh';
      personalPageItem.setAttribute('role', 'menuitem');
      accountMenu.append(personalPageItem);

      const bookingsItem = document.createElement('a');
      bookingsItem.href = '/pages/my-bookings.html';
      bookingsItem.textContent = '📅 Lịch đặt của tôi';
      bookingsItem.setAttribute('role', 'menuitem');
      accountMenu.append(bookingsItem);

      const newBookingItem = document.createElement('a');
      newBookingItem.href = '/pages/booking.html';
      newBookingItem.textContent = '✨ Đặt lịch chụp mới';
      newBookingItem.setAttribute('role', 'menuitem');
      accountMenu.append(newBookingItem);
    }

    const profileItem = document.createElement('button');
    profileItem.type = 'button';
    profileItem.innerHTML = '👤 Hồ sơ & Đổi mật khẩu';
    profileItem.setAttribute('role', 'menuitem');
    profileItem.addEventListener('click', (e) => {
      e.preventDefault();
      menuWrapper.classList.remove('is-open');
      accountLink.setAttribute('aria-expanded', 'false');
      openProfileModal();
    });
    accountMenu.append(profileItem);

    const logoutButton = document.createElement('button');
    logoutButton.type = 'button';
    logoutButton.textContent = '🚪 Đăng xuất';
    logoutButton.setAttribute('role', 'menuitem');
    logoutButton.addEventListener('click', () => {
      ['token', 'userId', 'userRole', 'userFullName', 'photographerId', 'userEmail'].forEach((key) => localStorage.removeItem(key));
      applyRoleNavigation(null);
      window.location.href = '/pages/auth.html';
    });

    accountMenu.append(logoutButton);
    menuWrapper.append(accountMenu);
    accountLink.setAttribute('aria-haspopup', 'menu');
    accountLink.setAttribute('aria-expanded', 'false');

    accountLink.addEventListener('click', (event) => {
      if (window.matchMedia('(hover: none)').matches) {
        event.preventDefault();
        const isOpen = menuWrapper.classList.toggle('is-open');
        accountLink.setAttribute('aria-expanded', String(isOpen));
      }
    });

    document.addEventListener('click', (event) => {
      if (!menuWrapper.contains(event.target)) {
        menuWrapper.classList.remove('is-open');
        accountLink.setAttribute('aria-expanded', 'false');
      }
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menuWrapper.classList.contains('is-open')) {
        menuWrapper.classList.remove('is-open');
        accountLink.setAttribute('aria-expanded', 'false');
        accountLink.focus();
      }
    });
  }

  let profileModalEl = null;

  function initProfileModal() {
    if (profileModalEl) return profileModalEl;

    profileModalEl = document.createElement('div');
    profileModalEl.id = 'clientProfileModal';
    profileModalEl.className = 'profile-modal-backdrop';
    profileModalEl.hidden = true;

    profileModalEl.innerHTML = `
      <div class="profile-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="profileModalTitle">
        <div class="profile-modal-header">
          <h3 id="profileModalTitle" class="profile-modal-title">👤 Thông tin cá nhân & Bảo mật</h3>
          <button type="button" class="profile-modal-close" id="profileModalCloseBtn" aria-label="Đóng">&times;</button>
        </div>

        <div class="profile-tabs-nav">
          <button type="button" class="profile-tab-btn active" data-tab="tabProfile">👤 Thông tin cá nhân</button>
          <button type="button" class="profile-tab-btn" data-tab="tabSecurity">🔒 Đổi mật khẩu</button>
        </div>

        <div class="profile-modal-body">
          <!-- Tab 1: Hồ sơ cá nhân -->
          <div id="tabProfile" class="profile-tab-panel active">
            <div id="profileAlertMsg" class="profile-alert" hidden></div>
            <form id="profileForm">
              <div class="profile-form-group">
                <label class="profile-form-label" for="profileFullName">Họ và tên *</label>
                <input class="profile-form-input" type="text" id="profileFullName" required placeholder="Nhập họ và tên đầy đủ" />
              </div>

              <div class="profile-form-group">
                <label class="profile-form-label" for="profilePhone">Số điện thoại *</label>
                <input class="profile-form-input" type="tel" id="profilePhone" required placeholder="Ví dụ: 0987654321" />
                <small style="color:#64748b; font-size:11.5px; display:block; margin-top:4px;">Định dạng 10 số Việt Nam (03, 05, 07, 08, 09).</small>
              </div>

              <div class="profile-form-group">
                <label class="profile-form-label" for="profileDob">Ngày sinh</label>
                <input class="profile-form-input" type="date" id="profileDob" />
              </div>

              <div class="profile-form-group">
                <label class="profile-form-label" for="profileEmail">Email tài khoản</label>
                <input class="profile-form-input" type="email" id="profileEmail" disabled />
                <small style="color:#059669; font-size:11.5px; display:block; margin-top:4px;">✓ Email tài khoản được xác thực và bảo vệ</small>
              </div>

              <button type="submit" class="profile-btn-submit" id="profileSubmitBtn">
                Lưu thay đổi thông tin
              </button>
            </form>
          </div>

          <!-- Tab 2: Đổi mật khẩu -->
          <div id="tabSecurity" class="profile-tab-panel">
            <div id="securityAlertMsg" class="profile-alert" hidden></div>
            <form id="securityForm">
              <div class="profile-form-group">
                <label class="profile-form-label" for="currentPassword">Mật khẩu hiện tại *</label>
                <input class="profile-form-input" type="password" id="currentPassword" required placeholder="Nhập mật khẩu đang sử dụng" />
              </div>

              <div class="profile-form-group">
                <label class="profile-form-label" for="newPassword">Mật khẩu mới *</label>
                <input class="profile-form-input" type="password" id="newPassword" required minlength="8" placeholder="Tối thiểu 8 ký tự" />
              </div>

              <div class="profile-form-group">
                <label class="profile-form-label" for="confirmPassword">Xác nhận mật khẩu mới *</label>
                <input class="profile-form-input" type="password" id="confirmPassword" required minlength="8" placeholder="Nhập lại mật khẩu mới" />
              </div>

              <button type="submit" class="profile-btn-submit" id="securitySubmitBtn">
                Cập nhật mật khẩu mới
              </button>
            </form>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(profileModalEl);

    // Tab switching
    const tabBtns = profileModalEl.querySelectorAll('.profile-tab-btn');
    tabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        tabBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const targetTab = btn.dataset.tab;
        profileModalEl.querySelectorAll('.profile-tab-panel').forEach((panel) => {
          panel.classList.toggle('active', panel.id === targetTab);
        });
      });
    });

    // Close button & backdrop
    const closeBtn = document.getElementById('profileModalCloseBtn');
    if (closeBtn) closeBtn.addEventListener('click', closeProfileModal);
    profileModalEl.addEventListener('click', (e) => {
      if (e.target === profileModalEl) closeProfileModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && profileModalEl && !profileModalEl.hidden) {
        closeProfileModal();
      }
    });

    // Submit profile form
    const profileForm = document.getElementById('profileForm');
    profileForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const token = localStorage.getItem('token');
      if (!token) return;

      const fullName = document.getElementById('profileFullName').value.trim();
      const phone = document.getElementById('profilePhone').value.trim();
      const dob = document.getElementById('profileDob').value || null;
      const alertEl = document.getElementById('profileAlertMsg');
      const submitBtn = document.getElementById('profileSubmitBtn');

      if (!fullName) {
        showAlert(alertEl, 'Vui lòng nhập họ và tên.', 'error');
        return;
      }
      if (!/^(0|\+84)[3|5|7|8|9][0-9]{8}$/.test(phone)) {
        showAlert(alertEl, 'Số điện thoại không đúng định dạng Việt Nam (10 số, bắt đầu bằng 03, 05, 07, 08, 09).', 'error');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Đang lưu...';
      try {
        const res = await fetch('/api/auth/profile', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ fullName, phone, dob }),
        });
        const result = await res.json();
        if (!res.ok || !result.success) {
          throw new Error(result.message || 'Không thể cập nhật hồ sơ.');
        }

        showAlert(alertEl, 'Cập nhật thông tin cá nhân thành công!', 'success');
        localStorage.setItem('userFullName', fullName);
        savedName = fullName;
        showSignedInAccount(fullName);
      } catch (err) {
        showAlert(alertEl, err.message, 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Lưu thay đổi thông tin';
      }
    });

    // Submit password form
    const securityForm = document.getElementById('securityForm');
    securityForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const token = localStorage.getItem('token');
      if (!token) return;

      const currentPassword = document.getElementById('currentPassword').value;
      const newPassword = document.getElementById('newPassword').value;
      const confirmPassword = document.getElementById('confirmPassword').value;
      const alertEl = document.getElementById('securityAlertMsg');
      const submitBtn = document.getElementById('securitySubmitBtn');

      if (!currentPassword || !newPassword) {
        showAlert(alertEl, 'Vui lòng nhập đầy đủ mật khẩu.', 'error');
        return;
      }
      if (newPassword.length < 8) {
        showAlert(alertEl, 'Mật khẩu mới phải có tối thiểu 8 ký tự.', 'error');
        return;
      }
      if (newPassword !== confirmPassword) {
        showAlert(alertEl, 'Mật khẩu xác nhận không khớp.', 'error');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Đang đổi mật khẩu...';
      try {
        const res = await fetch('/api/auth/change-password', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ currentPassword, newPassword }),
        });
        const result = await res.json();
        if (!res.ok || !result.success) {
          throw new Error(result.message || 'Không thể đổi mật khẩu.');
        }

        showAlert(alertEl, 'Đổi mật khẩu thành công!', 'success');
        securityForm.reset();
      } catch (err) {
        showAlert(alertEl, err.message, 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Cập nhật mật khẩu mới';
      }
    });

    return profileModalEl;
  }

  function showAlert(alertEl, message, type) {
    if (!alertEl) return;
    alertEl.textContent = message;
    alertEl.className = `profile-alert profile-alert-${type}`;
    alertEl.hidden = false;
  }

  async function openProfileModal() {
    initProfileModal();
    profileModalEl.hidden = false;
    document.body.style.overflow = 'hidden';

    const pAlert = document.getElementById('profileAlertMsg');
    const sAlert = document.getElementById('securityAlertMsg');
    if (pAlert) pAlert.hidden = true;
    if (sAlert) sAlert.hidden = true;

    const token = localStorage.getItem('token');
    if (!token) return;
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const result = await res.json();
        const user = result.user;
        if (user) {
          const fnInput = document.getElementById('profileFullName');
          const phoneInput = document.getElementById('profilePhone');
          const dobInput = document.getElementById('profileDob');
          const emailInput = document.getElementById('profileEmail');

          if (fnInput) fnInput.value = user.fullName || '';
          if (phoneInput) phoneInput.value = user.phone || '';
          if (dobInput && user.dob) {
            dobInput.value = String(user.dob).slice(0, 10);
          }
          if (emailInput) emailInput.value = user.email || '';
        }
      }
    } catch {
    }
  }

  function closeProfileModal() {
    if (!profileModalEl) return;
    profileModalEl.hidden = true;
    document.body.style.overflow = '';
  }

  if (savedName) {
    showSignedInAccount(savedName);
    applyRoleNavigation(role);
  }

  // Luôn xác thực vai trò với máy chủ trong nền để đảm bảo đồng bộ mới nhất
  fetch('/api/auth/me', {
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
  })
    .then((response) => {
      if (!response.ok) throw new Error('Phiên đăng nhập không còn hợp lệ.');
      return response.json();
    })
    .then((result) => {
      const user = result.user;
      if (!user?.fullName) throw new Error('Không tìm thấy tên tài khoản.');
      localStorage.setItem('userFullName', user.fullName);
      if (user.id || user.userId) {
        localStorage.setItem('userId', String(user.id || user.userId));
      }
      if (user.role) {
        role = user.role;
        localStorage.setItem('userRole', role);
      }
      if (user.photographerId) {
        localStorage.setItem('photographerId', String(user.photographerId));
      }
      profileHref = getProfileHref(role);
      applyRoleNavigation(role);
      showSignedInAccount(user.fullName);
    })
    .catch(() => {
      if (!savedName) {
        accountLink.textContent = 'Đăng nhập';
        accountLink.href = '/pages/auth.html';
        accountLink.classList.remove('signed-in-name');
        applyRoleNavigation(null);
      }
    });
})();

// Điều hướng Đặt Lịch: chặn thợ ảnh và admin
document.addEventListener('click', (event) => {
  const bookingLink = event.target.closest('a[href="/pages/booking.html"], a[href^="/pages/booking.html?"]');
  if (bookingLink) {
    const currentRole = localStorage.getItem('userRole');
    if (currentRole === 'photographer') {
      event.preventDefault();
      alert('Tài khoản nhiếp ảnh gia không thể đặt lịch chụp hình.');
      return;
    }
    if (currentRole === 'admin') {
      event.preventDefault();
      alert('Tài khoản quản trị viên không thể đặt lịch chụp hình.');
      return;
    }
    const selectedPhotographerId = sessionStorage.getItem('selectedPhotographerId');
    const isDirectBookingUrl = bookingLink.getAttribute('href').includes('photographerId=');
    if (!selectedPhotographerId && !isDirectBookingUrl) {
      event.preventDefault();
      sessionStorage.setItem('bookingNotice', 'Vui lòng chọn nhiếp ảnh gia trước khi đặt lịch chụp hình!');
      window.location.href = '/pages/photographers.html';
    } else if (selectedPhotographerId && !isDirectBookingUrl) {
      bookingLink.href = `/pages/booking.html?photographerId=${encodeURIComponent(selectedPhotographerId)}`;
    }
  }
});
