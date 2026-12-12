<template>
  <button
    type="button"
    class="tog"
    :role="kind"
    :aria-checked="mixed ? 'mixed' : modelValue"
    :disabled="disabled"
    @click="emit('update:modelValue', !modelValue)"
  >
    <span class="tog-box" aria-hidden="true"></span><slot />
  </button>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{ modelValue: boolean; kind?: 'switch' | 'checkbox'; mixed?: boolean; disabled?: boolean }>(),
  { kind: 'switch', mixed: false, disabled: false },
);
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>();
</script>
