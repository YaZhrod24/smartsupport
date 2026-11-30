<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api, messageOf } from '../api.js';
import session from '../session.js';

const route = useRoute();
const router = useRouter();
const ticket = ref(null);
const messages = ref([]);
const draft = ref('');
const reply = ref('');
const status = ref('');
const category = ref('');
const priority = ref('');
const loading = ref(true);
const busy = ref(false);
const aiThinking = ref(false);
const error = ref('');
const notice = ref(route.query.ai === 'unavailable' ? 'Le ticket est créé, mais le classement IA est indisponible. Le technicien pourra le classer manuellement.' : '');
const isStaff = computed(() => session.user?.role === 'technician');
let pollTimer = null;

async function load(silent = false) {
  try {
    const data = await api(`/tickets/${route.params.id}`);
    const previousStatus = ticket.value?.status;
    ticket.value = data.ticket;
    messages.value = data.messages;
    if (!silent || previousStatus !== data.ticket.status) {
      status.value = data.ticket.status;
    }
    if (!silent) {
      category.value = data.ticket.category || '';
      priority.value = data.ticket.priority || '';
    }
  } catch (reason) {
    if (!silent) error.value = messageOf(reason);
  } finally {
    if (!silent) loading.value = false;
  }
}

onMounted(() => {
  load(false);
  pollTimer = setInterval(() => load(true), 3000);
});

onUnmounted(() => {
  if (pollTimer) clearInterval(pollTimer);
});

async function sendReply() {
  if (!reply.value.trim()) return;
  busy.value = true;
  error.value = '';
  try {
    await api(`/tickets/${ticket.value.id}/messages`, { method: 'POST', body: JSON.stringify({ content: reply.value }) });
    reply.value = '';
    await load(false);
  } catch (reason) {
    error.value = messageOf(reason);
  } finally {
    busy.value = false;
  }
}

async function generateDraft() {
  busy.value = true;
  aiThinking.value = true;
  error.value = '';
  try {
    const result = await api(`/tickets/${ticket.value.id}/draft`, { method: 'POST' });
    draft.value = result.draft;
  } catch (reason) {
    error.value = messageOf(reason);
  } finally {
    busy.value = false;
    aiThinking.value = false;
  }
}

async function takeOwnership() {
  busy.value = true;
  error.value = '';
  try {
    await api(`/tickets/${ticket.value.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'En cours' }) });
    await load(false);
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
    await load(false);
  } catch (reason) {
    error.value = messageOf(reason);
  } finally {
    busy.value = false;
  }
}

async function deleteMessage(messageId) {
  if (!window.confirm('Supprimer ce message de la conversation ?')) return;
  busy.value = true;
  error.value = '';
  try {
    await api(`/tickets/${ticket.value.id}/messages/${messageId}`, { method: 'DELETE' });
    await load(false);
  } catch (reason) {
    error.value = messageOf(reason);
  } finally {
    busy.value = false;
  }
}

async function deleteTicket() {
  if (!window.confirm('Supprimer définitivement ce ticket et tous ses messages ?')) return;
  busy.value = true;
  error.value = '';
  try {
    await api(`/tickets/${ticket.value.id}`, { method: 'DELETE' });
    await router.push('/technicien');
  } catch (reason) {
    error.value = messageOf(reason);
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
      <div>
        <p class="eyebrow">Ticket #{{ ticket.id }} · {{ ticket.product_name }}</p>
        <h1>{{ ticket.title }}</h1>
        <p class="muted">
          Créé le {{ new Date(ticket.created_at).toLocaleString('fr-FR') }}
          <template v-if="isStaff"> · par {{ ticket.client_name }}</template>
          <template v-if="ticket.technician_name && ticket.is_assigned"> · pris en charge par <strong>{{ ticket.technician_name }}</strong></template>
          <template v-if="ticket.status === 'Fermé' && ticket.closed_at"> · fermé le {{ new Date(ticket.closed_at).toLocaleString('fr-FR') }}</template>
        </p>
      </div>
      <button
        v-if="isStaff && !ticket.is_assigned"
        type="button"
        class="button button-primary"
        :disabled="busy"
        @click="takeOwnership"
      >
        ✋ Prendre en charge
      </button>
    </div>
    <div class="card ticket-description">
      <div class="section-title"><h2>Description</h2><span class="badge">{{ ticket.category || 'À classer' }}</span></div>
      <p class="pre-wrap">{{ ticket.description }}</p>
      <div class="ticket-meta">
        <span class="badge">{{ ticket.priority || 'À définir' }}</span>
        <span class="badge">{{ ticket.status }}</span>
        <span v-if="ticket.technician_name && ticket.is_assigned" class="badge">Technicien : {{ ticket.technician_name }}</span>
        <span v-else-if="isStaff" class="badge">Non attribué (visible par tous)</span>
      </div>
    </div>
    <div v-if="isStaff" class="card status-card">
      <label>Statut<select v-model="status"><option>Ouvert</option><option>En cours</option><option>Fermé</option></select></label>
      <label>Catégorie<select v-model="category"><option value="">À classer</option><option>Bug</option><option>Demande d'information</option><option>Facturation</option></select></label>
      <label>Priorité<select v-model="priority"><option value="">À définir</option><option>Faible</option><option>Moyenne</option><option>Critique</option></select></label>
      <button class="button button-secondary" :disabled="busy" @click="updateStatus">Enregistrer</button>
      <button type="button" class="button button-quiet" style="color: #dc2626;" :disabled="busy" @click="deleteTicket">🗑 Supprimer le ticket</button>
    </div>
    <section class="card conversation">
      <div class="section-title">
        <div><p class="eyebrow">Échanges</p><h2>Conversation</h2></div>
        <button v-if="isStaff && ticket.status !== 'Fermé'" class="button button-secondary" :disabled="busy" @click="generateDraft">
          {{ aiThinking ? '⏳ L’IA réfléchit…' : '✦ Proposer une réponse IA' }}
        </button>
      </div>
      <p v-if="aiThinking" class="alert info">⏳ L’IA réfléchit et rédige une proposition de réponse…</p>
      <div class="message-list">
        <article class="message original"><div class="message-head"><strong>{{ ticket.client_name || 'Vous' }}</strong><span class="muted">Demande initiale</span></div><p class="pre-wrap">{{ ticket.description }}</p></article>
        <article v-for="item in messages" :key="item.id" class="message" :class="{ 'from-staff': item.role === 'technician' }">
          <div class="message-head">
            <strong>{{ item.author_name }}<span v-if="item.role === 'technician'" class="muted" style="font-weight: 500;"> (Technicien)</span></strong>
            <div>
              <span class="muted">{{ new Date(item.created_at).toLocaleString('fr-FR') }}</span>
              <button
                v-if="isStaff"
                type="button"
                class="button button-quiet"
                style="margin-left: 0.5rem; padding: 0.15rem 0.45rem; font-size: 0.8rem;"
                :disabled="busy"
                title="Supprimer ce message (Dev)"
                @click="deleteMessage(item.id)"
              >
                Supprimer
              </button>
            </div>
          </div>
          <p class="pre-wrap">{{ item.content }}</p>
        </article>
      </div>
      <div v-if="ticket.status === 'Fermé'" class="closed-banner">
        Ce ticket est fermé. Il n’est plus possible d’envoyer de nouveaux messages.
      </div>
      <form v-else class="reply-form" @submit.prevent="sendReply">
        <label>{{ isStaff ? 'Réponse au client' : 'Votre message' }}<textarea v-model="reply" rows="4" maxlength="10000" required placeholder="Écrivez votre message…"></textarea></label>
        <p v-if="draft" class="alert info"><strong>Ébauche IA — à relire avant envoi</strong><textarea v-model="draft" rows="6" maxlength="10000"></textarea><button type="button" class="button button-quiet" @click="reply = draft; draft = ''">Utiliser cette ébauche</button></p>
        <div class="form-actions"><span class="muted">Seul le texte envoyé sera visible dans la conversation.</span><button class="button button-primary" :disabled="busy || !reply.trim()">{{ busy && !aiThinking ? 'Envoi…' : 'Envoyer' }}</button></div>
      </form>
    </section>
  </section>
  <section v-else class="content"><p class="alert error">{{ error || 'Ticket introuvable.' }}</p></section>
</template>