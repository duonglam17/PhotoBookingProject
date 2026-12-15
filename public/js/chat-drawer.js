/**
 * Pdun.Foto - Live Booking Chat Drawer
 * Kênh chat trực tiếp Client ↔ Photographer theo từng đơn đặt lịch
 */
(() => {
  let socket = null;
  let activeBookingId = null;
  let currentUserId = null;
  let currentUserRole = null;
  let currentUserName = null;
  let typingTimer = null;
  let isTyping = false;
  let selectedAttachmentFile = null;
  let lastRenderedDateStr = '';

  // DOM Elements
  let backdropEl = null;
  let drawerEl = null;
  let headerNameEl = null;
  let headerRolePillEl = null;
  let headerBookingTagEl = null;
  let avatarBadgeEl = null;
  let messagesContainerEl = null;
  let textareaEl = null;
  let sendBtnEl = null;
  let attachBtnEl = null;
  let fileInputEl = null;
  let attachmentBarEl = null;
  let previewThumbEl = null;
  let previewFilenameEl = null;
  let removeAttachmentBtnEl = null;

  function escapeHtml(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function formatTime(isoString) {
    if (!isoString) return '';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  }

  function formatDateDivider(isoString) {
    if (!isoString) return '';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '';
    const today = new Date();
    if (d.toDateString() === today.toDateString()) return 'Hôm nay';
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    if (d.toDateString() === yesterday.toDateString()) return 'Hôm qua';
    return d.toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  async function safeParseJson(res) {
    try {
      const text = await res.text();
      return JSON.parse(text);
    } catch {
      return null;
    }
  }

  // Âm thanh thông báo tin nhắn nhẹ nhàng bằng Web Audio API
  function playNotificationSound() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.1); // A5
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.28);
    } catch {
      // Bỏ qua nếu trình duyệt chưa kích hoạt tương tác âm thanh
    }
  }

  function initSocket() {
    if (socket && socket.connected) return socket;

    if (typeof window.io === 'function') {
      if (!socket) {
        socket = window.io({ auth: { token: localStorage.getItem('token') || '' } });

        currentUserId = Number(localStorage.getItem('userId')) || null;
        currentUserRole = localStorage.getItem('userRole') || null;
        currentUserName = localStorage.getItem('userFullName') || 'Tôi';

        socket.on('connect', () => {
          currentUserId = Number(localStorage.getItem('userId')) || currentUserId;
          if (currentUserId) socket.emit('join_user', currentUserId);
          if (activeBookingId) socket.emit('join_booking_chat', activeBookingId);
        });

        socket.on('new_booking_message', (msg) => {
          if (activeBookingId && Number(msg.bookingId) === Number(activeBookingId)) {
            appendMessage(msg);
            scrollToBottom();
            // Nếu tin nhắn từ người khác thì gọi API đánh dấu đã đọc & phát âm thanh
            currentUserId = Number(localStorage.getItem('userId')) || currentUserId;
            if (Number(msg.senderId) !== Number(currentUserId)) {
              markAsRead(activeBookingId);
              playNotificationSound();
            }
          }
        });

        socket.on('user_typing', (data) => {
          if (activeBookingId && Number(data.bookingId) === Number(activeBookingId)) {
            showTypingIndicator(data.userName);
          }
        });

        socket.on('user_stop_typing', (data) => {
          if (activeBookingId && Number(data.bookingId) === Number(activeBookingId)) {
            hideTypingIndicator();
          }
        });
      } else if (!socket.connected) {
        socket.connect();
      }

      return socket;
    }

    // Nạp động socket.io nếu trang chưa có thẻ script
    if (!document.getElementById('socketIoScriptChat')) {
      const script = document.createElement('script');
      script.id = 'socketIoScriptChat';
      script.src = '/socket.io/socket.io.js';
      script.onload = () => {
        initSocket();
        if (activeBookingId && socket) {
          socket.emit('join_booking_chat', activeBookingId);
        }
      };
      document.head.appendChild(script);
    }

    return null;
  }

  function createDrawerDOM() {
    if (drawerEl) return;

    backdropEl = document.createElement('div');
    backdropEl.id = 'bookingChatBackdrop';
    backdropEl.className = 'chat-drawer-backdrop';
    document.body.appendChild(backdropEl);

    drawerEl = document.createElement('aside');
    drawerEl.id = 'bookingChatDrawer';
    drawerEl.className = 'chat-drawer';
    drawerEl.setAttribute('role', 'dialog');
    drawerEl.setAttribute('aria-label', 'Khung chat trao đổi đơn chụp');

    drawerEl.innerHTML = `
      <div class="chat-drawer-header">
        <div class="chat-header-info">
          <div class="chat-avatar-badge" id="chatAvatarBadge">💬</div>
          <div class="chat-header-text">
            <div class="chat-header-name">
              <span id="chatHeaderName">Đang tải...</span>
              <span class="chat-role-pill" id="chatRolePill">Đối tác</span>
            </div>
            <div class="chat-header-meta">
              <span>Đơn chụp:</span>
              <span class="chat-booking-tag" id="chatBookingTag">—</span>
            </div>
          </div>
        </div>
        <button type="button" class="chat-close-btn" id="chatCloseBtn" aria-label="Đóng cuộc trò chuyện">✕</button>
      </div>

      <div class="chat-messages-container" id="chatMessagesContainer">
        <div class="chat-empty-state">
          <div class="chat-empty-icon">💬</div>
          <div class="chat-empty-text">Đang tải cuộc trò chuyện...</div>
        </div>
      </div>

      <div class="chat-attachment-bar" id="chatAttachmentBar" hidden>
        <div class="chat-preview-thumb-wrap">
          <img class="chat-preview-thumb" id="chatPreviewThumb" src="" alt="Ảnh đính kèm" />
          <span class="chat-preview-filename" id="chatPreviewFilename">image.jpg</span>
        </div>
        <button type="button" class="chat-remove-attachment" id="chatRemoveAttachment" title="Xóa ảnh">✕</button>
      </div>

      <div class="chat-drawer-footer">
        <input type="file" id="chatFileInput" accept="image/jpeg,image/png,image/webp,image/gif" hidden />
        <button type="button" class="chat-btn-attach" id="chatAttachBtn" title="Gửi ảnh đính kèm" aria-label="Gửi ảnh đính kèm">📷</button>
        <textarea class="chat-input-textarea" id="chatInputTextarea" rows="1" placeholder="Nhập tin nhắn trao đổi..."></textarea>
        <button type="button" class="chat-btn-send" id="chatSendBtn" title="Gửi tin nhắn" aria-label="Gửi tin nhắn">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="22" y1="2" x2="11" y2="13"></line>
            <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
          </svg>
        </button>
      </div>
    `;

    document.body.appendChild(drawerEl);

    // Cache elements
    headerNameEl = document.getElementById('chatHeaderName');
    headerRolePillEl = document.getElementById('chatRolePill');
    headerBookingTagEl = document.getElementById('chatBookingTag');
    avatarBadgeEl = document.getElementById('chatAvatarBadge');
    messagesContainerEl = document.getElementById('chatMessagesContainer');
    textareaEl = document.getElementById('chatInputTextarea');
    sendBtnEl = document.getElementById('chatSendBtn');
    attachBtnEl = document.getElementById('chatAttachBtn');
    fileInputEl = document.getElementById('chatFileInput');
    attachmentBarEl = document.getElementById('chatAttachmentBar');
    previewThumbEl = document.getElementById('chatPreviewThumb');
    previewFilenameEl = document.getElementById('chatPreviewFilename');
    removeAttachmentBtnEl = document.getElementById('chatRemoveAttachment');

    // Events
    document.getElementById('chatCloseBtn').addEventListener('click', closeChat);
    backdropEl.addEventListener('click', closeChat);

    sendBtnEl.addEventListener('click', sendMessage);

    attachBtnEl.addEventListener('click', () => {
      fileInputEl.click();
    });

    fileInputEl.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > 25 * 1024 * 1024) {
        alert('Kích thước ảnh không được vượt quá 25MB.');
        fileInputEl.value = '';
        return;
      }
      selectedAttachmentFile = file;
      previewFilenameEl.textContent = file.name;
      const reader = new FileReader();
      reader.onload = (re) => {
        previewThumbEl.src = re.target.result;
        attachmentBarEl.hidden = false;
      };
      reader.readAsDataURL(file);
    });

    removeAttachmentBtnEl.addEventListener('click', () => {
      selectedAttachmentFile = null;
      fileInputEl.value = '';
      attachmentBarEl.hidden = true;
      previewThumbEl.src = '';
    });

    textareaEl.addEventListener('input', () => {
      // Auto-resize
      textareaEl.style.height = 'auto';
      textareaEl.style.height = Math.min(textareaEl.scrollHeight, 120) + 'px';

      // Typing notification
      handleTyping();
    });

    textareaEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawerEl.classList.contains('active')) {
        closeChat();
      }
    });
  }

  function handleTyping() {
    if (!socket || !activeBookingId) return;
    if (!isTyping) {
      isTyping = true;
      socket.emit('typing_chat', {
        bookingId: activeBookingId,
        userName: currentUserName || 'Đối phương',
      });
    }
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => {
      isTyping = false;
      if (socket && activeBookingId) {
        socket.emit('stop_typing_chat', { bookingId: activeBookingId });
      }
    }, 2000);
  }

  function showTypingIndicator(userName) {
    let typingEl = document.getElementById('chatTypingIndicator');
    if (!typingEl) {
      typingEl = document.createElement('div');
      typingEl.id = 'chatTypingIndicator';
      typingEl.className = 'chat-typing-box';
      typingEl.innerHTML = `
        <span id="typingUserName">${escapeHtml(userName)}</span> đang soạn tin nhắn...
        <div class="typing-dots">
          <span class="typing-dot"></span>
          <span class="typing-dot"></span>
          <span class="typing-dot"></span>
        </div>
      `;
      messagesContainerEl.appendChild(typingEl);
      scrollToBottom();
    } else {
      const nameEl = document.getElementById('typingUserName');
      if (nameEl && userName) nameEl.textContent = userName;
    }
  }

  function hideTypingIndicator() {
    const typingEl = document.getElementById('chatTypingIndicator');
    if (typingEl) typingEl.remove();
  }

  function scrollToBottom() {
    if (messagesContainerEl) {
      messagesContainerEl.scrollTop = messagesContainerEl.scrollHeight;
    }
  }

  async function markAsRead(bookingId) {
    const token = localStorage.getItem('token');
    if (!token || !bookingId) return;
    try {
      await fetch(`/api/bookings/${bookingId}/messages/read`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      window.dispatchEvent(new CustomEvent('chat_messages_read', { detail: { bookingId: Number(bookingId) } }));
    } catch {}
  }

  function appendMessage(msg) {
    if (!msg || !messagesContainerEl) return;
    hideTypingIndicator();

    const emptyEl = messagesContainerEl.querySelector('.chat-empty-state');
    if (emptyEl) emptyEl.remove();

    // Chống trùng lặp tin nhắn nếu đã có trên giao diện
    if (msg.messageId && messagesContainerEl.querySelector(`[data-msg-id="${msg.messageId}"]`)) {
      return;
    }

    currentUserId = Number(localStorage.getItem('userId')) || currentUserId;
    const isMine = msg.isMine !== undefined ? Boolean(msg.isMine) : (Number(msg.senderId) === Number(currentUserId));

    // Chèn đường phân chia ngày nếu qua ngày mới
    const dateStr = formatDateDivider(msg.createdAt);
    if (dateStr && dateStr !== lastRenderedDateStr) {
      const divider = document.createElement('div');
      divider.className = 'chat-date-divider';
      divider.innerHTML = `<span class="chat-date-pill">${dateStr}</span>`;
      messagesContainerEl.appendChild(divider);
      lastRenderedDateStr = dateStr;
    }

    const row = document.createElement('div');
    row.className = `chat-msg-row ${isMine ? 'mine' : 'theirs'}`;
    if (msg.messageId) row.dataset.msgId = msg.messageId;

    let attachmentHtml = '';
    if (msg.attachmentUrl) {
      attachmentHtml = `
        <div class="chat-attachment-wrap">
          <a href="${escapeHtml(msg.attachmentUrl)}" target="_blank" rel="noopener noreferrer" title="Bấm để xem ảnh gốc">
            <img class="chat-attachment-img" src="${escapeHtml(msg.attachmentUrl)}" alt="Ảnh đính kèm" loading="lazy" />
          </a>
        </div>
      `;
    }

    let messageTextHtml = '';
    if (msg.message) {
      messageTextHtml = `<div class="chat-msg-text">${escapeHtml(msg.message)}</div>`;
    }

    const senderName = msg.senderName || 'Đối tác';
    const initial = (senderName || 'U').trim().charAt(0).toUpperCase();

    const avatarHtml = !isMine ? `
      <div class="chat-theirs-avatar" title="${escapeHtml(senderName)}">
        ${escapeHtml(initial)}
      </div>
    ` : '';

    row.innerHTML = `
      ${avatarHtml}
      <div class="chat-msg-col">
        ${!isMine ? `<span class="chat-msg-sender">${escapeHtml(senderName)}</span>` : ''}
        <div class="chat-bubble">
          ${messageTextHtml}
          ${attachmentHtml}
        </div>
        <div class="chat-msg-time">
          <span>${formatTime(msg.createdAt || new Date())}</span>
          ${isMine ? '<span class="chat-read-status" title="Đã gửi">✓</span>' : ''}
        </div>
      </div>
    `;

    messagesContainerEl.appendChild(row);
  }

  async function loadChatMessages(bookingId) {
    createDrawerDOM();
    lastRenderedDateStr = '';
    messagesContainerEl.innerHTML = `
      <div class="chat-empty-state">
        <div class="chat-empty-icon">⏳</div>
        <div class="chat-empty-text">Đang tải lịch sử tin nhắn...</div>
      </div>
    `;

    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const res = await fetch(`/api/bookings/${bookingId}/messages`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await safeParseJson(res);
      if (!res.ok || !result || !result.success) {
        messagesContainerEl.innerHTML = `
          <div class="chat-empty-state">
            <div class="chat-empty-icon">⚠️</div>
            <div class="chat-empty-text">Không thể tải tin nhắn</div>
            <div class="chat-empty-hint">${escapeHtml(result?.message || 'Lỗi truy cập đoạn chat.')}</div>
          </div>
        `;
        return;
      }

      // Lưu lại currentUserId chuẩn xác từ server
      if (result.currentUserId) {
        currentUserId = Number(result.currentUserId);
        localStorage.setItem('userId', String(currentUserId));
      }

      // Cập nhật thông tin Header
      headerBookingTagEl.textContent = result.bookingCode || `#${bookingId}`;

      const partner = result.partner || {};
      const isClientView = result.bookingDetails?.isClient;
      const otherName = partner.name || (isClientView
        ? (result.bookingDetails?.photographerName || 'Nhiếp ảnh gia')
        : (result.bookingDetails?.clientName || 'Khách hàng'));
      const otherRole = partner.role || (isClientView ? 'Nhiếp ảnh gia' : 'Khách hàng');
      const otherAvatar = partner.avatar || (otherName[0] || '💬').toUpperCase();

      headerNameEl.textContent = otherName;
      headerRolePillEl.textContent = otherRole;
      avatarBadgeEl.textContent = otherAvatar;

      const messages = result.data || [];
      if (!messages.length) {
        messagesContainerEl.innerHTML = `
          <div class="chat-empty-state">
            <div class="chat-empty-icon">👋</div>
            <div class="chat-empty-text">Chưa có tin nhắn nào</div>
            <div class="chat-empty-hint">Hãy gửi lời chào hoặc trao đổi chi tiết về địa điểm, trang phục cho buổi chụp!</div>
          </div>
        `;
      } else {
        messagesContainerEl.innerHTML = '';
        lastRenderedDateStr = '';
        messages.forEach((msg) => {
          appendMessage(msg);
        });
        scrollToBottom();
      }

      // Đánh dấu đã đọc
      markAsRead(bookingId);
    } catch (err) {
      console.error('Lỗi tải tin nhắn:', err);
      messagesContainerEl.innerHTML = `
        <div class="chat-empty-state">
          <div class="chat-empty-icon">❌</div>
          <div class="chat-empty-text">Lỗi kết nối máy chủ</div>
        </div>
      `;
    }
  }

  async function sendMessage() {
    if (!activeBookingId) return;
    const text = textareaEl ? textareaEl.value.trim() : '';
    if (!text && !selectedAttachmentFile) return;

    const token = localStorage.getItem('token');
    if (!token) {
      alert('Vui lòng đăng nhập để gửi tin nhắn.');
      return;
    }

    sendBtnEl.disabled = true;

    try {
      let attachmentUrl = null;

      // 1. Upload ảnh nếu có
      if (selectedAttachmentFile) {
        const formData = new FormData();
        formData.append('image', selectedAttachmentFile);

        const uploadRes = await fetch('/api/upload', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        });
        const uploadResult = await safeParseJson(uploadRes);
        if (uploadRes.ok && uploadResult?.url) {
          attachmentUrl = uploadResult.url;
        } else {
          throw new Error(uploadResult?.error || 'Tải ảnh lên thất bại.');
        }
      }

      // 2. Gửi tin nhắn lên server
      const postRes = await fetch(`/api/bookings/${activeBookingId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: text,
          attachmentUrl,
        }),
      });

      const postResult = await safeParseJson(postRes);
      if (!postRes.ok || !postResult || !postResult.success) {
        throw new Error(postResult?.message || 'Không thể gửi tin nhắn.');
      }

      // 3. HIỂN THỊ TIN NHẮN NGAY LẬP TỨC (Optimistic UI)
      if (postResult.data) {
        appendMessage({ ...postResult.data, isMine: true });
      }

      // Reset form
      textareaEl.value = '';
      textareaEl.style.height = 'auto';
      selectedAttachmentFile = null;
      if (fileInputEl) fileInputEl.value = '';
      if (attachmentBarEl) attachmentBarEl.hidden = true;

      // Dừng typing
      if (socket && isTyping) {
        isTyping = false;
        socket.emit('stop_typing_chat', { bookingId: activeBookingId });
      }

      // Cuộn xuống tin nhắn mới nhất
      scrollToBottom();
    } catch (err) {
      console.error('Lỗi khi gửi tin nhắn:', err);
      alert(err.message || 'Lỗi khi gửi tin nhắn.');
    } finally {
      sendBtnEl.disabled = false;
      if (textareaEl) textareaEl.focus();
    }
  }

  function openChat(bookingId, meta = {}) {
    createDrawerDOM();
    initSocket();

    activeBookingId = Number(bookingId);

    if (meta.bookingCode && headerBookingTagEl) {
      headerBookingTagEl.textContent = meta.bookingCode;
    }
    if (meta.otherName && headerNameEl) {
      headerNameEl.textContent = meta.otherName;
      if (avatarBadgeEl) avatarBadgeEl.textContent = (meta.otherName[0] || '💬').toUpperCase();
    }
    if (meta.otherRole && headerRolePillEl) {
      headerRolePillEl.textContent = meta.otherRole;
    }

    backdropEl.classList.add('active');
    drawerEl.classList.add('active');
    document.body.style.overflow = 'hidden';

    if (socket && socket.connected) {
      socket.emit('join_booking_chat', activeBookingId);
    }

    loadChatMessages(activeBookingId);

    setTimeout(() => {
      if (textareaEl) textareaEl.focus();
    }, 350);
  }

  function closeChat() {
    if (!drawerEl) return;
    drawerEl.classList.remove('active');
    if (backdropEl) backdropEl.classList.remove('active');
    document.body.style.overflow = '';

    if (socket && activeBookingId) {
      socket.emit('leave_booking_chat', activeBookingId);
    }

    activeBookingId = null;
    hideTypingIndicator();
  }

  // Khởi tạo tự động & Event delegation cho các nút `[data-open-chat]`
  document.addEventListener('click', (e) => {
    const chatBtn = e.target.closest('[data-open-chat]');
    if (chatBtn) {
      e.preventDefault();
      const bookingId = chatBtn.dataset.openChat;
      const bookingCode = chatBtn.dataset.bookingCode || '';
      const otherName = chatBtn.dataset.otherName || '';
      const otherRole = chatBtn.dataset.otherRole || '';
      if (bookingId) {
        openChat(bookingId, { bookingCode, otherName, otherRole });
      }
    }
  });

  // Xuất API toàn cục để các trang có thể mở trực tiếp
  window.BookingChatDrawer = {
    open: openChat,
    close: closeChat,
  };
})();
