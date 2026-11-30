import bcrypt from 'bcryptjs';
import { config, validateConfig } from '../config.js';
import { closeDatabase, db, initializeDatabase } from '../models/Database.js';

try {
  validateConfig();
  await initializeDatabase();
  if (config.seedStaffEmail || config.seedStaffPassword || config.seedStaffName) {
    if (!config.seedStaffName || !config.seedStaffEmail || config.seedStaffPassword.length < 10) {
      throw new Error('Configurez SEED_STAFF_NAME, SEED_STAFF_EMAIL et SEED_STAFF_PASSWORD (10 caractères minimum) dans .env.');
    }
    const [existing] = await db().execute(
      'SELECT id_technicien, password_hash FROM TECHNICIEN WHERE email = ?',
      [config.seedStaffEmail]
    );
    if (existing.length) {
      if (!existing[0].password_hash) {
        const hash = await bcrypt.hash(config.seedStaffPassword, 12);
        await db().execute(
          'UPDATE TECHNICIEN SET password_hash = ? WHERE id_technicien = ?',
          [hash, existing[0].id_technicien]
        );
      }
      console.log(`Compte technicien déjà présent: ${config.seedStaffEmail}`);
    } else {
      const hash = await bcrypt.hash(config.seedStaffPassword, 12);
      await db().execute(
        'INSERT INTO TECHNICIEN (nom, prenom, email, password_hash) VALUES (?, ?, ?, ?)',
        [config.seedStaffName, '', config.seedStaffEmail, hash]
      );
      console.log(`Compte technicien créé: ${config.seedStaffEmail}`);
    }
  }
  console.log('Base SmartSupport initialisée.');
} catch (error) {
  console.error(`Initialisation impossible: ${error.message}`);
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
