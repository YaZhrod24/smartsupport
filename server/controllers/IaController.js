import { Reponse } from '../models/Reponse.js';
import { Ticket } from '../models/Ticket.js';
import { draftReply } from '../models/GeminiIA.js';

export async function createDraft(req, res) {
  try {
    const ticket = await Ticket.findById(Number(req.params.id));
    if (!ticket) return res.status(404).json({ error: 'Ticket introuvable.' });
    const messages = await Reponse.listForTicket(ticket.id);
    const draft = await draftReply(ticket, messages);
    return res.json({ draft, requiresTechnicianReview: true });
  } catch (error) {
    console.error(`Génération IA indisponible pour le ticket ${req.params.id}: ${error.message}`);
    return res.status(503).json({ error: `Impossible de générer une proposition IA : ${error.message}` });
  }
}