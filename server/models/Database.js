import mysql from 'mysql2/promise';
import { readFile } from 'node:fs/promises';
import { config } from '../config.js';

let pool;

async function tableExists(table) {
  const [rows] = await pool.execute(
    `SELECT 1 FROM information_schema.tables
     WHERE table_schema = DATABASE() AND LOWER(table_name) = LOWER(?) LIMIT 1`,
    [table]
  );
  return rows.length > 0;
}

async function ensureColumn(table, column, definition) {
  const [rows] = await pool.execute(
    `SELECT 1 FROM information_schema.columns
     WHERE table_schema = DATABASE() AND LOWER(table_name) = LOWER(?)
       AND LOWER(column_name) = LOWER(?) LIMIT 1`,
    [table, column]
  );
  if (!rows.length) {
    await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
  }
}

async function ensureAutoIncrement(table, column) {
  const [rows] = await pool.execute(
    `SELECT extra AS extra FROM information_schema.columns
     WHERE table_schema = DATABASE() AND LOWER(table_name) = LOWER(?)
       AND LOWER(column_name) = LOWER(?) LIMIT 1`,
    [table, column]
  );
  if (rows.length && !rows[0].extra.includes('auto_increment')) {
    await pool.query(`ALTER TABLE \`${table}\` MODIFY \`${column}\` INT NOT NULL AUTO_INCREMENT`);
  }
}

async function migrateExistingSchema() {
  const columns = [
    ['CLIENT', 'password_hash', 'VARCHAR(255) NULL'],
    ['TECHNICIEN', 'password_hash', 'VARCHAR(255) NULL'],
    ['TICKET', 'date_modification', 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'],
    ['TICKET', 'statut_classification_ia', "ENUM('pending','completed','unavailable') NOT NULL DEFAULT 'pending'"],
    ['TICKET', 'prise_en_charge', 'TINYINT(1) NOT NULL DEFAULT 0'],
    ['TICKET', 'lu_client', 'TINYINT(1) NOT NULL DEFAULT 1'],
    ['TICKET', 'lu_technicien', 'TINYINT(1) NOT NULL DEFAULT 1'],
    ['MESSAGE', 'auteur_role', "ENUM('client','technician') NOT NULL DEFAULT 'client'"]
  ];
  for (const [table, column, definition] of columns) {
    await ensureColumn(table, column, definition);
  }
  await pool.query("UPDATE TICKET SET prise_en_charge = 1 WHERE statut <> 'Ouvert' AND prise_en_charge = 0");

  for (const [table, column] of [
    ['PRODUIT', 'id_produit'],
    ['CLIENT', 'id_client'],
    ['TECHNICIEN', 'id_technicien'],
    ['CAT_DEMANDE', 'id_cat'],
    ['TICKET', 'id_ticket'],
    ['MESSAGE', 'id_message']
  ]) {
    await ensureAutoIncrement(table, column);
  }
  await pool.query('ALTER TABLE PRODUIT MODIFY description VARCHAR(100) NOT NULL, MODIFY version VARCHAR(50) NULL');
  await pool.query('ALTER TABLE CLIENT MODIFY nom_entreprise VARCHAR(100) NOT NULL, MODIFY email VARCHAR(190) NOT NULL, MODIFY tel VARCHAR(40) NULL');
  await pool.query('ALTER TABLE TECHNICIEN MODIFY nom VARCHAR(100) NOT NULL, MODIFY prenom VARCHAR(100) NULL, MODIFY email VARCHAR(190) NOT NULL');
  await pool.query('ALTER TABLE CAT_DEMANDE MODIFY libelle VARCHAR(50) NOT NULL');
  await pool.query("ALTER TABLE TICKET MODIFY titre VARCHAR(160) NOT NULL, MODIFY description TEXT NOT NULL, MODIFY statut VARCHAR(50) NOT NULL DEFAULT 'Ouvert', MODIFY priorite VARCHAR(50) NULL, MODIFY date_creation DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, MODIFY date_cloture DATETIME NULL");
  await pool.query('ALTER TABLE MESSAGE MODIFY contenue TEXT NOT NULL, MODIFY date_envoie DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP');

  if (await tableExists('users')) {
    await pool.query(`
      INSERT IGNORE INTO TECHNICIEN (nom, prenom, email, password_hash)
      SELECT u.name, '', u.email, u.password_hash
      FROM users u
      WHERE u.role = 'technician'
        AND NOT EXISTS (SELECT 1 FROM TECHNICIEN t WHERE t.email = u.email)
    `);
    await pool.query(`
      INSERT IGNORE INTO CLIENT (nom_entreprise, email, password_hash)
      SELECT u.name, u.email, u.password_hash
      FROM users u
      WHERE u.role = 'client'
        AND NOT EXISTS (SELECT 1 FROM CLIENT c WHERE c.email = u.email)
    `);
  }
  if (await tableExists('products')) {
    await pool.query(`
      INSERT INTO PRODUIT (description, version)
      SELECT p.name, p.version FROM products p
      WHERE NOT EXISTS (
        SELECT 1 FROM PRODUIT target
        WHERE target.description = p.name AND target.version <=> p.version
      )
    `);
  }

  for (const category of ['Bug', "Demande d'information", 'Facturation']) {
    await pool.execute(
      'INSERT INTO CAT_DEMANDE (libelle) SELECT ? WHERE NOT EXISTS (SELECT 1 FROM CAT_DEMANDE WHERE libelle = ?)',
      [category, category]
    );
  }
  for (const [name, version] of [['SmartSupport', '1.0'], ['Autre produit', null]]) {
    await pool.execute(
      'INSERT INTO PRODUIT (description, version) SELECT ?, ? WHERE NOT EXISTS (SELECT 1 FROM PRODUIT WHERE description = ? AND version <=> ?)',
      [name, version, name, version]
    );
  }
}

export async function initializeDatabase() {
  if (!/^[a-zA-Z0-9_]+$/.test(config.database.name)) throw new Error('DB_NAME contient des caractères interdits.');
  const connection = await mysql.createConnection({
    host: config.database.host,
    port: config.database.port,
    user: config.database.user,
    password: config.database.password
  });
  try {
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${config.database.name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  } finally {
    await connection.end();
  }
  pool = mysql.createPool({
    host: config.database.host,
    port: config.database.port,
    user: config.database.user,
    password: config.database.password,
    database: config.database.name,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    charset: 'utf8mb4'
  });
  const schema = await readFile(new URL('../../doc/bdd.sql', import.meta.url), 'utf8');
  const statements = schema
    .split(';')
    .map((statement) => statement.trim())
    .filter((statement) => /^CREATE TABLE\b/i.test(statement))
    .map((statement) => statement.replace(/^CREATE TABLE\s+(?!IF NOT EXISTS\b)/i, 'CREATE TABLE IF NOT EXISTS '));
  if (statements.length !== 6) throw new Error('Le schéma doc/bdd.sql est incomplet ou invalide.');
  for (const statement of statements) await pool.query(statement);
  await migrateExistingSchema();
}

export function db() {
  if (!pool) throw new Error('Base de données non initialisée.');
  return pool;
}

export async function closeDatabase() {
  if (pool) await pool.end();
}