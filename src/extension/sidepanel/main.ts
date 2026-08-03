import '@/assets/main.css';
import { createApp } from 'vue';
import VueVirtualScroller from 'vue-virtual-scroller';
import 'vue-virtual-scroller/dist/vue-virtual-scroller.css';
import SidePanelApp from './SidePanelApp.vue';

const app = createApp(SidePanelApp);
app.use(VueVirtualScroller);
app.mount('#app');
