<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { api, messageOf } from '../api.js';

const router = useRouter();
const products = ref([]);
const title = ref('');
const description = ref('');
const productType = ref('');
const productTarget = ref('');
const busy = ref(false);
const aiThinking = ref(false);
const error = ref('');
const aiNotice = ref('');

const productTypes = [
  'Site web',
  'Serveur',
  'Application / Logiciel',
  'Base de données',
  'Nom de domaine / DNS',
  'Messagerie / Email',
  'Autre'
];

const targetPlaceholder = computed(() => {
  switch (productType.value) {
    case 'Site web':
      return 'Ex. monsite.fr ou https://…';
    case 'Serveur':
      return 'Ex. VPS-01, serveur dédié ou IP…';
    case 'Application / Logiciel':
      return 'Ex. SmartSupport, panel client…';
    case 'Base de données':
      return 'Ex. MySQL prod, bdd_clients…';
    case 'Nom de domaine / DNS':
      return 'Ex. mondomaine.fr';
    case 'Messagerie / Email':
      return 'Ex. contact@monsite.fr';
    default:
      return 'Nom ou adresse du site / serveur…';
  }
});

onMounted(async () => {
  try {
    products.value = (await api('/products')).products;
  } catch (reason) {
    error.value = messageOf(reason);
  }
});

async function submit() {
  error.value = '';
  busy.value = true;
  aiThinking.value = true;
  try {
    const defaultProductId = products.value[0]?.id;
    const result = await api('/tickets', {
      method: 'POST',
      body: JSON.stringify({
        title: title.value,
        description: description.value,
        productId: Number(defaultProductId),
        productType: productType.value,
        productTarget: productTarget.value
      })
    });
    if (result.aiStatus === 'unavailable') aiNotice.value = result.aiMessage;
    await router.push({ path: `/tickets/${result.ticket.id}`, query: aiNotice.value ? { ai: 'unavailable' } : {} });
  } catch (reason) {
    error.value = messageOf(reason);
  } finally {
    busy.value = false;
    aiThinking.value = false;
  }
}
</script>

<template>
  <section class="content narrow">
    <RouterLink class="back-link" to="/">← Retour à mes tickets</RouterLink>
    <div class="page-heading single"><div><p class="eyebrow">Nouvelle demande</p><h1>Comment pouvons-nous vous aider ?</h1><p class="muted">Décrivez votre besoin, notre équipe vous répondra rapidement.</p></div></div>
    <form class="card form-card" @submit.prevent="submit">
      <label>Titre du ticket<input v-model.trim="title" maxlength="160" required :disabled="busy" placeholder="Ex. Impossible de me connecter" /></label>
      <div>
        <span style="display: block; font-weight: 600; margin-bottom: 0.4rem;">Produit concerné</span>
        <div style="display: flex; gap: 0.75rem; flex-wrap: wrap;">
          <select v-model="productType" required :disabled="busy" style="flex: 1 1 180px;">
            <option value="" disabled>Type (Serveur, Site web…)</option>
            <option v-for="type in productTypes" :key="type" :value="type">{{ type }}</option>
          </select>
          <input
            v-model.trim="productTarget"
            type="text"
            maxlength="120"
            required
            :disabled="busy"
            :placeholder="targetPlaceholder"
            style="flex: 2 1 240px;"
          />
        </div>
      </div>
      <label>Description détaillée<textarea v-model.trim="description" rows="7" maxlength="10000" required :disabled="busy" placeholder="Expliquez ce qui se passe, les étapes réalisées et le résultat attendu…"></textarea></label>
      <p v-if="aiThinking" class="alert info">⏳ L’IA réfléchit et classe automatiquement votre demande…</p>
      <p v-if="error" class="alert error">{{ error }}</p>
      <div class="form-actions"><span class="muted">L’IA aidera à classer la demande.</span><button class="button button-primary" :disabled="busy || !products.length">{{ aiThinking ? 'L’IA réfléchit…' : 'Envoyer le ticket' }}</button></div>
    </form>
  </section>
</template>