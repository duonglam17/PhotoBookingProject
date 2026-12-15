const express = require("express");
const router = express.Router();
const bookingController = require("../controllers/bookingController");
const paymentController = require("../controllers/paymentController");
const proofingController = require("../controllers/proofingController");
const weatherController = require("../controllers/weatherController");
const requireAuth = require("../middleware/requireAuth");

router.get("/weather-preview", weatherController.getWeatherPreview);
router.get("/weather-alerts", requireAuth, weatherController.getBatchWeatherAlerts);
router.get("/mine", requireAuth, bookingController.listMyBookings);
router.get("/available-slots", bookingController.getAvailableSlots);
router.get("/photographer/notifications", requireAuth, bookingController.getPhotographerBookingNotifications);
router.get("/photographer/mine", requireAuth, bookingController.getPhotographerBookings);
router.patch("/photographer/:bookingId/confirm", requireAuth, bookingController.confirmPhotographerBooking);
router.patch("/photographer/:bookingId/reject", requireAuth, bookingController.rejectPhotographerBooking);
router.patch("/:bookingId/cancel", requireAuth, bookingController.cancelBooking);
router.post("/:bookingId/deliverables", requireAuth, bookingController.submitDeliverables);
router.get("/:bookingId/deliverables", requireAuth, bookingController.getDeliverables);

// Photo Proofing endpoints under booking
router.get("/:bookingId/proofing", requireAuth, proofingController.getBookingProofing);
router.post("/:bookingId/proofing/photos", requireAuth, proofingController.addProofingPhotos);
router.patch("/:bookingId/proofing/photos/:proofId", requireAuth, proofingController.toggleProofingPhoto);
router.delete("/:bookingId/proofing/photos/:proofId", requireAuth, proofingController.deleteProofingPhoto);
router.patch("/:bookingId/proofing/settings", requireAuth, proofingController.updateProofingSettings);
router.post("/:bookingId/proofing/submit", requireAuth, proofingController.submitProofingSelection);
router.post("/:bookingId/proofing/reopen", requireAuth, proofingController.reopenProofingSession);

// Weather & Smart Rescheduling endpoints under booking
router.get("/:bookingId/weather-reschedule", requireAuth, weatherController.getBookingWeatherAndReschedule);
router.post("/:bookingId/reschedule-requests", requireAuth, weatherController.proposeBookingReschedule);
router.patch("/:bookingId/reschedule-requests/:rescheduleId/respond", requireAuth, weatherController.respondBookingReschedule);

// Payment endpoints under booking
router.get("/:bookingId/payments", requireAuth, paymentController.getBookingPayments);
router.get("/:bookingId/invoice", requireAuth, paymentController.getBookingInvoice);
router.post("/:bookingId/payments", requireAuth, (req, res, next) => {
  req.body.bookingId = req.params.bookingId;
  paymentController.createPayment(req, res, next);
});

router.post("/", requireAuth, bookingController.createBooking);

module.exports = router;
