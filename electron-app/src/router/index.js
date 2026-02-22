import { createRouter, createWebHashHistory } from 'vue-router';

const routes = [
  { path: '/', name: 'connections', component: () => import('../views/ConnectionsIndex.vue'), meta: { title: 'Connections' } },
  { path: '/create', name: 'connection-create', component: () => import('../views/ConnectionCreate.vue'), meta: { title: 'New connection' } },
  { path: '/edit/:id', name: 'connection-edit', component: () => import('../views/ConnectionEdit.vue'), meta: { title: 'Edit connection' } },
  { path: '/show/:id', name: 'connection-show', component: () => import('../views/ConnectionShow.vue'), meta: { title: 'Query' } },
];

const router = createRouter({
  history: createWebHashHistory(),
  routes,
});

router.afterEach((to) => {
  document.title = to.meta?.title ? `${to.meta.title} – CoreNode` : 'CoreNode';
});

export default router;
