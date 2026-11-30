import { classifyTicket } from '../models/GeminiIA.js';
import { Produit } from '../models/Produit.js';
import { Reponse } from '../models/Reponse.js';
import { Ticket } from '../models/Ticket.js';
import { db } from '../models/Database.js';

const categories = ['Bug', "Demande d'information", 'Facturation'];
const priorities = ['Faible', 'Moyenne', 'Critique'];
const statuses = ['Ouvert', 'En cours', 'Fermé'];

export async function list(req, res, next) {
  try {
    const { status, priority } = req.query;
    if (status && !statuses.includes(status)) return res.status(400).json({ error: 'Filtre de statut invalide.' });
    if (priority && !priorities.includes(priority)) return res.status(400).json({ error: 'Filtre de priorité invalide.' });
    const tickets = await Ticket.list({ role: req.user.role, userId: req.user.id, status, priority });
    return res.json({ tickets });
  } catch (error) {
    return next(error);
  }
}

export async function create(req, res, next) {
  try {
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
    const productId = Number(req.body.productId);
    if (title.length < 3 || title.length > 160) return res.status(400).json({ error: 'Le titre doit contenir entre 3 et 160 caractères.' });
    if (description.length < 10 || description.length > 10000) return res.status(400).json({ error: 'La description doit contenir entre 10 et 10 000 caractères.' });
    if (!Number.isSafeInteger(productId) || !(await Produit.exists(productId))) return res.status(400).json({ error: 'Choisissez un produit valide.' });
    const ticket = await Ticket.create({ title, description, clientId: req.user.id, productId });
    const [products] = await db().execute('SELECT description AS name FROM PRODUIT WHERE id_produit = ?', [productId]);
    let classification;
    try {
      classification = await classifyTicket({ title, description, product: products[0].name });
    } catch (error) {
      console.error(`Classification IA indisponible pour le ticket ${ticket.id}: ${error.message}`);
      await Ticket.markClassificationUnavailable(ticket.id);
      ticket.ai_classification_status = 'unavailable';
      return res.status(201).json({
        ticket,
        aiStatus: 'unavailable',
        aiMessage: `Le ticket est créé, mais le classement IA n’a pas abouti : ${error.message}`
      });
    }
    await Ticket.classify(ticket.id, classification);
    ticket.category = classification.category;
    ticket.priority = classification.priority;
    ticket.ai_classification_status = 'completed';
    return res.status(201).json({ ticket, aiStatus: 'completed' });
  } catch (error) {
    return next(error);
  }
}

async function accessibleTicket(req) {
  const ticket = await Ticket.findById(Number(req.params.id));
  if (!ticket) return { error: { status: 404, message: 'Ticket introuvable.' } };
  if (req.user.role !== 'technician' && Number(ticket.client_id) !== Number(req.user.id)) {
    return { error: { status: 403, message: 'Vous ne pouvez pas consulter ce ticket.' } };
  }
  return { ticket };
}

export async function detail(req, res, next) {
  try {
    const result = await accessibleTicket(req);
    if (result.error) return res.status(result.error.status).json({ error: result.error.message });
    const messages = await Reponse.listForTicket(result.ticket.id);
    return res.json({ ticket: result.ticket, messages });
  } catch (error) {
    return next(error);
  }
}

export async function reply(req, res, next) {
  try {
    const result = await accessibleTicket(req);
    if (result.error) return res.status(result.error.status).json({ error: result.error.message });
    if (result.ticket.status === 'Fermé') return res.status(409).json({ error: 'Ce ticket est fermé et ne peut plus recevoir de message.' });
    const content = typeof req.body.content === 'string' ? req.body.content.trim() : '';
    if (!content || content.length > 10000) return res.status(400).json({ error: 'Le message doit contenir entre 1 et 10 000 caractères.' });
    const id = await Reponse.create({
      ticketId: result.ticket.id,
      authorRole: req.user.role,
      clientId: result.ticket.client_id,
      technicianId: result.ticket.technician_id,
      content
    });
    return res.status(201).json({ id });
  } catch (error) {
    return next(error);
  }
}

export async function updateStatus(req, res, next) {
  try {
    const result = await accessibleTicket(req);
    if (result.error) return res.status(result.error.status).json({ error: result.error.message });
    const { status, category, priority } = req.body;
    if (status !== undefined && !statuses.includes(status)) return res.status(400).json({ error: 'Statut invalide.' });
    if (category !== undefined && !categories.includes(category)) return res.status(400).json({ error: 'Catégorie invalide.' });
    if (priority !== undefined && !priorities.includes(priority)) return res.status(400).json({ error: 'Priorité invalide.' });
    if (status !== undefined) await Ticket.updateStatus(result.ticket.id, status);
    if (category !== undefined || priority !== undefined) {
      await Ticket.updateClassification(result.ticket.id, { category, priority });
    }
    return res.json({ ticket: await Ticket.findById(result.ticket.id) });
  } catch (error) {
    return next(error);
  }
}