import { createApp } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import App from './App.vue';
import session from './session.js';
import Connexion from './views/vueConnexion.vue';
import MesTickets from './views/vueMesTickets.vue';
import NouveauTicket from './views/vueNouveauTicket.vue';
import ListeTickets from './views/vueListeTickets.vue';
import DetailTicket from './views/vueDetailTicket.vue';
import './assets/style.css';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/connexion', component: Connexion, meta: { guest: true } },
    { path: '/inscription', component: Connexion, meta: { guest: true, register: true } },
    { path: '/', component: MesTickets, meta: { auth: true } },
    { path: '/nouveau', component: NouveauTicket, meta: { auth: true, client: true } },
    { path: '/technicien', component: ListeTickets, meta: { auth: true, staff: true } },
    { path: '/tickets/:id', component: DetailTicket, meta: { auth: true } },
    { path: '/:pathMatch(.*)*', redirect: '/' }
  ]
});

router.beforeEach(async (to) => {
  if (!session.checked) await session.load();
  if (to.meta.guest && session.user) return session.user.role === 'technician' ? '/technicien' : '/';
  if (to.meta.auth && !session.user) return '/connexion';
  if (to.meta.staff && session.user?.role !== 'technician') return '/';
  if (to.meta.client && session.user?.role !== 'client') return '/technicien';
});

createApp(App).use(router).mount('#app');