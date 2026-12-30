import { reactive } from 'vue';

/** `down` liga o aviso de rede; `generation` recria a tela atual depois de reconectar. */
export const network = reactive({ down: false, generation: 0 });
