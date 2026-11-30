import { db } from './Database.js';

const selectTicket = `
  SELECT t.id_ticket AS id, t.titre AS title, t.description, t.statut AS status,
         c.libelle AS category, t.priorite AS priority,
         t.statut_classification_ia AS ai_classification_status,
         t.date_creation AS created_at, t.date_modification AS updated_at,
         t.date_cloture AS closed_at, t.id_client AS client_id,
         t.id_technicien AS technician_id, t.id_produit AS product_id,
         t.prise_en_charge AS is_assigned,
         t.lu_client AS client_read, t.lu_technicien AS technician_read,
         cl.nom_entreprise AS client_name,
         TRIM(CONCAT_WS(' ', NULLIF(te.prenom, ''), te.nom)) AS technician_name,
         p.description AS product_name,
         p.version AS product_version,
         (SELECT MAX(m.date_envoie) FROM MESSAGE m WHERE m.id_ticket = t.id_ticket) AS last_message_at
  FROM TICKET t
  JOIN CAT_DEMANDE c ON c.id_cat = t.id_cat
  JOIN CLIENT cl ON cl.id_client = t.id_client
  JOIN TECHNICIEN te ON te.id_technicien = t.id_technicien
  JOIN PRODUIT p ON p.id_produit = t.id_produit
`;

function hydrateTicket(row) {
  if (!row) return null;
  const match = typeof row.description === 'string'
    ? row.description.match(/^\[\[PRODUIT:([^\]]+)\]\]\r?\n([\s\S]*)$/)
    : null;
  if (match) {
    return {
      ...row,
      product_name: match[1].trim(),
      product_version: null,
      description: match[2]
    };
  }
  return row;
}

export const Ticket = {
  async list({ role, userId, status, priority }) {
    const conditions = [];
    const values = [];
    if (role === 'client') {
      conditions.push('t.id_client = ?');
      values.push(userId);
    } else if (role === 'technician') {
      conditions.push('(t.prise_en_charge = 0 OR t.id_technicien = ?)');
      values.push(userId);
    }
    if (status) {
      conditions.push('t.statut = ?');
      values.push(status);
    }
    if (priority) {
      conditions.push('t.priorite = ?');
      values.push(priority);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await db().execute(
      `${selectTicket} ${where} ORDER BY (t.statut = 'Fermé') ASC, FIELD(t.priorite, 'Critique','Moyenne','Faible'), COALESCE(last_message_at, t.date_creation) DESC`,
      values
    );
    return rows.map(hydrateTicket);
  },
  async findById(id) {
    const [rows] = await db().execute(`${selectTicket} WHERE t.id_ticket = ?`, [id]);
    return hydrateTicket(rows[0] || null);
  },
  async create({ title, description, clientId, productId }) {
    const [technicians] = await db().execute('SELECT id_technicien FROM TECHNICIEN ORDER BY id_technicien LIMIT 1');
    if (!technicians.length) throw new Error('Aucun technicien. Lancez npm run db:init pour créer le compte technicien.');
    const [categories] = await db().execute(
      'SELECT id_cat FROM CAT_DEMANDE WHERE libelle = ?',
      ["Demande d'information"]
    );
    if (!categories.length) throw new Error('Les catégories de ticket ne sont pas initialisées.');
    const [result] = await db().execute(
      `INSERT INTO TICKET
       (titre, description, statut, statut_classification_ia, prise_en_charge, lu_client, lu_technicien, id_cat, id_technicien, id_client, id_produit)
       VALUES (?, ?, 'Ouvert', 'pending', 0, 1, 1, ?, ?, ?, ?)`,
      [title, description, categories[0].id_cat, technicians[0].id_technicien, clientId, productId]
    );
    return this.findById(result.insertId);
  },
  async classify(id, { category, priority }) {
    await db().execute(
      `UPDATE TICKET
       SET id_cat = (SELECT id_cat FROM CAT_DEMANDE WHERE libelle = ? LIMIT 1),
           priorite = ?, statut_classification_ia = 'completed'
       WHERE id_ticket = ?`,
      [category, priority, id]
    );
  },
  async markClassificationUnavailable(id) {
    await db().execute(
      "UPDATE TICKET SET statut_classification_ia = 'unavailable' WHERE id_ticket = ?",
      [id]
    );
  },
  async markAsRead(id, role) {
    const column = role === 'technician' ? 'lu_technicien' : 'lu_client';
    await db().execute(
      `UPDATE TICKET SET ${column} = 1, date_modification = date_modification WHERE id_ticket = ? AND ${column} = 0`,
      [id]
    );
  },
  async recordMessageActivity(id, authorRole, technicianId) {
    if (authorRole === 'technician') {
      await db().execute(
        `UPDATE TICKET
         SET id_technicien = COALESCE(?, id_technicien),
             prise_en_charge = 1,
             statut = IF(statut = 'Ouvert', 'En cours', statut),
             lu_technicien = 1,
             lu_client = 0
         WHERE id_ticket = ?`,
        [technicianId ?? null, id]
      );
    } else {
      await db().execute(
        `UPDATE TICKET
         SET lu_client = 1,
             lu_technicien = 0
         WHERE id_ticket = ?`,
        [id]
      );
    }
  },
  async updateStatus(id, status, technicianId) {
    const assigned = status === 'Ouvert' ? 0 : 1;
    await db().execute(
      `UPDATE TICKET
       SET statut = ?,
           prise_en_charge = ?,
           id_technicien = COALESCE(?, id_technicien),
           date_cloture = IF(? = ?, CURRENT_TIMESTAMP, NULL)
       WHERE id_ticket = ?`,
      [status, assigned, technicianId ?? null, status, 'Fermé', id]
    );
  },
  async updateClassification(id, { category, priority }) {
    await db().execute(
      `UPDATE TICKET
       SET id_cat = COALESCE((SELECT id_cat FROM CAT_DEMANDE WHERE libelle = ? LIMIT 1), id_cat),
           priorite = COALESCE(?, priorite)
       WHERE id_ticket = ?`,
      [category ?? null, priority ?? null, id]
    );
  },
  async deleteById(id) {
    await db().execute('DELETE FROM MESSAGE WHERE id_ticket = ?', [id]);
    const [result] = await db().execute('DELETE FROM TICKET WHERE id_ticket = ?', [id]);
    return result.affectedRows > 0;
  }
};