import { createApp } from 'vue';
import App from './App.vue';
import { router } from './router.ts';
import './styles/tokens.css';
import './styles/components.css';
import './styles/landing.css';
import './styles/app.css';
import './styles/bancada.css';
import './styles/mestre.css';
import './styles/partitura.css';
import './styles/controles.css';
import './styles/etapas.css';
import './styles/lote.css';
import './styles/conta.css';
import './styles/auth.css';
import './styles/extra.css';
import './styles/status.css';

createApp(App).use(router).mount('#app');
