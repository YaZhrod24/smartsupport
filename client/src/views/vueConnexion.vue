<script setup>
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api, messageOf } from '../api.js';
import session from '../session.js';

const route = useRoute();
const router = useRouter();
const registering = computed(() => route.meta.register === true);
const email = ref('');
const password = ref('');
const name = ref('');
const busy = ref(false);
const error = ref('');

async function submit() {
  error.value = '';
  busy.value = true;
  try {
    const result = await api(registering.value ? '/auth/register' : '/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: email.value, password: password.value, name: name.value })
    });
    session.user = result.user;
    await router.push(result.user.role === 'technician' ? '/technicien' : '/');
  } catch (reason) {
    error.value = messageOf(reason);
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <section class="auth-layout">
    <div class="auth-aside">
      <div class="brand-mark large">S</div>
      <p class="eyebrow">Votre espace d’assistance</p>
      <h1>Un support clair, du premier message à la solution.</h1>
      <p>Créez et suivez vos demandes en toute simplicité.</p>
    </div>
    <form class="card auth-card" @submit.prevent="submit">
      <p class="eyebrow">{{ registering ? 'Nouveau compte' : 'Bienvenue' }}</p>
      <h2>{{ registering ? 'Créer un compte client' : 'Connexion' }}</h2>
      <p class="muted">{{ registering ? 'Inscrivez-vous pour suivre vos demandes.' : 'Connectez-vous à votre espace SmartSupport.' }}</p>
      <label v-if="registering">Nom
        <input v-model.trim="name" required maxlength="100" autocomplete="name" />
      </label>
      <label>Adresse e-mail
        <input v-model.trim="email" type="email" required maxlength="190" autocomplete="email" />
      </label>
      <label>Mot de passe
        <input v-model="password" type="password" required minlength="10" autocomplete="current-password" />
      </label>
      <p v-if="error" class="alert error">{{ error }}</p>
      <button class="button button-primary full" :disabled="busy">{{ busy ? 'Veuillez patienter…' : registering ? 'Créer mon compte' : 'Se connecter' }}</button>
      <p class="auth-switch">
        <RouterLink :to="registering ? '/connexion' : '/inscription'">
          {{ registering ? 'J’ai déjà un compte' : 'Créer un compte client' }}
        </RouterLink>
      </p>
    </form>
  </section>
</template>
