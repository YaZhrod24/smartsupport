import { db } from './Database.js';

export const Produit = {
  async list() {
    const [rows] = await db().execute(
      'SELECT id_produit AS id, description AS name, version FROM PRODUIT ORDER BY description, version'
    );
    return rows;
  },
  async exists(id) {
    const [rows] = await db().execute('SELECT id_produit FROM PRODUIT WHERE id_produit = ?', [id]);
    return rows.length > 0;
  }
};