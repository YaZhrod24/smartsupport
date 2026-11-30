<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { api, messageOf } from '../api.js';

const tickets = ref([]);
const loading = ref(true);
const error = ref('');
let pollTimer = null;

const activeTickets = computed(() => tickets.value.filter((ticket) => ticket.status !== 'Fermé'));
const closedTickets = computed(() => tickets.value.filter((ticket) => ticket.status === 'Fermé'));

async function load(silent = false) {
  try {
    tickets.value = (await api('/tickets')).tickets;
  } catch (reason) {
    if (!silent) error.value = messageOf(reason);
  } finally {
    if (!silent) loading.value = false;
  }
}

onMounted(() => {
  load(false);
  pollTimer = setInterval(() => load(true), 5000);
});

onUnmounted(() => {
  if (pollTimer) clearInterval(pollTimer);
});

function badgeClass(value) {
  return `badge badge-${(value || 'à-définir').toLowerCase().replaceAll(' ', '-').replaceAll("'", '')}`;
}

function formatDateTime(value) {
  return value ? new Date(value).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '';
}
</script>

<template>
  <section class="content">
    <div class="page-heading">
      <div><p class="eyebrow">Espace client</p><h1>Mes tickets</h1><p class="muted">Retrouvez ici l’avancement de vos demandes.</p></div>
      <RouterLink class="button button-primary" to="/nouveau">＋ Nouveau ticket</RouterLink>
    </div>
    <p v-if="error" class="alert error">{{ error }}</p>
    <div v-if="loading" class="card empty">Chargement des tickets…</div>
    <div v-else-if="!tickets.length" class="card empty">
      <div class="empty-icon">✦</div><h2>Aucun ticket pour le moment</h2>
      <p class="muted">Créez une demande et notre équipe vous répondra ici.</p>
      <RouterLink class="button button-primary" to="/nouveau">Créer un ticket</RouterLink>
    </div>
    <template v-else>
      <div v-if="activeTickets.length" class="card table-card">
        <div class="ticket-list">
          <RouterLink v-for="ticket in activeTickets" :key="ticket.id" class="ticket-row" :to="`/tickets/${ticket.id}`">
            <div class="ticket-main">
              <span class="ticket-number">#{{ ticket.id }}</span>
              <strong class="title-with-dot">
                <span v-if="!ticket.client_read" class="unread-dot" title="Nouveau message reçu"></span>
                {{ ticket.title }}
              </strong>
              <span class="muted">
                {{ ticket.product_name }}
                <template v-if="ticket.technician_name && ticket.status !== 'Ouvert'"> · Pris en charge par {{ ticket.technician_name }}</template>
              </span>
            </div>
            <span :class="badgeClass(ticket.status)">{{ ticket.status }}</span>
            <span :class="badgeClass(ticket.priority)">{{ ticket.priority }}</span>
            <span class="muted date">
              <template v-if="ticket.last_message_at">Dernier message<br />{{ formatDateTime(ticket.last_message_at) }}</template>
              <template v-else>Créé le<br />{{ formatDateTime(ticket.created_at) }}</template>
            </span>
          </RouterLink>
        </div>
      </div>
      <div v-else class="card empty" style="padding: 32px 24px;">
        <p class="muted" style="margin: 0;">Aucun ticket actif en cours.</p>
      </div>

      <template v-if="closedTickets.length">
        <h2 class="tickets-section-title">Tickets fermés ({{ closedTickets.length }})</h2>
        <div class="card table-card">
          <div class="ticket-list">
            <RouterLink
              v-for="ticket in closedTickets"
              :key="ticket.id"
              class="ticket-row ticket-closed"
              :to="`/tickets/${ticket.id}`"
            >
              <div class="ticket-main">
                <span class="ticket-number">#{{ ticket.id }}</span>
                <strong>{{ ticket.title }}</strong>
                <span class="muted">
                  {{ ticket.product_name }}
                  <template v-if="ticket.technician_name"> · Traité par {{ ticket.technician_name }}</template>
                </span>
              </div>
              <span :class="badgeClass(ticket.status)">{{ ticket.status }}</span>
              <span :class="badgeClass(ticket.priority)">{{ ticket.priority }}</span>
              <span class="muted date">
                Fermé le<br />{{ formatDateTime(ticket.closed_at || ticket.updated_at || ticket.created_at) }}
              </span>
            </RouterLink>
          </div>
        </div>
      </template>
    </template>
  </section>
</template>