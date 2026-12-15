const express = require("express");
const router = express.Router();
const photographerController = require("../controllers/photographerController");
const bookingController = require("../controllers/bookingController");
const requireAuth = require("../middleware/requireAuth");

router.get("/", photographerController.listPhotographers);
router.get("/me", requireAuth, photographerController.getOwnPhotographerProfile);
router.put("/me", requireAuth, photographerController.updateOwnPhotographerProfile);
router.get("/me/payment-settings", requireAuth, photographerController.getOwnPaymentSettings);
router.put("/me/payment-settings", requireAuth, photographerController.updateOwnPaymentSettings);
router.get("/me/unavailable-slots", requireAuth, photographerController.getOwnUnavailableSlots);
router.post("/me/unavailable-slots", requireAuth, photographerController.addUnavailableSlot);
router.delete("/me/unavailable-slots/:slotId", requireAuth, photographerController.deleteUnavailableSlot);
router.get("/:id/available-slots", bookingController.getAvailableSlots);
router.get("/:id/unavailable-slots", photographerController.getPhotographerUnavailableSlots);
router.get("/:id", photographerController.getPhotographer);
router.get("/:id/reviews", photographerController.getPhotographerReviews);
router.post("/:id/reviews", photographerController.createPhotographerReview);

module.exports = router;