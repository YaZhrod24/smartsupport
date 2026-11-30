<script setup>
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { api, messageOf } from '../api.js';

const router = useRouter();
const products = ref([]);
const title = ref('');
const description = ref('');
const productId = ref('');
const busy = ref(false);
const error = ref('');
const aiNotice = ref('');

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
  try {
    const result = await api('/tickets', {
      method: 'POST',
      body: JSON.stringify({ title: title.value, description: description.value, productId: Number(productId.value) })
    });
    if (result.aiStatus === 'unavailable') aiNotice.value = result.aiMessage;
    await router.push({ path: `/tickets/${result.ticket.id}`, query: aiNotice.value ? { ai: 'unavailable' } : {} });
  } catch (reason) {
    error.value = messageOf(reason);
    busy.value = false;
  }
}
</script>

<template>
  <section class="content narrow">
    <RouterLink class="back-link" to="/">← Retour à mes tickets</RouterLink>
    <div class="page-heading single"><div><p class="eyebrow">Nouvelle demande</p><h1>Comment pouvons-nous vous aider ?</h1><p class="muted">Décrivez votre besoin, notre équipe vous répondra rapidement.</p></div></div>
    <form class="card form-card" @submit.prevent="submit">
      <label>Titre du ticket<input v-model.trim="title" maxlength="160" required placeholder="Ex. Impossible de me connecter" /></label>
      <label>Produit
        <select v-model="productId" required>
          <option value="" disabled>Choisir un produit</option>
          <option v-for="product in products" :key="product.id" :value="String(product.id)">{{ product.name }}<template v-if="product.version"> — {{ product.version }}</template></option>
        </select>
      </label>
      <label>Description détaillée<textarea v-model.trim="description" rows="7" maxlength="10000" required placeholder="Expliquez ce qui se passe, les étapes réalisées et le résultat attendu…"></textarea></label>
      <p v-if="error" class="alert error">{{ error }}</p>
      <div class="form-actions"><span class="muted">L’IA aidera à classer la demande.</span><button class="button button-primary" :disabled="busy || !products.length">{{ busy ? 'Envoi…' : 'Envoyer le ticket' }}</button></div>
    </form>
  </section>
</template>
