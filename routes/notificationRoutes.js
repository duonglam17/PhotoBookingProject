const express = require("express");
const router = express.Router();
const notificationController = require("../controllers/notificationController");
const requireAuth = require("../middleware/requireAuth");

router.get("/", requireAuth, notificationController.getUserNotifications);
router.patch("/read-all", requireAuth, notificationController.markAllAsRead);
router.patch("/:id/read", requireAuth, notificationController.markAsRead);

module.exports = router;

