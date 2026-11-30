<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { api, messageOf } from '../api.js';

const tickets = ref([]);
const filters = ref({ status: '', priority: '' });
const loading = ref(true);
const error = ref('');
let pollTimer = null;

const myActiveTickets = computed(() =>
  tickets.value.filter((ticket) => Boolean(ticket.is_assigned) && ticket.status !== 'Fermé')
);
const openTickets = computed(() =>
  tickets.value.filter((ticket) => !ticket.is_assigned && ticket.status !== 'Fermé')
);
const myClosedTickets = computed(() =>
  tickets.value.filter((ticket) => Boolean(ticket.is_assigned) && ticket.status === 'Fermé')
);

async function load(silent = false) {
  if (!silent) {
    loading.value = true;
    error.value = '';
  }
  try {
    const query = new URLSearchParams(Object.entries(filters.value).filter(([, value]) => value));
    tickets.value = (await api(`/tickets${query.size ? `?${query}` : ''}`)).tickets;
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

watch(filters, () => load(false), { deep: true });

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
      <div><p class="eyebrow">Espace technicien</p><h1>Tableau de bord</h1><p class="muted">Gérez vos tickets en cours et prenez en charge les nouvelles demandes.</p></div>
      <div class="stat-card"><strong>{{ myActiveTickets.length }}</strong><span>en cours sur vous</span></div>
    </div>
    <div class="filters card">
      <label>Statut<select v-model="filters.status"><option value="">Tous les statuts</option><option>Ouvert</option><option>En cours</option><option>Fermé</option></select></label>
      <label>Priorité<select v-model="filters.priority"><option value="">Toutes les priorités</option><option>Critique</option><option>Moyenne</option><option>Faible</option></select></label>
    </div>
    <p v-if="error" class="alert error">{{ error }}</p>
    <div v-if="loading" class="card empty">Chargement…</div>
    <div v-else-if="!tickets.length" class="card empty"><h2>Aucun ticket trouvé</h2><p class="muted">Aucun ticket disponible ou attribué pour le moment.</p></div>
    <template v-else>
      <h2 class="tickets-section-title" style="margin-top: 0;">Mes tickets en cours ({{ myActiveTickets.length }})</h2>
      <div v-if="myActiveTickets.length" class="card table-card">
        <div class="table-head"><span>Demande</span><span>Client / Produit</span><span>Priorité</span><span>Statut</span></div>
        <RouterLink
          v-for="ticket in myActiveTickets"
          :key="ticket.id"
          class="staff-row"
          :to="`/tickets/${ticket.id}`"
        >
          <div>
            <span class="ticket-number">#{{ ticket.id }}</span>
            <strong class="title-with-dot">
              <span v-if="!ticket.technician_read" class="unread-dot" title="Nouveau message non lu"></span>
              {{ ticket.title }}
            </strong>
            <span class="muted small">
              <template v-if="ticket.last_message_at">Dernier message : {{ formatDateTime(ticket.last_message_at) }}</template>
              <template v-else>Créé le {{ formatDateTime(ticket.created_at) }}</template>
            </span>
          </div>
          <div>
            <strong>{{ ticket.client_name }}</strong>
            <span class="muted small">{{ ticket.product_name }}</span>
          </div>
          <span :class="badgeClass(ticket.priority)">{{ ticket.priority }}</span>
          <span :class="badgeClass(ticket.status)">{{ ticket.status }}</span>
        </RouterLink>
      </div>
      <div v-else class="card empty" style="padding: 26px 24px;">
        <p class="muted" style="margin: 0;">Vous n’avez aucun ticket en cours actuellement.</p>
      </div>

      <h2 class="tickets-section-title">Tickets ouverts — disponibles ({{ openTickets.length }})</h2>
      <div v-if="openTickets.length" class="card table-card">
        <div class="table-head"><span>Demande</span><span>Client / Produit</span><span>Priorité</span><span>Statut</span></div>
        <RouterLink
          v-for="ticket in openTickets"
          :key="ticket.id"
          class="staff-row"
          :to="`/tickets/${ticket.id}`"
        >
          <div>
            <span class="ticket-number">#{{ ticket.id }}</span>
            <strong>{{ ticket.title }}</strong>
            <span class="muted small">Créé le {{ formatDateTime(ticket.created_at) }}</span>
          </div>
          <div>
            <strong>{{ ticket.client_name }}</strong>
            <span class="muted small">{{ ticket.product_name }}</span>
          </div>
          <span :class="badgeClass(ticket.priority)">{{ ticket.priority }}</span>
          <span :class="badgeClass(ticket.status)">{{ ticket.status }}</span>
        </RouterLink>
      </div>
      <div v-else class="card empty" style="padding: 26px 24px;">
        <p class="muted" style="margin: 0;">Aucun ticket en attente de prise en charge.</p>
      </div>

      <template v-if="myClosedTickets.length">
        <h2 class="tickets-section-title">Mes tickets fermés ({{ myClosedTickets.length }})</h2>
        <div class="card table-card">
          <div class="table-head"><span>Demande</span><span>Client / Produit</span><span>Priorité</span><span>Statut</span></div>
          <RouterLink
            v-for="ticket in myClosedTickets"
            :key="ticket.id"
            class="staff-row ticket-closed"
            :to="`/tickets/${ticket.id}`"
          >
            <div>
              <span class="ticket-number">#{{ ticket.id }}</span>
              <strong>{{ ticket.title }}</strong>
              <span class="muted small">Fermé le {{ formatDateTime(ticket.closed_at || ticket.updated_at || ticket.created_at) }}</span>
            </div>
            <div>
              <strong>{{ ticket.client_name }}</strong>
              <span class="muted small">{{ ticket.product_name }}</span>
            </div>
            <span :class="badgeClass(ticket.priority)">{{ ticket.priority }}</span>
            <span :class="badgeClass(ticket.status)">{{ ticket.status }}</span>
          </RouterLink>
        </div>
      </template>
    </template>
  </section>
</template>