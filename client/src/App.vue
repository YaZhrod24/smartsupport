<script setup>
import { useRouter } from 'vue-router';
import { api } from './api.js';
import session from './session.js';

const router = useRouter();

async function logout() {
  try {
    await api('/auth/logout', { method: 'POST' });
  } finally {
    session.user = null;
    await router.push('/connexion');
  }
}
</script>

<template>
  <div class="app-shell">
    <header v-if="session.user" class="topbar">
      <RouterLink class="brand" :to="session.user.role === 'technician' ? '/technicien' : '/'">
        <img class="logo-header" src="./assets/logo.png" alt="SmartSupport" />
      </RouterLink>
      <nav class="navigation">
        <template v-if="session.user.role === 'technician'">
          <RouterLink to="/technicien">Tableau de bord</RouterLink>
        </template>
        <template v-else>
          <RouterLink to="/">Mes tickets</RouterLink>
          <RouterLink to="/nouveau">Créer un ticket</RouterLink>
        </template>
      </nav>
      <div class="account">
        <span>{{ session.user.name }}</span>
        <button class="button button-quiet" @click="logout">Déconnexion</button>
      </div>
    </header>
    <main class="page">
      <RouterView />
    </main>
    <footer class="footer">SmartSupport · Assistance simplifiée</footer>
  </div>
</template>