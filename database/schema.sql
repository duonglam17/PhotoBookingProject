CREATE DATABASE IF NOT EXISTS photo_booking_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE photo_booking_db;

CREATE TABLE IF NOT EXISTS users (
  user_id INT NOT NULL AUTO_INCREMENT,
  full_name VARCHAR(100) NOT NULL,
  dob DATE NULL,
  email VARCHAR(100) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('client', 'admin', 'photographer') NULL DEFAULT 'client',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_phone (phone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS password_reset_codes (
  user_id INT NOT NULL,
  code_hash CHAR(64) NOT NULL,
  requested_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NOT NULL,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_password_reset_codes_user
    FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS photographer_profiles (
  photographer_id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  location VARCHAR(255) NOT NULL,
  experience VARCHAR(50) NOT NULL,
  equipment TEXT NOT NULL,
  portfolio_url VARCHAR(255) NULL,
  status ENUM('pending', 'active', 'inactive') NULL DEFAULT 'pending',
  gender VARCHAR(20) NULL DEFAULT 'Nam',
  PRIMARY KEY (photographer_id),
  UNIQUE KEY uq_photographer_profiles_user (user_id),
  CONSTRAINT fk_photographer_profiles_user
    FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS photographer_photos (
  photo_id INT NOT NULL AUTO_INCREMENT,
  photographer_id INT NOT NULL,
  photo_url VARCHAR(500) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (photo_id),
  KEY ix_photographer_photos_profile (photographer_id, photo_id),
  CONSTRAINT fk_photographer_photos_profile
    FOREIGN KEY (photographer_id) REFERENCES photographer_profiles(photographer_id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS photographer_profile_details (
  photographer_id INT NOT NULL,
  bio TEXT NULL,
  specialties VARCHAR(255) NULL,
  languages VARCHAR(255) NULL,
  work_style VARCHAR(100) NULL,
  cover_url VARCHAR(500) NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (photographer_id),
  CONSTRAINT fk_photographer_profile_details_profile
    FOREIGN KEY (photographer_id) REFERENCES photographer_profiles(photographer_id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS photographer_payment_settings (
  photographer_id INT NOT NULL,
  deposit_percent DECIMAL(5,2) NOT NULL DEFAULT 30.00,
  bank_transfer_enabled TINYINT(1) NOT NULL DEFAULT 0,
  bank_code VARCHAR(10) NULL,
  bank_name VARCHAR(120) NULL,
  bank_account_number VARCHAR(34) NULL,
  bank_account_name VARCHAR(120) NULL,
  momo_enabled TINYINT(1) NOT NULL DEFAULT 0,
  momo_phone VARCHAR(20) NULL,
  momo_account_name VARCHAR(120) NULL,
  cash_enabled TINYINT(1) NOT NULL DEFAULT 1,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (photographer_id),
  CONSTRAINT fk_photographer_payment_settings_profile
    FOREIGN KEY (photographer_id) REFERENCES photographer_profiles(photographer_id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS services (
  service_id INT NOT NULL AUTO_INCREMENT,
  service_name VARCHAR(100) NOT NULL,
  description TEXT NULL,
  is_active TINYINT(1) NULL DEFAULT 1,
  PRIMARY KEY (service_id),
  UNIQUE KEY uq_services_name (service_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS packages (
  package_id INT NOT NULL AUTO_INCREMENT,
  service_id INT NOT NULL,
  package_name VARCHAR(100) NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  duration_minutes INT NOT NULL,
  max_edited_photos INT NULL DEFAULT 0,
  deliverables_description TEXT NULL,
  is_active TINYINT(1) NULL DEFAULT 1,
  PRIMARY KEY (package_id),
  KEY ix_packages_service_active (service_id, is_active),
  CONSTRAINT fk_packages_service
    FOREIGN KEY (service_id) REFERENCES services(service_id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bookings (
  booking_id INT NOT NULL AUTO_INCREMENT,
  booking_code VARCHAR(20) NOT NULL,
  user_id INT NOT NULL,
  package_id INT NOT NULL,
  photographer_id INT NULL,
  booking_date DATE NOT NULL,
  start_time TIME NOT NULL,
  location VARCHAR(255) NOT NULL,
  notes TEXT NULL,
  status ENUM('pending', 'confirmed', 'in_progress', 'completed', 'cancelled', 'rejected') NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (booking_id),
  UNIQUE KEY uq_bookings_code (booking_code),
  KEY ix_bookings_user (user_id),
  KEY ix_bookings_photographer (photographer_id),
  CONSTRAINT fk_bookings_user
    FOREIGN KEY (user_id) REFERENCES users(user_id),
  CONSTRAINT fk_bookings_package
    FOREIGN KEY (package_id) REFERENCES packages(package_id),
  CONSTRAINT fk_bookings_photographer
    FOREIGN KEY (photographer_id) REFERENCES photographer_profiles(photographer_id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS booking_deliverables (
  deliverable_id INT NOT NULL AUTO_INCREMENT,
  booking_id INT NOT NULL,
  raw_photos_link VARCHAR(255) NULL,
  edited_photos_link VARCHAR(255) NULL,
  delivered_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (deliverable_id),
  KEY ix_booking_deliverables_booking (booking_id),
  CONSTRAINT fk_booking_deliverables_booking
    FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payments (
  payment_id INT NOT NULL AUTO_INCREMENT,
  booking_id INT NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  payment_type ENUM('deposit', 'final_balance') NOT NULL,
  payment_method ENUM('bank_transfer', 'momo', 'cash', 'vnpay') NOT NULL,
  transaction_code VARCHAR(100) NULL,
  provider_order_code BIGINT NULL UNIQUE,
  checkout_url VARCHAR(500) NULL,
  qr_code_data TEXT NULL,
  status ENUM('pending', 'success', 'failed') NULL DEFAULT 'pending',
  paid_at TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (payment_id),
  KEY ix_payments_booking (booking_id),
  CONSTRAINT fk_payments_booking
    FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS booking_messages (
  message_id INT NOT NULL AUTO_INCREMENT,
  booking_id INT NOT NULL,
  sender_id INT NOT NULL,
  message TEXT NOT NULL,
  attachment_url VARCHAR(500) NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (message_id),
  KEY ix_booking_messages_booking (booking_id),
  KEY ix_booking_messages_sender (sender_id),
  CONSTRAINT fk_booking_messages_booking
    FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_booking_messages_sender
    FOREIGN KEY (sender_id) REFERENCES users(user_id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notifications (
  notification_id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  title VARCHAR(150) NOT NULL,
  message TEXT NOT NULL,
  type ENUM('booking_created', 'booking_confirmed', 'booking_cancelled', 'booking_rejected', 'payment_success', 'deliverables_ready', 'review_received', 'system') NOT NULL,
  reference_id INT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (notification_id),
  KEY ix_notifications_user_read (user_id, is_read),
  CONSTRAINT fk_notifications_user
    FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reviews (
  review_id INT NOT NULL AUTO_INCREMENT,
  booking_id INT NULL,
  photographer_id INT NULL,
  user_id INT NULL,
  client_name VARCHAR(100) NULL,
  rating TINYINT NULL,
  comment TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (review_id),
  KEY ix_reviews_booking (booking_id),
  KEY ix_reviews_photographer (photographer_id),
  KEY ix_reviews_user (user_id),
  CONSTRAINT fk_reviews_booking
    FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_reviews_photographer
    FOREIGN KEY (photographer_id) REFERENCES photographer_profiles(photographer_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_reviews_user
    FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS blog_categories (
  category_id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(120) NOT NULL,
  PRIMARY KEY (category_id),
  UNIQUE KEY uq_blog_categories_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS blog_posts (
  post_id INT NOT NULL AUTO_INCREMENT,
  title VARCHAR(255) NOT NULL,
  slug VARCHAR(255) NOT NULL,
  excerpt TEXT NULL,
  content LONGTEXT NOT NULL,
  feature_image VARCHAR(500) NULL,
  category_id INT NULL,
  author_name VARCHAR(120) NULL,
  reading_time INT NOT NULL DEFAULT 5,
  status ENUM('draft', 'published') NOT NULL DEFAULT 'draft',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (post_id),
  UNIQUE KEY uq_blog_posts_slug (slug),
  KEY ix_blog_posts_category_status_created (category_id, status, created_at),
  CONSTRAINT fk_blog_posts_category
    FOREIGN KEY (category_id) REFERENCES blog_categories(category_id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS blog_post_sources (
  post_id INT NOT NULL,
  source_url VARCHAR(2048) NOT NULL,
  PRIMARY KEY (post_id),
  CONSTRAINT fk_blog_post_sources_post
    FOREIGN KEY (post_id) REFERENCES blog_posts(post_id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS photographer_unavailable_slots (
  slot_id INT NOT NULL AUTO_INCREMENT,
  photographer_id INT NOT NULL,
  slot_date DATE NOT NULL,
  start_time TIME NULL,
  end_time TIME NULL,
  is_all_day TINYINT(1) NOT NULL DEFAULT 1,
  reason VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (slot_id),
  KEY ix_unavailable_photographer_date (photographer_id, slot_date),
  CONSTRAINT fk_unavailable_photographer
    FOREIGN KEY (photographer_id) REFERENCES photographer_profiles(photographer_id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS booking_proofing_sessions (
  booking_id INT NOT NULL,
  status ENUM('open', 'submitted') NOT NULL DEFAULT 'open',
  max_select INT NOT NULL DEFAULT 0,
  submitted_at TIMESTAMP NULL DEFAULT NULL,
  client_summary_note VARCHAR(500) NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (booking_id),
  CONSTRAINT fk_proofing_session_booking
    FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS booking_proof_photos (
  proof_id INT NOT NULL AUTO_INCREMENT,
  booking_id INT NOT NULL,
  photo_url VARCHAR(500) NOT NULL,
  photo_label VARCHAR(120) NULL,
  is_selected TINYINT(1) NOT NULL DEFAULT 0,
  client_note VARCHAR(500) NULL,
  selected_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (proof_id),
  KEY ix_proof_photos_booking (booking_id, is_selected),
  CONSTRAINT fk_proof_photos_booking
    FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS client_gallery_photos (
  gallery_photo_id INT NOT NULL AUTO_INCREMENT,
  client_user_id INT NOT NULL,
  photographer_id INT NOT NULL,
  booking_id INT NULL,
  album_title VARCHAR(150) NOT NULL DEFAULT 'Bộ ảnh kỷ niệm',
  photo_url VARCHAR(500) NOT NULL,
  caption VARCHAR(500) NULL,
  visibility ENUM('private', 'public') NOT NULL DEFAULT 'private',
  is_favorite TINYINT(1) NOT NULL DEFAULT 0,
  edit_note VARCHAR(500) NULL,
  favorited_at TIMESTAMP NULL DEFAULT NULL,
  selection_status ENUM('selecting', 'submitted') NOT NULL DEFAULT 'selecting',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (gallery_photo_id),
  KEY ix_client_gallery_client (client_user_id, created_at),
  KEY ix_client_gallery_photographer (photographer_id, client_user_id),
  CONSTRAINT fk_client_gallery_client
    FOREIGN KEY (client_user_id) REFERENCES users(user_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_client_gallery_photographer
    FOREIGN KEY (photographer_id) REFERENCES photographer_profiles(photographer_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_client_gallery_booking
    FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS booking_reschedule_requests (
  reschedule_id INT NOT NULL AUTO_INCREMENT,
  booking_id INT NOT NULL,
  requested_by_user_id INT NOT NULL,
  requested_by_role ENUM('client', 'photographer', 'admin') NOT NULL,
  old_date DATE NOT NULL,
  old_time TIME NOT NULL,
  proposed_date DATE NOT NULL,
  proposed_time TIME NOT NULL,
  weather_reason VARCHAR(500) NULL,
  suitability_score TINYINT UNSIGNED NULL,
  status ENUM('pending', 'accepted', 'declined', 'cancelled') NOT NULL DEFAULT 'pending',
  responded_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (reschedule_id),
  KEY ix_reschedule_booking_status (booking_id, status),
  CONSTRAINT fk_reschedule_booking
    FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_reschedule_requester
    FOREIGN KEY (requested_by_user_id) REFERENCES users(user_id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS photo_locations (
  location_id INT NOT NULL AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL,
  city VARCHAR(100) NOT NULL,
  category VARCHAR(100) NOT NULL,
  address VARCHAR(255) NOT NULL,
  latitude DECIMAL(10, 7) NOT NULL,
  longitude DECIMAL(10, 7) NOT NULL,
  cover_image TEXT NOT NULL,
  description TEXT NOT NULL,
  best_time VARCHAR(100) NULL,
  tags VARCHAR(255) NULL,
  sample_photos JSON NULL,
  is_hot TINYINT(1) NOT NULL DEFAULT 1,
  rating DECIMAL(2,1) NOT NULL DEFAULT 4.9,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (location_id),
  KEY ix_photo_locations_city (city),
  KEY ix_photo_locations_category (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS client_showcase_albums (
  showcase_id INT NOT NULL AUTO_INCREMENT,
  share_token VARCHAR(64) NOT NULL,
  client_user_id INT NOT NULL,
  album_title VARCHAR(150) NOT NULL,
  booking_id INT NULL,
  photographer_id INT NULL,
  pin_code VARCHAR(20) NULL,
  theme VARCHAR(50) NOT NULL DEFAULT 'editorial',
  music_url VARCHAR(500) NULL,
  allow_download TINYINT(1) NOT NULL DEFAULT 1,
  view_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (showcase_id),
  UNIQUE KEY ux_showcase_token (share_token),
  KEY ix_showcase_client_album (client_user_id, album_title),
  KEY ix_showcase_booking (booking_id),
  CONSTRAINT fk_showcase_client
    FOREIGN KEY (client_user_id) REFERENCES users(user_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_showcase_booking
    FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS booking_contracts (
  contract_id INT NOT NULL AUTO_INCREMENT,
  contract_code VARCHAR(50) NOT NULL,
  booking_id INT NOT NULL,
  client_user_id INT NOT NULL,
  photographer_id INT NOT NULL,
  contract_title VARCHAR(255) NOT NULL,
  package_snapshot JSON NULL,
  terms_content TEXT NOT NULL,
  client_signature_data MEDIUMTEXT NULL,
  client_signed_at TIMESTAMP NULL DEFAULT NULL,
  photographer_signature_data MEDIUMTEXT NULL,
  photographer_signed_at TIMESTAMP NULL DEFAULT NULL,
  contract_status ENUM('draft', 'waiting_client', 'waiting_photographer', 'fully_signed', 'cancelled') NOT NULL DEFAULT 'draft',
  verification_hash VARCHAR(64) NULL,
  allow_commercial_use TINYINT(1) NOT NULL DEFAULT 0,
  deliverable_deadline_days INT NOT NULL DEFAULT 7,
  custom_clauses TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (contract_id),
  UNIQUE KEY uq_contract_code (contract_code),
  UNIQUE KEY uq_contract_booking (booking_id),
  KEY ix_contract_client (client_user_id),
  KEY ix_contract_photographer (photographer_id),
  CONSTRAINT fk_contract_booking
    FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_contract_client
    FOREIGN KEY (client_user_id) REFERENCES users(user_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_contract_photographer
    FOREIGN KEY (photographer_id) REFERENCES photographer_profiles(photographer_id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS booking_moodboards (
  moodboard_id INT NOT NULL AUTO_INCREMENT,
  booking_id INT NOT NULL,
  concept_key VARCHAR(100) NOT NULL DEFAULT 'custom',
  concept_title VARCHAR(150) NOT NULL,
  category VARCHAR(50) NOT NULL DEFAULT 'concept',
  color_palette JSON NULL,
  outfit_tips TEXT NULL,
  notes TEXT NULL,
  pinned_photos JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (moodboard_id),
  UNIQUE KEY uq_moodboard_booking (booking_id),
  KEY ix_moodboard_category (category),
  CONSTRAINT fk_moodboard_booking
    FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS booking_shot_items (
  shot_id INT NOT NULL AUTO_INCREMENT,
  booking_id INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  category VARCHAR(100) NULL,
  lens_tip VARCHAR(255) NULL,
  pose_tip TEXT NULL,
  reference_photo_url TEXT NULL,
  is_completed TINYINT(1) NOT NULL DEFAULT 0,
  completed_at TIMESTAMP NULL DEFAULT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_by ENUM('client', 'photographer', 'system') NOT NULL DEFAULT 'system',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (shot_id),
  KEY ix_shot_booking_completed (booking_id, is_completed),
  CONSTRAINT fk_shot_booking
    FOREIGN KEY (booking_id) REFERENCES bookings(booking_id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO blog_categories (name, slug) VALUES
  ('Chân dung', 'chan-dung'),
  ('Cặp đôi', 'cap-doi'),
  ('Nhiếp ảnh gia', 'nhiep-anh-gia'),
  ('Kỹ thuật chụp', 'ky-thuat-chup'),
  ('Gia đình', 'gia-dinh')
ON DUPLICATE KEY UPDATE name = VALUES(name);
