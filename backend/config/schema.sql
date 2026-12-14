-- ============================================================================
-- Smart Library Management System — MySQL Schema (Phase 5)
-- Run this script manually in MySQL Workbench before Phase 6 integration.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS smart_library_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE smart_library_db;

-- 1. Admins Table (Admin Authentication)
CREATE TABLE IF NOT EXISTS admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  username VARCHAR(60) NOT NULL UNIQUE,
  email VARCHAR(150) NOT NULL UNIQUE,
  role VARCHAR(60) NOT NULL DEFAULT 'Head Librarian',
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Books Table (Book Management)
CREATE TABLE IF NOT EXISTS books (
  id INT AUTO_INCREMENT PRIMARY KEY,
  isbn VARCHAR(32) NOT NULL UNIQUE,
  book_name VARCHAR(255) NOT NULL,
  author VARCHAR(150) NOT NULL,
  category VARCHAR(100) NOT NULL,
  publisher VARCHAR(150) NOT NULL,
  total_quantity INT NOT NULL DEFAULT 1,
  available_quantity INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_books_category (category),
  INDEX idx_books_name (book_name),
  CONSTRAINT chk_books_quantities CHECK (total_quantity >= 1 AND available_quantity >= 0 AND available_quantity <= total_quantity)
) ENGINE=InnoDB;

-- 3. Students Table (Student Management)
CREATE TABLE IF NOT EXISTS students (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  register_number VARCHAR(50) NOT NULL UNIQUE,
  department VARCHAR(100) NOT NULL,
  year VARCHAR(30) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  phone VARCHAR(25) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_students_department (department)
) ENGINE=InnoDB;

-- 4. Book Issues Table (Book Issue & Return Management)
CREATE TABLE IF NOT EXISTS book_issues (
  id INT AUTO_INCREMENT PRIMARY KEY,
  book_id INT NOT NULL,
  student_id INT NOT NULL,
  issue_date DATE NOT NULL,
  due_date DATE NOT NULL,
  return_date DATE NULL,
  status ENUM('Issued', 'Returned') NOT NULL DEFAULT 'Issued',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_issues_status (status),
  INDEX idx_issues_due_date (due_date),
  CONSTRAINT fk_issues_book FOREIGN KEY (book_id) REFERENCES books(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_issues_student FOREIGN KEY (student_id) REFERENCES students(id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 5. Fines Table (Fine Management & Payment History)
CREATE TABLE IF NOT EXISTS fines (
  id INT AUTO_INCREMENT PRIMARY KEY,
  issue_id INT NOT NULL UNIQUE,
  student_id INT NOT NULL,
  book_id INT NOT NULL,
  overdue_days INT NOT NULL DEFAULT 0,
  rate_per_day DECIMAL(10, 2) NOT NULL DEFAULT 10.00,
  amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  status ENUM('Pending', 'Paid') NOT NULL DEFAULT 'Pending',
  created_date DATE NOT NULL,
  paid_date DATE NULL,
  payment_method ENUM('Cash', 'UPI', 'Card') NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_fines_status (status),
  CONSTRAINT fk_fines_issue FOREIGN KEY (issue_id) REFERENCES book_issues(id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_fines_student FOREIGN KEY (student_id) REFERENCES students(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_fines_book FOREIGN KEY (book_id) REFERENCES books(id) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 6. Library Settings Table (Configurable Fine Rate)
CREATE TABLE IF NOT EXISTS library_settings (
  setting_key VARCHAR(64) PRIMARY KEY,
  setting_value VARCHAR(255) NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 7. Activity Logs Table (Dashboard Recent Activities)
CREATE TABLE IF NOT EXISTS activity_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  activity_type VARCHAR(30) NOT NULL,
  description VARCHAR(500) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_activity_created (created_at)
) ENGINE=InnoDB;

-- Default fine rate setting (configurable from Fine Management UI)
INSERT INTO library_settings (setting_key, setting_value)
VALUES ('fine_per_day', '10')
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);
