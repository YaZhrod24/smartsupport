<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { api, messageOf } from '../api.js';
import session from '../session.js';

const route = useRoute();
const ticket = ref(null);
const messages = ref([]);
const draft = ref('');
const reply = ref('');
const status = ref('');
const category = ref('');
const priority = ref('');
const loading = ref(true);
const busy = ref(false);
const error = ref('');
const notice = ref(route.query.ai === 'unavailable' ? 'Le ticket est créé, mais le classement IA est indisponible. Le technicien pourra le classer manuellement.' : '');
const isStaff = computed(() => session.user?.role === 'technician');

async function load() {
  try {
    const data = await api(`/tickets/${route.params.id}`);
    ticket.value = data.ticket;
    messages.value = data.messages;
    status.value = data.ticket.status;
    category.value = data.ticket.category || '';
    priority.value = data.ticket.priority || '';
  } catch (reason) {
    error.value = messageOf(reason);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function sendReply() {
  if (!reply.value.trim()) return;
  busy.value = true;
  error.value = '';
  try {
    await api(`/tickets/${ticket.value.id}/messages`, { method: 'POST', body: JSON.stringify({ content: reply.value }) });
    reply.value = '';
    await load();
  } catch (reason) {
    error.value = messageOf(reason);
  } finally {
    busy.value = false;
  }
}

async function generateDraft() {
  busy.value = true;
  error.value = '';
  try {
    const result = await api(`/tickets/${ticket.value.id}/draft`, { method: 'POST' });
    draft.value = result.draft;
  } catch (reason) {
    error.value = messageOf(reason);
  } finally {
    busy.value = false;
  }
}

async function updateStatus() {
  busy.value = true;
  error.value = '';
  try {
    await api(`/tickets/${ticket.value.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: status.value, category: category.value || undefined, priority: priority.value || undefined }) });
    await load();
  } catch (reason) {
    error.value = messageOf(reason);
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <section v-if="loading" class="content"><div class="card empty">Chargement du ticket…</div></section>
  <section v-else-if="ticket" class="content narrow">
    <RouterLink class="back-link" :to="isStaff ? '/technicien' : '/'">← Retour</RouterLink>
    <p v-if="notice" class="alert warning">{{ notice }}</p>
    <p v-if="error" class="alert error">{{ error }}</p>
    <div class="page-heading single">
      <div><p class="eyebrow">Ticket #{{ ticket.id }} · {{ ticket.product_name }}</p><h1>{{ ticket.title }}</h1><p class="muted">Créé le {{ new Date(ticket.created_at).toLocaleString('fr-FR') }}<template v-if="isStaff"> · par {{ ticket.client_name }}</template></p></div>
    </div>
    <div class="card ticket-description"><div class="section-title"><h2>Description</h2><span class="badge">{{ ticket.category || 'À classer' }}</span></div><p class="pre-wrap">{{ ticket.description }}</p><div class="ticket-meta"><span class="badge">{{ ticket.priority || 'À définir' }}</span><span class="badge">{{ ticket.status }}</span></div></div>
    <div v-if="isStaff" class="card status-card">
      <label>Statut<select v-model="status"><option>Ouvert</option><option>En cours</option><option>Fermé</option></select></label>
      <label>Catégorie<select v-model="category"><option value="">À classer</option><option>Bug</option><option>Demande d'information</option><option>Facturation</option></select></label>
      <label>Priorité<select v-model="priority"><option value="">À définir</option><option>Faible</option><option>Moyenne</option><option>Critique</option></select></label>
      <button class="button button-secondary" :disabled="busy" @click="updateStatus">Enregistrer</button>
    </div>
    <section class="card conversation">
      <div class="section-title"><div><p class="eyebrow">Échanges</p><h2>Conversation</h2></div><button v-if="isStaff" class="button button-secondary" :disabled="busy" @click="generateDraft">✦ Proposer une réponse IA</button></div>
      <div class="message-list">
        <article class="message original"><div class="message-head"><strong>{{ ticket.client_name || 'Vous' }}</strong><span class="muted">Demande initiale</span></div><p class="pre-wrap">{{ ticket.description }}</p></article>
        <article v-for="item in messages" :key="item.id" class="message" :class="{ 'from-staff': item.role === 'technician' }">
          <div class="message-head"><strong>{{ item.author_name }}</strong><span class="muted">{{ new Date(item.created_at).toLocaleString('fr-FR') }}</span></div><p class="pre-wrap">{{ item.content }}</p>
        </article>
      </div>
      <form class="reply-form" @submit.prevent="sendReply">
        <label>{{ isStaff ? 'Réponse au client' : 'Votre message' }}<textarea v-model="reply" rows="4" maxlength="10000" required placeholder="Écrivez votre message…"></textarea></label>
        <p v-if="draft" class="alert info"><strong>Ébauche IA — à relire avant envoi</strong><textarea v-model="draft" rows="6" maxlength="10000"></textarea><button type="button" class="button button-quiet" @click="reply = draft; draft = ''">Utiliser cette ébauche</button></p>
        <div class="form-actions"><span class="muted">Seul le texte envoyé sera visible dans la conversation.</span><button class="button button-primary" :disabled="busy || !reply.trim()">{{ busy ? 'Envoi…' : 'Envoyer' }}</button></div>
      </form>
    </section>
  </section>
  <section v-else class="content"><p class="alert error">{{ error || 'Ticket introuvable.' }}</p></section>
</template>
