const assert = require("node:assert/strict");
const { test, beforeEach, after } = require("node:test");
const db = require("../config/db");
const chatController = require("../controllers/chatController");

const originalExecute = db.execute;
let mockMessages;
let mockBookings;
let mockUsers;

beforeEach(() => {
  mockMessages = [
    {
      message_id: 1,
      booking_id: 200,
      sender_id: 10,
      message: "Chào anh, em muốn hỏi về địa điểm chụp ạ!",
      attachment_url: null,
      is_read: 1,
      created_at: "2026-11-20T08:00:00Z",
    },
    {
      message_id: 2,
      booking_id: 200,
      sender_id: 20,
      message: "Chào bạn, mình hẹn nhau ở cổng công viên lúc 8h30 nhé.",
      attachment_url: null,
      is_read: 0,
      created_at: "2026-11-20T08:05:00Z",
    },
  ];

  mockBookings = [
    {
      booking_id: 200,
      booking_code: "BK-CHAT200",
      user_id: 10, // Client
      photographer_id: 8,
      photoUserId: 20, // Photographer
      clientName: "Khách Chat",
      photographerName: "Thợ Chat",
    },
  ];

  mockUsers = [
    { user_id: 10, full_name: "Khách Chat", role: "client" },
    { user_id: 20, full_name: "Thợ Chat", role: "photographer" },
    { user_id: 99, full_name: "Người Lạ", role: "client" },
  ];

  db.execute = async (query, params = []) => {
    // 1. SELECT bookings for chat permission
    if (query.includes("FROM bookings b") && query.includes("WHERE b.booking_id = ?")) {
      const bid = Number(params[0]);
      const found = mockBookings.filter((b) => b.booking_id === bid);
      return [found, []];
    }
    // 2. SELECT booking_messages
    if (query.includes("FROM booking_messages m") && query.includes("WHERE m.booking_id = ?")) {
      const bid = Number(params[0]);
      const msgs = mockMessages
        .filter((m) => m.booking_id === bid)
        .map((m) => {
          const u = mockUsers.find((x) => x.user_id === m.sender_id) || {};
          return {
            messageId: m.message_id,
            bookingId: m.booking_id,
            senderId: m.sender_id,
            message: m.message,
            attachmentUrl: m.attachment_url,
            isRead: m.is_read,
            createdAt: m.created_at,
            senderName: u.full_name || "Ẩn danh",
            senderRole: u.role || "client",
          };
        });
      return [msgs, []];
    }
    // 3. INSERT INTO booking_messages
    if (query.includes("INSERT INTO booking_messages")) {
      const newId = mockMessages.length + 1;
      mockMessages.push({
        message_id: newId,
        booking_id: Number(params[0]),
        sender_id: Number(params[1]),
        message: String(params[2]),
        attachment_url: params[3] || null,
        is_read: 0,
        created_at: new Date().toISOString(),
      });
      return [{ insertId: newId, affectedRows: 1 }, []];
    }
    // 4. SELECT users sender
    if (query.includes("FROM users WHERE user_id = ?")) {
      const uid = Number(params[0]);
      const u = mockUsers.filter((x) => x.user_id === uid);
      return [u, []];
    }
    // 5. UPDATE booking_messages SET is_read = 1
    if (query.includes("UPDATE booking_messages SET is_read = 1")) {
      const bid = Number(params[0]);
      const sid = Number(params[1]);
      let count = 0;
      mockMessages.forEach((m) => {
        if (m.booking_id === bid && m.sender_id !== sid) {
          m.is_read = 1;
          count++;
        }
      });
      return [{ affectedRows: count }, []];
    }
    // 5b. SELECT photographer_id AS id FROM photographer_profiles WHERE user_id = ?
    if (query.includes("FROM photographer_profiles WHERE user_id = ?")) {
      const uid = Number(params[0]);
      if (uid === 20) return [[{ id: 8 }], []];
      return [[], []];
    }
    // 5c. SELECT chat inbox for photographer
    if (query.includes("FROM bookings b") && query.includes("WHERE b.photographer_id = ?")) {
      const photoId = Number(params[1] !== undefined ? params[1] : params[0]);
      if (photoId === 8) {
        return [[
          {
            bookingId: 200,
            bookingCode: "BK-CHAT200",
            bookingStatus: "confirmed",
            bookingDate: "2026-11-20",
            packageName: "Chụp ngoại cảnh",
            clientId: 10,
            clientName: "Khách Chat",
            clientPhone: "0912345678",
            lastMessage: "Chào bạn, mình hẹn nhau ở cổng công viên lúc 8h30 nhé.",
            lastAttachmentUrl: null,
            lastMessageTime: "2026-11-20T08:05:00Z",
            lastSenderId: 20,
            lastSenderName: "Thợ Chat",
            unreadCount: 1,
          }
        ], []];
      }
      return [[], []];
    }
    // 6. Notifications insert & count
    if (query.includes("INSERT INTO notifications")) {
      return [{ insertId: 555, affectedRows: 1 }, []];
    }
    if (query.includes("SELECT COUNT(*) AS unreadCount FROM notifications")) {
      return [[{ unreadCount: 1 }], []];
    }

    return [[], []];
  };
});

after(() => {
  db.execute = originalExecute;
});

function createMockReqRes(body = {}, auth = { userId: 10, role: "client" }, params = {}) {
  let statusCode = 200;
  let responseData = null;
  let emittedRooms = [];
  let emittedEvents = [];
  let emittedPayloads = [];

  const mockIo = {
    to(room) {
      emittedRooms.push(room);
      return {
        emit(event, payload) {
          emittedEvents.push(event);
          emittedPayloads.push(payload);
        },
      };
    },
    emit(event, payload) {
      emittedEvents.push(event);
      emittedPayloads.push(payload);
    },
  };

  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(data) {
      responseData = data;
      return this;
    },
  };
  const req = {
    body,
    auth,
    params,
    app: {
      get(key) {
        return key === "io" ? mockIo : null;
      },
    },
  };
  return {
    req,
    res,
    getStatus: () => statusCode,
    getData: () => responseData,
    getEmittedRooms: () => emittedRooms,
    getEmittedEvents: () => emittedEvents,
  };
}

test("getBookingMessages retrieves messages for authorized client", async () => {
  const { req, res, getStatus, getData } = createMockReqRes({}, { userId: 10, role: "client" }, { bookingId: 200 });
  await chatController.getBookingMessages(req, res);

  assert.equal(getStatus(), 200);
  const data = getData();
  assert.equal(data.success, true);
  assert.equal(data.data.length, 2);
  assert.equal(data.data[0].message, "Chào anh, em muốn hỏi về địa điểm chụp ạ!");
});

test("getBookingMessages rejects unauthorized user with HTTP 403", async () => {
  const { req, res, getStatus, getData } = createMockReqRes({}, { userId: 99, role: "client" }, { bookingId: 200 });
  await chatController.getBookingMessages(req, res);

  assert.equal(getStatus(), 403);
  assert.equal(getData().success, false);
});

test("sendBookingMessage rejects empty message and no attachment with HTTP 400", async () => {
  const { req, res, getStatus, getData } = createMockReqRes({ message: "   " }, { userId: 10, role: "client" }, { bookingId: 200 });
  await chatController.sendBookingMessage(req, res);

  assert.equal(getStatus(), 400);
  assert.match(getData().message, /không được để trống/i);
});

test("sendBookingMessage saves message and emits Socket.io event", async () => {
  const { req, res, getStatus, getData, getEmittedRooms, getEmittedEvents } = createMockReqRes(
    { message: "Dạ vâng, em sẽ có mặt đúng giờ ạ!" },
    { userId: 10, role: "client" },
    { bookingId: 200 }
  );

  await chatController.sendBookingMessage(req, res);
  assert.equal(getStatus(), 201);
  const data = getData();
  assert.equal(data.success, true);
  assert.equal(data.data.message, "Dạ vâng, em sẽ có mặt đúng giờ ạ!");
  assert.ok(mockMessages.length === 3);

  assert.ok(getEmittedRooms().includes("booking_chat_200"));
  assert.ok(getEmittedEvents().includes("new_booking_message"));
});

test("sendBookingMessage with image attachment succeeds and delivers payload", async () => {
  const { req, res, getStatus, getData, getEmittedRooms, getEmittedEvents } = createMockReqRes(
    { message: "Em gửi anh mẫu váy chụp ạ", attachmentUrl: "/images/uploads/img-dress.jpg" },
    { userId: 10, role: "client" },
    { bookingId: 200 }
  );

  await chatController.sendBookingMessage(req, res);
  assert.equal(getStatus(), 201);
  const data = getData();
  assert.equal(data.success, true);
  assert.equal(data.data.attachmentUrl, "/images/uploads/img-dress.jpg");
  assert.ok(getEmittedRooms().includes("booking_chat_200"));
  assert.ok(getEmittedEvents().includes("new_booking_message"));
});

test("markMessagesAsRead marks received messages as read", async () => {
  const { req, res, getStatus, getData } = createMockReqRes({}, { userId: 10, role: "client" }, { bookingId: 200 });
  await chatController.markMessagesAsRead(req, res);

  assert.equal(getStatus(), 200);
  assert.equal(getData().success, true);
  const m2 = mockMessages.find((x) => x.message_id === 2);
  assert.equal(m2.is_read, 1);
});

test("getPhotographerChatInbox returns structured conversation list and unread count for photographer", async () => {
  const { req, res, getStatus, getData } = createMockReqRes({}, { userId: 20, role: "photographer" });
  await chatController.getPhotographerChatInbox(req, res);

  assert.equal(getStatus(), 200);
  const data = getData();
  assert.equal(data.success, true);
  assert.equal(data.totalUnread, 1);
  assert.equal(data.data.length, 1);
  assert.equal(data.data[0].bookingCode, "BK-CHAT200");
  assert.equal(data.data[0].clientName, "Khách Chat");
});

test("getPhotographerChatInbox rejects client without photographer profile with HTTP 403", async () => {
  const { req, res, getStatus, getData } = createMockReqRes({}, { userId: 10, role: "client" });
  await chatController.getPhotographerChatInbox(req, res);

  assert.equal(getStatus(), 403);
  assert.equal(getData().success, false);
});

