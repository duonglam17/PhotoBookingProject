const express = require("express");
const router = express.Router();
const chatController = require("../controllers/chatController");
const requireAuth = require("../middleware/requireAuth");

router.get("/photographer/chat-inbox", requireAuth, chatController.getPhotographerChatInbox);
router.get("/:bookingId/messages", requireAuth, chatController.getBookingMessages);
router.post("/:bookingId/messages", requireAuth, chatController.sendBookingMessage);
router.patch("/:bookingId/messages/read", requireAuth, chatController.markMessagesAsRead);

module.exports = router;

