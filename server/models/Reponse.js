import { db } from './Database.js';

export const Reponse = {
  async listForTicket(ticketId) {
    const [rows] = await db().execute(
      `SELECT m.id_message AS id, m.contenue AS content, m.date_envoie AS created_at,
              CASE WHEN m.auteur_role = 'client' THEN c.nom_entreprise
                   ELSE TRIM(CONCAT_WS(' ', NULLIF(t.prenom, ''), t.nom)) END AS author_name,
              m.auteur_role AS role
       FROM MESSAGE m
       JOIN CLIENT c ON c.id_client = m.id_client
       JOIN TECHNICIEN t ON t.id_technicien = m.id_technicien
       WHERE m.id_ticket = ? ORDER BY m.date_envoie, m.id_message`,
      [ticketId]
    );
    return rows;
  },
  async create({ ticketId, authorRole, clientId, technicianId, content }) {
    const [result] = await db().execute(
      'INSERT INTO MESSAGE (contenue, auteur_role, id_ticket, id_technicien, id_client) VALUES (?, ?, ?, ?, ?)',
      [content, authorRole, ticketId, technicianId, clientId]
    );
    return result.insertId;
  },
  async deleteById(id, ticketId) {
    const [result] = await db().execute(
      'DELETE FROM MESSAGE WHERE id_message = ? AND id_ticket = ?',
      [id, ticketId]
    );
    return result.affectedRows > 0;
  }
};