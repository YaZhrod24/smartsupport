<script setup>
import { onMounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { api, messageOf } from '../api.js';

const tickets = ref([]);
const filters = ref({ status: '', priority: '' });
const loading = ref(true);
const error = ref('');

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const query = new URLSearchParams(Object.entries(filters.value).filter(([, value]) => value));
    tickets.value = (await api(`/tickets${query.size ? `?${query}` : ''}`)).tickets;
  } catch (reason) {
    error.value = messageOf(reason);
  } finally {
    loading.value = false;
  }
}

onMounted(load);
watch(filters, load, { deep: true });

function badgeClass(value) {
  return `badge badge-${(value || 'à-définir').toLowerCase().replaceAll(' ', '-').replaceAll("'", '')}`;
}
</script>

<template>
  <section class="content">
    <div class="page-heading">
      <div><p class="eyebrow">Espace technicien</p><h1>Tableau de bord</h1><p class="muted">Consultez les demandes et accompagnez les clients.</p></div>
      <div class="stat-card"><strong>{{ tickets.length }}</strong><span>tickets affichés</span></div>
    </div>
    <div class="filters card">
      <label>Statut<select v-model="filters.status"><option value="">Tous les statuts</option><option>Ouvert</option><option>En cours</option><option>Fermé</option></select></label>
      <label>Priorité<select v-model="filters.priority"><option value="">Toutes les priorités</option><option>Critique</option><option>Moyenne</option><option>Faible</option></select></label>
    </div>
    <p v-if="error" class="alert error">{{ error }}</p>
    <div v-if="loading" class="card empty">Chargement…</div>
    <div v-else-if="!tickets.length" class="card empty"><h2>Aucun ticket trouvé</h2><p class="muted">Essayez de modifier les filtres.</p></div>
    <div v-else class="card table-card">
      <div class="table-head"><span>Demande</span><span>Client / Produit</span><span>Priorité</span><span>Statut</span></div>
      <RouterLink v-for="ticket in tickets" :key="ticket.id" class="staff-row" :to="`/tickets/${ticket.id}`">
        <div><span class="ticket-number">#{{ ticket.id }}</span><strong>{{ ticket.title }}</strong><span class="muted small">{{ new Date(ticket.created_at).toLocaleDateString('fr-FR') }}</span></div>
        <div><strong>{{ ticket.client_name }}</strong><span class="muted small">{{ ticket.product_name }}</span></div>
        <span :class="badgeClass(ticket.priority)">{{ ticket.priority }}</span>
        <span :class="badgeClass(ticket.status)">{{ ticket.status }}</span>
      </RouterLink>
    </div>
  </section>
</template>
