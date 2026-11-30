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
    const productType = typeof req.body.productType === 'string' ? req.body.productType.trim() : '';
    const productTarget = typeof req.body.productTarget === 'string' ? req.body.productTarget.trim() : '';

    if (title.length < 3 || title.length > 160) return res.status(400).json({ error: 'Le titre doit contenir entre 3 et 160 caractères.' });
    if (description.length < 10 || description.length > 10000) return res.status(400).json({ error: 'La description doit contenir entre 10 et 10 000 caractères.' });
    if (!Number.isSafeInteger(productId) || !(await Produit.exists(productId))) return res.status(400).json({ error: 'Choisissez un produit valide.' });
    if (productType && (!productTarget || productTarget.length > 120)) {
      return res.status(400).json({ error: 'Indiquez le nom ou l’adresse de votre site ou serveur (120 caractères max).' });
    }

    const customProduct = productType && productTarget
      ? `${productType} — ${productTarget.replace(/[\r\n\]]/g, ' ').trim()}`
      : '';
    const storedDescription = customProduct
      ? `[[PRODUIT:${customProduct}]]\n${description}`
      : description;

    const ticket = await Ticket.create({ title, description: storedDescription, clientId: req.user.id, productId });
    const [products] = await db().execute('SELECT description AS name FROM PRODUIT WHERE id_produit = ?', [productId]);
    const productForAi = customProduct || products[0].name;

    let classification;
    try {
      classification = await classifyTicket({ title, description, product: productForAi });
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
  if (
    req.user.role === 'technician' &&
    Boolean(ticket.is_assigned) &&
    Number(ticket.technician_id) !== Number(req.user.id)
  ) {
    return {
      error: {
        status: 403,
        message: `Ce ticket est déjà pris en charge par ${ticket.technician_name || 'un autre technicien'}.`
      }
    };
  }
  return { ticket };
}

export async function detail(req, res, next) {
  try {
    const result = await accessibleTicket(req);
    if (result.error) return res.status(result.error.status).json({ error: result.error.message });
    await Ticket.markAsRead(result.ticket.id, req.user.role);
    if (req.user.role === 'technician') result.ticket.technician_read = 1;
    else result.ticket.client_read = 1;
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
    const technicianId = req.user.role === 'technician' ? req.user.id : result.ticket.technician_id;
    const id = await Reponse.create({
      ticketId: result.ticket.id,
      authorRole: req.user.role,
      clientId: result.ticket.client_id,
      technicianId,
      content
    });
    await Ticket.recordMessageActivity(result.ticket.id, req.user.role, technicianId);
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
    const technicianId = req.user.role === 'technician' ? req.user.id : null;
    if (status !== undefined) await Ticket.updateStatus(result.ticket.id, status, technicianId);
    if (category !== undefined || priority !== undefined) {
      await Ticket.updateClassification(result.ticket.id, { category, priority });
    }
    return res.json({ ticket: await Ticket.findById(result.ticket.id) });
  } catch (error) {
    return next(error);
  }
}

export async function remove(req, res, next) {
  try {
    const result = await accessibleTicket(req);
    if (result.error) return res.status(result.error.status).json({ error: result.error.message });
    await Ticket.deleteById(result.ticket.id);
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}

export async function removeMessage(req, res, next) {
  try {
    const result = await accessibleTicket(req);
    if (result.error) return res.status(result.error.status).json({ error: result.error.message });
    const messageId = Number(req.params.messageId);
    if (!Number.isSafeInteger(messageId)) return res.status(400).json({ error: 'Identifiant de message invalide.' });
    const deleted = await Reponse.deleteById(messageId, result.ticket.id);
    if (!deleted) return res.status(404).json({ error: 'Message introuvable.' });
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}