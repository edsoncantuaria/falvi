<template>
  <section class="panel ajustes" aria-label="Ajustes de exportação">
    <div class="aj-group">
      <span id="lbl-style" class="aj-label">Estilo da legenda</span>
      <ChoiceGroup v-model="style" :options="STYLES" labelledby="lbl-style" variant="opts--swatch">
        <template #default="{ option }">
          <span class="sample" :class="`cap--${option.value}`"
            ><mark v-if="option.value === 'palavra'">Aa</mark><template v-else>Aa</template></span
          >{{ option.label }}
        </template>
      </ChoiceGroup>
    </div>
    <div class="aj-group">
      <span id="lbl-zone" class="aj-label">Áreas cobertas pela plataforma</span>
      <ChoiceGroup v-model="zone" :options="ZONE_OPTIONS" labelledby="lbl-zone" />
      <ToggleControl v-model="guide">Mostrar guia nas prévias</ToggleControl>
    </div>
    <div class="aj-group">
      <span id="lbl-fps" class="aj-label">Vídeo</span>
      <ChoiceGroup v-model="fps" :options="FPS" labelledby="lbl-fps" />
      <span class="field-hint">Áudio nivelado em −14 LUFS.</span>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { CaptionStyle, SafeZone } from '@shared/types.ts';
import ChoiceGroup, { type ChoiceOption } from '../ui/ChoiceGroup.vue';
import ToggleControl from '../ui/ToggleControl.vue';

const style = defineModel<CaptionStyle>('style', { required: true });
const zone = defineModel<SafeZone>('zone', { required: true });
const guide = defineModel<boolean>('guide', { required: true });
const fps = defineModel<string>('fps', { required: true });

const STYLES: ChoiceOption[] = [
  { value: 'caixa', label: 'Caixa' },
  { value: 'palavra', label: 'Palavra ativa' },
  { value: 'contorno', label: 'Contorno' },
];
const ZONE_OPTIONS: ChoiceOption[] = [
  { value: 'reels', label: 'Reels' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'shorts', label: 'Shorts' },
];
const FPS: ChoiceOption[] = [
  { value: '30', label: '1080×1920 · 30 fps' },
  { value: '60', label: '1080×1920 · 60 fps' },
];
</script>
