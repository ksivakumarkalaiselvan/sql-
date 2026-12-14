'use strict';

const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const env = require('./env');
const { validateDatabaseConfig, getPool, withTransaction } = require('./db');

const TABLE_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS admins (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    username VARCHAR(60) NOT NULL UNIQUE,
    email VARCHAR(150) NOT NULL UNIQUE,
    role VARCHAR(60) NOT NULL DEFAULT 'Head Librarian',
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS books (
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
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS students (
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
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS book_issues (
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
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS fines (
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
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS library_settings (
    setting_key VARCHAR(64) PRIMARY KEY,
    setting_value VARCHAR(255) NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS activity_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    activity_type VARCHAR(30) NOT NULL,
    description VARCHAR(500) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_activity_created (created_at)
  ) ENGINE=InnoDB`
];

function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(baseDate, days) {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + days);
  return d;
}

/**
 * Ensures the configured MySQL database and tables exist, and seeds the
 * default admin, fine setting, and initial sample records on a fresh database.
 */
async function initializeDatabase() {
  const config = validateDatabaseConfig();
  if (!config) {
    return { initialized: false, reason: 'not-configured' };
  }

  if (!/^[a-zA-Z0-9_]+$/.test(config.database)) {
    throw new Error('DB_NAME may only contain alphanumeric characters and underscores.');
  }

  // Create target database if it does not exist yet
  const bootstrapConn = await mysql.createConnection({
    host: config.host,
    ...(config.port ? { port: config.port } : {}),
    user: config.user,
    password: config.password,
    connectTimeout: config.connectTimeout || 8000,
    ...(config.ssl ? { ssl: config.ssl } : {}),
    allowPublicKeyRetrieval: config.allowPublicKeyRetrieval
  });

  try {
    await bootstrapConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${config.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } catch (err) {
    // Some managed MySQL providers restrict CREATE DATABASE when using a pre-created DB name
    if (err.code !== 'ER_DBACCESS_DENIED_ERROR' && err.code !== 'ER_ACCESS_DENIED_ERROR') {
      throw err;
    }
  } finally {
    await bootstrapConn.end();
  }

  const pool = getPool();
  for (const ddl of TABLE_STATEMENTS) {
    await pool.query(ddl);
  }

  await withTransaction(async (conn) => {
    await conn.query(
      `INSERT INTO library_settings (setting_key, setting_value)
       VALUES ('fine_per_day', ?)
       ON DUPLICATE KEY UPDATE setting_value = setting_value`,
      [String(env.finePerDay)]
    );

    const [[adminRow]] = await conn.query('SELECT COUNT(*) AS count FROM admins');
    if (Number(adminRow.count) === 0) {
      const initialDemoPassword = process.env.DEMO_ADMIN_PASSWORD || 'admin123';
      const passwordHash = await bcrypt.hash(initialDemoPassword, 10);
      await conn.query(
        `INSERT INTO admins (name, username, email, role, password_hash)
         VALUES (?, ?, ?, ?, ?)`,
        ['Library Administrator', 'admin', 'admin@smartlib.local', 'Head Librarian', passwordHash]
      );
    }

    const [[bookRow]] = await conn.query('SELECT COUNT(*) AS count FROM books');
    const [[studentRow]] = await conn.query('SELECT COUNT(*) AS count FROM students');
    const [[issueRow]] = await conn.query('SELECT COUNT(*) AS count FROM book_issues');

    if (Number(bookRow.count) === 0 && Number(studentRow.count) === 0 && Number(issueRow.count) === 0) {
      const today = new Date();
      const todayStr = formatDate(today);
      const daysAgo = (n) => formatDate(addDays(today, -n));
      const daysFromNow = (n) => formatDate(addDays(today, n));

      const sampleBooks = [
        ['978-0132350884', 'Clean Code: A Handbook of Agile Software Craftsmanship', 'Robert C. Martin', 'Computer Science', 'Prentice Hall', 8, 6],
        ['978-0262046305', 'Introduction to Algorithms (4th Edition)', 'Thomas H. Cormen', 'Computer Science', 'MIT Press', 6, 5],
        ['978-0131103627', 'The C Programming Language', 'Brian W. Kernighan & Dennis M. Ritchie', 'Programming', 'Pearson', 5, 5],
        ['978-0321125217', 'Domain-Driven Design', 'Eric Evans', 'Software Engineering', 'Addison-Wesley', 4, 3],
        ['978-0596517748', 'JavaScript: The Good Parts', 'Douglas Crockford', 'Web Development', "O'Reilly Media", 3, 0],
        ['978-0134685991', 'Effective Java', 'Joshua Bloch', 'Programming', 'Addison-Wesley', 7, 6]
      ];

      const bookIds = [];
      for (const book of sampleBooks) {
        const [res] = await conn.query(
          `INSERT INTO books (isbn, book_name, author, category, publisher, total_quantity, available_quantity)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          book
        );
        bookIds.push(res.insertId);
      }

      const sampleStudents = [
        ['Aarav Sharma', 'REG2024CS001', 'Computer Science', '3rd Year', 'aarav.sharma@college.edu', '9876543210'],
        ['Priya Nair', 'REG2024IT014', 'Information Technology', '2nd Year', 'priya.nair@college.edu', '9876501234'],
        ['Karthik Reddy', 'REG2023EC042', 'Electronics', '4th Year', 'karthik.reddy@college.edu', '9845011223'],
        ['Meera Iyer', 'REG2025CS019', 'Computer Science', '1st Year', 'meera.iyer@college.edu', '9731098765'],
        ['Rohan Verma', 'REG2024ME008', 'Mechanical', '3rd Year', 'rohan.verma@college.edu', '9900112233']
      ];

      const studentIds = [];
      for (const student of sampleStudents) {
        const [res] = await conn.query(
          `INSERT INTO students (name, register_number, department, year, email, phone)
           VALUES (?, ?, ?, ?, ?, ?)`,
          student
        );
        studentIds.push(res.insertId);
      }

      const sampleIssues = [
        [bookIds[0], studentIds[0], daysAgo(18), daysAgo(4), null, 'Issued'],
        [bookIds[4], studentIds[1], daysAgo(20), daysAgo(6), null, 'Issued'],
        [bookIds[1], studentIds[2], daysAgo(5), daysFromNow(9), null, 'Issued'],
        [bookIds[3], studentIds[3], daysAgo(3), daysFromNow(11), null, 'Issued'],
        [bookIds[5], studentIds[0], daysAgo(25), daysAgo(11), daysAgo(7), 'Returned']
      ];

      const issueIds = [];
      for (const issue of sampleIssues) {
        const [res] = await conn.query(
          `INSERT INTO book_issues (book_id, student_id, issue_date, due_date, return_date, status)
           VALUES (?, ?, ?, ?, ?, ?)`,
          issue
        );
        issueIds.push(res.insertId);
      }

      const rate = env.finePerDay;
      const sampleFines = [
        [issueIds[4], studentIds[0], bookIds[5], 4, rate, 4 * rate, 'Paid', daysAgo(7), daysAgo(6), 'UPI'],
        [issueIds[0], studentIds[0], bookIds[0], 4, rate, 4 * rate, 'Pending', todayStr, null, null],
        [issueIds[1], studentIds[1], bookIds[4], 6, rate, 6 * rate, 'Pending', todayStr, null, null]
      ];

      for (const fine of sampleFines) {
        await conn.query(
          `INSERT INTO fines (issue_id, student_id, book_id, overdue_days, rate_per_day, amount, status, created_date, paid_date, payment_method)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          fine
        );
      }

      const sampleActivities = [
        ['return', 'Returned "Effective Java" from Aarav Sharma (4 days overdue)'],
        ['fine', `Collected ₹${4 * rate} fine from Aarav Sharma via UPI`],
        ['issue', 'Issued "Introduction to Algorithms" to Karthik Reddy'],
        ['issue', 'Issued "Domain-Driven Design" to Meera Iyer']
      ];

      for (const act of sampleActivities) {
        await conn.query(
          `INSERT INTO activity_logs (activity_type, description) VALUES (?, ?)`,
          act
        );
      }
    }
  });

  return { initialized: true, database: config.database };
}

module.exports = {
  initializeDatabase
};
