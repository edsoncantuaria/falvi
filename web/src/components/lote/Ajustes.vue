<template>
  <section class="panel ajustes" :aria-label="t('batch.settings')">
    <div class="aj-group">
      <span id="lbl-style" class="aj-label">{{ t('settings.style') }}</span>
      <ChoiceGroup v-model="style" :options="STYLES" labelledby="lbl-style" variant="opts--swatch">
        <template #default="{ option }">
          <span class="sample" :class="`cap--${option.value}`"
            ><mark v-if="option.value === 'palavra'">Aa</mark><template v-else>Aa</template></span
          >{{ option.label }}
        </template>
      </ChoiceGroup>
    </div>
    <div class="aj-group">
      <span id="lbl-zone" class="aj-label">{{ t('settings.zone') }}</span>
      <ChoiceGroup v-model="zone" :options="ZONE_OPTIONS" labelledby="lbl-zone" />
      <ToggleControl v-model="guide">{{ t('settings.guide') }}</ToggleControl>
    </div>
    <div class="aj-group">
      <span id="lbl-fps" class="aj-label">{{ t('settings.video') }}</span>
      <ChoiceGroup v-model="fps" :options="FPS" labelledby="lbl-fps" />
      <span class="field-hint">{{ t('settings.loudness') }}</span>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { t } from '../../lib/i18n/index.ts';
import type { CaptionStyle, SafeZone } from '@shared/types.ts';
import ChoiceGroup, { type ChoiceOption } from '../ui/ChoiceGroup.vue';
import ToggleControl from '../ui/ToggleControl.vue';

const style = defineModel<CaptionStyle>('style', { required: true });
const zone = defineModel<SafeZone>('zone', { required: true });
const guide = defineModel<boolean>('guide', { required: true });
const fps = defineModel<string>('fps', { required: true });

const STYLES = computed<ChoiceOption[]>(() =>
  (['caixa', 'palavra', 'contorno'] as const).map((value) => ({ value, label: t(`style.${value}`) })),
);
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
