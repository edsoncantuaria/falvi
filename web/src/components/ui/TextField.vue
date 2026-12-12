<template>
  <div class="field">
    <label class="field-label" :for="id">{{ label }}</label>
    <textarea
      v-if="multiline"
      :id="id"
      class="textarea"
      :rows="3"
      :value="modelValue"
      :aria-invalid="Boolean(error)"
      :aria-describedby="`${id}-err`"
      @input="onInput"
    />
    <input
      v-else
      :id="id"
      class="input"
      :type="type"
      :value="modelValue"
      :autocomplete="autocomplete"
      :placeholder="placeholder"
      :aria-invalid="Boolean(error)"
      :aria-describedby="`${id}-err`"
      @input="onInput"
    />
    <span :id="`${id}-err`" class="field-error" :class="{ 'is-visible': Boolean(error) }" role="alert">{{
      error
    }}</span>
    <span v-if="hint && !error" class="field-hint">{{ hint }}</span>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    id: string;
    label: string;
    modelValue: string;
    type?: string;
    error?: string;
    hint?: string;
    autocomplete?: string;
    placeholder?: string;
    multiline?: boolean;
  }>(),
  { type: 'text', error: '', hint: '', autocomplete: 'off', placeholder: '', multiline: false },
);
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
const onInput = (e: Event): void => emit('update:modelValue', (e.target as HTMLInputElement).value);
</script>
