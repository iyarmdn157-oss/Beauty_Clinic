const mysql = require('mysql2/promise');
const { db } = require('./config');

module.exports = mysql.createPool({
  ...db,
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true, // DATE/TIME dikembalikan sebagai teks (anti geser zona waktu)
});
