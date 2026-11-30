import { db } from './Database.js';

export const Utilisateur = {
  async findByEmail(email) {
    const [rows] = await db().execute(
      `SELECT id_client AS id, nom_entreprise AS name, email, password_hash, 'client' AS role
       FROM CLIENT WHERE email = ?
       UNION ALL
       SELECT id_technicien AS id, TRIM(CONCAT_WS(' ', NULLIF(prenom, ''), nom)) AS name,
              email, password_hash, 'technician' AS role
       FROM TECHNICIEN WHERE email = ?
       LIMIT 1`,
      [email, email]
    );
    return rows[0] || null;
  },
  async findById(id, role) {
    const table = role === 'technician' ? 'TECHNICIEN' : 'CLIENT';
    const idColumn = role === 'technician' ? 'id_technicien' : 'id_client';
    const nameExpression = role === 'technician' ? "TRIM(CONCAT_WS(' ', NULLIF(prenom, ''), nom))" : 'nom_entreprise';
    const [rows] = await db().execute(
      `SELECT ${idColumn} AS id, ${nameExpression} AS name, email, ? AS role
       FROM ${table} WHERE ${idColumn} = ?`,
      [role, id]
    );
    return rows[0] || null;
  },
  async create({ name, email, passwordHash }) {
    const [result] = await db().execute(
      'INSERT INTO CLIENT (nom_entreprise, email, password_hash) VALUES (?, ?, ?)',
      [name, email, passwordHash]
    );
    return this.findById(result.insertId, 'client');
  },
  async defaultTechnicianId() {
    const [rows] = await db().execute('SELECT id_technicien FROM TECHNICIEN ORDER BY id_technicien LIMIT 1');
    if (!rows.length) throw new Error('Aucun technicien. Lancez npm run db:init pour créer le compte technicien.');
    return rows[0].id_technicien;
  }
};