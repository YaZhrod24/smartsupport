<script setup>
import { onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { api, messageOf } from '../api.js';

const tickets = ref([]);
const loading = ref(true);
const error = ref('');

onMounted(async () => {
  try {
    tickets.value = (await api('/tickets')).tickets;
  } catch (reason) {
    error.value = messageOf(reason);
  } finally {
    loading.value = false;
  }
});

function badgeClass(value) {
  return `badge badge-${(value || 'à-définir').toLowerCase().replaceAll(' ', '-').replaceAll("'", '')}`;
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
    <div v-else class="card table-card">
      <div class="ticket-list">
        <RouterLink v-for="ticket in tickets" :key="ticket.id" class="ticket-row" :to="`/tickets/${ticket.id}`">
          <div class="ticket-main"><span class="ticket-number">#{{ ticket.id }}</span><strong>{{ ticket.title }}</strong><span class="muted">{{ ticket.product_name }}</span></div>
          <span :class="badgeClass(ticket.status)">{{ ticket.status }}</span>
          <span :class="badgeClass(ticket.priority)">{{ ticket.priority }}</span>
          <span class="muted date">{{ new Date(ticket.created_at).toLocaleDateString('fr-FR') }}</span>
        </RouterLink>
      </div>
    </div>
  </section>
</template>
