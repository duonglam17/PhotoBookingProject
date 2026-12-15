const assert = require("node:assert/strict");
const { test, beforeEach, after } = require("node:test");
const db = require("../config/db");
const notificationController = require("../controllers/notificationController");

const originalExecute = db.execute;
let mockNotifications;

beforeEach(() => {
  mockNotifications = [
    {
      notification_id: 1,
      user_id: 10,
      title: "Yêu cầu đặt lịch mới",
      message: "Bạn có lịch đặt mới ngày 20/11",
      type: "booking_created",
      reference_id: 101,
      is_read: 0,
      created_at: new Date().toISOString(),
    },
    {
      notification_id: 2,
      user_id: 10,
      title: "Lịch chụp đã xác nhận",
      message: "Thợ ảnh đã duyệt lịch",
      type: "booking_confirmed",
      reference_id: 102,
      is_read: 1,
      created_at: new Date().toISOString(),
    },
    {
      notification_id: 3,
      user_id: 99, // Another user
      title: "Thông báo của người khác",
      message: "Tin nhắn riêng",
      type: "system",
      reference_id: null,
      is_read: 0,
      created_at: new Date().toISOString(),
    },
  ];

  db.execute = async (query, params = []) => {
    // 1. Count unread
    if (query.includes("COUNT(*) AS unreadCount")) {
      const uid = Number(params[0]);
      const unread = mockNotifications.filter((n) => n.user_id === uid && n.is_read === 0).length;
      return [[{ unreadCount: unread }], []];
    }
    // 2. SELECT notifications WHERE user_id = ?
    if (query.includes("FROM notifications") && query.includes("WHERE user_id = ?")) {
      const uid = Number(params[0]);
      const userNotifs = mockNotifications
        .filter((n) => n.user_id === uid)
        .map((n) => ({
          notificationId: n.notification_id,
          userId: n.user_id,
          title: n.title,
          message: n.message,
          type: n.type,
          referenceId: n.reference_id,
          isRead: n.is_read,
          createdAt: n.created_at,
        }));
      return [userNotifs, []];
    }
    // 3. Mark single as read: UPDATE notifications SET is_read = 1 WHERE notification_id = ? AND user_id = ?
    if (query.includes("UPDATE notifications SET is_read = 1 WHERE notification_id = ? AND user_id = ?")) {
      const nid = Number(params[0]);
      const uid = Number(params[1]);
      const notif = mockNotifications.find((n) => n.notification_id === nid && n.user_id === uid);
      if (notif) {
        notif.is_read = 1;
        return [{ affectedRows: 1 }, []];
      }
      return [{ affectedRows: 0 }, []];
    }
    // 4. Mark all as read: UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0
    if (query.includes("UPDATE notifications SET is_read = 1 WHERE user_id = ?")) {
      const uid = Number(params[0]);
      let count = 0;
      mockNotifications.forEach((n) => {
        if (n.user_id === uid && n.is_read === 0) {
          n.is_read = 1;
          count++;
        }
      });
      return [{ affectedRows: count }, []];
    }
    // 5. INSERT INTO notifications
    if (query.includes("INSERT INTO notifications")) {
      const newId = mockNotifications.length + 1;
      mockNotifications.push({
        notification_id: newId,
        user_id: params[0],
        title: params[1],
        message: params[2],
        type: params[3],
        reference_id: params[4],
        is_read: 0,
        created_at: new Date().toISOString(),
      });
      return [{ insertId: newId, affectedRows: 1 }, []];
    }

    return [[], []];
  };
});

after(() => {
  db.execute = originalExecute;
});

function createMockReqRes(params = {}, auth = { userId: 10, role: "client" }, body = {}) {
  let statusCode = 200;
  let responseData = null;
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
    params,
    auth,
    body,
  };
  return { req, res, getStatus: () => statusCode, getData: () => responseData };
}

test("getUserNotifications returns only own notifications and correct unread count", async () => {
  const { req, res, getStatus, getData } = createMockReqRes({}, { userId: 10, role: "client" });
  await notificationController.getUserNotifications(req, res);

  assert.equal(getStatus(), 200);
  const data = getData();
  assert.equal(data.success, true);
  assert.equal(data.unreadCount, 1);
  assert.equal(data.data.length, 2);
  assert.ok(data.data.every((n) => n.userId === 10));
});

test("markAsRead updates notification status to read", async () => {
  const { req, res, getStatus, getData } = createMockReqRes({ id: 1 }, { userId: 10, role: "client" });
  await notificationController.markAsRead(req, res);

  assert.equal(getStatus(), 200);
  const data = getData();
  assert.equal(data.success, true);
  assert.equal(data.unreadCount, 0);
  const updated = mockNotifications.find((n) => n.notification_id === 1);
  assert.equal(updated.is_read, 1);
});

test("markAsRead rejects when notification belongs to another user", async () => {
  // Notification 3 belongs to user 99, but requested by user 10
  const { req, res, getStatus, getData } = createMockReqRes({ id: 3 }, { userId: 10, role: "client" });
  await notificationController.markAsRead(req, res);

  assert.equal(getStatus(), 404);
  const data = getData();
  assert.equal(data.success, false);
});

test("markAllAsRead marks all user's unread notifications as read", async () => {
  const { req, res, getStatus, getData } = createMockReqRes({}, { userId: 10, role: "client" });
  await notificationController.markAllAsRead(req, res);

  assert.equal(getStatus(), 200);
  const data = getData();
  assert.equal(data.success, true);
  assert.equal(data.unreadCount, 0);

  const unreadCount = mockNotifications.filter((n) => n.user_id === 10 && n.is_read === 0).length;
  assert.equal(unreadCount, 0);
});

test("createAndEmitNotification creates a notification and notifies via socket", async () => {
  let emittedRoom = null;
  let emittedEvent = null;
  let emittedData = null;

  const mockIo = {
    to(room) {
      emittedRoom = room;
      return {
        emit(event, payload) {
          emittedEvent = event;
          emittedData = payload;
        },
      };
    },
  };

  const id = await notificationController.createAndEmitNotification({
    userId: 10,
    title: "Thanh toán thành công",
    message: "Khoản cọc đã hoàn tất",
    type: "payment_success",
    referenceId: 88,
    io: mockIo,
  });

  assert.ok(id);
  assert.equal(emittedRoom, "user_10");
  assert.ok(emittedEvent === "notification" || emittedEvent === "notification_count_updated");
  const newlyCreated = mockNotifications.find((n) => n.notification_id === id);
  assert.ok(newlyCreated);
  assert.equal(newlyCreated.title, "Thanh toán thành công");
});
