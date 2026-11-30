import { db } from './Database.js';

const selectTicket = `
  SELECT t.id_ticket AS id, t.titre AS title, t.description, t.statut AS status,
         c.libelle AS category, t.priorite AS priority,
         t.statut_classification_ia AS ai_classification_status,
         t.date_creation AS created_at, t.date_modification AS updated_at,
         t.date_cloture AS closed_at, t.id_client AS client_id,
         t.id_technicien AS technician_id, t.id_produit AS product_id,
         cl.nom_entreprise AS client_name, p.description AS product_name,
         p.version AS product_version
  FROM TICKET t
  JOIN CAT_DEMANDE c ON c.id_cat = t.id_cat
  JOIN CLIENT cl ON cl.id_client = t.id_client
  JOIN TECHNICIEN te ON te.id_technicien = t.id_technicien
  JOIN PRODUIT p ON p.id_produit = t.id_produit
`;

export const Ticket = {
  async list({ role, userId, status, priority }) {
    const conditions = [];
    const values = [];
    if (role === 'client') {
      conditions.push('t.id_client = ?');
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
      `${selectTicket} ${where} ORDER BY FIELD(t.priorite, 'Critique','Moyenne','Faible'), t.date_creation DESC`,
      values
    );
    return rows;
  },
  async findById(id) {
    const [rows] = await db().execute(`${selectTicket} WHERE t.id_ticket = ?`, [id]);
    return rows[0] || null;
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
       (titre, description, statut, statut_classification_ia, id_cat, id_technicien, id_client, id_produit)
       VALUES (?, ?, 'Ouvert', 'pending', ?, ?, ?, ?)`,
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
  async updateStatus(id, status) {
    await db().execute(
      'UPDATE TICKET SET statut = ?, date_cloture = IF(? = ?, CURRENT_TIMESTAMP, NULL) WHERE id_ticket = ?',
      [status, status, 'Fermé', id]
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
  }
};